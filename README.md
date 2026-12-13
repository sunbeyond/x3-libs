# x3-libs

面向 `x3` 体系微服务的纯 ESM TypeScript 基础库 Monorepo（Node.js `>= 22.12.0` · `pnpm workspace` · `tsup` · `Changesets`）。

- 工程与文档规范：[SPEC.md](./SPEC.md) · 发版与 CI/CD：[release.md](./release.md)

## 包列表

| 包名 | 定位 | 文档 |
| :--- | :--- | :--- |
| `@x3-libs/biome-config` | Biome v2 共享格式与 Lint 配置 | [README](./packages/biome-config/README.md) |
| `@x3-libs/utils` | 零依赖共享基础工具（`path` / `object` / `security`） | [README](./packages/utils/README.md) |
| `@x3-libs/config-loader` | 单一入口 5 层 YAML 配置服务 | [README](./packages/config-loader/README.md) |
| `@x3-libs/logger` | 按级别严格分文件的 Winston + NestJS 日志库 | [README](./packages/logger/README.md) |
| `@x3-libs/launcher` | 微服务启动入口与 LIFO 优雅停机编排器 | [README](./packages/launcher/README.md) |

## 常用脚本

```bash
pnpm install        # 安装依赖
pnpm build          # 拓扑构建全仓产物（ESM + .d.ts）
pnpm check          # Biome 格式与 Lint 检查（pnpm check:fix 自动修复）
pnpm typecheck      # 全量类型检查（需先 build）
pnpm test           # 全量单元测试
pnpm clean          # 清理 dist
```
