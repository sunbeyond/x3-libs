import { z } from 'zod'
import type { PostgresConfig } from '../types.js'
import { coerceBoolean, coerceInt, portSchema } from './coerce.js'

/**
 * Reusable PostgreSQL connection preset schema.
 */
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
