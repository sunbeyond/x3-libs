import { z } from 'zod'
import type { RedisConfig } from '../types.js'
import { coerceBoolean, coerceInt, portSchema } from './coerce.js'

/**
 * Reusable Redis connection preset schema (empty password `''` is allowed for passwordless local setups).
 */
export const RedisConfigSchema = z.object({
	name: z.string().min(1).optional(),
	host: z.string().min(1),
	port: portSchema(),
	db: coerceInt().pipe(z.number().int().nonnegative()).optional(),
	username: z.string().min(1).optional(),
	password: z.string().optional(),
	keyPrefix: z.string().optional(),
	tls: z.union([coerceBoolean(), z.record(z.string(), z.unknown())]).optional(),
}) satisfies z.ZodType<RedisConfig, unknown>
