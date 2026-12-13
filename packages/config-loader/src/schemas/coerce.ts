import { z } from 'zod'

const STRICT_NUMBER_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/

function parseStrictNumber(value: unknown): unknown {
	if (typeof value === 'string') {
		const trimmed = value.trim()
		if (STRICT_NUMBER_RE.test(trimmed)) {
			return Number(trimmed)
		}
	}
	return value
}

function parseStrictBoolean(value: unknown): unknown {
	if (typeof value === 'string') {
		const normalized = value.trim().toLowerCase()
		if (normalized === 'true' || normalized === '1') {
			return true
		}
		if (normalized === 'false' || normalized === '0') {
			return false
		}
	}
	return value
}

/**
 * Validates a finite number, safely converting strict numeric strings (e.g. from `${PORT}`)
 * while rejecting empty strings, whitespace, `NaN`, `Infinity`, booleans, and `null`.
 */
export function coerceNumber() {
	return z.preprocess(parseStrictNumber, z.number().finite())
}

/**
 * Validates a safe integer, safely converting strict integer strings
 * while rejecting empty strings, decimals, booleans, and `null`.
 */
export function coerceInt() {
	return z.preprocess(parseStrictNumber, z.number().int())
}

/**
 * Validates a boolean, safely converting `'true' | 'false' | '1' | '0'` (case-insensitive).
 */
export function coerceBoolean() {
	return z.preprocess(parseStrictBoolean, z.boolean())
}

/**
 * Validates a TCP/UDP port integer (`1..65535`), safely converting strict integer strings.
 */
export function portSchema() {
	return coerceInt().pipe(z.number().int().min(1).max(65535))
}
