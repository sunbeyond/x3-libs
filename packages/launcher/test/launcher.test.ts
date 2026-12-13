import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createLogger } from '@x3-libs/logger/base'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppLauncher, launchApp } from '../src/launcher.js'
import type { LauncherLogger } from '../src/types.js'

interface MockLogger extends LauncherLogger {
	infos: string[]
	errors: string[]
	closeCount: number
}

function createMockLogger(closeImpl?: () => Promise<void> | void): MockLogger {
	const logger: MockLogger = {
		infos: [],
		errors: [],
		closeCount: 0,
		info(message: string): void {
			logger.infos.push(message)
		},
		error(message: string): void {
			logger.errors.push(message)
		},
		async close(): Promise<void> {
			logger.closeCount += 1
			if (closeImpl !== undefined) {
				await closeImpl()
			}
		},
	}
	return logger
}

const trackedEvents = ['SIGINT', 'SIGTERM', 'uncaughtException', 'unhandledRejection'] as const

function snapshotListenerCounts(): Record<(typeof trackedEvents)[number], number> {
	return {
		SIGINT: process.listenerCount('SIGINT'),
		SIGTERM: process.listenerCount('SIGTERM'),
		uncaughtException: process.listenerCount('uncaughtException'),
		unhandledRejection: process.listenerCount('unhandledRejection'),
	}
}

const activeLaunchers: AppLauncher[] = []
const tempDirs: string[] = []

function makeTempDir(): string {
	const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'x3-launcher-test-'))
	tempDirs.push(dir)
	return dir
}

afterEach(async () => {
	while (activeLaunchers.length > 0) {
		const launcher = activeLaunchers.pop()
		if (launcher !== undefined) {
			await launcher.shutdown('CLEANUP', 0)
		}
	}
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop()
		if (dir !== undefined) {
			fs.rmSync(dir, { recursive: true, force: true })
		}
	}
})

