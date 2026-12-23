/**
 * 任务数据的 React Query 封装。
 *
 * 边界约定：任务集合属于「服务端状态」，只通过这里读写；
 * Redux 不保存任务副本，避免两份真相。
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TaskDraft, TaskId, TaskPatch } from '@/domain/task'
import { createTask, fetchTasks, removeTask, taskKeys, updateTask } from '@/api/tasks'

/** 读取全部任务。 */
export function useTasks() {
  return useQuery({
    queryKey: taskKeys.all,
    queryFn: fetchTasks,
  })
}

/** 创建任务，成功后让任务集合失效并重新拉取。 */
export function useCreateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft: TaskDraft) => createTask(draft),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all }),
  })
}

/** 局部更新任务（勾选完成、改日期、改归属、改标题与备注都走这里）。 */
export function useUpdateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: TaskId; patch: TaskPatch }) => updateTask(id, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all }),
  })
}

/** 删除任务。 */
export function useDeleteTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: TaskId) => removeTask(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all }),
  })
}
