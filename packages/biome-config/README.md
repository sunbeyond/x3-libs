# @x3-libs/biome-config

面向 `x3` 体系微服务的 **Biome v2** 共享格式化与 Lint 配置包。

## 安装

```bash
pnpm add -D --save-exact @biomejs/biome @x3-libs/biome-config
```

## 快速上手

在项目根目录创建 `biome.json`（NestJS 项目用 `nestjs`，纯 TS 库用 `base`）：

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "extends": ["@x3-libs/biome-config/nestjs"]
}
```

在 `package.json` 添加检查脚本：

```json
{
  "scripts": {
    "check": "biome check .",
    "check:fix": "biome check --write ."
  }
}
```

## 规则与配置

| 维度 | 约定 |
| :--- | :--- |
| 排版风格 | `tab` 缩进、行宽 `120`、`lf`（JSON 2 空格缩进）、单引号、省略不必要分号、尾逗号 `all` |
| 核心 Lint | `recommended`、`noExplicitAny: "error"`、`noUnusedImports: "error"`、`noUnusedVariables: "error"`、`noConsole: "warn"` |
| `nestjs` 预设差异 | 开启 `unsafeParameterDecoratorsEnabled: true`（支持 `@Inject()`），关闭 `useImportType` 与 `noStaticOnlyClass` |
| 测试豁免 | `test/**`、`**/*.test.ts`、`**/*.spec.ts` 自动关闭 `noConsole` 告警 |
| IDE 配置 | 安装 `biomejs.biome` 插件，在 `.vscode/settings.json` 设为默认格式化器并开启 `source.fixAll.biome` |

## API 速查

- `@x3-libs/biome-config` / `@x3-libs/biome-config/base`：纯 TypeScript 基础库严格预设
- `@x3-libs/biome-config/nestjs`：适配 NestJS 装饰器与运行时依赖注入的预设
