import { useMemo, useState } from 'react'
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Terminal,
  ThumbsUp,
} from 'lucide-react'
import type { OpenSourceTool, ToolCategory } from '../types/intel'

interface ToolsViewProps {
  tools: OpenSourceTool[]
  highlightedId?: string
}

const CATEGORY_LABELS: Record<ToolCategory, string> = {
  'llm-hub': '核心 AI 网站',
  'coding-agent': '编程与 Agent',
  'ai-runtime': '开源推理与视觉',
  'math-science': '数理与形式化科研',
  'system-ops': '系统优化与诊断',
  'dev-infra': '开发基建',
}

const KIND_LABELS: Record<OpenSourceTool['kind'], string> = {
  website: '在线官网',
  'open-source': '开源软件',
  hybrid: '网站 + 开源',
}

export function ToolsView({ tools, highlightedId }: ToolsViewProps) {
  const [category, setCategory] = useState<'all' | ToolCategory>('all')
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tools.filter((t) => {
      if (category !== 'all' && t.category !== category) return false
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) ||
        t.tagline.toLowerCase().includes(q) ||
        t.quickStart.toLowerCase().includes(q)
      )
    })
  }, [tools, category, query])

  const copyInstall = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1600)
    } catch {
      setCopiedId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            所有人的 AI 工具与核心网站大全
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            汇集全球主力大模型官网、AI 编程智能体、开源推理基建、数理科研与系统调优神器，一站直达并附避坑说明。
          </p>
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索 ChatGPT、Claude、Lean 4、vLLM..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 lg:w-64 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setCategory('all')}
          className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
            category === 'all'
              ? 'bg-slate-900 text-white dark:bg-indigo-500'
              : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          全部 ({tools.length})
        </button>
        {(Object.keys(CATEGORY_LABELS) as ToolCategory[]).map((cat) => {
          const count = tools.filter((t) => t.category === cat).length
          if (count === 0) return null
          return (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                category === cat
                  ? 'bg-slate-900 text-white dark:bg-indigo-500'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {CATEGORY_LABELS[cat]} ({count})
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {list.map((tool) => {
          const isUrl = tool.installCommand.startsWith('http')
          return (
            <article
              key={tool.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition dark:bg-slate-900/80 ${
                highlightedId === tool.id
                  ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {tool.name}
                      </h3>
                      <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
                        {KIND_LABELS[tool.kind]}
                      </span>
                      <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        {tool.license}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {tool.tagline}
                    </p>
                  </div>
                  <a
                    href={tool.repo}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:text-indigo-400"
                  >
                    直达 <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-slate-950 px-3.5 py-2.5 text-slate-100">
                  <div className="flex min-w-0 items-center gap-2">
                    {isUrl ? (
                      <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <Terminal className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                    )}
                    <code className="truncate font-mono text-xs">{tool.installCommand}</code>
                  </div>
                  <button
                    onClick={() => copyInstall(tool.id, tool.installCommand)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] hover:bg-slate-700"
                  >
                    {copiedId === tool.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> 已复制
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> 复制
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-3 rounded-xl bg-indigo-50/70 px-3 py-2 text-xs leading-relaxed text-indigo-950 dark:bg-indigo-950/30 dark:text-indigo-200">
                  <strong>使用与选型建议：</strong>
                  {tool.quickStart}
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <ThumbsUp className="h-3 w-3" /> 核心优势
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {tool.pros.map((p) => (
                        <li key={p}>• {p}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-3 w-3" /> 留意事项
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {tool.caveats.map((c) => (
                        <li key={c}>• {c}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500 dark:border-slate-800">
                <span>收费/模式：{tool.pricing}</span>
                <span>平替：{tool.alternatives.join(' · ')}</span>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
