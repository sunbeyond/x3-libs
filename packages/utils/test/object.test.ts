import { describe, expect, it } from 'vitest'
import { deepClone, deepFreeze, deepMerge, isPlainObject } from '../src/object.js'

describe('object utilities', () => {
	it('distinguishes plain objects from arrays, null, and class instances', () => {
		expect(isPlainObject({ a: 1 })).toBe(true)
		expect(isPlainObject(Object.create(null))).toBe(true)
		expect(isPlainObject(null)).toBe(false)
		expect(isPlainObject([])).toBe(false)
		expect(isPlainObject(new Date())).toBe(false)
	})

	it('deeply merges plain objects while overwriting arrays completely', () => {
		const base = {
			kafka: {
				producer: {
					brokers: ['kafka-1:9092', 'kafka-2:9092'],
					acks: 1,
					compression: 'gzip',
				},
			},
			tags: ['a', 'b', 'c'],
		}

		const override = {
			kafka: {
				producer: {
					brokers: ['localhost:9092'],
					acks: -1,
				},
			},
			tags: ['x'],
		}

		const merged = deepMerge(base, override)
		expect(merged).toEqual({
			kafka: {
				producer: {
					brokers: ['localhost:9092'],
					acks: -1,
					compression: 'gzip',
				},
			},
			tags: ['x'],
		})
		expect(base.kafka.producer.brokers).toEqual(['kafka-1:9092', 'kafka-2:9092'])
	})

	it('ignores undefined values and blocks prototype pollution keys', () => {
		const malicious = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"bad":1},"safe":"ok"}') as Record<
			string,
			unknown
		>
		const merged = deepMerge(undefined, { a: 1, b: undefined }, malicious, { a: undefined })

		expect(merged).toEqual({ a: 1, safe: 'ok' })
		expect(({} as Record<string, unknown>).polluted).toBeUndefined()
		expect(Object.hasOwn(merged, 'constructor')).toBe(false)
	})

	it('clones and freezes nested objects and arrays', () => {
		const source = { app: { name: 'svc' }, list: [{ port: 3000 }] }
		const cloned = deepClone(source)
		expect(cloned).toEqual(source)
		expect(cloned).not.toBe(source)
		expect(cloned.app).not.toBe(source.app)

		const frozen = deepFreeze(cloned)
		expect(Object.isFrozen(frozen)).toBe(true)
		expect(Object.isFrozen(frozen.app)).toBe(true)
		expect(Object.isFrozen(frozen.list)).toBe(true)
		expect(Object.isFrozen(frozen.list[0])).toBe(true)
	})
})
