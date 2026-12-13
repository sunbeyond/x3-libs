import { isPlainObject } from './internal/plain-object.js'

export const DEFAULT_REDACT_KEYS = [
	'password',
	'passwd',
	'secret',
	'token',
	'apikey',
	'accesskey',
	'privatekey',
	'credential',
	'passphrase',
	'authorization',
] as const

export const REDACTED_VALUE = '[REDACTED]'

const URL_CREDENTIALS_RE = /([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^:@/\s]*):([^@/\s]+)@/g

function normalizeKey(key: string): string {
	return key.toLowerCase().replace(/[-_]/g, '')
}

function buildRedactMatchers(extraKeys?: readonly string[]): readonly string[] {
	if (extraKeys === undefined || extraKeys.length === 0) {
		return DEFAULT_REDACT_KEYS
	}
	const combined = new Set<string>(DEFAULT_REDACT_KEYS)
	for (const key of extraKeys) {
		const normalized = normalizeKey(key)
		if (normalized.length > 0) {
			combined.add(normalized)
		}
	}
	return [...combined]
}

function isSensitiveKey(key: string, matchers: readonly string[]): boolean {
	const normalized = normalizeKey(key)
	return matchers.some((matcher) => normalized.includes(matcher))
}

function redactStringCredentials(input: string): string {
	return input.replace(URL_CREDENTIALS_RE, `$1$2:${REDACTED_VALUE}@`)
}

function redactValue(value: unknown, matchers: readonly string[], parentSensitive: boolean): unknown {
	if (value === null || value === undefined) {
		return value
	}

	if (Array.isArray(value)) {
		return value.map((item) => redactValue(item, matchers, parentSensitive))
	}

	if (isPlainObject(value)) {
		const result: Record<string, unknown> = {}
		for (const [key, entry] of Object.entries(value)) {
			const sensitive = parentSensitive || isSensitiveKey(key, matchers)
			result[key] = redactValue(entry, matchers, sensitive)
		}
		return result
	}

	if (parentSensitive) {
		if (typeof value === 'string' && value.length === 0) {
			return ''
		}
		return REDACTED_VALUE
	}

	if (typeof value === 'string') {
		return redactStringCredentials(value)
	}

	return value
}

/**
 * Returns a deep-cloned snapshot with sensitive keys and URL-embedded credentials masked as `[REDACTED]`.
 */
export function redactConfig<T>(value: T, extraKeys?: readonly string[]): unknown {
	const matchers = buildRedactMatchers(extraKeys)
	return redactValue(value, matchers, false)
}
