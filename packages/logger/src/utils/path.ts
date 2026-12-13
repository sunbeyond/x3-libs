import path from 'node:path'
import {
	detectGroupAndName,
	findWorkspaceRoot,
	nonEmpty,
	parseServiceDir,
	stripPackageScope,
} from '@x3-libs/utils/path'
import type { LoggerOptions, ResolvedLogsPath, ResolvedServiceIdentity } from '../interfaces.js'

export { detectGroupAndName, findWorkspaceRoot, parseServiceDir, stripPackageScope }

/**
 * Resolves the target log directory following priority:
 * `options.logsDir` > `env.LOG_DIR` > `path.resolve(rootDir, 'logs', group, appName)`.
 */
export function resolveLogsDir(
	options: Pick<LoggerOptions, 'logsDir' | 'rootDir' | 'group' | 'appName'> = {},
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
