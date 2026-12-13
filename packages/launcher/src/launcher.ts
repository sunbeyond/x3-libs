import type { LoggerOptions } from '@x3-libs/logger/base'
import { getLoggerPrefix, resolveAppInfo } from './app-info.js'
import { adaptToLauncherLogger, createDefaultLogger } from './logger-adapter.js'
import type {
	AppInfo,
	CleanupFn,
	ErrorHookFn,
	InitModuleFn,
	LaunchContext,
	LauncherLogger,
	LauncherLoggerInput,
	LauncherOptions,
	ResolvedAppInfo,
} from './types.js'

const DEFAULT_SHUTDOWN_TIMEOUT_MS = 10_000

function resolveSourceApp(opts: LauncherOptions): AppInfo {
	const rawApp = opts.app ?? opts.config?.app
	if (rawApp === undefined) {
		throw new Error('LauncherOptions requires either `app` or `config`')
	}
	if (rawApp.env === undefined && opts.config?.env !== undefined) {
		return {
			...rawApp,
			env: opts.config.env,
		}
	}
	return rawApp
}

function resolveMergedLoggerOptions(opts: LauncherOptions): LoggerOptions | undefined {
	const configLogger = opts.config?.logger
	if (configLogger === undefined && opts.loggerOptions === undefined) {
		return undefined
	}
	return {
		...configLogger,
		...opts.loggerOptions,
	}
}

function toError(value: unknown): Error {
	return value instanceof Error ? value : new Error(String(value))
}

function formatVersionSuffix(version: string | undefined): string {
	if (version === undefined || version.length === 0) {
		return ''
	}
	return version.startsWith('v') ? ` ${version}` : ` v${version}`
}

export class AppLauncher {
	private readonly app: ResolvedAppInfo
	private readonly prefix: string
	private readonly initModules: ReadonlyArray<InitModuleFn>
	private readonly shutdownHooks: CleanupFn[] = []
	private readonly errorHooks: ErrorHookFn[] = []
	private readonly enableGracefulShutdown: boolean
	private readonly shutdownTimeoutMs: number
	private readonly exitFn: (code: number) => void
	private readonly ctx: LaunchContext

	private activeLogger: LauncherLogger
	private isStarted = false
	private isExiting = false
	private listenersAttached = false

	private readonly onUncaughtException = (err: Error): void => {
		void this.handleError(toError(err))
	}

	private readonly onUnhandledRejection = (reason: unknown): void => {
		void this.handleError(toError(reason))
	}

	private readonly onSigInt = (): void => {
		void this.handleShutdown('SIGINT', 0)
	}

	private readonly onSigTerm = (): void => {
		void this.handleShutdown('SIGTERM', 0)
	}

	constructor(opts: LauncherOptions) {
		this.app = resolveAppInfo(resolveSourceApp(opts))
		this.prefix = getLoggerPrefix(this.app)
		this.initModules = opts.initModules
		this.enableGracefulShutdown = opts.enableGracefulShutdown ?? true
		this.shutdownTimeoutMs = opts.shutdownTimeoutMs ?? DEFAULT_SHUTDOWN_TIMEOUT_MS
		this.exitFn = opts.exit ?? ((code: number): void => process.exit(code))

		this.activeLogger =
			opts.logger !== undefined
				? adaptToLauncherLogger(opts.logger)
				: adaptToLauncherLogger(createDefaultLogger(this.app, resolveMergedLoggerOptions(opts)))

		if (opts.onShutdown !== undefined) {
			this.shutdownHooks.push(opts.onShutdown)
		}
		if (opts.onError !== undefined) {
			this.errorHooks.push(opts.onError)
		}

		this.ctx = {
			app: this.app,
			prefix: this.prefix,
			logger: {
				info: (message: string): void => {
					this.activeLogger.info(message)
				},
				error: (message: string): void => {
					this.activeLogger.error(message)
				},
				close: (): Promise<void> | void => this.activeLogger.close?.(),
			},
			setLogger: (logger: LauncherLoggerInput): void => {
				this.setLogger(logger)
			},
			registerShutdownHook: (fn: CleanupFn): void => {
				this.registerShutdownHook(fn)
			},
			registerErrorHook: (fn: ErrorHookFn): void => {
				this.registerErrorHook(fn)
			},
		}
	}

	getAppInfo(): ResolvedAppInfo {
		return this.app
	}

	setLogger(logger: LauncherLoggerInput): void {
		this.activeLogger = adaptToLauncherLogger(logger)
	}

	registerShutdownHook(fn: CleanupFn): void {
		this.shutdownHooks.push(fn)
	}

