# @x3-libs/config-loader

面向 `x3` 体系微服务的单一入口 5 层 YAML 配置服务（自带缺省、零 `?` 直访、禁止运行时暗改）。

## 安装

```bash
pnpm add @x3-libs/config-loader
```

## 快速上手

在微服务 `src/config.ts` 继承无参 `BaseConfigService`，集中托管基础设施与业务专属参数：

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

业务与启动入口直接读取（零 `?` 判空）：

```ts
const producer = new KafkaBatchProducer(config.kafka.producer)
await launchApp({ config, initModules: [/* ... */] })
```

## 规则与配置

- **5 层合并顺序**（纯对象递归合并、数组整体覆盖）：`DEFAULT_BASE_CONFIG` → `<workspace>/config/<env>.{yaml,yml}` → `<workspace>/config/local.{yaml,yml}` → `<service>/config/<env>.{yaml,yml}` → `<service>/config/local.{yaml,yml}`。
- **环境与 `.env`**：`env` 取 `APP_ENV > NODE_ENV > 'development'`；同目录同基名 `.yaml`/`.yml` 冲突报错；本地 `.env` 使用 Node `>= 22` 原生 `--env-file=.env`。
- **环境变量插值**：`${VAR}`（整值未定义解析为 `undefined`，模板内为空串）、`${VAR:-default}`、`${VAR:?error}`、`\${VAR}` 转义。
- **`logger` YAML 建议**：`level: "${LOG_LEVEL}"`、`logsDir: "${LOG_DIR}"` 留空交由 `@x3-libs/logger` 自动推导，生产环境仅需在 `production.yaml` 设 `enableConsole: false`。

## API 速查

- **`BaseConfigService`**：只读 `env`、`loadedFiles`、`app`、`logger`、`redis`、`redisReplica`、`postgres`、`kafka`、`toRedacted(extraKeys?)`。
- **常量与错误**：`DEFAULT_BASE_CONFIG`、`ConfigLoadError`、`ConfigValidationError`。
- **纯 TS 类型**：`BaseConfig`、`AppConfig`、`LoggerConfig`、`RedisConfig`、`PostgresConfig`、`KafkaConfig`、`KafkaProducerConfig`、`KafkaConsumerConfig`、`DeepReadonly`。
