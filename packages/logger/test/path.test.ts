import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
	detectGroupAndName,
	findWorkspaceRoot,
	parseServiceDir,
	resolveLogsDir,
	stripPackageScope,
} from '../src/utils/path.js'

const tempDirs: string[] = []

function makeTempDir(prefix: string = 'x3-path-test-'): string {
	const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), prefix))
	tempDirs.push(dir)
	return dir
}

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop()
		if (dir !== undefined) {
			fs.rmSync(dir, { recursive: true, force: true })
		}
	}
})

describe('stripPackageScope', () => {
	it('strips @scope/ from scoped package names', () => {
		expect(stripPackageScope('@x3/sync-worker')).toBe('sync-worker')
		expect(stripPackageScope('plain-app')).toBe('plain-app')
	})
})

describe('parseServiceDir', () => {
	it('parses apps/xxx and services/xxx formats', () => {
		expect(parseServiceDir('apps/sync-worker')).toEqual({
			group: 'apps',
			name: 'sync-worker',
		})
		expect(parseServiceDir('/services/order-api/')).toEqual({
			group: 'services',
			name: 'order-api',
		})
		expect(parseServiceDir('custom/billing')).toEqual({
			group: 'custom',
			name: 'billing',
		})
		expect(parseServiceDir('single')).toBeNull()
	})
})

describe('findWorkspaceRoot', () => {
	it('finds the nearest ancestor containing pnpm-workspace.yaml', () => {
		const root = makeTempDir()
		fs.writeFileSync(path.join(root, 'pnpm-workspace.yaml'), 'packages:\n  - "packages/*"\n')
		const nested = path.join(root, 'apps', 'sync', 'src')
		fs.mkdirSync(nested, { recursive: true })

		expect(findWorkspaceRoot(nested)).toBe(fs.realpathSync(root))
	})

	it('falls back to startDir when pnpm-workspace.yaml does not exist', () => {
		const root = makeTempDir()
		const nested = path.join(root, 'standalone')
		fs.mkdirSync(nested, { recursive: true })

		expect(findWorkspaceRoot(nested)).toBe(path.resolve(nested))
	})
})

describe('detectGroupAndName', () => {
	it('detects apps, services, libs, and packages with last-match precedence', () => {
		expect(detectGroupAndName('/tmp/apps/root/services/sync-worker')).toEqual({
			group: 'services',
			name: 'sync-worker',
		})
		expect(detectGroupAndName('/repo/apps/gateway/dist')).toEqual({
			group: 'apps',
			name: 'gateway',
		})
		expect(detectGroupAndName('/repo/libs/shared')).toEqual({
			group: 'libs',
			name: 'shared',
		})
		expect(detectGroupAndName('/repo/packages/logger')).toEqual({
			group: 'packages',
			name: 'logger',
		})
	})

	it('falls back to package.json name with stripped scope when path does not match', () => {
		const appDir = makeTempDir()
		fs.writeFileSync(path.join(appDir, 'package.json'), JSON.stringify({ name: '@x3/data-ingest' }))

		expect(detectGroupAndName(appDir)).toEqual({
			group: 'app',
			name: 'data-ingest',
		})
	})

	it('silently falls back to unknown/unknown when package.json is missing or invalid JSON', () => {
		const emptyDir = makeTempDir()
		expect(detectGroupAndName(emptyDir)).toEqual({
			group: 'unknown',
			name: 'unknown',
		})

		const brokenDir = makeTempDir()
		fs.writeFileSync(path.join(brokenDir, 'package.json'), '{ invalid-json')
		expect(detectGroupAndName(brokenDir)).toEqual({
			group: 'unknown',
			name: 'unknown',
		})
	})
})

describe('resolveLogsDir', () => {
	it('prioritizes options.logsDir > env.LOG_DIR > composed path', () => {
		const wsRoot = makeTempDir()
		fs.writeFileSync(path.join(wsRoot, 'pnpm-workspace.yaml'), 'packages:\n  - "apps/*"\n')
		const appCwd = path.join(wsRoot, 'apps', 'sync')
		fs.mkdirSync(appCwd, { recursive: true })

		const explicit = resolveLogsDir({ logsDir: '/var/log/custom', appName: 'ignored' }, appCwd, {
			LOG_DIR: '/var/log/env',
			SERVICE_DIR: 'services/other',
			SERVICE_NAME: 'override',
		})
		expect(explicit.logsDir).toBe(path.resolve('/var/log/custom'))

		const fromEnv = resolveLogsDir({ appName: 'sync-worker' }, appCwd, { LOG_DIR: '/var/log/docker-mount' })
		expect(fromEnv.logsDir).toBe(path.resolve('/var/log/docker-mount'))
		expect(fromEnv.appName).toBe('sync-worker')

		const composed = resolveLogsDir({ appName: 'explicit-app' }, appCwd, {
			SERVICE_DIR: 'services/raw-svc',
			SERVICE_NAME: 'env-name',
		})
		expect(composed).toEqual({
			logsDir: path.resolve(fs.realpathSync(wsRoot), 'logs', 'services', 'explicit-app'),
			rootDir: fs.realpathSync(wsRoot),
			group: 'services',
			appName: 'explicit-app',
		})

		const fromEnvService = resolveLogsDir({}, appCwd, { SERVICE_DIR: 'services/order-svc', SERVICE_NAME: 'order-v2' })
		expect(fromEnvService.logsDir).toBe(path.resolve(fs.realpathSync(wsRoot), 'logs', 'services', 'order-v2'))

		const autoDetected = resolveLogsDir({}, appCwd, {})
		expect(autoDetected.logsDir).toBe(path.resolve(fs.realpathSync(wsRoot), 'logs', 'apps', 'sync'))
	})
})
