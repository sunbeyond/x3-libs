export type ConfigLoadErrorCode =
	| 'YAML_SYNTAX_ERROR'
	| 'INVALID_YAML_ROOT'
	| 'CONFLICTING_CONFIG_FILES'
	| 'ENV_VAR_REQUIRED'
	| 'IO_ERROR'

export interface ConfigLoadErrorOptions {
	readonly filePath?: string
	readonly cause?: unknown
}

/**
 * Error thrown when discovering, reading, parsing, or interpolating configuration files fails.
 */
export class ConfigLoadError extends Error {
	readonly code: ConfigLoadErrorCode
	readonly filePath: string | undefined

	constructor(code: ConfigLoadErrorCode, message: string, options: ConfigLoadErrorOptions = {}) {
		super(message, options.cause !== undefined ? { cause: options.cause } : undefined)
		this.name = 'ConfigLoadError'
		this.code = code
		this.filePath = options.filePath
	}
}

export interface ConfigValidationIssue {
	readonly path: string
	readonly message: string
	readonly code: string
}

export interface ConfigValidationErrorOptions {
	readonly issues: readonly ConfigValidationIssue[]
	readonly loadedFiles: readonly string[]
	readonly redactedConfig: unknown
}

/**
 * Error thrown when merged configuration fails Zod schema validation.
 * Holds a redacted snapshot of the incoming configuration so secrets are never leaked in error logs.
 */
export class ConfigValidationError extends Error {
	readonly issues: readonly ConfigValidationIssue[]
	readonly loadedFiles: readonly string[]
	readonly redactedConfig: unknown

	constructor(options: ConfigValidationErrorOptions) {
		const issueLines = options.issues.map((issue) => `  • ${issue.path}: ${issue.message}`).join('\n')
		const filesSummary =
			options.loadedFiles.length > 0 ? `\nLoaded files: ${options.loadedFiles.join(', ')}` : '\nLoaded files: (none)'
		super(`Configuration validation failed:\n${issueLines}${filesSummary}`)
		this.name = 'ConfigValidationError'
		this.issues = options.issues
		this.loadedFiles = options.loadedFiles
		this.redactedConfig = options.redactedConfig
	}
}
