export { getLoggerPrefix, resolveAppInfo, resolveAppVersion } from './app-info.js'
export { AppLauncher, launchApp } from './launcher.js'
export { adaptToLauncherLogger } from './logger-adapter.js'
export type {
	AppInfo,
	CleanupFn,
	ErrorHookFn,
	InitModuleFn,
	LaunchContext,
	LauncherConfigLike,
	LauncherLogger,
	LauncherLoggerInput,
	LauncherOptions,
	LogMethodLoggerLike,
	ResolvedAppInfo,
} from './types.js'
