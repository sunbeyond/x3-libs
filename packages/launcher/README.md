# @x3-libs/launcher

面向 `x3` 体系微服务的统一启动入口与进程生命周期编排器（串行初始化、全局异常兜底、LIFO 逆序优雅停机）。

## 安装

```bash
pnpm add @x3-libs/launcher
```

## 快速上手

### 1. 纯 Node.js 服务（直传 `config`）

传入 `@x3-libs/config-loader` 的 `config` 实例即可自动匹配 `config.app`、`config.env` 与 `config.logger` 并管理日志刷盘：

```ts
import { launchApp } from '@x3-libs/launcher'
import { config } from './config.js'

await launchApp({
	config,
	onError: async (err, ctx) => {
		ctx.logger.error(`${ctx.prefix}:alert ${err.message}`)
	},
	initModules: [
		async () => {
			const producer = await createKafkaProducer(config.kafka.producer)
			return () => producer.disconnect()
		},
		async (ctx) => {
			const consumer = await createKafkaConsumer(config.kafka.consumer)
			await consumer.start()
			ctx.logger.info(`${ctx.prefix}:consumer running`)
			return () => consumer.stop()
		},
	],
})
```

### 2. NestJS 微服务（复用容器内 `AppLogger`）

```ts
await launchApp({
	config,
	logger: 'console',
	initModules: [
		async (ctx) => {
			const app = await NestFactory.createApplicationContext(AppModule, { bufferLogs: true })
			const nestLogger = app.get(AppLogger)
			app.useLogger(nestLogger)
			ctx.setLogger(nestLogger)
			ctx.registerShutdownHook(() => app.close())
		},
	],
})
```

## 规则与配置

- **禁止重复监听信号**：使用 `launchApp` 时请勿在 NestJS 中再调用 `app.enableShutdownHooks()`，统一通过 `ctx.registerShutdownHook(() => app.close())` 按 LIFO 逆序关闭。
- **版本号推导优先级**：`app.version` > `APP_VERSION` > `npm_package_version` > `cwd/package.json`。

| 配置项 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `config` / `app` | 二选一必填 | 传 `config` 时自动提取 `app`、`env` 与 `logger`；显式 `app` / `loggerOptions` 优先 |
| `initModules` | 必填 | 串行初始化函数列表；返回函数自动注册为停机清理钩子 |
| `logger` / `loggerOptions` | 自动创建 `@x3-libs/logger/base` | 支持 `'console'`、`LoggerHandle`、NestJS `AppLogger` 或自定义 `LauncherLogger` |
| `onShutdown` / `onError` | - | 额外停机钩子（最早压栈） / 致命异常告警回调 |
| `enableGracefulShutdown` / `shutdownTimeoutMs` | `true` / `10_000` | 是否监听 `SIGINT`/`SIGTERM` 及停机超时强退毫秒数 |

## API 速查

- **函数与类**：`launchApp`、`AppLauncher`、`adaptToLauncherLogger`、`resolveAppVersion`、`resolveAppInfo`、`getLoggerPrefix`
- **类型**：`LauncherOptions`、`LauncherConfigLike`、`AppInfo`、`ResolvedAppInfo`、`LaunchContext`、`InitModuleFn`、`CleanupFn`、`ErrorHookFn`、`LauncherLogger`
