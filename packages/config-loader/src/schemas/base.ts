import { type DeepReadonly, deepFreeze } from '@x3-libs/utils/object'
import { z } from 'zod'
import type { BaseAppConfig, BaseConfig, BaseRedisConfig, FullKafkaConfig } from '../types.js'
import { AppConfigSchema } from './app.js'
import { coerceBoolean, coerceInt, portSchema } from './coerce.js'
import { KafkaConsumerConfigSchema, KafkaProducerConfigSchema } from './kafka.js'
import { LoggerConfigSchema } from './logger.js'
import { PostgresConfigSchema } from './postgres.js'
import { RedisConfigSchema } from './redis.js'

/**
 * Non-optional base application schema with guaranteed `project`, `port`, and `debug`.
 */
export const BaseAppConfigSchema = AppConfigSchema.extend({
	project: z.string().min(1),
	port: portSchema(),
	debug: coerceBoolean(),
}) satisfies z.ZodType<BaseAppConfig, unknown>

/**
 * Non-optional base Redis schema with guaranteed `db` and `password` (empty string `''` allowed).
 */
export const BaseRedisConfigSchema = RedisConfigSchema.extend({
	db: coerceInt().pipe(z.number().int().nonnegative()),
	password: z.string(),
}) satisfies z.ZodType<BaseRedisConfig, unknown>

/**
 * Full Kafka schema where both `producer` and `consumer` are guaranteed non-optional.
 */
export const FullKafkaConfigSchema = z.object({
	producer: KafkaProducerConfigSchema,
	consumer: KafkaConsumerConfigSchema,
}) satisfies z.ZodType<FullKafkaConfig, unknown>

/**
 * Standard x3 microservice base schema covering `app`, `logger`, `redis`, `redis-replica`,
 * `postgres`, and `kafka` with zero optional top-level sections.
 */
export const BaseConfigSchema = z.object({
	app: BaseAppConfigSchema,
	logger: LoggerConfigSchema,
	redis: BaseRedisConfigSchema,
	'redis-replica': BaseRedisConfigSchema,
	postgres: PostgresConfigSchema,
	kafka: FullKafkaConfigSchema,
}) satisfies z.ZodType<BaseConfig, unknown>

/**
 * Layer 0 built-in fallback configuration merged before global and service-level YAML files.
 * Safe localhost defaults ensure zero boilerplate and fail-fast connection errors if misconfigured.
 */
export const DEFAULT_BASE_CONFIG: DeepReadonly<BaseConfig> = deepFreeze<BaseConfig>({
	app: {
		project: 'x3',
		name: 'app',
		port: 3000,
		debug: false,
	},
	logger: {
		enableFile: true,
		enableDebugFile: false,
		zippedArchive: false,
		datePattern: 'YYYY-MM-DD',
		shutdownTimeoutMs: 3000,
	},
	redis: {
		name: 'default',
		host: 'localhost',
		port: 6379,
		db: 0,
		password: '',
	},
	'redis-replica': {
		name: 'default-replica',
		host: 'localhost',
		port: 6380,
		db: 0,
		password: '',
	},
	postgres: {
		host: 'localhost',
		port: 5432,
		database: 'x3',
		user: 'x3',
		password: '',
	},
	kafka: {
		producer: {
			brokers: ['localhost:9092'],
			topic: 'x3.topic',
			allowAutoTopicCreation: true,
			maxBatchSize: 3000,
			maxBatchBytes: 2_097_152,
			flushInterval: 100,
			clientId: 'x3-producer',
			enableStats: true,
			compression: 'gzip',
			acks: 1,
		},
		consumer: {
			brokers: ['localhost:9092'],
			groupId: 'x3-group',
			topics: ['x3.topic'],
			clientId: 'x3-consumer',
			autoCommit: false,
			mode: 'resume',
		},
	},
})
