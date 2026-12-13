# 发版与 CI/CD 流程

## 自动发版流程

- [.github/workflows/ci.yml](.github/workflows/ci.yml)：监听 `main` 与 PR，在 Node 22 / 26 下执行 `build`、`check`、`typecheck`、`test` 与产物纯 ESM 冒烟测试。
- [.github/workflows/release.yml](.github/workflows/release.yml)：监听 `main` 推送，自动维护发版 PR 并执行 npm 发布。

1. 功能开发完成后生成变更记录：`pnpm changeset`（选择受影响的包、版本类型并填写摘要）。
2. 提交 PR 并确保 `CI` 全绿后合入 `main`。
3. `Release` 工作流会自动生成 `chore(release): version packages` PR。
4. 确认版本号与 `CHANGELOG.md` 无误后合并该 PR，工作流自动执行 `pnpm release` 发布至 npmjs。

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

- **创建发版 PR 失败**：检查仓库 `Settings -> Actions -> General -> Workflow permissions` 是否勾选 `Allow GitHub Actions to create and approve pull requests`。
- **镜像源冲突**：根目录 [.npmrc](.npmrc) 已锁定 `registry=https://registry.npmjs.org/`，请勿替换为第三方镜像源。
