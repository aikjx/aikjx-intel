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
import { MESSAGES, type Lang } from '../i18n'
import type { OpenSourceTool, ToolCategory } from '../types/intel'

interface ToolsViewProps {
  lang: Lang
  tools: OpenSourceTool[]
  highlightedId?: string
}

export function ToolsView({ lang, tools, highlightedId }: ToolsViewProps) {
  const tt = MESSAGES[lang].tools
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
            {tt.title}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {tt.desc}
          </p>
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tt.searchPlaceholder}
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
          {tt.all} ({tools.length})
        </button>
        {(Object.keys(tt.categories) as ToolCategory[]).map((cat) => {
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
              {tt.categories[cat]} ({count})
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
                        {tt.kinds[tool.kind]}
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
                    {tt.visit} <ExternalLink className="h-3.5 w-3.5" />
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
                        <Check className="h-3 w-3 text-emerald-400" /> {tt.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> {tt.copy}
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-3 rounded-xl bg-indigo-50/70 px-3 py-2 text-xs leading-relaxed text-indigo-950 dark:bg-indigo-950/30 dark:text-indigo-200">
                  <strong>{tt.guideLabel}</strong>
                  {tool.quickStart}
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <ThumbsUp className="h-3 w-3" /> {tt.prosLabel}
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {tool.pros.map((p) => (
                        <li key={p}>• {p}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-3 w-3" /> {tt.caveatsLabel}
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
                <span>{tt.pricingLabel}{tool.pricing}</span>
                <span>{tt.altLabel}{tool.alternatives.join(' · ')}</span>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
