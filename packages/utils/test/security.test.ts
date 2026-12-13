import { describe, expect, it } from 'vitest'
import { REDACTED_VALUE, redactConfig } from '../src/security.js'

describe('security utilities (redactConfig)', () => {
	it('redacts sensitive keys, nested credentials, custom keys, and URL passwords', () => {
		const input = {
			app: { name: 'api', keyPrefix: 'x3:' },
			redis: { host: 'localhost', password: '', username: 'default' },
			postgres: {
				host: 'db.local',
				password: 'super-secret-password',
				url: 'postgres://admin:p4ssw0rd@db.local:5432/x3',
			},
			redisReplicaUrl: 'redis://:myRedisPass@localhost:6380/0',
			kafka: {
				producer: {
					sasl: {
						mechanism: 'scram-sha-256',
						username: 'user',
						password: 'kafka-password',
					},
				},
			},
			auth: {
				api_key: 'ak_live_123',
				customPin: '998877',
			},
		}

		const redacted = redactConfig(input, ['customPin']) as typeof input

		expect(redacted.app).toEqual({ name: 'api', keyPrefix: 'x3:' })
		expect(redacted.redis.password).toBe('')
		expect(redacted.postgres.password).toBe(REDACTED_VALUE)
		expect(redacted.postgres.url).toBe(`postgres://admin:${REDACTED_VALUE}@db.local:5432/x3`)
		expect(redacted.redisReplicaUrl).toBe(`redis://:${REDACTED_VALUE}@localhost:6380/0`)
		expect(redacted.kafka.producer.sasl.password).toBe(REDACTED_VALUE)
		expect(redacted.auth.api_key).toBe(REDACTED_VALUE)
		expect(redacted.auth.customPin).toBe(REDACTED_VALUE)
		expect(input.postgres.password).toBe('super-secret-password')
	})
})
