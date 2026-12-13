import fs from 'node:fs'
import path from 'node:path'

export const KNOWN_SERVICE_GROUPS = ['apps', 'services', 'libs', 'packages'] as const

const KNOWN_GROUP_SET: ReadonlySet<string> = new Set<string>(KNOWN_SERVICE_GROUPS)

export interface ResolvedServiceIdentity {
	readonly group: string
	readonly name: string
}

/**
 * Returns a trimmed non-empty string or `undefined`.
 */
export function nonEmpty(value: string | undefined): string | undefined {
	if (typeof value !== 'string') {
		return undefined
	}
	const trimmed = value.trim()
	return trimmed.length > 0 ? trimmed : undefined
}

/**
 * Checks whether a filesystem path exists and is accessible.
 */
export function pathExists(targetPath: string): boolean {
	try {
		fs.accessSync(targetPath)
		return true
	} catch {
		return false
	}
}

/**
 * Removes an npm scope prefix (e.g. `@x3/sync-worker` -> `sync-worker`).
 */
export function stripPackageScope(packageName: string): string {
	const trimmed = packageName.trim()
	if (!trimmed.startsWith('@')) {
		return trimmed
	}
	const slashIndex = trimmed.indexOf('/')
	if (slashIndex === -1 || slashIndex === trimmed.length - 1) {
		return trimmed
	}
	return trimmed.slice(slashIndex + 1)
}

/**
 * Walks upward from `startDir` to locate the nearest directory containing `pnpm-workspace.yaml`.
 * Falls back to `path.resolve(startDir)` when no workspace manifest is found.
 */
export function findWorkspaceRoot(startDir: string = process.cwd()): string {
	const resolvedStart = path.resolve(startDir)
	let current = resolvedStart

	while (true) {
		const manifestPath = path.join(current, 'pnpm-workspace.yaml')
		try {
			if (fs.existsSync(manifestPath)) {
				return current
			}
		} catch {
			return resolvedStart
		}

		const parent = path.dirname(current)
		if (parent === current) {
			return resolvedStart
		}
		current = parent
	}
}

function findLastKnownGroupIndex(segments: readonly string[]): number {
	for (let i = segments.length - 2; i >= 0; i -= 1) {
		const groupCandidate = segments[i]
		const nameCandidate = segments[i + 1]
		if (groupCandidate !== undefined && nameCandidate !== undefined && KNOWN_GROUP_SET.has(groupCandidate)) {
			return i
		}
	}
	return -1
}

/**
 * Extracts `{ group, name }` from a service directory string such as `apps/sync` or `services/order`.
 */
export function parseServiceDir(serviceDir: string): ResolvedServiceIdentity | null {
	const normalized = serviceDir
		.trim()
		.replaceAll('\\', '/')
		.replace(/^\/+|\/+$/g, '')
	if (normalized.length === 0) {
		return null
	}

	const segments = normalized.split('/').filter((segment) => segment.length > 0)
	if (segments.length < 2) {
		return null
	}

	const matchIndex = findLastKnownGroupIndex(segments)
	if (matchIndex !== -1) {
		const group = segments[matchIndex]
		const name = segments[matchIndex + 1]
		if (group !== undefined && name !== undefined) {
			return { group, name }
		}
	}

	if (segments.length === 2 && segments[0] !== undefined && segments[1] !== undefined) {
		return { group: segments[0], name: segments[1] }
	}

	return null
}

/**
 * Detects `{ group, name }` from `cwd` path segments (`apps`, `services`, `libs`, `packages`, last match wins),
 * falling back silently to `cwd/package.json` `name` (`group: 'app'`), then `{ group: 'unknown', name: 'unknown' }`.
 */
export function detectGroupAndName(cwd: string = process.cwd()): ResolvedServiceIdentity {
	const resolvedCwd = path.resolve(cwd)
	const segments = resolvedCwd.split(/[/\\]+/).filter((segment) => segment.length > 0)

	const matchIndex = findLastKnownGroupIndex(segments)
	if (matchIndex !== -1) {
		const group = segments[matchIndex]
		const name = segments[matchIndex + 1]
		if (group !== undefined && name !== undefined) {
			return { group, name }
		}
	}

	try {
		const packageJsonPath = path.join(resolvedCwd, 'package.json')
		const raw = fs.readFileSync(packageJsonPath, 'utf8')
		const parsed: unknown = JSON.parse(raw)
		if (typeof parsed === 'object' && parsed !== null && 'name' in parsed) {
			const rawName = (parsed as { name?: unknown }).name
			if (typeof rawName === 'string') {
				const stripped = stripPackageScope(rawName)
				if (stripped.length > 0) {
					return { group: 'app', name: stripped }
				}
			}
		}
	} catch {
		// Missing, unreadable, or malformed package.json must never abort service startup.
	}

	return { group: 'unknown', name: 'unknown' }
}

/**
 * Detects a service root directory from `cwd` by matching the last occurrence
 * of `apps`, `services`, `libs`, or `packages` followed by a directory name.
 */
export function detectServiceDir(cwd: string = process.cwd()): string | undefined {
	const resolvedCwd = path.resolve(cwd)
	const parsed = path.parse(resolvedCwd)
	const relativeFromRoot = resolvedCwd.slice(parsed.root.length)
	const segments = relativeFromRoot.split(/[/\\]+/).filter((segment) => segment.length > 0)

	const matchIndex = findLastKnownGroupIndex(segments)
	if (matchIndex !== -1) {
		return path.join(parsed.root, ...segments.slice(0, matchIndex + 2))
	}

	return undefined
}

/**
 * Resolves the target service directory following priority:
 * `detectServiceDir(rootDir)` > `env.SERVICE_DIR`.
 * Returns `undefined` when resolved path equals `workspaceRoot` to avoid duplicate global loading.
 */
export function resolveServiceDir(
	rootDir: string,
	workspaceRoot: string,
	env: NodeJS.ProcessEnv = process.env,
): string | undefined {
	const resolvedWorkspace = path.resolve(workspaceRoot)

	const detected = detectServiceDir(rootDir)
	if (detected !== undefined) {
		const candidate = path.resolve(detected)
		return candidate === resolvedWorkspace ? undefined : candidate
	}

	const envServiceDir = nonEmpty(env.SERVICE_DIR)
	if (envServiceDir !== undefined) {
		const candidate = path.isAbsolute(envServiceDir)
			? path.resolve(envServiceDir)
			: path.resolve(resolvedWorkspace, envServiceDir)
		if (candidate !== resolvedWorkspace && (pathExists(candidate) || pathExists(path.join(candidate, 'config')))) {
			return candidate
		}
	}

	return undefined
}

/**
 * Resolves the active environment name following priority:
 * `env.APP_ENV` > `env.NODE_ENV` > `'development'`.
 */
export function resolveEnvName(env: NodeJS.ProcessEnv = process.env): string {
	return nonEmpty(env.APP_ENV) ?? nonEmpty(env.NODE_ENV) ?? 'development'
}
