import { createLogger, type LoggerHandle, type LoggerOptions } from '@x3-libs/logger/base'
import type { LauncherLogger, LauncherLoggerInput, LogMethodLoggerLike, ResolvedAppInfo } from './types.js'

export function createConsoleLogger(): LauncherLogger {
	return {
		info(message: string): void {
			// biome-ignore lint/suspicious/noConsole: Explicit or fallback console logger
			console.info(message)
		},
		error(message: string): void {
			// biome-ignore lint/suspicious/noConsole: Explicit or fallback console logger
			console.error(message)
		},
	}
}

export function isLoggerHandle(value: unknown): value is LoggerHandle {
	return (
		typeof value === 'object' &&
		value !== null &&
		'logger' in value &&
		'close' in value &&
		typeof (value as { close?: unknown }).close === 'function'
	)
}

function isLogMethodLogger(value: unknown): value is LogMethodLoggerLike {
	return (
		typeof value === 'object' &&
		value !== null &&
		'log' in value &&
		typeof (value as { log?: unknown }).log === 'function' &&
		!('info' in value)
	)
}

/**
 * Normalizes `'console'`, `LoggerHandle`, `LogMethodLoggerLike` (e.g. NestJS LoggerService),
 * or `LauncherLogger` into the minimal `LauncherLogger` interface.
 */
export function adaptToLauncherLogger(input: LauncherLoggerInput): LauncherLogger {
	if (input === 'console') {
		return createConsoleLogger()
	}

	if (isLoggerHandle(input)) {
		return {
			info: (message: string): void => {
				input.logger.info(message)
			},
			error: (message: string): void => {
				input.logger.error(message)
			},
			close: (): Promise<void> => input.close(),
		}
	}

	if (isLogMethodLogger(input)) {
		const handle = input.handle
		const onShutdown = input.onApplicationShutdown
		const closeFn =
			handle !== undefined
				? (): Promise<void> => handle.close()
				: onShutdown !== undefined
					? (): Promise<void> | void => onShutdown.call(input)
					: undefined

		return {
			info: (message: string): void => {
				input.log(message)
			},
			error: (message: string): void => {
				input.error(message)
			},
			...(closeFn !== undefined ? { close: closeFn } : {}),
		}
	}

	return input
}

/**
 * Creates the default `@x3-libs/logger/base` logger instance from resolved `AppInfo` and optional overrides.
 */
export function createDefaultLogger(app: ResolvedAppInfo, loggerOptions?: LoggerOptions): LoggerHandle {
	return createLogger({
		appName: app.name,
		level: app.debug ? 'debug' : 'info',
		...loggerOptions,
	})
}
