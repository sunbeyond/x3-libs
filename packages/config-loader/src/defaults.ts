import { type DeepReadonly, deepFreeze } from '@x3-libs/utils/object'
import type { BaseConfig } from './types.js'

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
