import { KNOWN_SERVICE_GROUPS } from '@x3-libs/utils/path'
import type { FileLogLevel, FileRotationLevelOptions, LogLevel } from './interfaces.js'

export const LOGGER_OPTIONS = Symbol.for('LOGGER_OPTIONS')
export const LOGGER_HANDLE = Symbol.for('LOGGER_HANDLE')

export const DEFAULT_LOG_LEVEL: LogLevel = 'info'
export const DEFAULT_DATE_PATTERN = 'YYYY-MM-DD'
export const DEFAULT_TIMESTAMP_FORMAT = 'YYYY-MM-DD HH:mm:ss.SSS'
export const DEFAULT_SHUTDOWN_TIMEOUT_MS = 3000

export const DEFAULT_FILE_ROTATION_CONFIG: Readonly<Record<FileLogLevel, Required<FileRotationLevelOptions>>> = {
	info: { maxSize: '16m', maxFiles: '14d' },
	warn: { maxSize: '32m', maxFiles: '30d' },
	error: { maxSize: '64m', maxFiles: '30d' },
	debug: { maxSize: '16m', maxFiles: '7d' },
}

export const KNOWN_GROUP_SEGMENTS = KNOWN_SERVICE_GROUPS

export const VALID_LOG_LEVELS: ReadonlySet<LogLevel> = new Set<LogLevel>([
	'error',
	'warn',
	'info',
	'http',
	'verbose',
	'debug',
	'silly',
])
