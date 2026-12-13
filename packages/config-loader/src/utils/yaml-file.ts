import path from 'node:path'
import { pathExists } from '@x3-libs/utils/path'
import { ConfigLoadError } from '../errors.js'

/**
 * Resolves `<dir>/<baseName>.yaml` or `<dir>/<baseName>.yml`.
 * Throws `ConfigLoadError('CONFLICTING_CONFIG_FILES')` if both exist in the same directory.
 */
export function resolveYamlFile(dir: string, baseName: string): string | undefined {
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
