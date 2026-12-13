import fs from 'node:fs'
import path from 'node:path'
import { type DeepReadonly, deepFreeze, deepMerge, isPlainObject } from '@x3-libs/utils/object'
import { findWorkspaceRoot, pathExists, resolveEnvName, resolveServiceDir } from '@x3-libs/utils/path'
import { redactConfig } from '@x3-libs/utils/security'
import yaml from 'yaml'
import { DEFAULT_BASE_CONFIG } from './defaults.js'
import { ConfigLoadError, ConfigValidationError, type ConfigValidationIssue } from './errors.js'
import { interpolateEnv } from './interpolate.js'
import { BaseConfigSchema } from './schema.js'
import type { BaseConfig } from './types.js'

const CONFIG_DIR_NAME = 'config'

export interface InternalLoadOptions {
	readonly rootDir?: string
	readonly env?: NodeJS.ProcessEnv
}

export interface InternalLoadedBaseConfig {
	readonly data: DeepReadonly<BaseConfig>
	readonly env: string
	readonly loadedFiles: readonly string[]
}

function resolveYamlFile(dir: string, baseName: string): string | undefined {
	const yamlPath = path.join(dir, `${baseName}.yaml`)
	const ymlPath = path.join(dir, `${baseName}.yml`)
	const hasYaml = pathExists(yamlPath)
	const hasYml = pathExists(ymlPath)

	if (hasYaml && hasYml) {
		throw new ConfigLoadError(
			'CONFLICTING_CONFIG_FILES',
			`Conflicting config files found in "${dir}": both "${baseName}.yaml" and "${baseName}.yml" exist.`,
			{ filePath: yamlPath },
		)
	}

	if (hasYaml) {
		return yamlPath
	}
	if (hasYml) {
		return ymlPath
	}
	return undefined
}

function parseYamlFile(filePath: string): Record<string, unknown> {
	let raw: string
	try {
		raw = fs.readFileSync(filePath, 'utf8')
	} catch (error) {
		throw new ConfigLoadError('IO_ERROR', `Failed to read config file "${filePath}".`, {
			filePath,
			cause: error,
		})
	}

	let parsed: unknown
	try {
		parsed = yaml.parse(raw)
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error)
		throw new ConfigLoadError('YAML_SYNTAX_ERROR', `Invalid YAML syntax in "${filePath}": ${reason}`, {
			filePath,
			cause: error,
		})
	}

	if (parsed === null || parsed === undefined) {
		return {}
	}

	if (!isPlainObject(parsed)) {
		throw new ConfigLoadError(
			'INVALID_YAML_ROOT',
			`Config file "${filePath}" must contain a YAML mapping object at root.`,
			{ filePath },
		)
	}

	return parsed
}

function collectLayerDirs(workspaceRoot: string, serviceDir: string | undefined): readonly string[] {
	const globalConfigDir = path.join(workspaceRoot, CONFIG_DIR_NAME)
	if (serviceDir === undefined) {
		return [globalConfigDir]
	}

	const serviceConfigDir = path.join(serviceDir, CONFIG_DIR_NAME)
	if (serviceConfigDir === globalConfigDir) {
		return [globalConfigDir]
	}

	return [globalConfigDir, serviceConfigDir]
}

/**
 * Internal 5-layer loader:
 * 1. `DEFAULT_BASE_CONFIG` (Layer 0)
 * 2. `<workspace>/config/<env>.{yaml,yml}`
 * 3. `<workspace>/config/local.{yaml,yml}`
 * 4. `<service>/config/<env>.{yaml,yml}`
 * 5. `<service>/config/local.{yaml,yml}`
 */
export function loadBaseConfigInternal(options: InternalLoadOptions = {}): InternalLoadedBaseConfig {
	const env = options.env ?? process.env
	const rootDir = path.resolve(options.rootDir ?? process.cwd())
	const workspaceRoot = findWorkspaceRoot(rootDir)
	const envName = resolveEnvName(env)
	const serviceDir = resolveServiceDir(rootDir, workspaceRoot, env)

	const dirs = collectLayerDirs(workspaceRoot, serviceDir)
	const layerBaseNames = envName === 'local' ? ['local'] : [envName, 'local']
	const loadedFiles: string[] = []
	const layerObjects: Array<Readonly<Record<string, unknown>>> = [DEFAULT_BASE_CONFIG]

	for (const dir of dirs) {
		for (const baseName of layerBaseNames) {
			const filePath = resolveYamlFile(dir, baseName)
			if (filePath === undefined) {
				continue
			}
			loadedFiles.push(filePath)
			layerObjects.push(parseYamlFile(filePath))
		}
	}

	const merged = deepMerge(...layerObjects)
	const processed = interpolateEnv(merged, env)

	const parsed = BaseConfigSchema.safeParse(processed)
	if (!parsed.success) {
		const issues: ConfigValidationIssue[] = parsed.error.issues.map((issue) => ({
			path: issue.path.length > 0 ? issue.path.map((segment) => String(segment)).join('.') : '(root)',
			message: issue.message,
			code: issue.code,
		}))

		throw new ConfigValidationError({
			issues,
			loadedFiles,
			redactedConfig: redactConfig(processed),
		})
	}

	return {
		data: deepFreeze(parsed.data),
		env: envName,
		loadedFiles: deepFreeze(loadedFiles),
	}
}
