import type { FactoryProvider, ModuleMetadata } from '@nestjs/common'
import type { Logger } from 'winston'

export type X3LogLevel = 'error' | 'warn' | 'info' | 'http' | 'verbose' | 'debug' | 'silly'

export type X3FileLogLevel = 'info' | 'warn' | 'error' | 'debug'

export interface FileRotationLevelOptions {
	maxSize?: string
	maxFiles?: string
}

export interface X3LoggerOptions {
	logsDir?: string
	rootDir?: string
	group?: string
	appName?: string
	level?: X3LogLevel
	enableConsole?: boolean
	enableFile?: boolean
	enableDebugFile?: boolean
	zippedArchive?: boolean
	datePattern?: string
	fileOptions?: Partial<Record<X3FileLogLevel, FileRotationLevelOptions>>
	shutdownTimeoutMs?: number
	isGlobal?: boolean
}

export interface X3LoggerAsyncOptions {
	isGlobal?: boolean
	imports?: ModuleMetadata['imports']
	inject?: FactoryProvider<X3LoggerOptions>['inject']
	useFactory: FactoryProvider<X3LoggerOptions>['useFactory']
}

export type LogTableRow = readonly [string, unknown]

export type LogTableRows = Record<string, unknown> | ReadonlyArray<LogTableRow>

export interface LogTableOptions {
	level?: X3LogLevel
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

export interface X3LoggerHandle {
	readonly logger: Logger
	readonly logsDir: string | undefined
	readonly table: (rows: LogTableRows, options?: LogTableOptions) => void
	readonly close: (timeoutMs?: number) => Promise<void>
}
