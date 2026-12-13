# x3-libs 工程与文档规范

## 一、工程与架构规范

- **模块与运行时**：全仓包必须声明 `"type": "module"`、`"sideEffects": false`、`engines.node >= 22.12.0`，继承根目录 `tsconfig.base.json`（`NodeNext`、`strict`、`noUncheckedIndexedAccess`），源码相对导入带 `.js` 后缀，禁止 `any`，全仓统一使用 `@x3-libs/biome-config`。
- **依赖分层**（严禁循环或反向依赖）：
  - 基础层：`@x3-libs/biome-config`、`@x3-libs/utils`（零外部运行时依赖）
  - 核心层：`@x3-libs/logger`、`@x3-libs/config-loader`
  - 编排层：`@x3-libs/launcher`（依赖 `@x3-libs/logger`，对 `@x3-libs/config-loader` 结构化类型解耦）
- **公共 API 原则**：零顶层副作用；单一明确推荐入口；公共 `.d.ts` 不泄漏内部校验实现细节（如 `config-loader` 不暴露 `zod` 类型）。
- **构建与验证顺序**：统一使用 `tsup`（ESM + `.d.ts` + sourcemap）、`vitest` 与 `changesets`，校验必须按 **`build → check → typecheck → test`** 顺序执行。

## 二、Markdown 文档规范

- **包 `README.md` 控制在 30～60 行**，按「定位 → 安装 → 快速上手 → 规则与配置 → API 速查（可直接合并进导出表）」组织；不堆砌徽章，不在表格、列表与示例间重复列举同一信息。
- **跨包示例**：统一使用 `x3-libs` 体系，避免跨包重复贴大段回调样板；所有代码块须语法完整有效。
- **单一归属**：已在 `SPEC.md`、`release.md` 或对应包 README 说明的细则，其他文档直接链接引用而不重复展开。
