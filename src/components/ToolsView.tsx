import { useMemo, useState } from 'react'
import { Check, Copy, ExternalLink, Terminal, ThumbsUp, AlertCircle } from 'lucide-react'
import type { OpenSourceTool } from '../types/intel'

interface ToolsViewProps {
  tools: OpenSourceTool[]
  highlightedId?: string
}

const CATEGORY_LABELS: Record<OpenSourceTool['category'], string> = {
  'ai-runtime': 'AI 推理引擎',
  'system-ops': '系统优化与诊断',
  'dev-infra': '开发基建',
  'agent-mcp': 'Agent / MCP',
}

export function ToolsView({ tools, highlightedId }: ToolsViewProps) {
  const [category, setCategory] = useState<'all' | OpenSourceTool['category']>('all')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const list = useMemo(() => {
    if (category === 'all') return tools
    return tools.filter((t) => t.category === category)
  }, [tools, category])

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
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            开源工具与实战避坑库
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            只收录真实可用、无商业捆绑的开源工具，附安装命令、实操建议与已知局限。
          </p>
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
          {(Object.keys(CATEGORY_LABELS) as OpenSourceTool['category'][]).map((cat) => {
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
                {CATEGORY_LABELS[cat]}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {list.map((tool) => (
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
                  className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-indigo-600 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
                  aria-label={`打开 ${tool.name} GitHub 仓库`}
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>

              {/* Install command */}
              <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-slate-950 px-3.5 py-2.5 text-slate-100">
                <div className="flex min-w-0 items-center gap-2">
                  <Terminal className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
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
                <strong>实操建议：</strong>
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
                    <AlertCircle className="h-3 w-3" /> 注意事项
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
              <span>平台：{tool.platforms.join(' / ')}</span>
              <span>同类平替：{tool.alternatives.join(' · ')}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
