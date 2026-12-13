import { type DynamicModule, type FactoryProvider, Module, type ModuleMetadata, type Provider } from '@nestjs/common'
import { LOGGER_HANDLE, LOGGER_OPTIONS } from './constants.js'
import type { LoggerHandle, LoggerOptions } from './interfaces.js'
import { AppLogger } from './logger.service.js'

export interface LoggerAsyncOptions {
	isGlobal?: boolean
	imports?: ModuleMetadata['imports']
	inject?: FactoryProvider<LoggerOptions>['inject']
	useFactory: FactoryProvider<LoggerOptions>['useFactory']
}

@Module({})
export class LoggerModule {
	static forRoot(options: LoggerOptions = {}): DynamicModule {
		const isGlobal = options.isGlobal ?? true

		const optionsProvider: Provider<LoggerOptions> = {
			provide: LOGGER_OPTIONS,
			useValue: options,
		}

		const handleProvider: Provider<LoggerHandle> = {
			provide: LOGGER_HANDLE,
			inject: [AppLogger],
			useFactory: (service: AppLogger): LoggerHandle => service.handle,
		}

		return {
			module: LoggerModule,
			global: isGlobal,
			providers: [optionsProvider, AppLogger, handleProvider],
			exports: [LOGGER_OPTIONS, AppLogger, LOGGER_HANDLE],
		}
	}

	static forRootAsync(options: LoggerAsyncOptions): DynamicModule {
		const isGlobal = options.isGlobal ?? true

		const optionsProvider: Provider<LoggerOptions> = {
			provide: LOGGER_OPTIONS,
			inject: options.inject ?? [],
			useFactory: options.useFactory,
		}

		const handleProvider: Provider<LoggerHandle> = {
			provide: LOGGER_HANDLE,
			inject: [AppLogger],
			useFactory: (service: AppLogger): LoggerHandle => service.handle,
		}

		return {
			module: LoggerModule,
			global: isGlobal,
			imports: options.imports ?? [],
			providers: [optionsProvider, AppLogger, handleProvider],
			exports: [LOGGER_OPTIONS, AppLogger, LOGGER_HANDLE],
		}
	}
}
