import type { FileRotationLevelOptions, X3FileLogLevel, X3LogLevel } from './interfaces.js'

export const X3_LOGGER_OPTIONS = Symbol.for('X3_LOGGER_OPTIONS')
export const X3_LOGGER_HANDLE = Symbol.for('X3_LOGGER_HANDLE')

export const DEFAULT_LOG_LEVEL: X3LogLevel = 'info'
export const DEFAULT_DATE_PATTERN = 'YYYY-MM-DD'
export const DEFAULT_TIMESTAMP_FORMAT = 'YYYY-MM-DD HH:mm:ss.SSS'
export const DEFAULT_SHUTDOWN_TIMEOUT_MS = 3000

export const DEFAULT_FILE_ROTATION_CONFIG: Readonly<Record<X3FileLogLevel, Required<FileRotationLevelOptions>>> = {
	info: { maxSize: '16m', maxFiles: '14d' },
	warn: { maxSize: '32m', maxFiles: '30d' },
	error: { maxSize: '64m', maxFiles: '30d' },
	debug: { maxSize: '16m', maxFiles: '7d' },
}

export const KNOWN_GROUP_SEGMENTS = ['apps', 'services', 'libs', 'packages'] as const

export const VALID_LOG_LEVELS: ReadonlySet<X3LogLevel> = new Set<X3LogLevel>([
	'error',
	'warn',
	'info',
	'http',
	'verbose',
	'debug',
	'silly',
])
