import util from 'node:util'

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * Recursively marks object and array properties as readonly.
 */
export type DeepReadonly<T> = T extends (...args: never[]) => unknown
	? T
	: T extends ReadonlyArray<infer U>
		? ReadonlyArray<DeepReadonly<U>>
		: T extends object
			? { readonly [K in keyof T]: DeepReadonly<T[K]> }
			: T

/**
 * Checks whether a value is a plain JavaScript object (excluding arrays, null, and class instances).
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		return false
	}
	const proto: unknown = Object.getPrototypeOf(value)
	return proto === Object.prototype || proto === null
}

/**
 * Deeply clones plain objects and arrays so merged results never alias input structures.
 */
export function deepClone<T>(value: T): T {
	if (Array.isArray(value)) {
		return value.map((item) => deepClone(item)) as unknown as T
	}
	if (isPlainObject(value)) {
		const result: Record<string, unknown> = {}
		for (const [key, entry] of Object.entries(value)) {
			if (FORBIDDEN_KEYS.has(key)) {
				continue
			}
			result[key] = deepClone(entry)
		}
		return result as T
	}
	return value
}

/**
 * Deeply merges plain objects in order.
 * Plain objects are merged recursively; arrays and primitive/null values replace earlier values directly.
 * `undefined` sources and `undefined` property values are ignored.
 */
export function deepMerge(
	...sources: ReadonlyArray<Readonly<Record<string, unknown>> | undefined>
): Record<string, unknown> {
	const target: Record<string, unknown> = {}

	for (const source of sources) {
		if (source === undefined) {
			continue
		}
		mergeInto(target, source)
	}

	return target
}

function mergeInto(target: Record<string, unknown>, source: Readonly<Record<string, unknown>>): void {
	for (const [key, sourceValue] of Object.entries(source)) {
		if (FORBIDDEN_KEYS.has(key) || sourceValue === undefined) {
			continue
		}

		const targetValue = target[key]
		if (isPlainObject(targetValue) && isPlainObject(sourceValue)) {
			mergeInto(targetValue, sourceValue)
			continue
		}

		target[key] = deepClone(sourceValue)
	}
}

/**
 * Recursively freezes objects and arrays to enforce runtime immutability.
 */
export function deepFreeze<T>(value: T): DeepReadonly<T> {
	if (value === null || typeof value !== 'object') {
		return value as DeepReadonly<T>
	}

	if (Array.isArray(value)) {
		for (const item of value) {
			deepFreeze(item)
		}
		return Object.freeze(value) as DeepReadonly<T>
	}

	if (isPlainObject(value)) {
		for (const entry of Object.values(value)) {
			deepFreeze(entry)
		}
		return Object.freeze(value) as DeepReadonly<T>
	}

	return value as DeepReadonly<T>
}

/**
 * Safely serializes arbitrary values into a compact single-line string.
 * Handles circular references, `BigInt`, `Error`, and `Symbol` without throwing.
 */
export function safeSerialize(value: unknown): string {
	if (typeof value === 'string') {
		return value
	}
	if (value instanceof Error) {
		return `${value.name}: ${value.message}`
	}
	if (
		value === null ||
		value === undefined ||
		typeof value === 'number' ||
		typeof value === 'boolean' ||
		typeof value === 'bigint' ||
		typeof value === 'symbol'
	) {
		return String(value)
	}

	const seen = new WeakSet<object>()
	try {
		const serialized = JSON.stringify(value, (_key: string, val: unknown): unknown => {
			if (typeof val === 'bigint') {
				return val.toString()
			}
			if (val instanceof Error) {
				return {
					name: val.name,
					message: val.message,
					...(val.stack !== undefined ? { stack: val.stack } : {}),
				}
			}
			if (typeof val === 'symbol') {
				return val.toString()
			}
			if (typeof val === 'object' && val !== null) {
				if (seen.has(val)) {
					return '[Circular]'
				}
				seen.add(val)
			}
			return val
		})
		if (serialized !== undefined) {
			return serialized
		}
	} catch {
		// Fallback to util.inspect below for non-JSON-serializable objects (e.g. throwing getters).
	}

	return util.inspect(value, { depth: 4, breakLength: Infinity, compact: true })
}
