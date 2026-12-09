# x3-libs

面向 `x3` 体系微服务的纯 ESM TypeScript Monorepo 基础库仓库（基于 `pnpm workspace`、`tsup` 与 `Changesets`）。

## 环境要求

- **Node.js**: `>= 22.12.0`（CI 覆盖 Node 22 / Node 26 验证）
- **包管理器**: `pnpm` `10+`
- **模块规范**: 纯 ESM（`"type": "module"`，`NodeNext`）

## 目录结构

```text
x3-libs/
├── .changeset/              # Changesets 版本与发版配置
├── .github/workflows/       # CI 验证与自动发版工作流
├── packages/
│   ├── biome-config/        # @x3-libs/biome-config 共享 Biome v2 风格与 Lint 配置
│   └── logger/              # @x3-libs/logger 日志核心库
├── biome.json               # 仓库根 Biome 配置（继承 @x3-libs/biome-config/nestjs）
├── package.json             # 根工作区脚本与公共 devDependencies
├── pnpm-workspace.yaml      # pnpm 工作区声明
├── tsconfig.base.json       # 公共 TypeScript 严格配置
└── release.md               # npmjs 发版与 CI/CD 运维指南
```

## 包列表

| 包名 | 说明 | 文档 |
| :--- | :--- | :--- |
| `@x3-libs/biome-config` | 统一全体系格式与 Lint 规范的 Biome v2 共享配置包（含 `base` 与 `nestjs` 预设） | [packages/biome-config/README.md](./packages/biome-config/README.md) |
| `@x3-libs/logger` | 零顶层副作用、严格级别分文件、纯 ESM 高性能 Winston + NestJS 日志库 | [packages/logger/README.md](./packages/logger/README.md) |

## 常用脚本

```bash
# 安装全部工作区依赖
pnpm install

# 代码风格与 Lint 检查 / 自动修复
pnpm check
pnpm check:fix
pnpm lint
pnpm format

# 全量类型检查
pnpm typecheck

# 全量构建产物（ESM + .d.ts）
pnpm build

# 运行全量单元测试
pnpm test

# 清理构建产物
pnpm clean
```

## 发版与部署

日常迭代使用 Changesets 管理版本并由 GitHub Actions 自动发布至 npmjs，详细步骤与权限配置请参阅 [release.md](./release.md)。
