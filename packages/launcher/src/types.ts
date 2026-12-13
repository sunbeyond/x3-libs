import type { LoggerHandle, LoggerOptions } from '@x3-libs/logger/base'

export interface AppInfo {
	name: string
	project?: string
	env?: string
	debug?: boolean
	version?: string
}

export interface ResolvedAppInfo extends AppInfo {
	version?: string
}

export interface LauncherLogger {
	info(message: string): void
	error(message: string): void
	close?: () => Promise<void> | void
}

export interface LogMethodLoggerLike {
	log(message: unknown, ...optionalParams: unknown[]): unknown
	error(message: unknown, ...optionalParams: unknown[]): unknown
	onApplicationShutdown?: () => Promise<void> | void
	handle?: { readonly close: () => Promise<void> }
}

export type LauncherLoggerInput = LauncherLogger | LoggerHandle | LogMethodLoggerLike | 'console'

export type CleanupFn = () => Promise<void> | void

export type ErrorHookFn = (err: Error, ctx: LaunchContext) => Promise<void> | void

export interface LaunchContext {
	readonly app: ResolvedAppInfo
	readonly prefix: string
	readonly logger: LauncherLogger
	setLogger: (logger: LauncherLoggerInput) => void
	registerShutdownHook: (fn: CleanupFn) => void
	registerErrorHook: (fn: ErrorHookFn) => void
}

export type InitModuleFn = (ctx: LaunchContext) => Promise<CleanupFn> | Promise<void> | CleanupFn | void

export interface LauncherConfigLike {
	readonly app: AppInfo
	readonly logger?: LoggerOptions
	readonly env?: string
}

interface LauncherBaseOptions {
	initModules: InitModuleFn[]
	logger?: LauncherLoggerInput
	loggerOptions?: LoggerOptions
	onShutdown?: CleanupFn
	onError?: ErrorHookFn
	/** Whether to attach SIGINT / SIGTERM listeners (default: true) */
	enableGracefulShutdown?: boolean
	/** Timeout in milliseconds before forcing exit on shutdown/error (default: 10_000) */
	shutdownTimeoutMs?: number
	/** Custom exit handler, primarily for unit tests (default: process.exit) */
	exit?: (code: number) => void
}

export type LauncherOptions = LauncherBaseOptions &
	(
		| {
				app: AppInfo
				config?: LauncherConfigLike
		  }
		| {
				app?: AppInfo
				config: LauncherConfigLike
		  }
	)
