/**
 * 后端 stdio 传输的公共管道：把字节流按行读取，并把 JSON 记录按顺序写回子进程。
 *
 * 常驻 pi 使用 JSONL（每行一个 JSON 记录）协议；这里只负责「字节 ↔ 行」的
 * 转换与写入串行化，不包含任何业务语义。
 */

const encoder = new TextEncoder()

/** 可供按行读取的最小字节流接口（真实 tjs 与 smoke 桩共用）。 */
export interface LineReadable {
  getReader(): {
    read(): Promise<{ value?: Uint8Array; done: boolean }>
    releaseLock?(): void
  }
}

/**
 * 把字节流按换行（LF / CRLF）拆成完整行并逐行回调；EOF 时刷新残留片段。
 *
 * 读取在后台进行；管道被关闭时静默结束，由等待进程退出的地方统一报错。
 */
export function readLines(stream: LineReadable | null | undefined, onLine: (line: string) => void): void {
  if (!stream) return
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  void (async () => {
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        if (!value) continue
        pending += decoder.decode(value, { stream: true })
        const parts = pending.split('\n')
        pending = parts.pop() ?? ''
        for (const line of parts) {
          const clean = line.endsWith('\r') ? line.slice(0, -1) : line
          if (clean.trim()) onLine(clean)
        }
      }
      if (pending.trim()) onLine(pending.trim())
    } catch {
      // 子进程退出导致管道关闭；由 wait() 统一收尾。
    }
  })()
}

/** 可供写入字节的最小流接口。 */
export interface LineWritable {
  getWriter(): {
    write(chunk: Uint8Array): Promise<void>
    releaseLock?(): void
    close?(): Promise<void>
  }
}

/**
 * 按行写入 JSON 记录到子进程 stdin。
 *
 * 所有写入排在同一条 Promise 队列上，保证 prompt / 控制记录不会互相超车；
 * 管道关闭后释放 writer，下次写入重新获取，避免永久失败。
 */
export class JsonLineWriter {
  private writer: ReturnType<LineWritable['getWriter']> | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private readonly stream: LineWritable | null

  constructor(stream: LineWritable | null | undefined) {
    this.stream = stream ?? null
  }

  /** 排入一条记录；返回的 Promise 在写入完成后结算（出错时静默吞掉）。 */
  write(payload: unknown): Promise<void> {
    this.queue = this.queue
      .then(async () => {
        if (!this.stream) return
        if (!this.writer) this.writer = this.stream.getWriter()
        await this.writer.write(encoder.encode(`${JSON.stringify(payload)}\n`))
      })
      .catch(() => {
        try {
          this.writer?.releaseLock?.()
        } catch {
          // 已释放
        }
        this.writer = null
      })
    return this.queue as Promise<void>
  }
}
