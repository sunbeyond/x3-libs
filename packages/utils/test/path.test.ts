import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
	detectGroupAndName,
	detectServiceDir,
	findWorkspaceRoot,
	nonEmpty,
	parseServiceDir,
	resolveEnvName,
	resolveServiceDir,
	stripPackageScope,
} from '../src/path.js'

const tempDirs: string[] = []

function makeTempDir(prefix: string = 'x3-utils-path-'): string {
	const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), prefix))
	tempDirs.push(dir)
	return dir
}

afterEach(() => {
	for (const dir of tempDirs.splice(0)) {
		fs.rmSync(dir, { recursive: true, force: true })
	}
})

describe('path utilities', () => {
	it('trims nonEmpty values and strips npm scope prefixes', () => {
		expect(nonEmpty('  prod  ')).toBe('prod')
		expect(nonEmpty('   ')).toBeUndefined()
		expect(nonEmpty(undefined)).toBeUndefined()
		expect(stripPackageScope('@x3/sync-worker')).toBe('sync-worker')
		expect(stripPackageScope('plain-app')).toBe('plain-app')
	})

	it('finds workspace root via pnpm-workspace.yaml and resolves env names', () => {
		const root = makeTempDir()
		fs.writeFileSync(path.join(root, 'pnpm-workspace.yaml'), 'packages:\n  - "apps/*"\n')
		const nested = path.join(root, 'apps', 'sync', 'src')
		fs.mkdirSync(nested, { recursive: true })

		expect(findWorkspaceRoot(nested)).toBe(root)
		expect(resolveEnvName({ APP_ENV: 'staging', NODE_ENV: 'production' })).toBe('staging')
		expect(resolveEnvName({ NODE_ENV: 'production' })).toBe('production')
		expect(resolveEnvName({})).toBe('development')
	})

	it('detects service directories, parses service dirs, and falls back to SERVICE_DIR', () => {
		const root = makeTempDir()
		fs.writeFileSync(path.join(root, 'pnpm-workspace.yaml'), 'packages:\n  - "apps/*"\n')
		const svcDir = path.join(root, 'services', 'billing')
		fs.mkdirSync(path.join(svcDir, 'config'), { recursive: true })

		expect(parseServiceDir('apps/sync-worker')).toEqual({ group: 'apps', name: 'sync-worker' })
		expect(detectGroupAndName(svcDir)).toEqual({ group: 'services', name: 'billing' })
		expect(detectServiceDir(path.join(svcDir, 'src'))).toBe(svcDir)
		expect(resolveServiceDir(root, root, { SERVICE_DIR: 'services/billing' })).toBe(svcDir)
		expect(resolveServiceDir(root, root, {})).toBeUndefined()
	})
})
