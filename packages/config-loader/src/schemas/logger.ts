import { z } from 'zod'
import type {
	FileLogLevelConfig,
	FileRotationLevelOptionsConfig,
	LoggerConfig,
	LoggerFileOptionsConfig,
	LogLevelConfig,
} from '../types.js'
import { coerceBoolean, coerceInt } from './coerce.js'

export const LogLevelSchema = z.enum([
	'error',
	'warn',
	'info',
	'http',
	'verbose',
	'debug',
	'silly',
]) satisfies z.ZodType<LogLevelConfig, unknown>

export const FileLogLevelSchema = z.enum(['info', 'warn', 'error', 'debug']) satisfies z.ZodType<
	FileLogLevelConfig,
	unknown
>

export const FileRotationLevelOptionsSchema = z.object({
	maxSize: z.string().min(1).optional(),
	maxFiles: z.string().min(1).optional(),
}) satisfies z.ZodType<FileRotationLevelOptionsConfig, unknown>

export const LoggerFileOptionsSchema = z.object({
	info: FileRotationLevelOptionsSchema.optional(),
	warn: FileRotationLevelOptionsSchema.optional(),
	error: FileRotationLevelOptionsSchema.optional(),
	debug: FileRotationLevelOptionsSchema.optional(),
}) satisfies z.ZodType<LoggerFileOptionsConfig, unknown>

/**
 * Logger options schema structurally aligned 1:1 with `@x3-libs/logger`'s `LoggerOptions`.
 */
export const LoggerConfigSchema = z.object({
	logsDir: z.string().min(1).optional(),
	rootDir: z.string().min(1).optional(),
	group: z.string().min(1).optional(),
	appName: z.string().min(1).optional(),
	level: LogLevelSchema.optional(),
	enableConsole: coerceBoolean().optional(),
	enableFile: coerceBoolean().optional(),
	enableDebugFile: coerceBoolean().optional(),
	zippedArchive: coerceBoolean().optional(),
	datePattern: z.string().min(1).optional(),
	fileOptions: LoggerFileOptionsSchema.optional(),
	shutdownTimeoutMs: coerceInt().pipe(z.number().int().nonnegative()).optional(),
	isGlobal: coerceBoolean().optional(),
}) satisfies z.ZodType<LoggerConfig, unknown>
