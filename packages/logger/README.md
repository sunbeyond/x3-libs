# @x3-libs/logger

面向 `x3` 体系 NestJS 微服务与 Node.js 服务的高性能纯 ESM 日志库。基于 `winston`、`winston-daily-rotate-file` 与 `string-width` 构建，具备**零顶层副作用**、**严格单级别分文件落盘**、**CJK 宽字符表格对齐**与**优雅停机刷盘**能力。

## 特性概览

- **纯 ESM**：`"type": "module"`，要求 Node.js `>=22.12.0`。
- **零顶层副作用**：模块导入阶段不创建目录、不实例化全局 Logger。
- **严格级别分文件**：通过 `Symbol.for('level')` 精准分流，文件绝不跨级别重复记录，也不含 ANSI 转义颜色码。
  - `info` -> `%DATE%-info.log`
  - `warn` -> `%DATE%-warn.log`
  - `error` -> `%DATE%-error.log`（`fatal()` 同步路由至此通道并附加 `[FATAL]`）
  - `debug` -> 默认仅输出到 Console，开启 `enableDebugFile: true` 后写入 `%DATE%-debug.log`
  - `verbose` -> 仅输出到 Console
- **性能优先**：生产环境默认关闭 Console 输出（`enableConsole: NODE_ENV !== 'production'`），默认关闭轮转 gzip 压缩（`zippedArchive: false`），`table()` 在计算宽度前先判断 `isLevelEnabled()`。

---

## 安装

```bash
pnpm add @x3-libs/logger
```

> `@nestjs/common >= 10.0.0` 为 `peerDependencies`（若仅在非 NestJS 独立脚本中使用 `createX3Logger`，也建议保持项目内满足基础依赖或仅使用底层导出）。

---

## NestJS 标准接入（推荐）

### 1. 在 `AppModule` 中注册（同步 / 异步）

**方式 A：同步配置 `forRoot`**

```ts
import { Module } from '@nestjs/common';
import { X3LoggerModule } from '@x3-libs/logger';

@Module({
  imports: [
    X3LoggerModule.forRoot({
      appName: 'sync-worker',
      level: 'info'
    })
  ]
})
export class AppModule {}
```

**方式 B：异步注入 `ConfigService`（`forRootAsync`）**

```ts
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { X3LoggerModule, type X3LogLevel } from '@x3-libs/logger';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    X3LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        logsDir: config.get<string>('LOG_DIR'),
        appName: config.get<string>('SERVICE_NAME'),
        level: config.get<X3LogLevel>('LOG_LEVEL') ?? 'info',
        enableDebugFile: config.get<string>('ENABLE_DEBUG_FILE') === 'true'
      })
    })
  ]
})
export class AppModule {}
```

### 2. 在 `main.ts` 中接管全局日志与停机刷盘

```ts
import { NestFactory } from '@nestjs/core';
import { X3LoggerService } from '@x3-libs/logger';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true
  });

  const logger = app.get(X3LoggerService);
  app.useLogger(logger);
  // 必须开启 shutdown hooks，否则进程退出时不会触发 X3LoggerService.onApplicationShutdown() 进行刷盘
  app.enableShutdownHooks();

  await app.listen(3000);

  logger.table(
    {
      服务名称: 'sync-worker',
      监听端口: 3000,
      日志目录: logger.logsDir ?? 'console-only'
    },
    {
      title: '服务启动信息',
      context: 'Bootstrap'
    }
  );
}

void bootstrap();
```

> **重要提示**：
> - `bufferLogs: true` 确保框架启动早期（模块初始化阶段）的日志暂存并在 `app.useLogger(logger)` 后统一由 `X3LoggerService` 输出，不丢失启动日志。
> - `app.enableShutdownHooks()` 是触发 NestJS `OnApplicationShutdown` 生命周期的前提；**只有显式调用了 `app.enableShutdownHooks()`**，容器收到 `SIGTERM` / `SIGINT` 优雅退出时才会自动执行 `X3LoggerService.onApplicationShutdown()` 等待 Winston 流刷盘（默认超时 3000ms）。

