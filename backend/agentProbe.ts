/**
 * 探测本机 pi CLI：是否安装、版本、可执行路径，以及是否已有凭证。
 *
 * 只做轻量探测（`pi --version` 与读取 auth.json 大小），不启动 RPC 会话。
 */

/** 探测结果。 */
export interface PiProbe {
  installed: boolean
  version: string | null
  loggedIn: boolean | null
  binary: string | null
  error: string | null
}

/** 单次命令执行结果。 */
interface RunResult {
  code: number | null
  out: string
  err: string
}

/** 探测命令的超时时间（毫秒）。 */
const TIMEOUT_MS = 5_000

/** 运行一条只读命令并收集 stdout / stderr。 */
async function run(argv: string[], timeoutMs = TIMEOUT_MS): Promise<RunResult> {
  let proc: TjsProcess
  try {
    proc = tjs.spawn(argv, { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
  } catch (error) {
    return { code: null, out: '', err: error instanceof Error ? error.message : String(error) }
  }
  const reading = Promise.all([
    proc.stdout ? proc.stdout.text() : Promise.resolve(''),
    proc.stderr ? proc.stderr.text() : Promise.resolve(''),
    proc.wait(),
  ])
  let timer: ReturnType<typeof setTimeout> | null = null
  const guard = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), timeoutMs)
  })
  try {
    const result = await Promise.race([reading, guard])
    if (result === 'timeout') {
      try {
        proc.kill()
      } catch {
        // 进程已退出
      }
      return { code: null, out: '', err: 'timeout' }
    }
    const [out, err, status] = result
    return { code: status.exit_status, out, err }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** 判断路径是否为普通文件（存在且不是目录）。 */
async function isFile(path: string): Promise<boolean> {
  try {
    const info = await tjs.stat(path)
    return info.isDirectory ? false : true
  } catch {
    return false
  }
}

/** 按顺序找到第一个存在的可执行文件。 */
async function firstExisting(paths: string[]): Promise<string | null> {
  for (const path of paths) {
    if (await isFile(path)) return path
  }
  return null
}

/** 读取文件大小；不存在时返回 0。 */
async function fileSize(path: string): Promise<number> {
  try {
    return (await tjs.stat(path)).size
  } catch {
    return 0
  }
}

/** 从版本输出中提取 `1.11.0` 形式的版本号。 */
function parseVersion(text: string): string | null {
  const match = /(\d+\.\d+(?:\.\d+)?)/.exec(text)
  return match ? match[1] : null
}

/** 按 home 与 PATH 搜索 pi 并探测版本 / 登录状态。 */
export async function probePi(home: string): Promise<PiProbe> {
  const env = (tjs.env ?? {}) as Record<string, string | undefined>
  const pathDirs = String(env.PATH ?? '')
    .split(':')
    .filter(Boolean)
  const searchDirs = [
    `${home}/.pi/agent/bin`,
    `${home}/.local/bin`,
    '/opt/homebrew/bin',
    '/usr/local/bin',
    ...pathDirs,
  ]
  const binary = await firstExisting(searchDirs.map((dir) => `${dir}/pi`))
  if (!binary) {
    return { installed: false, version: null, loggedIn: false, binary: null, error: null }
  }

  const version = await run([binary, '--version'])
  const installed = version.code === 0
  // pi 把 provider 凭证放在一个 JSON 文件里；空文件 / 不存在视为未登录。
  const loggedIn = (await fileSize(`${home}/.pi/agent/auth.json`)) > 2
  return {
    installed,
    version: installed ? parseVersion(version.out || version.err) : null,
    loggedIn,
    binary,
    error: installed ? null : (version.err.trim().split('\n')[0] || 'version check failed'),
  }
}
