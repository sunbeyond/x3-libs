# @x3-libs/config-loader

面向 `x3` 体系微服务的**单一入口、集中式配置服务**。

---

## 核心设计原则

1. **单一真理来源（Single Source of Truth）**
2. **自带缺省、业务侧零 `?`**：内置 `DEFAULT_BASE_CONFIG` 兜底（指向安全的 `localhost` 与空密码 `''`）。

---

## 安装

```bash
pnpm add @x3-libs/config-loader
```

---

## 标准用法（唯一推荐路径）

### 1. 在微服务 `src/config.ts` 中定义 `ConfigService`

基础设施参数开箱即用，服务专属配置（如定时任务、窗口阈值或网关自身的对外端口）直接作为属性或 getter 写在同一类中：

```ts
import { BaseConfigService } from '@x3-libs/config-loader'

class ConfigService extends BaseConfigService {
	readonly flowKey = 'taker'

	get window() {
		return {
			WINDOW_PRESETS_SEC: [5, 15, 30, 60, 180, 300, 900, 1800, 3600] as const,
		}
	}

	get scheduleTaskRefresh() {
		return {
			prepareTradeWindowToKafka: 200,
			preparePairsSnapshotToKafka: '10 */4 * * *',
		}
	}

	// 服务特有参数也可按当前环境区分
	get gateway() {
		return {
			wsPort: this.env === 'production' ? 8080 : 8081,
		}
	}
}

export const config = new ConfigService()
```

### 2. 业务模块直接传入与解构（零 `?`）

```ts
// kafka.ts
import { config } from './config.js'

export const producer = new KafkaBatchProducer(config.kafka.producer)

export const startProducer = async () => {
	const {
		app: { debug },
		scheduleTaskRefresh,
	} = config

	await producer.connect()
	// ...
}
```

### 3. 直接对接 `@x3-libs/launcher` 与 `@x3-libs/logger`

无需手写任何桥接代码，`launchApp` 直接接收 `config`，自动识别 `config.app`、`config.env` 与 `config.logger`：

```ts
// main.ts
import { launchApp } from '@x3-libs/launcher'
import { config } from './config.js'

await launchApp({
	config,
	initModules: [
		async (ctx) => {
			ctx.logger.info(`Loaded config files: ${config.meta.loadedFiles.join(', ')}`)
		},
	],
})
```

### 4. NestJS 依赖注入

```ts
import { Module } from '@nestjs/common'
import { BaseConfigService } from '@x3-libs/config-loader'
import { LoggerModule } from '@x3-libs/logger/nestjs'

export class AppConfigService extends BaseConfigService {}

@Module({
	imports: [
		LoggerModule.forRootAsync({
			inject: [AppConfigService],
			useFactory: (cfg: AppConfigService) => ({
				...cfg.logger,
				appName: cfg.logger.appName ?? cfg.app.name,
				level: cfg.logger.level ?? (cfg.app.debug ? 'debug' : 'info'),
			}),
		}),
	],
	providers: [AppConfigService],
	exports: [AppConfigService],
})
export class AppModule {}
```

---

## 5 层合并顺序与目录探测

按以下 5 层顺序深度合并，后者覆盖前者（纯对象递归合并，**数组整体覆盖**；已移除 `default.yaml`，减少层级心智负担）：

1. `DEFAULT_BASE_CONFIG`（内置 Layer 0 代码缺省）
2. `<workspace>/config/<env>.{yaml,yml}`（全局环境配置）
3. `<workspace>/config/local.{yaml,yml}`（全局本地覆盖，便于多微服务共用本地中间件）
4. `<service>/config/<env>.{yaml,yml}`（服务环境配置）
5. `<service>/config/local.{yaml,yml}`（服务本地覆盖）

### 环境名与路径解析规则

- **环境名 `env`**：`process.env.APP_ENV` > `process.env.NODE_ENV` > `'development'`（支持任意非空环境名，如 `staging`、`uat`）。
- **工作空间根 `workspaceRoot`**：从 `process.cwd()` 向上查找 `pnpm-workspace.yaml`，未找到则回退到 `process.cwd()`。
- **服务目录 `serviceDir`**：自动探测 `process.cwd()` 中的 `apps | services | libs | packages/<name>`（最后命中为准），未命中则回退读取 `process.env.SERVICE_DIR`。当 `serviceDir === workspaceRoot` 时自动去重。
- 同一目录下若同时存在同名 `.yaml` 和 `.yml` 文件，将抛出 `ConfigLoadError('CONFLICTING_CONFIG_FILES')`。

---

## 环境变量插值语法

- `${VAR}`：整值占位符且变量未定义时解析为 `undefined`（自动沿用上层默认值或触发 Zod 校验提示）；嵌入模板内未定义时替换为空串 `""`。
- `${VAR:-default}`：变量未定义或为空串 `""` 时回退为 `default`（支持 `${VAR:-}` 回退为空串）。
- `${VAR:?message}`：变量未定义或为空串时立即抛出 `ConfigLoadError('ENV_VAR_REQUIRED')`。
- `\${VAR}`：转义为字面量 `${VAR}`。

> 本包不隐式读取 `.env` 文件；本地开发推荐直接使用 Node.js `>=22` 原生 `--env-file=.env` 参数或运行时环境变量注入。

---

## `logger` YAML 推荐写法

`config.logger` 与 `@x3-libs/logger` 的 `LoggerOptions` 1:1 对齐；未显式写出的字段交由 `@x3-libs/logger` 与 `@x3-libs/launcher` 自动推导：

```yaml
# config/development.yaml
app:
  project: x3
  name: order-worker
  port: 3000
  debug: false

logger:
  level: "${LOG_LEVEL}"       # 未设置时不遮挡 app.debug 与 LOG_LEVEL 环境变量兜底
  logsDir: "${LOG_DIR}"       # 未设置时由 @x3-libs/logger 自动拼接为 <workspace>/logs/<group>/<appName>
  enableFile: true
  enableDebugFile: false
  zippedArchive: false
  fileOptions:
    info:
      maxSize: 16m
      maxFiles: 14d
    warn:
      maxSize: 32m
      maxFiles: 30d
    error:
      maxSize: 64m
      maxFiles: 30d
```

```yaml
# config/production.yaml
logger:
  enableConsole: false
  zippedArchive: true
  fileOptions:
    error:
      maxSize: 128m
      maxFiles: 60d
```

---

## 导出参考

- **`BaseConfigService`**：唯一核心配置服务基类（无参构造即加载并深度冻结）：
  - `env`、`app`、`logger`、`redis`、`redisReplica`、`postgres`、`kafka`、`meta`（`{ env, loadedFiles }`）
  - `toRedacted(extraKeys?)`：返回密码、Token、URL 内嵌凭证脱敏后的快照
- **`DEFAULT_BASE_CONFIG`**：内置 Layer 0 默认值（只读冻结）
- **错误与脱敏工具**：`ConfigLoadError`、`ConfigValidationError`、`redactConfig`、`DEFAULT_REDACT_KEYS`、`REDACTED_VALUE`
