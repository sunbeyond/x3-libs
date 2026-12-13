# x3-libs

面向 `x3` 体系微服务的纯 ESM TypeScript 基础库 Monorepo（`pnpm workspace` + `tsup` + `Changesets`）。

- **运行要求**：Node.js `>= 22.12.0`、纯 ESM（`NodeNext`）
- **工程与文档规范**：[SPEC.md](./SPEC.md)
- **发版与 CI/CD 说明**：[release.md](./release.md)

## 包列表

| 包名 | 定位 | 文档 |
| :--- | :--- | :--- |
| `@x3-libs/biome-config` | 统一格式与 Lint 规则的 Biome v2 共享配置 | [packages/biome-config/README.md](./packages/biome-config/README.md) |
| `@x3-libs/utils` | 零依赖共享基础工具（`path` / `object` / `security`） | [packages/utils/README.md](./packages/utils/README.md) |
| `@x3-libs/config-loader` | 单一入口 5 层 YAML 配置服务（自带缺省、插值、脱敏） | [packages/config-loader/README.md](./packages/config-loader/README.md) |
| `@x3-libs/logger` | 零顶层副作用、按级别严格分文件的 Winston + NestJS 日志库 | [packages/logger/README.md](./packages/logger/README.md) |
| `@x3-libs/launcher` | 统一微服务启动入口与 LIFO 优雅停机编排器 | [packages/launcher/README.md](./packages/launcher/README.md) |

## 常用脚本

```bash
pnpm install        # 安装全部工作区依赖
pnpm build          # 按拓扑顺序构建全部包产物（ESM + .d.ts）
pnpm check          # 运行 Biome 格式与 Lint 检查（pnpm check:fix 自动修复）
pnpm typecheck      # 全量类型检查（需先完成 build）
pnpm test           # 全量单元测试
pnpm clean          # 清理构建产物
```
