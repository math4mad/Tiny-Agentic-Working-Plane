/**
 * API 文档状态 Hook：加载 `docs:info` 并提供手动刷新。
 */
import { useCallback, useEffect, useState } from 'react'
import { fetchDocsInfo } from '@/api/docs'
import type { DocsInfo } from '@/shared/docsApi'

/** API 文档状态与刷新函数。 */
export interface DocsInfoState {
  info: DocsInfo | null
  loading: boolean
  error: string | null
  reload: () => void
}

/** 读取本地 API 文档服务状态；组件卸载后忽略过期的响应。 */
export function useDocsInfo(): DocsInfoState {
  const [info, setInfo] = useState<DocsInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    void fetchDocsInfo()
      .then((next) => {
        if (!alive) return
        setInfo(next)
        setError(null)
      })
      .catch((cause: unknown) => {
        if (!alive) return
        setError(cause instanceof Error ? cause.message : String(cause))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [tick])

  const reload = useCallback(() => setTick((value) => value + 1), [])

  return { info, loading, error, reload }
}
