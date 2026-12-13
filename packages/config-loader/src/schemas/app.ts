import { z } from 'zod'
import type { AppConfig } from '../types.js'
import { coerceBoolean, portSchema } from './coerce.js'

/**
 * Application metadata schema structurally compatible with `@x3-libs/launcher`'s `AppInfo`.
 */
export const AppConfigSchema = z.object({
	name: z.string().min(1),
	project: z.string().min(1).optional(),
	env: z.string().min(1).optional(),
	port: portSchema().optional(),
	debug: coerceBoolean().optional(),
	version: z.string().min(1).optional(),
}) satisfies z.ZodType<AppConfig, unknown>
