# @x3-libs/biome-config

面向 `x3` 体系后端微服务与 TypeScript 基础库的 **Biome v2** 共享配置包。一处调整、全仓同步。

## 安装

```bash
pnpm add -D --save-exact @biomejs/biome @x3-libs/biome-config
```

## 使用方式

### 1. NestJS 后端微服务（推荐）

在服务根目录创建 `biome.json`：

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "extends": ["@x3-libs/biome-config/nestjs"]
}
```

`@x3-libs/biome-config/nestjs` 在继承基础规则的同时，专门针对 NestJS 依赖注入做了兼容性适配：
- 开启 `javascript.parser.unsafeParameterDecoratorsEnabled: true`，正常解析构造函数参数装饰器（如 `@Inject()`、`@Optional()`）。
- 关闭 `style.useImportType`（`"off"`），防止将运行时反射依赖的类导入转为 `import type` 导致 `Nest can't resolve dependencies` 报错。

### 2. 纯 TypeScript 基础库 / 脚本

在包根目录创建 `biome.json`：

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "extends": ["@x3-libs/biome-config/base"]
}
```

`@x3-libs/biome-config/base`（同时也是 `@x3-libs/biome-config` 默认入口）开启严格 `style.useImportType: "error"`。

---

## 内置风格与规则摘要

| 维度 | 配置 |
| :--- | :--- |
| 缩进 / 行宽 / 换行 | `tab` 缩进、行宽 `120`、`lf`（JSON 保持 2 空格缩进，兼容 `pnpm` 与 `changesets`） |
| JS / TS 风格 | 单引号 `'...'`、省略不必要分号（`asNeeded`）、尾逗号 `all` |
| 导入排序 | 开启 `assist.actions.source.organizeImports: "on"` |
| Linter 核心规则 | `preset: "recommended"`、`noExplicitAny: "error"`、`noUnusedImports: "error"`、`noUnusedVariables: "error"`、`noConsole: "warn"`（`nestjs` 预设自动关闭 `noStaticOnlyClass`） |
| 测试文件豁免 | `test/**`、`**/*.test.ts`、`**/*.spec.ts`、`**/__tests__/**` 自动关闭 `noConsole` 告警 |
| VCS 忽略 | 启用 Git `.gitignore` 忽略规则，并默认跳过 `dist`、`node_modules`、`coverage` |

> 若在无 `.gitignore` 的最小构建容器内执行 `biome check`，可在本地 `biome.json` 中覆盖 `"vcs": { "useIgnoreFile": false }`。

---

## 推荐项目脚本与 IDE 集成

在业务项目的 `package.json` 中添加：

```json
{
  "scripts": {
    "lint": "biome lint .",
    "format": "biome format --write .",
    "check": "biome check .",
    "check:fix": "biome check --write ."
  }
}
```

VS Code / Cursor 建议安装官方 **Biome** 扩展（`biomejs.biome`），并在 `.vscode/settings.json` 中设置默认格式化器：

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  }
  "[json]": {
    "editor.defaultFormatter": "biomejs.biome"
  }
}
```
