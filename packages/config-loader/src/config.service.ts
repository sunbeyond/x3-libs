import type { DeepReadonly } from '@x3-libs/utils/object'
import { redactConfig } from '@x3-libs/utils/security'
import { loadBaseConfigInternal } from './loader.js'
import type {
	BaseAppConfig,
	BaseConfig,
	BaseRedisConfig,
	ConfigMeta,
	FullKafkaConfig,
	LoggerConfig,
	PostgresConfig,
} from './types.js'

/**
 * Single canonical configuration service for x3 microservices.
 * Automatically merges `DEFAULT_BASE_CONFIG` with global and service-level `<env>.yaml` and `local.yaml`,
 * validates the result, and exposes strictly non-optional, deeply frozen infrastructure config sections.
 *
 * Subclass this in a microservice's `src/config.ts` to add domain-specific getters and constants
 * in one unified place.
 */
export class BaseConfigService {
	readonly env: string
	readonly app: DeepReadonly<BaseAppConfig>
	readonly logger: DeepReadonly<LoggerConfig>
	readonly redis: DeepReadonly<BaseRedisConfig>
	readonly redisReplica: DeepReadonly<BaseRedisConfig>
	readonly postgres: DeepReadonly<PostgresConfig>
	readonly kafka: DeepReadonly<FullKafkaConfig>
	readonly meta: Readonly<ConfigMeta>

	private readonly rawData: DeepReadonly<BaseConfig>

	constructor() {
		const loaded = loadBaseConfigInternal()

		this.rawData = loaded.data
		this.meta = loaded.meta
		this.env = loaded.meta.env

		this.app = loaded.data.app
		this.logger = loaded.data.logger
		this.redis = loaded.data.redis
		this.redisReplica = loaded.data['redis-replica']
		this.postgres = loaded.data.postgres
		this.kafka = loaded.data.kafka
	}

	/**
	 * Returns a deep-cloned configuration snapshot with sensitive fields and URL credentials masked as `[REDACTED]`.
	 */
	toRedacted(extraKeys?: readonly string[]): Record<string, unknown> {
		return redactConfig(this.rawData, extraKeys) as Record<string, unknown>
	}
}
