# @x3-libs/config-loader

面向 `x3` 体系微服务的单一入口、集中式分层 YAML 配置服务（自带缺省、零 `?` 直访、禁止运行时暗改）。

## 安装

```bash
pnpm add @x3-libs/config-loader
```

## 快速上手

在微服务 `src/config.ts` 中继承无参 `BaseConfigService`，统一集中管理基础设施参数与业务配置：

```ts
// src/config.ts
import { BaseConfigService } from '@x3-libs/config-loader'

class ConfigService extends BaseConfigService {
	readonly flowKey = 'taker'

	get scheduleTaskRefresh() {
		return { prepareTradeWindowToKafka: 200 }
	}
}

export const config = new ConfigService()
```

业务模块与 `@x3-libs/launcher` 直接使用（零 `?` 判空）：

```ts
// main.ts
import { launchApp } from '@x3-libs/launcher'
import { config } from './config.js'

const producer = new KafkaBatchProducer(config.kafka.producer)

await launchApp({
	config,
	initModules: [
		async (ctx) => {
			ctx.logger.info(`Loaded: ${config.meta.loadedFiles.join(', ')}`)
		},
	],
})
```

## 规则与配置

- **5 层合并顺序**（纯对象递归合并、数组整体覆盖）：`DEFAULT_BASE_CONFIG` → `<workspace>/config/<env>.{yaml,yml}` → `<workspace>/config/local.{yaml,yml}` → `<service>/config/<env>.{yaml,yml}` → `<service>/config/local.{yaml,yml}`。
- **环境与目录解析**：`env` 取 `APP_ENV > NODE_ENV > 'development'`；同层同时存在 `.yaml` 与 `.yml` 时抛 `ConfigLoadError`；本地 `.env` 请通过 Node `>= 22` 的 `--env-file=.env` 注入。
- **环境变量插值**：支持 `${VAR}`（整值未定义解析为 `undefined`，模板内替换为空串）、`${VAR:-default}`、`${VAR:?error}` 与 `\${VAR}` 转义。
- **`logger` YAML 建议**：`level: "${LOG_LEVEL}"`、`logsDir: "${LOG_DIR}"` 留空即可交由 `@x3-libs/logger` 自动推导，生产环境在 `production.yaml` 设 `enableConsole: false` 即可。

## API 速查

- **`BaseConfigService`**：无参构造即加载并深度冻结；暴露只读 `env`、`app`、`logger`、`redis`、`redisReplica`、`postgres`、`kafka`、`meta`（`{ env, loadedFiles }`）与 `toRedacted(extraKeys?)`。
- **常量与错误**：`DEFAULT_BASE_CONFIG`、`ConfigLoadError`、`ConfigValidationError`、`redactConfig`、`DEFAULT_REDACT_KEYS`、`REDACTED_VALUE`。
- **纯 TS 类型**：`BaseConfig`、`BaseAppConfig`、`BaseRedisConfig`、`FullKafkaConfig`、`LoggerConfig`、`PostgresConfig`、`KafkaProducerConfig`、`KafkaConsumerConfig`、`ConfigMeta`、`DeepReadonly`。
