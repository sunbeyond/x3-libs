import type { Logger } from 'winston'

export type LogLevel = 'error' | 'warn' | 'info' | 'http' | 'verbose' | 'debug' | 'silly'

export type FileLogLevel = 'info' | 'warn' | 'error' | 'debug'

export interface FileRotationLevelOptions {
	maxSize?: string
	maxFiles?: string
}

export interface LoggerOptions {
	logsDir?: string
	rootDir?: string
	group?: string
	appName?: string
	level?: LogLevel
	enableConsole?: boolean
	enableFile?: boolean
	enableDebugFile?: boolean
	zippedArchive?: boolean
	datePattern?: string
	fileOptions?: Partial<Record<FileLogLevel, FileRotationLevelOptions>>
	shutdownTimeoutMs?: number
	isGlobal?: boolean
}

export type LogTableRow = readonly [string, unknown]

export type LogTableRows = Record<string, unknown> | ReadonlyArray<LogTableRow>

export interface LogTableOptions {
	level?: LogLevel
	title?: string
	prefix?: string
	context?: string
}

export interface ResolvedServiceIdentity {
	group: string
	name: string
}

export interface ResolvedLogsPath {
	logsDir: string
	rootDir: string
	group: string
	appName: string
}

export interface LoggerHandle {
	readonly logger: Logger
	readonly logsDir: string | undefined
	readonly table: (rows: LogTableRows, options?: LogTableOptions) => void
	readonly close: (timeoutMs?: number) => Promise<void>
}
