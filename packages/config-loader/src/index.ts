export { DEFAULT_REDACT_KEYS, REDACTED_VALUE, redactConfig } from '@x3-libs/utils/security'
export { BaseConfigService } from './config.service.js'
export {
	ConfigLoadError,
	type ConfigLoadErrorCode,
	type ConfigLoadErrorOptions,
	ConfigValidationError,
	type ConfigValidationErrorOptions,
	type ConfigValidationIssue,
} from './errors.js'
export { DEFAULT_BASE_CONFIG } from './schemas/base.js'
export type {
	AppConfig,
	BaseAppConfig,
	BaseConfig,
	BaseRedisConfig,
	ConfigMeta,
	DeepReadonly,
	FileLogLevelConfig,
	FileRotationLevelOptionsConfig,
	FullKafkaConfig,
	KafkaAcks,
	KafkaCompression,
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
