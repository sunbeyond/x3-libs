import 'reflect-metadata'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Injectable, Module } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { afterEach, describe, expect, it } from 'vitest'
import {
	X3_LOGGER_HANDLE,
	type X3LoggerHandle,
	X3LoggerModule,
	type X3LoggerOptions,
	X3LoggerService,
} from '../src/index.js'

const tempDirs: string[] = []

function makeTempDir(): string {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x3-nest-test-'))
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

@Injectable()
class MockConfigService {
	constructor(private readonly logsDir: string) {}

	getLogsDir(): string {
		return this.logsDir
	}
}

@Module({
	providers: [
		{
			provide: MockConfigService,
			useFactory: (): MockConfigService => new MockConfigService(makeTempDir()),
		},
	],
	exports: [MockConfigService],
})
class MockConfigModule {}

describe('X3LoggerModule & X3LoggerService', () => {
	it('supports forRoot, NestJS LoggerService overloads, fatal(), and shutdown flush', async () => {
		const logsDir = makeTempDir()
		const moduleRef = await Test.createTestingModule({
			imports: [
				X3LoggerModule.forRoot({
					logsDir,
					enableConsole: false,
					enableFile: true,
					level: 'debug',
				}),
			],
		}).compile()

		const logger = moduleRef.get(X3LoggerService)
		const handle = moduleRef.get<X3LoggerHandle>(X3_LOGGER_HANDLE)
		moduleRef.useLogger(logger)
		moduleRef.enableShutdownHooks()
		await moduleRef.init()

		expect(handle).toBe(logger.handle)

		const circular: Record<string, unknown> = { ok: true }
		circular.self = circular

		logger.log('bootstrapped', 'Bootstrap')
		logger.log('payload', circular, 'PayloadCtx')
		logger.warn('low memory', 'HealthCheck')
		logger.error('simple failure', 'OrderService')
		logger.error('traced failure', 'Error: boom\n    at run.ts:10:5', 'OrderService')
		logger.error(new Error('err instance'), 'ErrorInstanceCtx')
		logger.fatal('critical panic', 'Kernel')
		logger.table({ module: 'orders', ready: true }, { title: 'Init' })

		await moduleRef.close()

		const files = fs.readdirSync(logsDir)
		const infoFile = files.find((f) => f.endsWith('-info.log'))
		const warnFile = files.find((f) => f.endsWith('-warn.log'))
		const errorFile = files.find((f) => f.endsWith('-error.log'))

		expect(infoFile).toBeDefined()
		expect(warnFile).toBeDefined()
		expect(errorFile).toBeDefined()
		if (!infoFile || !warnFile || !errorFile) {
			throw new Error('Expected info, warn, and error log files to exist')
		}

		const infoContent = fs.readFileSync(path.join(logsDir, infoFile), 'utf8')
		const warnContent = fs.readFileSync(path.join(logsDir, warnFile), 'utf8')
		const errorContent = fs.readFileSync(path.join(logsDir, errorFile), 'utf8')

		expect(infoContent).toContain('[info] [Bootstrap]: bootstrapped')
		expect(infoContent).toContain('[info] [PayloadCtx]: payload {"ok":true,"self":"[Circular]"}')
		expect(infoContent).toContain('module : orders')

		expect(warnContent).toContain('[warn] [HealthCheck]: low memory')

		expect(errorContent).toContain('[error] [OrderService]: simple failure')
		expect(errorContent).toContain('[error] [OrderService]: traced failure\nError: boom\n    at run.ts:10:5')
		expect(errorContent).toContain('[error] [ErrorInstanceCtx]: Error: err instance')
		expect(errorContent).toContain('[error] [Kernel]: [FATAL] critical panic')
	})

	it('supports forRootAsync with strongly typed ConfigService factory', async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [
				X3LoggerModule.forRootAsync({
					imports: [MockConfigModule],
					inject: [MockConfigService],
					useFactory: (config: MockConfigService): X3LoggerOptions => ({
						logsDir: config.getLogsDir(),
						enableConsole: false,
						enableFile: true,
					}),
				}),
			],
		}).compile()

		const logger = moduleRef.get(X3LoggerService)
		const config = moduleRef.get(MockConfigService)

		expect(logger.logsDir).toBe(path.resolve(config.getLogsDir()))
		logger.log('async configured', 'AsyncInit')
		await moduleRef.close()

		const files = fs.readdirSync(config.getLogsDir())
		const infoFile = files.find((f) => f.endsWith('-info.log'))
		expect(infoFile).toBeDefined()
		if (!infoFile) {
			throw new Error('Expected info log file to exist')
		}
		const content = fs.readFileSync(path.join(config.getLogsDir(), infoFile), 'utf8')
		expect(content).toContain('[info] [AsyncInit]: async configured')
	})
})
