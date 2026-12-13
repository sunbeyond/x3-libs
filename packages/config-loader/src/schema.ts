import { z } from 'zod'
import type {
	AppConfig,
	BaseConfig,
	FileLogLevelConfig,
	FileRotationLevelOptionsConfig,
	KafkaAcks,
	KafkaCompression,
	KafkaConfig,
	KafkaConsumerConfig,
	KafkaProducerConfig,
	KafkaSaslConfig,
	KafkaSslConfig,
	LoggerConfig,
	LoggerFileOptionsConfig,
	LogLevelConfig,
	PostgresConfig,
	RedisConfig,
} from './types.js'

const STRICT_NUMBER_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/

function parseStrictNumber(value: unknown): unknown {
	if (typeof value === 'string') {
		const trimmed = value.trim()
		if (STRICT_NUMBER_RE.test(trimmed)) {
			return Number(trimmed)
		}
	}
	return value
}

function parseStrictBoolean(value: unknown): unknown {
	if (typeof value === 'string') {
		const normalized = value.trim().toLowerCase()
		if (normalized === 'true' || normalized === '1') {
			return true
		}
		if (normalized === 'false' || normalized === '0') {
			return false
		}
	}
	return value
}

/**
 * Validates a safe integer, safely converting strict integer strings
 * while rejecting empty strings, decimals, booleans, and `null`.
 */
export function coerceInt() {
	return z.preprocess(parseStrictNumber, z.number().int())
}

/**
 * Validates a boolean, safely converting `'true' | 'false' | '1' | '0'` (case-insensitive).
 */
export function coerceBoolean() {
	return z.preprocess(parseStrictBoolean, z.boolean())
}

/**
 * Validates a TCP/UDP port integer (`1..65535`), safely converting strict integer strings.
 */
export function portSchema() {
	return coerceInt().pipe(z.number().int().min(1).max(65535))
}

export const AppConfigSchema = z.object({
	name: z.string().min(1),
	project: z.string().min(1),
	port: portSchema(),
	debug: coerceBoolean(),
	env: z.string().min(1).optional(),
	version: z.string().min(1).optional(),
}) satisfies z.ZodType<AppConfig, unknown>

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

export const RedisConfigSchema = z.object({
	name: z.string().min(1).optional(),
	host: z.string().min(1),
	port: portSchema(),
	db: coerceInt().pipe(z.number().int().nonnegative()),
	username: z.string().min(1).optional(),
	password: z.string(),
	keyPrefix: z.string().optional(),
	tls: z.union([coerceBoolean(), z.record(z.string(), z.unknown())]).optional(),
}) satisfies z.ZodType<RedisConfig, unknown>

export const PostgresConfigSchema = z.object({
	host: z.string().min(1),
	port: portSchema(),
	database: z.string().min(1),
	user: z.string().min(1),
	password: z.string(),
	ssl: z.union([coerceBoolean(), z.record(z.string(), z.unknown())]).optional(),
	max: coerceInt().pipe(z.number().int().positive()).optional(),
	idleTimeoutMillis: coerceInt().pipe(z.number().int().nonnegative()).optional(),
	connectionTimeoutMillis: coerceInt().pipe(z.number().int().positive()).optional(),
}) satisfies z.ZodType<PostgresConfig, unknown>

export const KafkaSslSchema = z.union([coerceBoolean(), z.record(z.string(), z.unknown())]) satisfies z.ZodType<
	KafkaSslConfig,
	unknown
>

export const KafkaSaslSchema = z.object({
	mechanism: z.string().min(1).optional(),
	username: z.string().optional(),
	password: z.string().optional(),
}) satisfies z.ZodType<KafkaSaslConfig, unknown>

export const KafkaAcksSchema = coerceInt().pipe(
	z.union([z.literal(-1), z.literal(0), z.literal(1)]),
) satisfies z.ZodType<KafkaAcks, unknown>

export const KafkaCompressionSchema = z.enum(['none', 'gzip', 'snappy', 'lz4', 'zstd']) satisfies z.ZodType<
	KafkaCompression,
	unknown
>

export const KafkaProducerConfigSchema = z.object({
	brokers: z.array(z.string().min(1)).min(1),
	topic: z.string().min(1),
	allowAutoTopicCreation: coerceBoolean().optional(),
	maxBatchSize: coerceInt().pipe(z.number().int().positive()).optional(),
	maxBatchBytes: coerceInt().pipe(z.number().int().positive()).optional(),
	flushInterval: coerceInt().pipe(z.number().int().nonnegative()).optional(),
	clientId: z.string().min(1).optional(),
	enableStats: coerceBoolean().optional(),
	compression: KafkaCompressionSchema.optional(),
	acks: KafkaAcksSchema.optional(),
	maxRequestSize: coerceInt().pipe(z.number().int().positive()).optional(),
	ssl: KafkaSslSchema.optional(),
	sasl: KafkaSaslSchema.optional(),
}) satisfies z.ZodType<KafkaProducerConfig, unknown>

export const KafkaConsumerConfigSchema = z.object({
	brokers: z.array(z.string().min(1)).min(1),
	groupId: z.string().min(1),
	topics: z.array(z.string().min(1)).min(1),
	clientId: z.string().min(1).optional(),
	autoCommit: coerceBoolean().optional(),
	mode: z.enum(['resume', 'latest']).optional(),
	ssl: KafkaSslSchema.optional(),
	sasl: KafkaSaslSchema.optional(),
}) satisfies z.ZodType<KafkaConsumerConfig, unknown>

export const KafkaConfigSchema = z.object({
	producer: KafkaProducerConfigSchema,
	consumer: KafkaConsumerConfigSchema,
}) satisfies z.ZodType<KafkaConfig, unknown>

export const BaseConfigSchema = z.object({
	app: AppConfigSchema,
	logger: LoggerConfigSchema,
	redis: RedisConfigSchema,
	'redis-replica': RedisConfigSchema,
	postgres: PostgresConfigSchema,
	kafka: KafkaConfigSchema,
}) satisfies z.ZodType<BaseConfig, unknown>
