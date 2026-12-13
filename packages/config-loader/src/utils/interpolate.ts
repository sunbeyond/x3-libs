import { isPlainObject } from '@x3-libs/utils/object'
import { ConfigLoadError } from '../errors.js'

const VAR_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

interface PlaceholderSpan {
	readonly endIndex: number
	readonly rawExpression: string
}

function findClosingBrace(input: string, openBraceIndex: number): PlaceholderSpan | undefined {
	let depth = 1
	let i = openBraceIndex + 1

	while (i < input.length) {
		const ch = input[i]
		if (ch === '\\' && i + 1 < input.length) {
			i += 2
			continue
		}
		if (ch === '$' && input[i + 1] === '{') {
			depth += 1
			i += 2
			continue
		}
		if (ch === '}') {
			depth -= 1
			if (depth === 0) {
				return {
					endIndex: i,
					rawExpression: input.slice(openBraceIndex + 1, i),
				}
			}
		}
		i += 1
	}

	return undefined
}

function evaluateExpression(expr: string, env: NodeJS.ProcessEnv, isWholeString: boolean): string | undefined {
	const defaultSepIdx = expr.indexOf(':-')
	const requiredSepIdx = expr.indexOf(':?')

	let opIndex = -1
	let op: ':-' | ':?' | undefined

	if (defaultSepIdx !== -1 && (requiredSepIdx === -1 || defaultSepIdx < requiredSepIdx)) {
		opIndex = defaultSepIdx
		op = ':-'
	} else if (requiredSepIdx !== -1) {
		opIndex = requiredSepIdx
		op = ':?'
	}

	if (op === undefined) {
		if (!VAR_NAME_RE.test(expr)) {
			return `\${${expr}}`
		}
		const envValue = env[expr]
		if (envValue === undefined) {
			return isWholeString ? undefined : ''
		}
		return envValue
	}

	const varName = expr.slice(0, opIndex)
	if (!VAR_NAME_RE.test(varName)) {
		return `\${${expr}}`
	}

	const operand = expr.slice(opIndex + 2)
	const envValue = env[varName]

	if (op === ':-') {
		if (envValue !== undefined && envValue !== '') {
			return envValue
		}
		return interpolateString(operand, env) ?? ''
	}

	if (envValue === undefined || envValue === '') {
		const detail = operand.length > 0 ? operand : `Environment variable "${varName}" is required`
		throw new ConfigLoadError('ENV_VAR_REQUIRED', detail)
	}

	return envValue
}

/**
 * Interpolates `${VAR}`, `${VAR:-default}`, `${VAR:?error}`, and escaped `\${VAR}` in a single string.
 * When the entire input is a single `${VAR}` placeholder and `env[VAR]` is `undefined`, returns `undefined`.
 */
export function interpolateString(input: string, env: NodeJS.ProcessEnv = process.env): string | undefined {
	if (!input.includes('${')) {
		return input
	}

	if (input.startsWith('${')) {
		const wholeSpan = findClosingBrace(input, 1)
		if (wholeSpan !== undefined && wholeSpan.endIndex === input.length - 1) {
			return evaluateExpression(wholeSpan.rawExpression, env, true)
		}
	}

	let output = ''
	let i = 0

	while (i < input.length) {
		const ch = input[i]
		if (ch === '\\' && input[i + 1] === '$' && input[i + 2] === '{') {
			output += '${'
			i += 3
			continue
		}

		if (ch === '$' && input[i + 1] === '{') {
			const span = findClosingBrace(input, i + 1)
			if (span !== undefined) {
				const evaluated = evaluateExpression(span.rawExpression, env, false)
				output += evaluated ?? ''
				i = span.endIndex + 1
				continue
			}
		}

		output += ch ?? ''
		i += 1
	}

	return output
}

/**
 * Recursively interpolates environment variable placeholders across objects, arrays, and strings.
 */
export function interpolateEnv<T>(value: T, env: NodeJS.ProcessEnv = process.env): unknown {
	if (typeof value === 'string') {
		return interpolateString(value, env)
	}

	if (Array.isArray(value)) {
		return value.map((item) => interpolateEnv(item, env))
	}

	if (isPlainObject(value)) {
		const result: Record<string, unknown> = {}
		for (const [key, entry] of Object.entries(value)) {
			const interpolated = interpolateEnv(entry, env)
			if (interpolated !== undefined) {
				result[key] = interpolated
			}
		}
		return result
	}

	return value
}
