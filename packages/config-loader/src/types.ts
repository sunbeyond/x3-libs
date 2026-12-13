export type { DeepReadonly } from '@x3-libs/utils/object'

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
	project: string
	port: number
	debug: boolean
	env?: string
	version?: string
}

export interface RedisConfig {
	name?: string
	host: string
	port: number
	db: number
	username?: string
	password: string
	keyPrefix?: string
	tls?: boolean | Record<string, unknown>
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

export interface KafkaConfig {
	producer: KafkaProducerConfig
	consumer: KafkaConsumerConfig
}

export interface BaseConfig {
	app: AppConfig
	logger: LoggerConfig
	redis: RedisConfig
	'redis-replica': RedisConfig
	postgres: PostgresConfig
	kafka: KafkaConfig
}
