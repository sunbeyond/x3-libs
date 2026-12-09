import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createX3Logger } from '../src/winston.factory.js'

const tempDirs: string[] = []

function makeTempDir(): string {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x3-factory-test-'))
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

describe('createX3Logger', () => {
	it('writes strictly one level per log file with zero ANSI escape sequences', async () => {
		const logsDir = makeTempDir()
		const handle = createX3Logger({
			logsDir,
			enableConsole: false,
			enableFile: true,
			level: 'debug',
			enableDebugFile: true,
		})

		handle.logger.info('info-message', { context: 'App' })
		handle.logger.warn('warn-message', { context: 'App' })
		handle.logger.error('error-message', { context: 'App', stack: 'Error: x\n    at a.ts:1:1' })
		handle.logger.debug('debug-message', { context: 'App' })
		handle.logger.verbose('verbose-console-only', { context: 'App' })
		handle.table({ 服务: 'x3-sync', 状态: 'ready' }, { title: '启动摘要', context: 'Boot' })

		await handle.close()

		const files = fs.readdirSync(logsDir)
		const infoFile = files.find((f) => f.endsWith('-info.log'))
		const warnFile = files.find((f) => f.endsWith('-warn.log'))
		const errorFile = files.find((f) => f.endsWith('-error.log'))
		const debugFile = files.find((f) => f.endsWith('-debug.log'))

		expect(infoFile).toBeDefined()
		expect(warnFile).toBeDefined()
		expect(errorFile).toBeDefined()
		expect(debugFile).toBeDefined()
		if (!infoFile || !warnFile || !errorFile || !debugFile) {
			throw new Error('Expected all 4 level log files to exist')
		}

		const infoContent = fs.readFileSync(path.join(logsDir, infoFile), 'utf8')
		const warnContent = fs.readFileSync(path.join(logsDir, warnFile), 'utf8')
		const errorContent = fs.readFileSync(path.join(logsDir, errorFile), 'utf8')
		const debugContent = fs.readFileSync(path.join(logsDir, debugFile), 'utf8')

		expect(infoContent).toContain('info-message')
		expect(infoContent).toContain('──── 启动摘要')
		expect(infoContent).not.toContain('warn-message')
		expect(infoContent).not.toContain('error-message')
		expect(infoContent).not.toContain('debug-message')

		expect(warnContent).toContain('warn-message')
		expect(warnContent).not.toContain('info-message')
		expect(warnContent).not.toContain('error-message')

		expect(errorContent).toContain('error-message')
		expect(errorContent).toContain('at a.ts:1:1')
		expect(errorContent).not.toContain('warn-message')

		expect(debugContent).toContain('debug-message')
		expect(debugContent).not.toContain('verbose-console-only')
		expect(debugContent).not.toContain('info-message')

		const ansiPattern = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`)
		for (const content of [infoContent, warnContent, errorContent, debugContent]) {
			expect(ansiPattern.test(content)).toBe(false)
		}
	})

	it('sets silent mode and skips file creation when enableConsole and enableFile are false', async () => {
		const handle = createX3Logger({
			enableConsole: false,
			enableFile: false,
		})

		expect(handle.logger.silent).toBe(true)
		expect(handle.logsDir).toBeUndefined()
		await expect(handle.close()).resolves.toBeUndefined()
	})
})
