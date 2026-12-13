// biome-ignore-all lint/suspicious/noTemplateCurlyInString: testing env placeholder syntax
import { describe, expect, it } from 'vitest'
import { ConfigLoadError } from '../src/index.js'
import { interpolateEnv, interpolateString } from '../src/utils/interpolate.js'

describe('interpolateString & interpolateEnv', () => {
	it('resolves whole-string undefined ${VAR} to undefined while embedded ones become empty string', () => {
		const env: NodeJS.ProcessEnv = { HOST: '127.0.0.1' }

		expect(interpolateString('${MISSING_VAR}', env)).toBeUndefined()
		expect(interpolateString('prefix-${MISSING_VAR}-suffix', env)).toBe('prefix--suffix')
		expect(interpolateString('${HOST}', env)).toBe('127.0.0.1')
		expect(interpolateString('http://${HOST}:3000', env)).toBe('http://127.0.0.1:3000')
	})

	it('supports ${VAR:-default} including colons, slashes, empty defaults, and nested placeholders', () => {
		const env: NodeJS.ProcessEnv = { EMPTY: '', BASE_HOST: 'redis.internal' }

		expect(interpolateString('${MISSING:-fallback}', env)).toBe('fallback')
		expect(interpolateString('${EMPTY:-fallback}', env)).toBe('fallback')
		expect(interpolateString('${MISSING:-}', env)).toBe('')
		expect(interpolateString('${REDIS_URL:-redis://localhost:6379/0}', env)).toBe('redis://localhost:6379/0')
		expect(interpolateString('${REDIS_URL:-redis://${BASE_HOST}:6379}', env)).toBe('redis://redis.internal:6379')
	})

	it('throws ConfigLoadError(ENV_VAR_REQUIRED) on ${VAR:?message} when missing or empty', () => {
		expect(() => interpolateString('${JWT_SECRET:?JWT_SECRET must be set}', {})).toThrowError(ConfigLoadError)
		expect(() => interpolateString('${JWT_SECRET:?JWT_SECRET must be set}', { JWT_SECRET: '' })).toThrowError(
			/JWT_SECRET must be set/,
		)

		expect(interpolateString('${JWT_SECRET:?required}', { JWT_SECRET: 'ok' })).toBe('ok')
	})

	it('preserves escaped \\${VAR} as literal ${VAR}', () => {
		const env: NodeJS.ProcessEnv = { FOO: 'bar' }
		expect(interpolateString('literal \\${FOO} and ${FOO}', env)).toBe('literal ${FOO} and bar')
	})

	it('recursively interpolates objects and omits undefined object keys while preserving arrays', () => {
		const env: NodeJS.ProcessEnv = { REDIS_HOST: 'cache.prod', BROKER_1: 'k1:9092' }
		const result = interpolateEnv(
			{
				redis: {
					host: '${REDIS_HOST}',
					password: '${REDIS_PASSWORD}',
					port: '${REDIS_PORT:-6379}',
				},
				brokers: ['${BROKER_1}', '${BROKER_2:-k2:9092}'],
			},
			env,
		)

		expect(result).toEqual({
			redis: {
				host: 'cache.prod',
				port: '6379',
			},
			brokers: ['k1:9092', 'k2:9092'],
		})
	})
})
