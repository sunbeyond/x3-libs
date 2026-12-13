import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { REDACTED_VALUE } from '@x3-libs/utils/security'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BaseConfigService, ConfigLoadError, ConfigValidationError, DEFAULT_BASE_CONFIG } from '../src/index.js'
import { loadBaseConfigInternal } from '../src/loader.js'

const tempDirs: string[] = []
const originalCwd = process.cwd()

function createTempWorkspace(): string {
	const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'x3-config-loader-'))
	tempDirs.push(dir)
	fs.writeFileSync(path.join(dir, 'pnpm-workspace.yaml'), 'packages:\n  - "apps/*"\n', 'utf8')
	return dir
}

function writeFile(targetPath: string, content: string): void {
	fs.mkdirSync(path.dirname(targetPath), { recursive: true })
	fs.writeFileSync(targetPath, content, 'utf8')
}

afterEach(() => {
	process.chdir(originalCwd)
	vi.unstubAllEnvs()
	for (const dir of tempDirs.splice(0)) {
		fs.rmSync(dir, { recursive: true, force: true })
	}
})

describe('5-layer loadBaseConfigInternal & BaseConfigService', () => {
	it('merges all 5 layers in exact precedence order and ignores default.yaml', () => {
		const workspace = createTempWorkspace()
		const serviceDir = path.join(workspace, 'apps', 'order-worker')

		writeFile(path.join(workspace, 'config', 'default.yaml'), 'app:\n  name: ignored-global-default\n')
		writeFile(path.join(serviceDir, 'config', 'default.yaml'), 'app:\n  name: ignored-svc-default\n')

		writeFile(
			path.join(workspace, 'config', 'staging.yaml'),
			[
				'app:',
				'  name: from-global-env',
				'  port: 4000',
				'kafka:',
				'  producer:',
				'    brokers:',
				'      - g1:9092',
				'      - g2:9092',
			].join('\n'),
		)
		writeFile(
			path.join(workspace, 'config', 'local.yaml'),
			['app:', '  port: 4100', 'redis:', '  host: global-local-redis'].join('\n'),
		)
		writeFile(
			path.join(serviceDir, 'config', 'staging.yaml'),
			[
				'app:',
				'  name: order-worker',
				'kafka:',
				'  producer:',
				'    brokers:',
				'      - svc:9092',
				'    topic: order.events',
			].join('\n'),
		)
		writeFile(path.join(serviceDir, 'config', 'local.yaml'), ['app:', '  debug: true'].join('\n'))

		const loaded = loadBaseConfigInternal({
			rootDir: serviceDir,
			env: { APP_ENV: 'staging', NODE_ENV: 'production' },
		})

		expect(loaded.data.app).toEqual({
			project: 'x3',
			name: 'order-worker',
			port: 4100,
			debug: true,
		})
		expect(loaded.data.redis.host).toBe('global-local-redis')
		expect(loaded.data.kafka.producer.brokers).toEqual(['svc:9092'])
		expect(loaded.data.kafka.producer.topic).toBe('order.events')
		expect(loaded.data.kafka.consumer).toEqual(DEFAULT_BASE_CONFIG.kafka.consumer)
		expect(Object.isFrozen(loaded.data)).toBe(true)
		expect(Object.isFrozen(loaded.loadedFiles)).toBe(true)
		expect(loaded.env).toBe('staging')
		expect(loaded.loadedFiles).toEqual([
			path.join(workspace, 'config', 'staging.yaml'),
			path.join(workspace, 'config', 'local.yaml'),
			path.join(serviceDir, 'config', 'staging.yaml'),
			path.join(serviceDir, 'config', 'local.yaml'),
		])
	})

	it('loads via zero-arg BaseConfigService using cwd and process.env', () => {
		const workspace = createTempWorkspace()
		const serviceDir = path.join(workspace, 'services', 'worker')
		writeFile(path.join(workspace, 'config', 'production.yaml'), 'app:\n  port: 5000\n')
		writeFile(path.join(serviceDir, 'config', 'production.yaml'), 'app:\n  name: worker-prod\n')

		process.chdir(serviceDir)
		vi.stubEnv('NODE_ENV', 'production')
		vi.stubEnv('APP_ENV', '')

		const config = new BaseConfigService()
		expect(config.env).toBe('production')
		expect(config.app.name).toBe('worker-prod')
		expect(config.app.port).toBe(5000)
		expect(config.loadedFiles).toEqual([
			path.join(workspace, 'config', 'production.yaml'),
			path.join(serviceDir, 'config', 'production.yaml'),
		])
	})

	it('resolves SERVICE_DIR fallback and deduplicates when env is local', () => {
		const workspace = createTempWorkspace()
		const svcConfig = path.join(workspace, 'services', 'billing', 'config')
		writeFile(path.join(workspace, 'config', 'development.yaml'), 'app:\n  port: 3100\n')
		writeFile(path.join(workspace, 'config', 'local.yaml'), 'app:\n  port: 3200\n')
		writeFile(path.join(svcConfig, 'development.yaml'), 'app:\n  name: billing\n')

		const viaEnv = loadBaseConfigInternal({
			rootDir: workspace,
			env: { SERVICE_DIR: 'services/billing' },
		})
		expect(viaEnv.data.app.port).toBe(3200)
		expect(viaEnv.data.app.name).toBe('billing')

		const localOnly = loadBaseConfigInternal({
			rootDir: workspace,
			env: { NODE_ENV: 'local' },
		})
		expect(localOnly.loadedFiles).toEqual([path.join(workspace, 'config', 'local.yaml')])
	})

	it('has zero implicit global cache across independent instances', () => {
		const workspace = createTempWorkspace()
		writeFile(path.join(workspace, 'config', 'development.yaml'), 'app:\n  name: dev-svc\n')
		writeFile(path.join(workspace, 'config', 'production.yaml'), 'app:\n  name: prod-svc\n')

		const dev = loadBaseConfigInternal({ rootDir: workspace, env: { NODE_ENV: 'development' } })
		const prod = loadBaseConfigInternal({ rootDir: workspace, env: { NODE_ENV: 'production' } })

		expect(dev.data.app.name).toBe('dev-svc')
		expect(prod.data.app.name).toBe('prod-svc')
	})

	it('supports .yml files, empty YAML files, and throws ConfigLoadError on conflict/syntax/non-object root', () => {
		const workspace = createTempWorkspace()
		writeFile(path.join(workspace, 'config', 'development.yml'), 'app:\n  name: from-yml\n')
		writeFile(path.join(workspace, 'config', 'local.yml'), '')

		const emptyPlusYml = loadBaseConfigInternal({ rootDir: workspace, env: {} })
		expect(emptyPlusYml.data.app.name).toBe('from-yml')

		writeFile(path.join(workspace, 'config', 'development.yaml'), 'app:\n  name: from-yaml\n')
		expect(() => loadBaseConfigInternal({ rootDir: workspace, env: {} })).toThrowError(ConfigLoadError)
		fs.rmSync(path.join(workspace, 'config', 'development.yml'))

		writeFile(path.join(workspace, 'config', 'development.yaml'), '- item1\n- item2\n')
		try {
			loadBaseConfigInternal({ rootDir: workspace, env: {} })
			expect.unreachable('should throw INVALID_YAML_ROOT')
		} catch (error) {
			expect(error).toBeInstanceOf(ConfigLoadError)
			expect((error as ConfigLoadError).code).toBe('INVALID_YAML_ROOT')
		}

		writeFile(path.join(workspace, 'config', 'development.yaml'), 'broken: [unclosed\n')
		try {
			loadBaseConfigInternal({ rootDir: workspace, env: {} })
			expect.unreachable('should throw YAML_SYNTAX_ERROR')
		} catch (error) {
			expect(error).toBeInstanceOf(ConfigLoadError)
			expect((error as ConfigLoadError).code).toBe('YAML_SYNTAX_ERROR')
		}
	})

	it('throws ConfigValidationError with concise paths and redacted secrets', () => {
		const workspace = createTempWorkspace()
		writeFile(
			path.join(workspace, 'config', 'development.yaml'),
			['postgres:', '  password: super-secret-db-pass', '  port: not-a-port'].join('\n'),
		)

		try {
			loadBaseConfigInternal({ rootDir: workspace, env: {} })
			expect.unreachable('should throw ConfigValidationError')
		} catch (error) {
			expect(error).toBeInstanceOf(ConfigValidationError)
			const validationErr = error as ConfigValidationError
			expect(validationErr.message).toContain('postgres.port')
			expect(validationErr.message).not.toContain('super-secret-db-pass')
			expect((validationErr.redactedConfig as { postgres: { password: string } }).postgres.password).toBe(
				REDACTED_VALUE,
			)
		}
	})
})
