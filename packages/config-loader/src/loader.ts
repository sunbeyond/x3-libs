import fs from 'node:fs'
import path from 'node:path'
import { type DeepReadonly, deepFreeze, deepMerge, isPlainObject } from '@x3-libs/utils/object'
import { findWorkspaceRoot, resolveEnvName, resolveServiceDir } from '@x3-libs/utils/path'
import { redactConfig } from '@x3-libs/utils/security'
import yaml from 'yaml'
import { ConfigLoadError, ConfigValidationError, type ConfigValidationIssue } from './errors.js'
import { BaseConfigSchema, DEFAULT_BASE_CONFIG } from './schemas/base.js'
import type { BaseConfig, ConfigMeta } from './types.js'
import { interpolateEnv } from './utils/interpolate.js'
import { resolveYamlFile } from './utils/yaml-file.js'

const CONFIG_DIR_NAME = 'config'

export interface InternalLoadOptions {
	readonly rootDir?: string
	readonly env?: NodeJS.ProcessEnv
}

export interface InternalLoadedBaseConfig {
	readonly data: DeepReadonly<BaseConfig>
	readonly meta: Readonly<ConfigMeta>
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

	const meta: ConfigMeta = {
		env: envName,
		loadedFiles,
	}

	return {
		data: deepFreeze(parsed.data),
		meta: deepFreeze(meta),
	}
}
