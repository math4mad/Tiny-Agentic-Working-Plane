/**
 * 极简 Markdown 渲染器。
 *
 * 只覆盖协作记录常用的语法（标题、列表、引用、代码、粗斜体、链接），
 * 用 React 元素而不是 `dangerouslySetInnerHTML`，避免把用户输入当 HTML 执行。
 */
import { Fragment, useMemo, type ReactNode } from 'react'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

/** 解析后的块。 */
type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'quote'; lines: string[] }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'table'; header: string[]; rows: string[][] }
  | { type: 'code'; text: string }
  | { type: 'hr' }

const BLOCK_START = /^(#{1,6}\s|```|>\s?|\s*[-*+]\s+|\s*\d+[.)]\s+|(---|\*\*\*|___)\s*$|\|)/

/** 拆分表格行。 */
function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

/** 判断一行是否为表格分隔行（`| --- | :---: |`）。 */
function isTableDivider(line: string): boolean {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)
}

/** 把 Markdown 切成块。 */
function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]
    if (line.trim().length === 0) {
      index += 1
      continue
    }

    if (line.startsWith('```')) {
      const buffer: string[] = []
      index += 1
      while (index < lines.length && !lines[index].startsWith('```')) {
        buffer.push(lines[index])
        index += 1
      }
      index += 1
      blocks.push({ type: 'code', text: buffer.join('\n') })
      continue
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    if (heading !== null) {
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] })
      index += 1
      continue
    }

    if (/^(---|\*\*\*|___)\s*$/.test(line)) {
      blocks.push({ type: 'hr' })
      index += 1
      continue
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = []
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        quote.push(lines[index].replace(/^>\s?/, ''))
        index += 1
      }
      blocks.push({ type: 'quote', lines: quote })
      continue
    }

    if (/^\s*\|/.test(line) && index + 1 < lines.length && isTableDivider(lines[index + 1])) {
      const header = splitRow(line)
      index += 2
      const rows: string[][] = []
      while (index < lines.length && /^\s*\|/.test(lines[index])) {
        rows.push(splitRow(lines[index]))
        index += 1
      }
      blocks.push({ type: 'table', header, rows })
      continue
    }

    const ordered = /^\s*\d+[.)]\s+/.test(line)
    const bulleted = /^\s*[-*+]\s+/.test(line)
    if (ordered || bulleted) {
      const items: string[] = []
      const pattern = ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/
      while (index < lines.length && pattern.test(lines[index])) {
        items.push(lines[index].replace(pattern, ''))
        index += 1
      }
      blocks.push({ type: 'list', ordered, items })
      continue
    }

    const paragraph: string[] = []
    while (
      index < lines.length &&
      lines[index].trim().length > 0 &&
      !(paragraph.length > 0 && BLOCK_START.test(lines[index]))
    ) {
      paragraph.push(lines[index])
      index += 1
    }
    blocks.push({ type: 'paragraph', text: paragraph.join('\n') })
  }

  return blocks
}

/** 行内语法：粗体、斜体、行内代码、链接。 */
const INLINE = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g

/** 渲染一行里的行内元素。 */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(INLINE).map((part, index) => {
    const key = `${keyPrefix}-${index}`
    if (part === '') return null

    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={key}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
          {part.slice(1, -1)}
        </code>
      )
    }
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    if (link !== null) {
      return (
        <a
          key={key}
          href={link[2]}
          target="_blank"
          rel="noreferrer"
          className="text-primary underline-offset-2 hover:underline"
        >
          {link[1]}
        </a>
      )
    }
    return <Fragment key={key}>{part}</Fragment>
  })
}

/** Markdown 渲染属性。 */
export interface MarkdownViewProps {
  markdown: string
  className?: string
}

/** 渲染 Markdown；空内容显示占位提示。 */
export function MarkdownView({ markdown, className }: MarkdownViewProps) {
  const { t } = useT()
  const blocks = useMemo(() => parseBlocks(markdown), [markdown])

  if (blocks.length === 0) {
    return (
      <p className={cn('text-[12px] text-muted-foreground/70', className)}>{t('暂无内容')}</p>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2 text-[12.5px] leading-5 text-foreground/90', className)}>
      {blocks.map((block, index) => {
        const key = `block-${index}`
        switch (block.type) {
          case 'heading': {
            const size =
              block.level <= 1
                ? 'text-[18px] leading-7'
                : block.level === 2
                  ? 'text-[15px] leading-6'
                  : 'text-[13.5px]'
            return (
              <p key={key} className={cn('font-semibold', size)}>
                {renderInline(block.text, key)}
              </p>
            )
          }
          case 'paragraph':
            return (
              <p key={key} className="whitespace-pre-wrap">
                {renderInline(block.text, key)}
              </p>
            )
          case 'quote':
            return (
              <blockquote
                key={key}
                className="border-l-2 border-border pl-2.5 text-muted-foreground"
              >
                {block.lines.map((line, lineIndex) => (
                  <p key={`${key}-${lineIndex}`}>{renderInline(line, `${key}-${lineIndex}`)}</p>
                ))}
              </blockquote>
            )
          case 'list': {
            const ListTag = block.ordered ? 'ol' : 'ul'
            return (
              <ListTag
                key={key}
                className={cn('flex flex-col gap-0.5 pl-4', block.ordered ? 'list-decimal' : 'list-disc')}
              >
                {block.items.map((item, itemIndex) => (
                  <li key={`${key}-${itemIndex}`}>{renderInline(item, `${key}-${itemIndex}`)}</li>
                ))}
              </ListTag>
            )
          }
          case 'table':
            return (
              <div key={key} className="overflow-x-auto">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead>
                    <tr>
                      {block.header.map((cell, cellIndex) => (
                        <th
                          key={`${key}-h-${cellIndex}`}
                          className="border-b border-border/80 px-2 py-1 text-left font-medium text-muted-foreground"
                        >
                          {renderInline(cell, `${key}-h-${cellIndex}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr key={`${key}-r-${rowIndex}`} className="border-b border-border/50 last:border-0">
                        {row.map((cell, cellIndex) => (
                          <td
                            key={`${key}-r-${rowIndex}-${cellIndex}`}
                            className="px-2 py-1 align-top"
                          >
                            {renderInline(cell, `${key}-r-${rowIndex}-${cellIndex}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          case 'code':
            return (
              <pre
                key={key}
                className="overflow-x-auto rounded-md bg-muted/60 px-2.5 py-2 font-mono text-[11px] leading-4.5"
              >
                {block.text}
              </pre>
            )
          case 'hr':
            return <hr key={key} className="border-border/70" />
        }
      })}
    </div>
  )
}
