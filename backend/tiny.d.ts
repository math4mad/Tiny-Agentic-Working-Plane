/**
 * TinyJS 后端运行时的最小类型声明。
 *
 * 后端代码运行在 txiki.js 中，`tjs` 是宿主注入的全局对象；
 * 这里只声明本项目实际用到的部分，完整定义见 tinyjs.app/api。
 */

/** 应用的标准目录。 */
declare interface TinyPaths {
  data: string
  home: string
  cache: string
}

/** `app.info()` 的返回。 */
declare interface TinyAppInfo {
  version: string
}

/** 后端持有的应用句柄（`init`、api 处理器与事件回调的第一个参数来源）。 */
declare interface TinyApp {
  paths(): Promise<TinyPaths>
  info(): Promise<TinyAppInfo>
  store: {
    get(key: string): Promise<unknown>
    set(key: string, value: unknown): Promise<void>
  }
  push(channel: string, payload?: unknown): void
}

/** 后端 api 处理器签名。 */
declare type TinyApiHandler = (payload: any, app: TinyApp) => unknown | Promise<unknown>

/** `tjs.serve()` 返回的服务器句柄。 */
declare interface TjsServer {
  port: number
  close(): Promise<void>
}

/** `tjs.serve()` 的参数。 */
declare interface TjsServeOptions {
  fetch: (request: Request) => Response | Promise<Response>
  port: number
  listenIp?: string
}

/** 目录项。 */
declare interface TjsDirEnt {
  name: string
  isFile: boolean
  isDirectory: boolean
}

/** `tjs.readDir()` 返回的目录句柄。 */
declare interface TjsDirHandle extends AsyncIterableIterator<TjsDirEnt> {
  close(): Promise<void>
}

/** 子进程输出流。 */
declare interface TjsProcessStream {
  text(): Promise<string>
}

/** 子进程句柄。 */
declare interface TjsProcess {
  pid: number
  stdout: TjsProcessStream | null
  stderr: TjsProcessStream | null
  wait(): Promise<{ exit_status: number }>
  kill(signal?: string): void
}

/** txiki.js 注入的全局对象（仅声明本项目用到的成员）。 */
declare const tjs: {
  makeDir(path: string, options?: { recursive?: boolean }): Promise<void>
  readFile(path: string): Promise<Uint8Array>
  writeFile(path: string, data: string | Uint8Array): Promise<void>
  stat(path: string): Promise<{ size: number; isDirectory: boolean; mtim?: Date }>
  remove(path: string, options?: { force?: boolean; recursive?: boolean }): Promise<void>
  rename(from: string, to: string): Promise<void>
  readDir(path: string): Promise<TjsDirHandle>
  spawn(
    args: string | string[],
    options?: {
      cwd?: string
      stdin?: 'inherit' | 'pipe' | 'ignore'
      stdout?: 'inherit' | 'pipe' | 'ignore'
      stderr?: 'inherit' | 'pipe' | 'ignore'
    },
  ): TjsProcess
  serve(options: TjsServeOptions): TjsServer
}