describe('AppLauncher', () => {
	it('runs initModules serially, logs start/ready with version, and runs LIFO shutdown on SIGTERM', async () => {
		const baseline = snapshotListenerCounts()
		const logger = createMockLogger()
		const order: string[] = []
		const exit = vi.fn<(code: number) => void>()

		const launcher = await launchApp({
			app: { name: 'sync-worker', env: 'prod', version: '1.2.3' },
			logger,
			exit,
			onShutdown: async () => {
				order.push('opts.onShutdown')
			},
			initModules: [
				async (ctx) => {
					order.push('init-1')
					expect(ctx.prefix).toBe('sync-worker:prod')
					expect(ctx.app.version).toBe('1.2.3')
					ctx.registerShutdownHook(() => {
						order.push('manual-hook')
					})
					return () => {
						order.push('cleanup-1')
					}
				},
				async () => {
					order.push('init-2')
					return async () => {
						order.push('cleanup-2')
					}
				},
			],
		})
		activeLaunchers.push(launcher)

		expect(order).toEqual(['init-1', 'init-2'])
		expect(logger.infos).toEqual(['sync-worker:prod:start v1.2.3', 'sync-worker:prod:ready'])
		expect(process.listenerCount('SIGTERM')).toBe(baseline.SIGTERM + 1)

		process.emit('SIGTERM')
		await vi.waitFor(() => {
			expect(exit).toHaveBeenCalledTimes(1)
		})

		expect(exit).toHaveBeenCalledWith(0)
		expect(order).toEqual(['init-1', 'init-2', 'cleanup-2', 'cleanup-1', 'manual-hook', 'opts.onShutdown'])
		expect(logger.infos).toContain('sync-worker:prod:shutdown (SIGTERM)')
		expect(logger.closeCount).toBe(1)
		expect(snapshotListenerCounts()).toEqual(baseline)
	})

	it('avoids double v prefix on start log and omits version when absent', async () => {
		const loggerV = createMockLogger()
		const exitV = vi.fn<(code: number) => void>()
		const launcherV = await launchApp({
			app: { name: 'worker-v', version: 'v2.0.0' },
			logger: loggerV,
			enableGracefulShutdown: false,
			exit: exitV,
			initModules: [],
		})
		activeLaunchers.push(launcherV)
		expect(loggerV.infos[0]).toBe('worker-v:start v2.0.0')
		await launcherV.shutdown('DONE', 0)
		expect(exitV).toHaveBeenCalledWith(0)
	})

	it('continues executing remaining LIFO hooks when one hook throws and guards against re-entry', async () => {
		const baseline = snapshotListenerCounts()
		const logger = createMockLogger()
		const exit = vi.fn<(code: number) => void>()
		const ran: string[] = []

		const launcher = await launchApp({
			app: { name: 'kafka-worker', env: 'staging', version: '0.1.0' },
			logger,
			exit,
			initModules: [
				() => () => {
					ran.push('first')
				},
				() => () => {
					ran.push('second-throws')
					throw new Error('disconnect failed')
				},
			],
		})
		activeLaunchers.push(launcher)

		await Promise.all([launcher.shutdown('SIGINT', 0), launcher.shutdown('SIGTERM', 0)])
		process.emit('SIGINT')

		expect(ran).toEqual(['second-throws', 'first'])
		expect(logger.errors.some((line) => line.includes('disconnect failed'))).toBe(true)
		expect(logger.closeCount).toBe(1)
		expect(exit).toHaveBeenCalledTimes(1)
		expect(exit).toHaveBeenCalledWith(0)
		expect(snapshotListenerCounts()).toEqual(baseline)
	})

	it('forces exit(1) when shutdown hooks exceed shutdownTimeoutMs', async () => {
		const baseline = snapshotListenerCounts()
		const logger = createMockLogger()
		const exit = vi.fn<(code: number) => void>()

		const launcher = await launchApp({
			app: { name: 'slow-worker', version: '0.1.0' },
			logger,
			shutdownTimeoutMs: 40,
			exit,
			initModules: [
				() => () =>
					new Promise<void>(() => {
						// Intentionally never resolves to trigger shutdownTimeoutMs
					}),
			],
		})
		activeLaunchers.push(launcher)

		void launcher.shutdown('SIGTERM', 0)
		await vi.waitFor(() => {
			expect(exit).toHaveBeenCalledTimes(1)
		})

		expect(exit).toHaveBeenCalledWith(1)
		expect(logger.errors.some((line) => line.includes('timeout after 40ms'))).toBe(true)
		expect(snapshotListenerCounts()).toEqual(baseline)
	})

	it('handles startup error with full stack, errorHooks, LIFO rollback, logger.close(), and exit(1)', async () => {
		const baseline = snapshotListenerCounts()
		const logger = createMockLogger()
		const exit = vi.fn<(code: number) => void>()
		const events: string[] = []

		const launcher = await launchApp({
			app: { name: 'broken-app', env: 'local', version: '0.1.0' },
			logger,
			exit,
			onError: async (err, ctx) => {
				events.push(`opts.onError:${err.message}:${ctx.prefix}`)
			},
			initModules: [
				(ctx) => {
					ctx.registerErrorHook(() => {
						events.push('ctx.onError')
					})
					return () => {
						events.push('rollback-1')
					}
				},
				() => {
					throw new Error('db connection refused')
				},
			],
		})
		activeLaunchers.push(launcher)

		expect(events).toEqual(['opts.onError:db connection refused:broken-app:local', 'ctx.onError', 'rollback-1'])
		expect(logger.errors[0]).toContain('broken-app:local:error')
		expect(logger.errors[0]).toContain('db connection refused')
		expect(logger.errors[0]).toContain('at ')
		expect(logger.infos).not.toContain('broken-app:local:ready')
		expect(logger.closeCount).toBe(1)
		expect(exit).toHaveBeenCalledTimes(1)
		expect(exit).toHaveBeenCalledWith(1)
		expect(snapshotListenerCounts()).toEqual(baseline)
	})

	it('handles unhandledRejection (non-Error) and uncaughtException and ignores logger.close() errors', async () => {
		const baseline = snapshotListenerCounts()
		const logger = createMockLogger(() => {
			throw new Error('flush failed')
		})
		const exit = vi.fn<(code: number) => void>()

		const existingRejectionListeners = process.listeners('unhandledRejection')
		const launcher = await launchApp({
			app: { name: 'crash-app', version: '1.0.0' },
			logger,
			exit,
			initModules: [],
		})
		activeLaunchers.push(launcher)

		const addedRejectionListener = process
			.listeners('unhandledRejection')
			.find((fn) => !existingRejectionListeners.includes(fn))
		expect(addedRejectionListener).toBeDefined()
		addedRejectionListener?.('string rejection', Promise.resolve())

		await vi.waitFor(() => {
			expect(exit).toHaveBeenCalledTimes(1)
		})

		expect(exit).toHaveBeenCalledWith(1)
		expect(logger.errors[0]).toContain('string rejection')
		expect(logger.closeCount).toBe(1)
		expect(snapshotListenerCounts()).toEqual(baseline)
	})

	it('handles uncaughtException cleanly and rejects duplicate run() calls', async () => {
		const baseline = snapshotListenerCounts()
		const logger = createMockLogger()
		const exit = vi.fn<(code: number) => void>()

		const existingExceptionListeners = process.listeners('uncaughtException')
		const launcher = new AppLauncher({
			app: { name: 'once-app', version: '1.0.0' },
			logger,
			exit,
			initModules: [],
		})
		activeLaunchers.push(launcher)

		await launcher.run()
		await expect(launcher.run()).rejects.toThrow('AppLauncher.run() can only be called once')

		const addedExceptionListener = process
			.listeners('uncaughtException')
			.find((fn) => !existingExceptionListeners.includes(fn))
		expect(addedExceptionListener).toBeDefined()
		addedExceptionListener?.(new Error('fatal boom'), 'uncaughtException')

		await vi.waitFor(() => {
			expect(exit).toHaveBeenCalledTimes(1)
		})

		expect(exit).toHaveBeenCalledWith(1)
		expect(logger.errors[0]).toContain('fatal boom')
		expect(snapshotListenerCounts()).toEqual(baseline)
	})

	it('auto-creates and flushes @x3-libs/logger/core when logger option is omitted', async () => {
		const logsDir = makeTempDir()
		const exit = vi.fn<(code: number) => void>()

		const launcher = await launchApp({
			app: { name: 'auto-x3-worker', env: 'prod', version: '2.1.0' },
			loggerOptions: {
				logsDir,
				enableConsole: false,
				enableFile: true,
			},
			exit,
			initModules: [
				(ctx) => {
					ctx.logger.info('worker initialized')
				},
			],
		})
		activeLaunchers.push(launcher)

		await launcher.shutdown('SIGTERM', 0)
		expect(exit).toHaveBeenCalledWith(0)

		const infoFile = fs.readdirSync(logsDir).find((file) => file.endsWith('-info.log'))
		expect(infoFile).toBeDefined()
		if (infoFile === undefined) {
			throw new Error('Expected info log file to be created')
		}

		const content = fs.readFileSync(path.join(logsDir, infoFile), 'utf8')
		expect(content).toContain('auto-x3-worker:prod:start v2.1.0')
		expect(content).toContain('worker initialized')
		expect(content).toContain('auto-x3-worker:prod:ready')
		expect(content).toContain('auto-x3-worker:prod:shutdown (SIGTERM)')
	})

	it('accepts LoggerHandle directly and supports console mode', async () => {
		const logsDir = makeTempDir()
		const handle = createLogger({
			logsDir,
			enableConsole: false,
			enableFile: true,
		})
		const exit = vi.fn<(code: number) => void>()

		const launcher = await launchApp({
			app: { name: 'direct-handle', version: '1.0.0' },
			logger: handle,
			exit,
			initModules: [],
		})
		activeLaunchers.push(launcher)
		await launcher.shutdown('DONE', 0)

		const infoFile = fs.readdirSync(logsDir).find((file) => file.endsWith('-info.log'))
		expect(infoFile).toBeDefined()
		if (infoFile === undefined) {
			throw new Error('Expected info log file to exist')
		}
		const content = fs.readFileSync(path.join(logsDir, infoFile), 'utf8')
		expect(content).toContain('direct-handle:start v1.0.0')
		expect(content).toContain('direct-handle:shutdown (DONE)')

		const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {})
		const exitConsole = vi.fn<(code: number) => void>()
		const consoleLauncher = await launchApp({
			app: { name: 'console-app', version: '0.1.0' },
			logger: 'console',
			exit: exitConsole,
			initModules: [],
		})
		activeLaunchers.push(consoleLauncher)
		await consoleLauncher.shutdown('DONE', 0)
		expect(consoleSpy).toHaveBeenCalledWith('console-app:start v0.1.0')
		consoleSpy.mockRestore()
	})

	it('switches logger via ctx.setLogger for NestJS-style { log, error, handle } logger and flushes on shutdown', async () => {
		const logsDir = makeTempDir()
		const handle = createLogger({
			logsDir,
			enableConsole: false,
			enableFile: true,
		})
		const exit = vi.fn<(code: number) => void>()

		const duckNestLogger = {
			log: (message: unknown): void => {
				handle.logger.info(String(message))
			},
			error: (message: unknown): void => {
				handle.logger.error(String(message))
			},
			handle,
		}

		const launcher = await launchApp({
			app: { name: 'nest-kafka', env: 'prod', version: '1.0.0' },
			logger: 'console',
			exit,
			initModules: [
				(ctx) => {
					ctx.setLogger(duckNestLogger)
					ctx.logger.info('switched to nest logger')
					return () => {
						ctx.logger.info('closing app')
					}
				},
			],
		})
		activeLaunchers.push(launcher)
		await launcher.shutdown('SIGTERM', 0)
		expect(exit).toHaveBeenCalledWith(0)

		const infoFile = fs.readdirSync(logsDir).find((file) => file.endsWith('-info.log'))
		expect(infoFile).toBeDefined()
		if (infoFile === undefined) {
			throw new Error('Expected info log file to exist')
		}
		const content = fs.readFileSync(path.join(logsDir, infoFile), 'utf8')
		expect(content).toContain('switched to nest logger')
		expect(content).toContain('nest-kafka:prod:ready')
		expect(content).toContain('nest-kafka:prod:shutdown (SIGTERM)')
		expect(content).toContain('closing app')
	})

	it('accepts config object directly and auto-wires app, env, and logger options', async () => {
		const logsDir = makeTempDir()
		const exit = vi.fn<(code: number) => void>()

		const launcher = await launchApp({
			config: {
				env: 'staging',
				app: { name: 'order-worker', debug: true },
				logger: {
					logsDir,
					enableConsole: false,
					enableFile: true,
				},
			},
			exit,
			initModules: [
				(ctx) => {
					expect(ctx.prefix).toBe('order-worker:staging')
					expect(ctx.app.debug).toBe(true)
					ctx.logger.info('booted from config')
				},
			],
		})
		activeLaunchers.push(launcher)
		await launcher.shutdown('SIGTERM', 0)
		expect(exit).toHaveBeenCalledWith(0)

		const infoFile = fs.readdirSync(logsDir).find((file) => file.endsWith('-info.log'))
		expect(infoFile).toBeDefined()
		if (infoFile === undefined) {
			throw new Error('Expected info log file to exist')
		}
		const content = fs.readFileSync(path.join(logsDir, infoFile), 'utf8')
		expect(content).toContain('order-worker:staging:start')
		expect(content).toContain('booted from config')
		expect(content).toContain('order-worker:staging:ready')
	})
})
