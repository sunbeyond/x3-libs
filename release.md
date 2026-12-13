# 发版与 CI/CD 流程

## 自动发版（直推 `main` + npm OIDC）

- [.github/workflows/ci.yml](.github/workflows/ci.yml)：监听 `main` 与 PR，在 Node 22 / 26 下执行 `build → check → typecheck → test` 及 ESM 冒烟测试。
- [.github/workflows/release.yml](.github/workflows/release.yml)：监听 `main` 推送或手动 `workflow_dispatch`，自动消费变更集并发布至 npmjs（无 Release PR）。

1. 开发完成后执行 `pnpm changeset` 选择变更包与版本类型，随代码推送 `main`。
2. `Release` 工作流执行 `pnpm install --frozen-lockfile` → `pnpm build` → `pnpm check` → `pnpm typecheck` → `pnpm test`。
3. 检测到 `.changeset/*.md` 时自动运行 `pnpm version-packages` 并直接推送 `chore(release): version packages [skip ci]` 至 `main`。
4. 通过 npm OIDC（`id-token: write`）执行 `pnpm release` 发布并推送 tag。

## 本地紧急发版

```bash
npm login --registry=https://registry.npmjs.org/
pnpm version-packages && pnpm install --frozen-lockfile
pnpm build && pnpm check && pnpm typecheck && pnpm test
pnpm changeset publish && git push --follow-tags
```

## 常见问题

- **新包首次 OIDC 发布**：新包需先在 npmjs.org 完成首次发布并绑定 Trusted Publisher（仓库与 `release.yml`）后，CI 无 Token 发布才能生效。
- **推送权限**：确认 Actions 拥有 `contents: write`、`id-token: write`，且分支保护未拦截 `github-actions[bot]` 推送。
- **镜像源**：根目录 [.npmrc](.npmrc) 已锁定 `https://registry.npmjs.org/`，请勿替换为第三方镜像源。
