# @x3-libs/logger

面向 `x3` 体系微服务的纯 ESM 高性能 Winston + NestJS 日志库（严格单级别分文件、CJK 表格对齐、停机刷盘；对 `@nestjs/common` 可选依赖，对 `@x3-libs/config-loader` 零依赖）。

## 安装

```bash
pnpm add @x3-libs/logger
```

## 快速上手

### 1. NestJS（同步接入 `@x3-libs/config-loader`）

```ts
@Module({
	imports: [
		LoggerModule.forRoot({
			...config.logger,
			appName: config.logger.appName ?? config.app.name,
			level: config.logger.level ?? (config.app.debug ? 'debug' : undefined),
		}),
	],
})
export class AppModule {}
```

`main.ts` 中通过 `NestFactory.create(AppModule, { bufferLogs: true })` 与 `app.useLogger(app.get(AppLogger))` 接管日志；独立运行 NestJS 需开启 `app.enableShutdownHooks()` 触发停机刷盘。

### 2. 纯 Node.js

```ts
import { createLogger } from '@x3-libs/logger'

const log = createLogger({ appName: 'batch-job', level: 'info' })
log.logger.info('任务开始', { context: 'BatchJob' })
log.table({ 批次: '20261213-01', 日志目录: log.logsDir ?? 'console-only' }, { title: '启动信息' })
await log.close()
```

## 规则与配置

- **级别分文件**：基于 `Symbol.for('level')` 严格分流且不含 ANSI 码：`info` / `warn` / `error`（`fatal()` 同 channel）；`debug` 需 `enableDebugFile: true` 才落盘；`verbose` 仅 Console。
- **目录优先级**：`logsDir` > `env.LOG_DIR` > `<rootDir>/logs/<group>/<appName>`（支持 `SERVICE_DIR`、`SERVICE_NAME` 与路径探测）。

| 配置项 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `level` | `LOG_LEVEL \|\| 'info'` | 最低输出级别（`error \| warn \| info \| http \| verbose \| debug \| silly`） |
| `enableConsole` | `NODE_ENV !== 'production'` | 是否输出带颜色控制台日志 |
| `enableFile` / `enableDebugFile` | `true` / `false` | 按天轮转写盘 / 额外写 `%DATE%-debug.log` |
| `fileOptions` | `info 16m/14d` · `warn 32m/30d` · `error 64m/30d` · `debug 16m/7d` | 分级别轮转大小与保留天数 |
| `shutdownTimeoutMs` / `isGlobal` | `3000` / `true` | 停机刷盘超时 / NestJS 全局模块 |

## API 速查

- **`@x3-libs/logger` / `./base`**（零 NestJS 依赖）：`createLogger`、`closeLogger`、`resolveLogsDir`、`formatTableLines`、`logTable`、`LoggerOptions`、`LoggerHandle`
- **`./nestjs`**：`LoggerModule`（`forRoot` / `forRootAsync`）、`AppLogger`、`LOGGER_OPTIONS`、`LOGGER_HANDLE`
