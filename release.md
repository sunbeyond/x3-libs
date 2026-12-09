# 发版与 CI/CD 部署流程

## 一、自动发版流程

仓库已内置两条工作流：
- [.github/workflows/ci.yml](.github/workflows/ci.yml)：监听 `main` 与 PR，在 Node 22 与 Node 26 下运行 `typecheck`、`build`、`test` 与产物纯 ESM 冒烟测试。
- [.github/workflows/release.yml](.github/workflows/release.yml)：监听 `main` 分支推送，自动创建版本 PR 或执行 npm 发布。

### 标准发版 4 步曲

1. **开发并提交变更说明**：
   在功能开发分支完成代码与测试后，在仓库根目录运行：
   ```bash
   pnpm changeset
   ```
   按交互提示选择受影响的包（如 `@x3-libs/logger`）、版本递增类型（`patch` / `minor` / `major`）并填写变更摘要，提交生成的 `.changeset/*.md` 文件。

2. **合并代码到 `main`**：
   提 PR 并等待 `CI`（Node 22 & 26）检查全绿后合入 `main`。

3. **审核自动生成的发版 PR**：
   合入 `main` 后，`Release` 工作流会自动创建一个标题为 `chore(release): version packages` 的 PR，其中包含更新后的 `package.json` 版本号与 `CHANGELOG.md`。

4. **合并发版 PR 触发自动发布**：
   确认版本号与 `CHANGELOG.md` 无误后合并该 PR，`Release` 工作流将自动执行 `pnpm release`（即 `pnpm build && changeset publish`）并将新版本推送到 npmjs。

---

## 二、本地紧急发版兜底

当 CI 异常或需要紧急本地发版时，按以下顺序执行：

```bash
# 1. 登录官方 npmjs（注意：根目录 .npmrc 已锁定 registry.npmjs.org）
npm login --registry=https://registry.npmjs.org/

# 2. 确认待发布的 changeset 已消费并更新版本号（若尚未 version）
pnpm version-packages

# 3. 执行全量校验与构建
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build

# 4. 发布到 npmjs（publishConfig.access 已声明为 public）
pnpm changeset publish

# 5. 将版本号与 tag 推回远端
git push --follow-tags
```

---

## 三、常见问题排查

- **`Resource not accessible by integration`（创建发版 PR 失败）**：检查仓库 **Settings -> Actions -> General -> Workflow permissions** 是否已勾选 `Allow GitHub Actions to create and approve pull requests`。
- **`403 Forbidden` 或 `EOTP`（发布 npm 失败）**：确认 `NPM_TOKEN` 具备 `@x3-libs` 作用域的 `Read and write` 权限且支持非交互式 CI 发布（未受个人 2FA 拦截）。
- **本地镜像源干扰**：仓库根目录 [.npmrc](.npmrc) 已强制锁定 `registry=https://registry.npmjs.org/`，请勿将其替换为第三方镜像源以免写入错误的 `pnpm-lock.yaml` tarball 地址。
