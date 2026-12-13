# @x3-libs/utils

面向 `x3-libs` 生态及微服务的纯 ESM 共享基础工具包。

---

## 分类与子路径

- `/path`：工作空间根目录探测（`findWorkspaceRoot`）、服务目录探测与解析（`detectGroupAndName`、`detectServiceDir`、`resolveServiceDir`、`parseServiceDir`）、环境名解析（`resolveEnvName`）、包名去 scope（`stripPackageScope`）及基础路径检查。
- `/object`：纯对象判定（`isPlainObject`）、深拷贝（`deepClone`）、防原型污染递归深合并（`deepMerge`，数组整体覆盖）、深度冻结（`deepFreeze`）与 `DeepReadonly<T>` 类型。
- `/security`：敏感字段与 URL 内嵌凭证脱敏（`redactConfig`、`DEFAULT_REDACT_KEYS`、`REDACTED_VALUE`）。

## 安装

```bash
pnpm add @x3-libs/utils
```
