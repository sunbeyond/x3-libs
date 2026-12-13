import fs from 'node:fs'
import path from 'node:path'
import type { AppInfo, ResolvedAppInfo } from './types.js'

function nonEmpty(value: string | undefined): string | undefined {
	if (typeof value !== 'string') {
		return undefined
	}
	const trimmed = value.trim()
	return trimmed.length > 0 ? trimmed : undefined
}

/**
 * Resolves the application version by priority:
 * 1. Explicit `explicitVersion`
 * 2. `process.env.APP_VERSION`
 * 3. `process.env.npm_package_version`
 * 4. `cwd/package.json` `version` field (silent fault tolerance)
 */
export function resolveAppVersion(
	explicitVersion?: string,
	cwd: string = process.cwd(),
	env: NodeJS.ProcessEnv = process.env,
): string | undefined {
	const fromOption = nonEmpty(explicitVersion)
	if (fromOption !== undefined) {
		return fromOption
	}

	const fromAppEnv = nonEmpty(env.APP_VERSION)
	if (fromAppEnv !== undefined) {
		return fromAppEnv
	}

	const fromNpmEnv = nonEmpty(env.npm_package_version)
	if (fromNpmEnv !== undefined) {
		return fromNpmEnv
	}

	try {
		const packageJsonPath = path.join(path.resolve(cwd), 'package.json')
		const raw = fs.readFileSync(packageJsonPath, 'utf8')
		const parsed: unknown = JSON.parse(raw)
		if (typeof parsed === 'object' && parsed !== null && 'version' in parsed) {
			const rawVersion = (parsed as { version?: unknown }).version
			if (typeof rawVersion === 'string') {
				return nonEmpty(rawVersion)
			}
		}
	} catch {
		// Missing, unreadable, or malformed package.json must never abort service startup.
	}

	return undefined
}

/**
 * Resolves `AppInfo` and automatically derives `version` when omitted.
 */
export function resolveAppInfo(
	app: AppInfo,
	cwd: string = process.cwd(),
	env: NodeJS.ProcessEnv = process.env,
): ResolvedAppInfo {
	const version = resolveAppVersion(app.version, cwd, env)
	return {
		...app,
		...(version !== undefined ? { version } : {}),
	}
}

/**
 * Formats the unified log prefix (`${app.name}:${app.env}` when `env` is present, else `${app.name}`).
 */
export function getLoggerPrefix(app: AppInfo): string {
	const envName = nonEmpty(app.env)
	return envName !== undefined ? `${app.name}:${envName}` : app.name
}
