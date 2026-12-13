# @x3-libs/logger

面向 `x3` 体系微服务的纯 ESM 高性能日志库，支持严格单级别分文件落盘、CJK 表格对齐与优雅停机刷盘（对 `@nestjs/common` 保持可选依赖，对 `@x3-libs/config-loader` 零依赖）。

## 安装

```bash
pnpm add @x3-libs/logger
```

## 快速上手

### 1. NestJS（配合 `@x3-libs/config-loader`）

```ts
import { Module } from '@nestjs/common'
import { LoggerModule } from '@x3-libs/logger/nestjs'
import { config } from './config.js'

@Module({
	imports: [
		LoggerModule.forRootAsync({
			useFactory: () => ({
				...config.logger,
				appName: config.logger.appName ?? config.app.name,
				level: config.logger.level ?? (config.app.debug ? 'debug' : 'info'),
			}),
		}),
	],
})
export class AppModule {}
```

在 `main.ts` 中绑定 `AppLogger`：`app = await NestFactory.create(AppModule, { bufferLogs: true })` → `app.useLogger(app.get(AppLogger))`；独立使用 NestJS 生命周期时需调用 `app.enableShutdownHooks()`（若由 `@x3-libs/launcher` 托管生命周期则不要重复开启）。

### 2. 纯 Node.js / 脚本

```ts
import { createLogger } from '@x3-libs/logger'

const log = createLogger({ appName: 'batch-job', level: 'info' })
log.logger.info('任务开始', { context: 'BatchJob' })
log.table({ 批次: '20261213-01', 日志目录: log.logsDir ?? 'console-only' }, { title: '启动信息' })
await log.close()
```

## 规则与配置

- **级别分文件**：通过 `Symbol.for('level')` 精准分流且不含 ANSI 码：`info` / `warn` / `error`（`fatal()` 同写此文件）；`debug` 默认仅输出 Console（开启 `enableDebugFile` 才落盘）；`verbose` 仅 Console。
- **日志目录优先级**：`options.logsDir` > `process.env.LOG_DIR` > `<rootDir>/logs/<group>/<appName>`（支持 `SERVICE_DIR`、`SERVICE_NAME` 与 `apps|services|libs|packages` 自动探测）。

| 配置项 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `level` | `LOG_LEVEL \|\| 'info'` | 最低输出级别（`error \| warn \| info \| http \| verbose \| debug \| silly`） |
| `enableConsole` | `NODE_ENV !== 'production'` | 是否输出带颜色控制台日志 |
| `enableFile` / `enableDebugFile` | `true` / `false` | 是否按天轮转写盘 / 额外写 `%DATE%-debug.log` |
| `fileOptions` | `info 16m/14d` · `warn 32m/30d` · `error 64m/30d` · `debug 16m/7d` | 分级别轮转大小与保留天数 |
| `shutdownTimeoutMs` / `isGlobal` | `3000` / `true` | 停机刷盘超时 / 是否注册为 NestJS 全局模块 |

## API 速查

- **`@x3-libs/logger` / `@x3-libs/logger/base`**（零 NestJS 依赖）：`createLogger`、`closeLogger`、`resolveLogsDir`、`formatTableLines`、`logTable`、`LoggerOptions`、`LoggerHandle`
- **`@x3-libs/logger/nestjs`**：`LoggerModule`（`forRoot` / `forRootAsync`）、`AppLogger`、`LOGGER_OPTIONS`、`LOGGER_HANDLE`
