# 发版与 CI/CD 流程

## 自动发版流程（直推 `main` + npm OIDC）

仓库包含两条工作流（无 Release PR 中间环节）：
- [.github/workflows/ci.yml](.github/workflows/ci.yml)：监听 `main` 与 PR，在 Node 22 / 26 下执行 `build`、`check`、`typecheck`、`test` 与产物纯 ESM 冒烟测试。
- [.github/workflows/release.yml](.github/workflows/release.yml)：监听 `main` 推送或手动 `workflow_dispatch` 触发，自动消费变更集并发布至 npmjs。

1. 功能开发完成后运行 `pnpm changeset` 记录待发布包与版本类型（`patch` / `minor` / `major`），随代码一起提交并推送至 `main`。
2. `Release` 工作流依次执行 `pnpm install --frozen-lockfile` → `pnpm build` → `pnpm check` → `pnpm typecheck` → `pnpm test`。
3. 检测到 `.changeset/*.md` 时，自动执行 `pnpm version-packages` 更新版本号与 `CHANGELOG.md`，直接提交 `chore(release): version packages [skip ci]` 并推送回 `main`。
4. 通过 npm OIDC Trusted Publishing（`id-token: write`）执行 `pnpm release` 发布至 npmjs，并自动推送版本 tag（`git push origin --tags`）。

## 本地紧急发版兜底

```bash
npm login --registry=https://registry.npmjs.org/
pnpm version-packages
pnpm install --frozen-lockfile
pnpm build
pnpm check
pnpm typecheck
pnpm test
pnpm changeset publish
git push --follow-tags
```

## 常见问题

- **新包首次发布 / OIDC Trusted Publisher**：新增包（如 `@x3-libs/utils`、`@x3-libs/config-loader`）需先在 npmjs.org 完成首次发布并配置 Trusted Publisher（绑定仓库与 `release.yml`）后，CI 无 Token OIDC 发布才能生效。
- **`main` 分支推送权限**：确认仓库 Actions 具备 `contents: write`、`id-token: write` 权限，且分支保护规则未拦截 `github-actions[bot]` 推送版本提交与 tag。
- **镜像源冲突**：根目录 [.npmrc](.npmrc) 已锁定 `registry=https://registry.npmjs.org/`，请勿替换为第三方镜像源。
