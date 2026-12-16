import { useEffect, useMemo, useState } from 'react'
import { Search, X, Radio, Wrench, BrainCircuit, ArrowRight } from 'lucide-react'
import { MESSAGES, type Lang } from '../i18n'
import type { LearnNode, OpenSourceTool, RadarSignal } from '../types/intel'

interface CommandSearchModalProps {
  lang: Lang
  open: boolean
  onClose: () => void
  signals: RadarSignal[]
  tools: OpenSourceTool[]
  learnNodes: LearnNode[]
  onSelectSignal: (id: string) => void
  onSelectTool: (id: string) => void
  onSelectLearn: (id: string) => void
}

export function CommandSearchModal({
  lang,
  open,
  onClose,
  signals,
  tools,
  learnNodes,
  onSelectSignal,
  onSelectTool,
  onSelectLearn,
}: CommandSearchModalProps) {
  const t = MESSAGES[lang]
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matchSignal = signals
      .filter(
        (s) =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.project.toLowerCase().includes(q) ||
          s.tags.some((t) => t.toLowerCase().includes(q)),
      )
      .slice(0, 5)
    const matchTools = tools
      .filter(
        (t) =>
          !q ||
          t.name.toLowerCase().includes(q) ||
          t.tagline.toLowerCase().includes(q) ||
          t.installCommand.toLowerCase().includes(q),
      )
      .slice(0, 4)
    const matchLearn = learnNodes
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.subtitle.toLowerCase().includes(q) ||
          n.intuition.toLowerCase().includes(q),
      )
      .slice(0, 4)
    return { matchSignal, matchTools, matchLearn }
  }, [query, signals, tools, learnNodes])

  if (!open) return null

  const total =
    results.matchSignal.length + results.matchTools.length + results.matchLearn.length

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 outline-none dark:text-slate-100"
          />
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {total === 0 && (
            <div className="py-10 text-center text-sm text-slate-500">
              {t.searchEmpty}
            </div>
          )}

          {results.matchSignal.length > 0 && (
            <div className="mb-4">
              <div className="mb-1.5 px-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                {t.nav.radar}
              </div>
              {results.matchSignal.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    onSelectSignal(s.id)
                    onClose()
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Radio className="h-4 w-4 shrink-0 text-indigo-500" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {s.title}
                      </div>
                      <div className="truncate text-xs text-slate-500">{s.project}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {results.matchTools.length > 0 && (
            <div className="mb-4">
              <div className="mb-1.5 px-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                {t.nav.tools}
              </div>
              {results.matchTools.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    onSelectTool(t.id)
                    onClose()
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Wrench className="h-4 w-4 shrink-0 text-emerald-500" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {t.name}
                      </div>
                      <div className="truncate text-xs text-slate-500">{t.tagline}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {results.matchLearn.length > 0 && (
            <div>
              <div className="mb-1.5 px-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                {t.nav.learn}
              </div>
              {results.matchLearn.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    onSelectLearn(n.id)
                    onClose()
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <BrainCircuit className="h-4 w-4 shrink-0 text-violet-500" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {n.title}
                      </div>
                      <div className="truncate text-xs text-slate-500">{n.subtitle}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
