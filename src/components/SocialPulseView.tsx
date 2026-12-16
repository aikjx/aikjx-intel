import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  Flame,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'
import { MESSAGES, type Lang } from '../i18n'
import type {
  ComplianceReport,
  SocialPostItem,
  SocialPulseReport,
} from '../types/intel'

interface SocialPulseViewProps {
  lang: Lang
  socialReport: SocialPulseReport
  complianceReport: ComplianceReport
}

const PLATFORMS: Array<'ALL' | SocialPostItem['platform']> = [
  'ALL',
  'Hacker News',
  'HuggingFace',
  'V2EX',
  'Lobsters',
  'Mastodon',
  'AI Search',
]

export function SocialPulseView({
  lang,
  socialReport,
  complianceReport,
}: SocialPulseViewProps) {
  const ts = MESSAGES[lang].social
  const [platform, setPlatform] = useState<'ALL' | SocialPostItem['platform']>('ALL')

  const filteredPosts = useMemo(
    () =>
      platform === 'ALL'
        ? socialReport.posts
        : socialReport.posts.filter((p) => p.platform === platform),
    [socialReport.posts, platform],
  )

  return (
    <div className="space-y-6">
      {/* AI Synthesis Banner + Pre-upload Compliance Gate Badge */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex flex-wrap items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {ts.title}
            </h2>
            <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 font-mono text-xs text-indigo-600 dark:text-indigo-300">
              {socialReport.mode}
            </span>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {socialReport.overallTakeaway}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {socialReport.sources.map((src) => (
              <span
                key={src.platform}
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
                {src.platform} ({src.fetchedCount})
              </span>
            ))}
          </div>
        </div>

        {/* Compliance Gate Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {complianceReport.passed ? (
                <ShieldCheck className="h-5 w-5 text-emerald-500" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-rose-500" />
              )}
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {ts.gateTitle}
              </h3>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                complianceReport.passed
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              }`}
            >
              {complianceReport.passed ? ts.gatePass : ts.gateFail}
            </span>
          </div>

          <ul className="mt-3 space-y-2">
            {complianceReport.checks.map((chk) => (
              <li
                key={chk.name}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 ${
                        chk.passed ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    />
                    {chk.name}
                  </span>
                  <span className={chk.passed ? 'text-emerald-600' : 'text-rose-600'}>
                    {chk.passed ? 'PASS' : 'FAIL'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">{chk.detail}</p>
              </li>
            ))}
          </ul>
          <div className="mt-2 truncate font-mono text-[10px] text-slate-400">
            dataset-sha256: {complianceReport.datasetSha256}
          </div>
        </div>
      </div>

      {/* Topic Clusters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-4 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-indigo-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {ts.topicTitle}
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {socialReport.clusters.map((cluster) => (
            <div
              key={cluster.topic}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="flex items-center justify-between text-sm font-bold text-slate-900 dark:text-white">
                <span>{cluster.topic}</span>
                <span className="font-mono text-indigo-500">{cluster.sharePct}%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                  style={{ width: `${Math.max(cluster.sharePct, 6)}%` }}
                />
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {cluster.takeaway}
              </p>
              {cluster.keywords.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {cluster.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Live Social Feed */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-indigo-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {ts.feedTitle} ({filteredPosts.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PLATFORMS.map((p) => (
              <button
                key={p}
                onClick={() => setPlatform(p)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  platform === p
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {p === 'ALL' ? ts.allPlatforms : p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredPosts.map((post) => (
            <article
              key={post.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-medium text-indigo-600 dark:text-indigo-300">
                      {post.platform}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {post.topic}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {ts.heat} {post.engagementScore}
                  </span>
                </div>
                <h4 className="mt-2 text-sm font-bold leading-snug text-slate-900 dark:text-white">
                  {post.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {post.summary}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800">
                <span className="font-mono">{post.publishedAt}</span>
                <a
                  href={post.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {ts.openThread} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
