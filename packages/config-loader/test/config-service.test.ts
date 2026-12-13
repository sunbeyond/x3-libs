// biome-ignore-all lint/suspicious/noTemplateCurlyInString: testing env placeholder syntax
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { REDACTED_VALUE } from '@x3-libs/utils/security'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BaseConfigService, DEFAULT_BASE_CONFIG } from '../src/index.js'
import { BaseConfigSchema, coerceBoolean, coerceInt, KafkaProducerConfigSchema, portSchema } from '../src/schema.js'

const tempDirs: string[] = []
const originalCwd = process.cwd()

function createTempWorkspaceWithEnvYaml(envName: string, yamlContent: string): string {
	const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'x3-config-service-'))
	tempDirs.push(dir)
	fs.writeFileSync(path.join(dir, 'pnpm-workspace.yaml'), 'packages:\n  - "apps/*"\n', 'utf8')
	fs.mkdirSync(path.join(dir, 'config'), { recursive: true })
	fs.writeFileSync(path.join(dir, 'config', `${envName}.yaml`), yamlContent, 'utf8')
	return dir
}

afterEach(() => {
	process.chdir(originalCwd)
	vi.unstubAllEnvs()
	for (const dir of tempDirs.splice(0)) {
		fs.rmSync(dir, { recursive: true, force: true })
	}
})

describe('internal coerce helpers & Kafka schema', () => {
	it('parses valid numeric/boolean strings and rejects empty or ambiguous inputs', () => {
		expect(coerceInt().parse('-1')).toBe(-1)
		expect(portSchema().parse('6379')).toBe(6379)
		expect(coerceBoolean().parse('TRUE')).toBe(true)
		expect(coerceBoolean().parse('0')).toBe(false)

		expect(coerceInt().safeParse('').success).toBe(false)
		expect(coerceInt().safeParse('   ').success).toBe(false)
		expect(coerceInt().safeParse(false).success).toBe(false)
		expect(coerceInt().safeParse('12.5').success).toBe(false)
		expect(portSchema().safeParse('0').success).toBe(false)
		expect(portSchema().safeParse('70000').success).toBe(false)
		expect(coerceBoolean().safeParse('yes').success).toBe(false)
	})

	it('supports Kafka acks -1, 0, 1, sasl/ssl, and env string coercion', () => {
		for (const acks of [-1, 0, 1, '-1', '0', '1']) {
			const parsed = KafkaProducerConfigSchema.parse({
				brokers: ['b1:9092'],
				topic: 'events',
				acks,
				ssl: 'true',
				sasl: {
					mechanism: 'plain',
					username: 'u',
					password: 'p',
				},
			})
			expect(parsed.acks).toBe(Number(acks))
			expect(parsed.ssl).toBe(true)
		}

		expect(
			KafkaProducerConfigSchema.safeParse({
				brokers: ['b1:9092'],
				topic: 'events',
				acks: 2,
			}).success,
		).toBe(false)
	})
})

describe('zero-arg BaseConfigService & DEFAULT_BASE_CONFIG', () => {
	it('provides frozen DEFAULT_BASE_CONFIG with zero YAML files present', () => {
		expect(BaseConfigSchema.parse(DEFAULT_BASE_CONFIG)).toEqual(DEFAULT_BASE_CONFIG)
		expect(Object.isFrozen(DEFAULT_BASE_CONFIG)).toBe(true)
		expect(Object.isFrozen(DEFAULT_BASE_CONFIG.kafka.producer)).toBe(true)

		const emptyWorkspace = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'x3-config-base-empty-'))
		tempDirs.push(emptyWorkspace)
		fs.writeFileSync(path.join(emptyWorkspace, 'pnpm-workspace.yaml'), 'packages:\n  - "apps/*"\n', 'utf8')

		process.chdir(emptyWorkspace)
		vi.stubEnv('NODE_ENV', 'development')
		vi.stubEnv('APP_ENV', '')

		const config = new BaseConfigService()

		expect(config.env).toBe('development')
		expect(config.loadedFiles).toEqual([])
		expect(config.app).toEqual(DEFAULT_BASE_CONFIG.app)
		expect(config.logger).toEqual(DEFAULT_BASE_CONFIG.logger)
		expect(config.redis).toEqual(DEFAULT_BASE_CONFIG.redis)
		expect(config.redisReplica).toEqual(DEFAULT_BASE_CONFIG['redis-replica'])
		expect(config.postgres).toEqual(DEFAULT_BASE_CONFIG.postgres)
		expect(config.kafka.producer).toEqual(DEFAULT_BASE_CONFIG.kafka.producer)
		expect(config.kafka.consumer).toEqual(DEFAULT_BASE_CONFIG.kafka.consumer)
	})

	it('supports zero-arg subclassing with domain getters, env interpolation, destructuring, and toRedacted()', () => {
		const workspace = createTempWorkspaceWithEnvYaml(
			'development',
			[
				'app:',
				'  name: taker-flow',
				'  debug: true',
				'logger:',
				'  level: debug',
				'  enableDebugFile: true',
				'redis:',
				'  port: "${REDIS_PORT:-6379}"',
				'  password: redis-secret-token',
				'kafka:',
				'  producer:',
				'    topic: x3.taker.events',
			].join('\n'),
		)

		process.chdir(workspace)
		vi.stubEnv('NODE_ENV', 'development')
		vi.stubEnv('APP_ENV', '')

		class ConfigService extends BaseConfigService {
			readonly flowKey = 'taker'

			get window() {
				return {
					WINDOW_PRESETS_SEC: [5, 15, 30, 60, 180, 300, 900, 1800, 3600] as const,
				}
			}

			get scheduleTaskRefresh() {
				return {
					prepareTradeWindowToKafka: 200,
					preparePairsSnapshotToKafka: '10 */4 * * *',
				}
			}

			get gateway() {
				return {
					wsPort: this.env === 'production' ? 8080 : 8081,
				}
			}
		}

		const config = new ConfigService()
		const {
			app: { debug },
			scheduleTaskRefresh,
		} = config

		expect(debug).toBe(true)
		expect(scheduleTaskRefresh.prepareTradeWindowToKafka).toBe(200)
		expect(config.flowKey).toBe('taker')
		expect(config.window.WINDOW_PRESETS_SEC[0]).toBe(5)
		expect(config.gateway.wsPort).toBe(8081)
		expect(config.redis.port).toBe(6379)
		expect(config.redisReplica.port).toBe(6380)
		expect(config.kafka.producer.topic).toBe('x3.taker.events')
		expect(config.kafka.producer.brokers).toEqual(['localhost:9092'])
		expect(config.kafka.consumer.groupId).toBe('x3-group')
		expect(config.logger.level).toBe('debug')
		expect(config.logger.enableDebugFile).toBe(true)
		expect((config.toRedacted() as { redis: { password: string } }).redis.password).toBe(REDACTED_VALUE)
	})
})
