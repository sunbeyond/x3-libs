import { z } from 'zod'
import type {
	KafkaAcks,
	KafkaCompression,
	KafkaConsumerConfig,
	KafkaProducerConfig,
	KafkaSaslConfig,
	KafkaSslConfig,
} from '../types.js'
import { coerceBoolean, coerceInt } from './coerce.js'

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

/**
 * Reusable Kafka preset schema with optional `producer` and `consumer` sections.
 */
export const KafkaConfigSchema = z.object({
	producer: KafkaProducerConfigSchema.optional(),
	consumer: KafkaConsumerConfigSchema.optional(),
})
