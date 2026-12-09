import fs from 'node:fs'
import path from 'node:path'
import { KNOWN_GROUP_SEGMENTS } from '../constants.js'
import type { ResolvedLogsPath, ResolvedServiceIdentity, X3LoggerOptions } from '../interfaces.js'

const KNOWN_GROUP_SET: ReadonlySet<string> = new Set<string>(KNOWN_GROUP_SEGMENTS)

function nonEmpty(value: string | undefined): string | undefined {
	if (typeof value !== 'string') {
		return undefined
	}
	const trimmed = value.trim()
	return trimmed.length > 0 ? trimmed : undefined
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
 * Falls back to resolved `startDir` when no workspace manifest is found or filesystem access fails.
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

	for (let i = segments.length - 2; i >= 0; i -= 1) {
		const groupCandidate = segments[i]
		const nameCandidate = segments[i + 1]
		if (groupCandidate !== undefined && nameCandidate !== undefined && KNOWN_GROUP_SET.has(groupCandidate)) {
			return { group: groupCandidate, name: nameCandidate }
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

	for (let i = segments.length - 2; i >= 0; i -= 1) {
		const groupCandidate = segments[i]
		const nameCandidate = segments[i + 1]
		if (groupCandidate !== undefined && nameCandidate !== undefined && KNOWN_GROUP_SET.has(groupCandidate)) {
			return { group: groupCandidate, name: nameCandidate }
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
 * Resolves the target log directory following priority:
 * `options.logsDir` > `env.LOG_DIR` > `path.resolve(rootDir, 'logs', group, appName)`.
 */
export function resolveLogsDir(
	options: Pick<X3LoggerOptions, 'logsDir' | 'rootDir' | 'group' | 'appName'> = {},
	cwd: string = process.cwd(),
	env: NodeJS.ProcessEnv = process.env,
): ResolvedLogsPath {
	const explicitLogsDir = nonEmpty(options.logsDir)
	const envLogsDir = nonEmpty(env.LOG_DIR)
	const envServiceDir = nonEmpty(env.SERVICE_DIR)
	const envService = envServiceDir !== undefined ? parseServiceDir(envServiceDir) : null
	const envServiceName = nonEmpty(env.SERVICE_NAME)

	let cachedDetected: ResolvedServiceIdentity | undefined
	const getDetected = (): ResolvedServiceIdentity => {
		cachedDetected ??= detectGroupAndName(cwd)
		return cachedDetected
	}

	const group = nonEmpty(options.group) ?? envService?.group ?? getDetected().group
	const appName = nonEmpty(options.appName) ?? envServiceName ?? envService?.name ?? getDetected().name

	if (explicitLogsDir !== undefined) {
		const rootDir = nonEmpty(options.rootDir) ?? path.resolve(cwd)
		return {
			logsDir: path.resolve(explicitLogsDir),
			rootDir: path.resolve(rootDir),
			group,
			appName,
		}
	}

	if (envLogsDir !== undefined) {
		const rootDir = nonEmpty(options.rootDir) ?? path.resolve(cwd)
		return {
			logsDir: path.resolve(envLogsDir),
			rootDir: path.resolve(rootDir),
			group,
			appName,
		}
	}

	const rootDir = nonEmpty(options.rootDir) ?? findWorkspaceRoot(cwd)
	const resolvedRootDir = path.resolve(rootDir)
	return {
		logsDir: path.resolve(resolvedRootDir, 'logs', group, appName),
		rootDir: resolvedRootDir,
		group,
		appName,
	}
}
