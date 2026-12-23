// FP: fp-ts (Either, Option, NonEmptyArray, pipe) - 表单校验与错误收集。
import * as E from 'fp-ts/Either'
import * as NEA from 'fp-ts/NonEmptyArray'
import * as O from 'fp-ts/Option'
import { pipe } from 'fp-ts/function'
import { isIsoDate, type IsoDate } from './date'
import type { TaskBucket, TaskDraft } from './task'

/** 可能校验失败的字段名。 */
export type TaskField = 'title' | 'notes' | 'dueDate' | 'tags'

/** 单条校验错误：字段 + 可读提示，直接用于表单展示。 */
export interface ValidationError {
  field: TaskField
  message: string
}

/** 校验通过后的草稿：所有可选字段都已补齐为确定值。 */
export interface NormalizedTaskDraft {
  title: string
  notes: string
  bucket: TaskBucket
  dueDate: IsoDate | null
  tags: string[]
}

/** 标签数量与单个标签长度的上限，避免任务卡被标签淹没。 */
export const MAX_TAGS = 8
export const MAX_TAG_LENGTH = 24

/** 把逗号 / 空格 / `#` 分隔的标签输入解析为去重后的标签数组。 */
export function parseTags(input: string): string[] {
  const tags = input
    .split(/[,，\s#]+/)
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0)
  return [...new Set(tags)]
}

/**
 * 校验并规范化任务草稿。
 *
 * 采用「先收集全部错误、再一次性返回」的策略：表单可以同时高亮多个字段，
 * 而不是让用户修一个错、再发现下一个。
 */
export function validateTaskDraft(
  draft: TaskDraft,
): E.Either<NEA.NonEmptyArray<ValidationError>, NormalizedTaskDraft> {
  const title = draft.title.trim()
  const tags = draft.tags ?? []
  const dueDate = draft.dueDate ?? null
  const errors: ValidationError[] = []

  if (title.length === 0) {
    errors.push({ field: 'title', message: '任务标题不能为空' })
  } else if (title.length > 140) {
    errors.push({ field: 'title', message: '标题不能超过 140 个字符' })
  }

  if (dueDate !== null && !isIsoDate(dueDate)) {
    errors.push({ field: 'dueDate', message: '日期格式应为 yyyy-mm-dd' })
  }

  if (tags.length > MAX_TAGS) {
    errors.push({ field: 'tags', message: `最多添加 ${MAX_TAGS} 个标签` })
  } else if (tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
    errors.push({ field: 'tags', message: `单个标签不能超过 ${MAX_TAG_LENGTH} 个字符` })
  }

  const normalized: NormalizedTaskDraft = {
    title,
    notes: draft.notes?.trim() ?? '',
    bucket: draft.bucket ?? 'inbox',
    dueDate,
    tags,
  }

  return pipe(
    NEA.fromArray(errors),
    O.match(
      () => E.right(normalized),
      (issues) => E.left(issues),
    ),
  )
}

/** 取出第一条错误信息，用于快速提示（例如快速添加输入框下方）。 */
export function firstErrorMessage(
  result: E.Either<NEA.NonEmptyArray<ValidationError>, unknown>,
): string | null {
  return pipe(
    result,
    E.fold(
      (issues) => NEA.head(issues).message,
      () => null,
    ),
  )
}