---

## 独立脚本 / 非 NestJS 用法

```ts
import { createX3Logger } from '@x3-libs/logger';

const x3 = createX3Logger({
  appName: 'batch-job',
  level: 'debug',
  enableDebugFile: true
});

x3.logger.info('任务开始', { context: 'BatchJob' });
x3.table(
  [
    ['批次号', '20261209-01'],
    ['待处理记录', 1200]
  ],
  { title: '任务参数', prefix: '  ' }
);

await x3.close();
```

---

## 路径解析优先级与 Docker 环境变量

日志目录按以下优先级解析：

1. `options.logsDir`（直接指定最终目录）
2. `process.env.LOG_DIR`（推荐 Docker / K8s 挂载卷使用，直接作为最终目录）
3. 拼接路径 `path.resolve(rootDir, 'logs', group, appName)`，其中各字段独立按如下顺序降级：
   - `rootDir`：`options.rootDir` > 向上查找 `pnpm-workspace.yaml` > `process.cwd()`
   - `group`：`options.group` > `process.env.SERVICE_DIR`（如 `apps/sync`、`services/order`）> 自动探测 `cwd` 中的 `apps|services|libs|packages` > 读取 `package.json`（`group: 'app'`）> `'unknown'`
   - `appName`：`options.appName` > `process.env.SERVICE_NAME` > `process.env.SERVICE_DIR` > 自动探测 > `package.json` 的 `name`（自动去掉 `@scope/`）> `'unknown'`

### 常用环境变量

| 变量名 | 说明 | 示例 |
| :--- | :--- | :--- |
| `LOG_DIR` | 直接指定最终日志目录（优先级高于 `SERVICE_DIR` / 自动探测） | `/var/log/x3-sync` |
| `SERVICE_DIR` | 指定服务路径（拆分为 `group` 与 `appName`） | `services/sync-worker` |
| `SERVICE_NAME` | 覆盖 `appName` | `sync-worker` |
| `LOG_LEVEL` | 全局日志级别（`error` / `warn` / `info` / `http` / `verbose` / `debug` / `silly`） | `info` |
| `NODE_ENV` | 为 `production` 时默认关闭控制台输出 | `production` |

---

## 配置项参考（`X3LoggerOptions`）

| 字段 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `logsDir` | `string` | - | 显式指定日志目录（最高优先级） |
| `rootDir` | `string` | 自动探测 | 拼接路径的根目录 |
| `group` | `string` | 自动探测 | 拼接路径的分组目录名 |
| `appName` | `string` | 自动探测 | 服务名称 |
| `level` | `X3LogLevel` | `LOG_LEVEL \|\| 'info'` | 全局最低输出级别 |
| `enableConsole` | `boolean` | `NODE_ENV !== 'production'` | 是否输出到控制台（带 ANSI 颜色） |
| `enableFile` | `boolean` | `true` | 是否写入按天轮转日志文件 |
| `enableDebugFile` | `boolean` | `false` | 是否额外写入 `%DATE%-debug.log` |
| `zippedArchive` | `boolean` | `false` | 是否启用历史日志 gzip 压缩归档 |
| `datePattern` | `string` | `'YYYY-MM-DD'` | 轮转文件名日期格式 |
| `fileOptions` | `Partial<Record<X3FileLogLevel, { maxSize?: string; maxFiles?: string }>>` | 见下方默认 | 按级别覆盖单文件大小与保留天数 |
| `shutdownTimeoutMs` | `number` | `3000` | 停机刷盘等待超时时间（毫秒） |
| `isGlobal` | `boolean` | `true` | 是否注册为 NestJS 全局模块 |

默认分文件轮转参数：
- `info`: `maxSize: '16m'`, `maxFiles: '14d'`
- `warn`: `maxSize: '32m'`, `maxFiles: '30d'`
- `error`: `maxSize: '64m'`, `maxFiles: '30d'`
- `debug`: `maxSize: '16m'`, `maxFiles: '7d'`（仅 `enableDebugFile: true` 时生效）
