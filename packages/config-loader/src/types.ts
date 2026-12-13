export type { DeepReadonly } from '@x3-libs/utils/object'

/**
 * Minimal metadata describing the resolved environment and loaded YAML files.
 */
export interface ConfigMeta {
	readonly env: string
	readonly loadedFiles: readonly string[]
}

export type LogLevelConfig = 'error' | 'warn' | 'info' | 'http' | 'verbose' | 'debug' | 'silly'

export type FileLogLevelConfig = 'info' | 'warn' | 'error' | 'debug'

export interface FileRotationLevelOptionsConfig {
	maxSize?: string
	maxFiles?: string
}

export interface LoggerFileOptionsConfig {
	info?: FileRotationLevelOptionsConfig
	warn?: FileRotationLevelOptionsConfig
	error?: FileRotationLevelOptionsConfig
	debug?: FileRotationLevelOptionsConfig
}

export interface LoggerConfig {
	logsDir?: string
	rootDir?: string
	group?: string
	appName?: string
	level?: LogLevelConfig
	enableConsole?: boolean
	enableFile?: boolean
	enableDebugFile?: boolean
	zippedArchive?: boolean
	datePattern?: string
	fileOptions?: LoggerFileOptionsConfig
	shutdownTimeoutMs?: number
	isGlobal?: boolean
}

export interface AppConfig {
	name: string
	project?: string
	env?: string
	port?: number
	debug?: boolean
	version?: string
}

export interface BaseAppConfig extends AppConfig {
	project: string
	port: number
	debug: boolean
}

export interface RedisConfig {
	name?: string
	host: string
	port: number
	db?: number
	username?: string
	password?: string
	keyPrefix?: string
	tls?: boolean | Record<string, unknown>
}

export interface BaseRedisConfig extends RedisConfig {
	db: number
	password: string
}

export interface PostgresConfig {
	host: string
	port: number
	database: string
	user: string
	password: string
	ssl?: boolean | Record<string, unknown>
	max?: number
	idleTimeoutMillis?: number
	connectionTimeoutMillis?: number
}

export type KafkaSslConfig = boolean | Record<string, unknown>

export interface KafkaSaslConfig {
	mechanism?: string
	username?: string
	password?: string
}

export type KafkaAcks = -1 | 0 | 1

export type KafkaCompression = 'none' | 'gzip' | 'snappy' | 'lz4' | 'zstd'

export interface KafkaProducerConfig {
	brokers: string[]
	topic: string
	allowAutoTopicCreation?: boolean
	maxBatchSize?: number
	maxBatchBytes?: number
	flushInterval?: number
	clientId?: string
	enableStats?: boolean
	compression?: KafkaCompression
	acks?: KafkaAcks
	maxRequestSize?: number
	ssl?: KafkaSslConfig
	sasl?: KafkaSaslConfig
}

export interface KafkaConsumerConfig {
	brokers: string[]
	groupId: string
	topics: string[]
	clientId?: string
	autoCommit?: boolean
	mode?: 'resume' | 'latest'
	ssl?: KafkaSslConfig
	sasl?: KafkaSaslConfig
}

export interface FullKafkaConfig {
	producer: KafkaProducerConfig
	consumer: KafkaConsumerConfig
}

export interface BaseConfig {
	app: BaseAppConfig
	logger: LoggerConfig
	redis: BaseRedisConfig
	'redis-replica': BaseRedisConfig
	postgres: PostgresConfig
	kafka: FullKafkaConfig
}
