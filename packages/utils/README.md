# @x3-libs/utils

面向 `x3-libs` 生态及微服务的纯 ESM 共享基础工具库，零外部运行时依赖。

## 安装

```bash
pnpm add @x3-libs/utils
```

## 快速上手

推荐按职责子路径按需导入（也可从主入口 `@x3-libs/utils` 统一导入）：

```ts
import { deepFreeze, deepMerge, safeSerialize } from '@x3-libs/utils/object'
import { findWorkspaceRoot, resolveEnvName, resolveServiceDir } from '@x3-libs/utils/path'
import { redactConfig } from '@x3-libs/utils/security'

const workspaceRoot = findWorkspaceRoot()
const env = resolveEnvName()
const serviceDir = resolveServiceDir(process.cwd(), workspaceRoot)
const merged = deepFreeze(deepMerge({ a: 1, tags: ['x'] }, { tags: ['y'] }))
const safeSnapshot = redactConfig({ password: 'secret', detail: safeSerialize(new Error('fail')) })
```

## 规则与配置

| 子路径 | 职责 | 关键行为 |
| :--- | :--- | :--- |
| `./path` | 路径与环境探测 | `resolveEnvName` 按 `APP_ENV > NODE_ENV > 'development'` 解析；`resolveServiceDir` 自动匹配 `apps\|services\|libs\|packages` 或回退 `SERVICE_DIR` |
| `./object` | 对象合并、不可变与安全序列化 | `deepMerge` 递归合并纯对象、**数组直接覆盖**并拦截 `__proto__`/`constructor`/`prototype`；`safeSerialize` 兼容循环引用、`BigInt`、`Error`、`Symbol` |
| `./security` | 敏感信息脱敏 | `redactConfig` 对常见密码/密钥字段及 URL 内嵌凭证统一脱敏为 `[REDACTED]` |

## API 速查

- **`./path`**：`KNOWN_SERVICE_GROUPS`、`nonEmpty`、`pathExists`、`stripPackageScope`、`findWorkspaceRoot`、`parseServiceDir`、`detectGroupAndName`、`detectServiceDir`、`resolveServiceDir`、`resolveEnvName`、`ResolvedServiceIdentity`
- **`./object`**：`isPlainObject`、`deepClone`、`deepMerge`、`deepFreeze`、`safeSerialize`、`DeepReadonly<T>`
- **`./security`**：`DEFAULT_REDACT_KEYS`、`REDACTED_VALUE`、`redactConfig`
