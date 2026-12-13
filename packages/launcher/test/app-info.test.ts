import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { getLoggerPrefix, resolveAppInfo, resolveAppVersion } from '../src/app-info.js'

const tempDirs: string[] = []

function makeTempDir(): string {
	const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'x3-launcher-appinfo-'))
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

describe('resolveAppVersion', () => {
	it('prioritizes explicit version > APP_VERSION > npm_package_version > package.json', () => {
		const dir = makeTempDir()
		fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version: '4.0.0' }))

		expect(
			resolveAppVersion('1.0.0', dir, {
				APP_VERSION: '2.0.0',
				npm_package_version: '3.0.0',
			}),
		).toBe('1.0.0')

		expect(
			resolveAppVersion(undefined, dir, {
				APP_VERSION: '2.0.0',
				npm_package_version: '3.0.0',
			}),
		).toBe('2.0.0')

		expect(
			resolveAppVersion('   ', dir, {
				APP_VERSION: ' ',
				npm_package_version: '3.0.0',
			}),
		).toBe('3.0.0')

		expect(resolveAppVersion(undefined, dir, {})).toBe('4.0.0')
	})

	it('returns undefined silently when package.json is missing, malformed, or lacks version', () => {
		const missingDir = makeTempDir()
		expect(resolveAppVersion(undefined, missingDir, {})).toBeUndefined()

		const brokenDir = makeTempDir()
		fs.writeFileSync(path.join(brokenDir, 'package.json'), '{ invalid-json')
		expect(resolveAppVersion(undefined, brokenDir, {})).toBeUndefined()

		const noVersionDir = makeTempDir()
		fs.writeFileSync(path.join(noVersionDir, 'package.json'), JSON.stringify({ name: 'demo' }))
		expect(resolveAppVersion(undefined, noVersionDir, {})).toBeUndefined()
	})
})

describe('resolveAppInfo & getLoggerPrefix', () => {
	it('attaches derived version to ResolvedAppInfo', () => {
		const dir = makeTempDir()
		fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version: '1.2.3' }))

		expect(resolveAppInfo({ name: 'sync-worker', env: 'prod', project: 'x3', debug: false }, dir, {})).toEqual({
			name: 'sync-worker',
			env: 'prod',
			project: 'x3',
			debug: false,
			version: '1.2.3',
		})

		const emptyDir = makeTempDir()
		expect(resolveAppInfo({ name: 'cron-job' }, emptyDir, {})).toEqual({
			name: 'cron-job',
		})
	})

	it('formats prefix with optional env', () => {
		expect(getLoggerPrefix({ name: 'sync-worker', env: 'staging' })).toBe('sync-worker:staging')
		expect(getLoggerPrefix({ name: 'sync-worker', env: '   ' })).toBe('sync-worker')
		expect(getLoggerPrefix({ name: 'sync-worker' })).toBe('sync-worker')
	})
})
