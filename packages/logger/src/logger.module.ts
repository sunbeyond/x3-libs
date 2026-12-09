import { type DynamicModule, Module, type Provider } from '@nestjs/common'
import { X3_LOGGER_HANDLE, X3_LOGGER_OPTIONS } from './constants.js'
import type { X3LoggerAsyncOptions, X3LoggerHandle, X3LoggerOptions } from './interfaces.js'
import { X3LoggerService } from './logger.service.js'

@Module({})
export class X3LoggerModule {
	static forRoot(options: X3LoggerOptions = {}): DynamicModule {
		const isGlobal = options.isGlobal ?? true

		const optionsProvider: Provider<X3LoggerOptions> = {
			provide: X3_LOGGER_OPTIONS,
			useValue: options,
		}

		const handleProvider: Provider<X3LoggerHandle> = {
			provide: X3_LOGGER_HANDLE,
			inject: [X3LoggerService],
			useFactory: (service: X3LoggerService): X3LoggerHandle => service.handle,
		}

		return {
			module: X3LoggerModule,
			global: isGlobal,
			providers: [optionsProvider, X3LoggerService, handleProvider],
			exports: [X3_LOGGER_OPTIONS, X3LoggerService, X3_LOGGER_HANDLE],
		}
	}

	static forRootAsync(options: X3LoggerAsyncOptions): DynamicModule {
		const isGlobal = options.isGlobal ?? true

		const optionsProvider: Provider<X3LoggerOptions> = {
			provide: X3_LOGGER_OPTIONS,
			inject: options.inject ?? [],
			useFactory: options.useFactory,
		}

		const handleProvider: Provider<X3LoggerHandle> = {
			provide: X3_LOGGER_HANDLE,
			inject: [X3LoggerService],
			useFactory: (service: X3LoggerService): X3LoggerHandle => service.handle,
		}

		return {
			module: X3LoggerModule,
			global: isGlobal,
			imports: options.imports ?? [],
			providers: [optionsProvider, X3LoggerService, handleProvider],
			exports: [X3_LOGGER_OPTIONS, X3LoggerService, X3_LOGGER_HANDLE],
		}
	}
}