	registerErrorHook(fn: ErrorHookFn): void {
		this.errorHooks.push(fn)
	}

	async run(): Promise<void> {
		if (this.isStarted) {
			throw new Error('AppLauncher.run() can only be called once per instance')
		}
		this.isStarted = true
		this.attachListeners()

		this.safeLogInfo(`${this.prefix}:start${formatVersionSuffix(this.app.version)}`)

		try {
			for (const initModule of this.initModules) {
				if (this.isExiting) {
					return
				}
				const cleanup = await initModule(this.ctx)
				if (typeof cleanup === 'function') {
					this.shutdownHooks.push(cleanup)
				}
			}

			if (!this.isExiting) {
				this.safeLogInfo(`${this.prefix}:ready`)
			}
		} catch (err) {
			await this.handleError(toError(err))
		}
	}

	async shutdown(reason: string = 'MANUAL', exitCode: number = 0): Promise<void> {
		await this.handleShutdown(reason, exitCode)
	}

	private attachListeners(): void {
		if (this.listenersAttached) {
			return
		}
		this.listenersAttached = true

		process.on('uncaughtException', this.onUncaughtException)
		process.on('unhandledRejection', this.onUnhandledRejection)
		if (this.enableGracefulShutdown) {
			process.on('SIGINT', this.onSigInt)
			process.on('SIGTERM', this.onSigTerm)
		}
	}

	private detachListeners(): void {
		if (!this.listenersAttached) {
			return
		}
		this.listenersAttached = false

		process.off('uncaughtException', this.onUncaughtException)
		process.off('unhandledRejection', this.onUnhandledRejection)
		process.off('SIGINT', this.onSigInt)
		process.off('SIGTERM', this.onSigTerm)
	}

	private async handleShutdown(signal: string, exitCode: number): Promise<void> {
		await this.runWithExitTimeout(exitCode, async () => {
			this.safeLogInfo(`${this.prefix}:shutdown (${signal})`)
			await this.runShutdownHooksLifo()
		})
	}

	private async handleError(err: Error): Promise<void> {
		await this.runWithExitTimeout(1, async () => {
			this.safeLogError(`${this.prefix}:error ${err.stack ?? err.message}`)
			await this.runErrorHooks(err)
			await this.runShutdownHooksLifo()
		})
	}

	private async runWithExitTimeout(exitCode: number, work: () => Promise<void>): Promise<void> {
		if (this.isExiting) {
			return
		}
		this.isExiting = true
		this.detachListeners()

		let timedOut = false
		const timer = setTimeout(
			() => {
				timedOut = true
				this.safeLogError(`${this.prefix}:shutdown timeout after ${this.shutdownTimeoutMs}ms, forcing exit`)
				this.exitFn(1)
			},
			Math.max(0, this.shutdownTimeoutMs),
		)
		timer.unref()

		try {
			await work()
			await this.safeCloseLogger()
		} finally {
			clearTimeout(timer)
		}

		if (!timedOut) {
			this.exitFn(exitCode)
		}
	}

	private async runErrorHooks(err: Error): Promise<void> {
		for (const hook of this.errorHooks) {
			try {
				await hook(err, this.ctx)
			} catch (hookErr) {
				const normalized = toError(hookErr)
				this.safeLogError(`${this.prefix}:error hook failed: ${normalized.stack ?? normalized.message}`)
			}
		}
	}

	private async runShutdownHooksLifo(): Promise<void> {
		for (let i = this.shutdownHooks.length - 1; i >= 0; i -= 1) {
			const hook = this.shutdownHooks[i]
			if (hook === undefined) {
				continue
			}
			try {
				await hook()
			} catch (hookErr) {
				const normalized = toError(hookErr)
				this.safeLogError(`${this.prefix}:shutdown hook failed: ${normalized.stack ?? normalized.message}`)
			}
		}
	}

	private async safeCloseLogger(): Promise<void> {
		if (typeof this.activeLogger.close !== 'function') {
			return
		}
		try {
			await this.activeLogger.close()
		} catch {
			// Ignore logger close errors to ensure process exit is never blocked.
		}
	}

	private safeLogInfo(message: string): void {
		try {
			this.activeLogger.info(message)
		} catch {
			// Keep lifecycle progression resilient even if logger throws.
		}
	}

	private safeLogError(message: string): void {
		try {
			this.activeLogger.error(message)
		} catch {
			// Keep lifecycle progression resilient even if logger throws.
		}
	}
}

export async function launchApp(opts: LauncherOptions): Promise<AppLauncher> {
	const launcher = new AppLauncher(opts)
	await launcher.run()
	return launcher
}
