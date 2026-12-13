# @x3-libs/utils

面向 `x3-libs` 与微服务的零依赖纯 ESM 共享基础工具库。

## 安装

```bash
pnpm add @x3-libs/utils
```

## 快速上手

```ts
import { deepFreeze, deepMerge, safeSerialize } from '@x3-libs/utils/object'
import { findWorkspaceRoot, resolveEnvName, resolveServiceDir } from '@x3-libs/utils/path'
import { redactConfig } from '@x3-libs/utils/security'

const env = resolveEnvName()
const serviceDir = resolveServiceDir(process.cwd(), findWorkspaceRoot())
const merged = deepFreeze(deepMerge({ a: 1, tags: ['x'] }, { tags: ['y'] }))
const safe = redactConfig({ password: 'secret', err: safeSerialize(new Error('fail')) })
```

## 子路径与导出

| 子路径 | 核心行为 | 导出项 |
| :--- | :--- | :--- |
| `./path` | `env` 按 `APP_ENV > NODE_ENV > 'development'` 解析；自动识别 `apps\|services\|libs\|packages` 或回退 `SERVICE_DIR` | `KNOWN_SERVICE_GROUPS`、`nonEmpty`、`pathExists`、`stripPackageScope`、`findWorkspaceRoot`、`parseServiceDir`、`detectGroupAndName`、`detectServiceDir`、`resolveServiceDir`、`resolveEnvName`、`ResolvedServiceIdentity` |
| `./object` | `deepMerge` 递归合并纯对象、**数组直接覆盖**并防原型污染；`safeSerialize` 兼容循环引用、`BigInt`、`Error`、`Symbol` | `isPlainObject`、`deepClone`、`deepMerge`、`deepFreeze`、`safeSerialize`、`DeepReadonly<T>` |
| `./security` | 敏感键名与 URL 内嵌凭证统一替换为 `[REDACTED]` | `DEFAULT_REDACT_KEYS`、`REDACTED_VALUE`、`redactConfig` |

> 主入口 `@x3-libs/utils` 汇总重导出以上全部子路径。
