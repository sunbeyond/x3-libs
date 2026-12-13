# @x3-libs/biome-config

面向 `x3` 体系微服务的 **Biome v2** 共享格式化与 Lint 配置包。

## 安装

```bash
pnpm add -D --save-exact @biomejs/biome @x3-libs/biome-config
```

## 快速上手

在项目根目录创建 `biome.json`（纯 TS 库改用 `@x3-libs/biome-config/base`），随后执行 `pnpm biome check .` 或 `pnpm biome check --write .`：

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "extends": ["@x3-libs/biome-config/nestjs"]
}
```

## 规则与预设

| 维度 / 预设 | 说明 |
| :--- | :--- |
| 排版与风格 | `tab` 缩进、行宽 `120`、`lf`（JSON 2 空格）、单引号、省略不必要分号、尾逗号 `all` |
| 核心 Lint | `recommended`、`noExplicitAny: "error"`、`noUnusedImports`、`noUnusedVariables`、`noConsole: "warn"`（`test/**` 豁免） |
| `base`（默认导出） | 开启严格 `style.useImportType: "error"`，适合纯 TypeScript 基础库与脚本 |
| `nestjs` | 开启 `unsafeParameterDecoratorsEnabled: true`，关闭 `useImportType` 与 `noStaticOnlyClass` 以兼容 DI |
| IDE 集成 | 安装 `biomejs.biome` 插件并将默认格式化器设为 `biomejs.biome`、保存时启用 `source.fixAll.biome` |
