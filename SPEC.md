# x3-libs 工程与文档规范

本文件约束 `x3-libs` 仓库所有包的工程结构、依赖分层、公共 API 边界与 Markdown 文档风格。

---

## 一、工程与架构规范

### 1. 模块与运行时约束
- **纯 ESM**：所有包必须声明 `"type": "module"`、`"sideEffects": false`、`engines.node >= 22.12.0`。
- **TypeScript 严格模式**：统一继承根目录 `tsconfig.base.json`（`NodeNext`、`strict`、`noUncheckedIndexedAccess`），源码相对导入必须显式带 `.js` 后缀，禁止使用 `any`。
- **Biome 代码规范**：全仓使用 `@x3-libs/biome-config`（Tab 缩进、单引号、省略不必要分号、行宽 120）。

### 2. 依赖分层（严禁循环或反向依赖）
- **基础层**：`@x3-libs/biome-config`、`@x3-libs/utils`（零外部运行时依赖）。
- **核心能力层**：`@x3-libs/logger`、`@x3-libs/config-loader`（仅依赖同层/基础层及各自必要驱动）。
- **编排层**：`@x3-libs/launcher`（依赖 `@x3-libs/logger`，对 `@x3-libs/config-loader` 通过结构化类型解耦）。

### 3. 公共 API 原则
- **零顶层副作用**：`import` 阶段禁止自动创建目录、连接外部服务或初始化全局缓存。
- **单一明确入口**：优先提供唯一推荐用法，避免同时暴露多种等价写法造成心智负担。
- **类型隔离**：公共 `.d.ts` 产物不应泄漏内部校验/驱动实现细节（例如 `config-loader` 仅导出纯 TS 接口，不向外暴露 `zod` 类型）。

### 4. 构建与验证顺序
- 统一使用 `tsup`（ESM + `.d.ts` + sourcemap）与 `vitest`；发版使用 `changesets`。
- 因为上层包依赖下层包的 `dist/*.d.ts`，本地与 CI 必须保持 **`build → check → typecheck → test`** 顺序。

---

## 二、Markdown 文档规范

### 1. 包 `README.md` 统一结构（建议 50～100 行）
1. `# @x3-libs/<name>` + 一句话核心定位（不堆砌外部徽章）
2. `## 安装`（仅保留最简 `pnpm add` 命令）
3. `## 快速上手`（仅保留 1～2 个最核心的标准用法，不重复贴大段样板代码）
4. `## 规则与配置`（用紧凑表格或列表说明优先级、环境变量、默认行为与关键注意事项）
5. `## API 速查`（紧凑列出导出函数、类与核心类型）

### 2. 内容与示例要求
- 跨包联动示例必须使用 `x3-libs` 自身体系（`@x3-libs/config-loader`、`@x3-libs/logger`、`@x3-libs/launcher`），禁止混入已废弃用法。
- 所有 JSON、YAML、TypeScript 代码片段必须保持完整且语法合法。
- 避免重复解释已在根 `README.md` 或 `SPEC.md` 统一说明的公共工程约束。
