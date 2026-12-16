import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GitCompare,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Tag,
} from 'lucide-react'
import { MESSAGES, type Lang } from '../i18n'
import type { RadarSignal, SignalSeverity, SyncStatusReport } from '../types/intel'

interface RadarViewProps {
  lang: Lang
  signals: RadarSignal[]
  syncStatus: SyncStatusReport
  selectedId: string
  onSelectId: (id: string) => void
  watchedProjects: string[]
  onToggleWatch: (project: string) => void
}

const SEVERITY_BADGES: Record<SignalSeverity, string> = {
  breaking: 'bg-rose-500/10 text-rose-600 border-rose-500/25 dark:text-rose-400',
  security: 'bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-300',
  pricing: 'bg-violet-500/10 text-violet-600 border-violet-500/25 dark:text-violet-300',
  release: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300',
  paper: 'bg-sky-500/10 text-sky-700 border-sky-500/25 dark:text-sky-300',
}

export function RadarView({
  lang,
  signals,
  syncStatus,
  selectedId,
  onSelectId,
  watchedProjects,
  onToggleWatch,
}: RadarViewProps) {
  const tr = MESSAGES[lang].radar
  const [severityFilter, setSeverityFilter] = useState<'all' | SignalSeverity>('all')
  const [keyword, setKeyword] = useState('')
  const [copiedCmd, setCopiedCmd] = useState(false)

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    return signals.filter((s) => {
      if (severityFilter !== 'all' && s.severity !== severityFilter) return false
      if (!q) return true
      return (
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.project.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [signals, severityFilter, keyword])

  const active = useMemo(
    () => filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? signals[0],
    [filtered, selectedId, signals],
  )

  const copyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd)
      setCopiedCmd(true)
      setTimeout(() => setCopiedCmd(false), 1800)
    } catch {
      setCopiedCmd(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* AI Daily Sync Telemetry Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-sm backdrop-blur-sm md:flex-row md:items-center dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <RefreshCw className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {tr.pipelineTitle}
              </span>
              <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-xs font-medium text-indigo-600 dark:text-indigo-300">
                {syncStatus.scheduleInterval} · {syncStatus.mode}
              </span>
              <span className="text-xs text-slate-500">
                {tr.lastChecked}: {syncStatus.lastRunAt.slice(0, 16).replace('T', ' ')}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {syncStatus.summaryNote}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {syncStatus.sources.map((src) => (
            <span
              key={src.name}
              title={src.note}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  src.status === 'ok'
                    ? 'bg-emerald-500'
                    : src.status === 'skipped'
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                }`}
              />
              {src.kind} ({src.fetchedCount})
            </span>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setSeverityFilter('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              severityFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-indigo-500 dark:text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {tr.allSignals} ({signals.length})
          </button>
          {(Object.keys(SEVERITY_BADGES) as SignalSeverity[]).map((sev) => (
            <button
              key={sev}
              onClick={() => setSeverityFilter(sev)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                severityFilter === sev
                  ? 'bg-slate-900 text-white dark:bg-indigo-500 dark:text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {tr.severities[sev]}
            </button>
          ))}
        </div>

        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder={tr.filterPlaceholder}
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 sm:w-64 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>

      {/* Master-Detail Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Signal List */}
        <div className="space-y-3 lg:col-span-5">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
              {tr.empty}
            </div>
          ) : (
            filtered.map((sig) => {
              const isSelected = active?.id === sig.id
              const badge = SEVERITY_BADGES[sig.severity]
              return (
                <button
                  key={sig.id}
                  onClick={() => onSelectId(sig.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/60 shadow-sm dark:border-indigo-400/70 dark:bg-indigo-950/30'
                      : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${badge}`}
                    >
                      {sig.severity === 'breaking' && <AlertTriangle className="h-3 w-3" />}
                      {sig.severity === 'security' && <ShieldAlert className="h-3 w-3" />}
                      {tr.severities[sig.severity]}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {sig.publishedAt}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">
                    {sig.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {sig.summary}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-mono">{sig.project}</span>
                    <span>{sig.version}</span>
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Structured Diff & Action Detail Panel */}
        {active && (
          <div className="lg:col-span-7">
            <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${SEVERITY_BADGES[active.severity]}`}
                    >
                      {tr.severities[active.severity]}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {active.project} · {active.version}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs ${
                        active.confidence === 'community-auditing'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      {active.confidence === 'verified-primary'
                        ? tr.confidence.verified
                        : active.confidence === 'community-auditing'
                          ? tr.confidence.auditing
                          : tr.confidence.ai}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {active.title}
                  </h2>
                </div>

                <button
                  onClick={() => onToggleWatch(active.project)}
                  className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    watchedProjects.includes(active.project)
                      ? 'border-indigo-500 bg-indigo-500 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {watchedProjects.includes(active.project) ? tr.watchActive : tr.watchAdd}
                </button>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {active.summary}
              </p>

              {active.fusionNote && (
                <div className="mt-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-3.5 py-2.5 text-xs leading-relaxed text-indigo-950 dark:text-indigo-200">
                  <strong>{tr.fusionLabel}</strong>
                  {active.fusionNote}
                </div>
              )}

              {/* Before / After Diff */}
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <GitCompare className="h-4 w-4 text-indigo-500" />
                  {tr.diffTitle}
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3">
                    <div className="mb-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                      {tr.beforeLabel}
                    </div>
                    <code className="block break-words font-mono text-xs text-slate-800 dark:text-slate-200">
                      {active.diff.before}
                    </code>
                  </div>
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                    <div className="mb-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {tr.afterLabel}
                    </div>
                    <code className="block break-words font-mono text-xs text-slate-800 dark:text-slate-200">
                      {active.diff.after}
                    </code>
                  </div>
                </div>
                <div className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{tr.impactLabel}</span>
                  {active.diff.impactScope}
                </div>
              </div>

              {/* Migration Command */}
              {active.diff.migrationCommand && (
                <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-slate-100">
                  <code className="truncate font-mono text-xs">
                    $ {active.diff.migrationCommand}
                  </code>
                  <button
                    onClick={() => copyCommand(active.diff.migrationCommand!)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                  >
                    {copiedCmd ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" /> {tr.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> {tr.copyCmd}
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Action Checklist */}
              <div className="mt-5">
                <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {tr.checklistTitle}
                </div>
                <ul className="space-y-2">
                  {active.actionChecklist.map((step) => (
                    <li
                      key={step}
                      className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Footer Tags & Source Link */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="flex flex-wrap gap-1.5">
                  {active.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Tag className="h-2.5 w-2.5" />
                      {tag}
                    </span>
                  ))}
                </div>
                <a
                  href={active.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {tr.sourceLink} ({active.sourceName})
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
