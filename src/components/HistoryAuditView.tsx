import { useMemo, useState } from 'react'
import {
  Activity,
  ExternalLink,
  GitCommitHorizontal,
  History,
  ShieldCheck,
} from 'lucide-react'
import { MESSAGES, type Lang } from '../i18n'
import type {
  AuditLogEntry,
  HistoryArchiveItem,
  SyncStatusReport,
} from '../types/intel'

interface HistoryAuditViewProps {
  lang: Lang
  historyItems: HistoryArchiveItem[]
  auditLogs: AuditLogEntry[]
  syncStatus: SyncStatusReport
}

const CATEGORIES: Array<'ALL' | HistoryArchiveItem['category']> = [
  'ALL',
  '融合',
  '世界模型',
  '硬件',
  'AI',
  '物理',
  '数学',
  '科技',
]

export function HistoryAuditView({
  lang,
  historyItems,
  auditLogs,
  syncStatus,
}: HistoryAuditViewProps) {
  const th = MESSAGES[lang].history
  const [cat, setCat] = useState<'ALL' | HistoryArchiveItem['category']>('ALL')

  const filtered = useMemo(
    () =>
      cat === 'ALL'
        ? historyItems
        : historyItems.filter((item) => item.category === cat),
    [historyItems, cat],
  )

  return (
    <div className="space-y-6">
      {/* Enterprise 10m Pipeline Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Activity className="h-5 w-5 text-indigo-500" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {th.title}
              </h2>
              <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 font-mono text-xs text-indigo-600 dark:text-indigo-300">
                {syncStatus.scheduleInterval}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {syncStatus.summaryNote} ({th.batch} <code className="font-mono">{syncStatus.runId}</code>)
            </p>
          </div>
          <div className="flex gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="text-slate-500">{th.archiveCount}</div>
              <div className="font-mono text-base font-bold text-slate-900 dark:text-white">
                {historyItems.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="text-slate-500">{th.deltaLabel}</div>
              <div className="font-mono text-base font-bold text-emerald-500">
                +{syncStatus.addedCount} / {syncStatus.dedupedCount}
              </div>
            </div>
          </div>
        </div>

        {/* Source Health Grid */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {syncStatus.sources.map((src) => (
            <div
              key={src.name}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                  {src.name}
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                    src.status === 'ok'
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : src.status === 'skipped'
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-300'
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {src.status}
                </span>
              </div>
              <div className="mt-1 truncate text-[11px] text-slate-500" title={src.note}>
                {src.note}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Split: History Archive Timeline + Hash-Chain Audit Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-500" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {th.timelineTitle}
              </h3>
            </div>
            <div className="flex flex-wrap gap-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    cat === c
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {c === 'ALL' ? th.all : c}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-medium text-indigo-600 dark:text-indigo-300">
                      {item.category}
                    </span>
                    <span className="font-mono text-slate-400">{item.date}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-800">
                      #{item.contentHash.slice(0, 10)}
                    </span>
                  </div>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                    {item.verification === 'community-auditing'
                      ? '待学界独立复核'
                      : '一手信源核验'}
                  </span>
                </div>
                <h4 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.summary}
                </p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{th.sourceLabel}{item.sourceName}</span>
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {th.sourceLink} <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Hash-chained Audit Log */}
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {th.auditTitle}
            </h3>
          </div>
          <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80">
            <p className="text-xs text-slate-500">
              {th.auditDesc}
            </p>
            {auditLogs.slice(0, 8).map((entry) => (
              <div
                key={entry.runId + entry.hash}
                className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800 dark:text-slate-200">
                    <GitCommitHorizontal className="h-3.5 w-3.5 text-indigo-500" />
                    {entry.runId}
                  </span>
                  <span className="rounded bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] text-indigo-600 dark:text-indigo-300">
                    {entry.mode}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{entry.timestamp.slice(0, 19).replace('T', ' ')}</span>
                  <span>
                    +{entry.added} / 去重 {entry.deduped} / 异常 {entry.errors}
                  </span>
                </div>
                <div className="mt-1.5 truncate font-mono text-[10px] text-slate-400">
                  hash: {entry.hash}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
