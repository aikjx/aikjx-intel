import { useMemo, useState } from 'react'
import {
  Activity,
  Award,
  BarChart3,
  Check,
  Copy,
  Cpu,
  Database,
  Download,
  Filter,
  Flame,
  Gauge,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react'
import { MESSAGES, type Lang } from '../i18n'
import type { AnalyticsReport } from '../types/intel'

interface AnalyticsHubViewProps {
  lang: Lang
  report: AnalyticsReport
}

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function AnalyticsHubView({ lang, report }: AnalyticsHubViewProps) {
  const ta = MESSAGES[lang].analytics
  const [selectedProfileId, setSelectedProfileId] = useState<string>(report.activeProfile)
  const [intervalMin, setIntervalMin] = useState<number>(10)
  const [novelPerRun, setNovelPerRun] = useState<number>(3)
  const [copiedKey, setCopiedKey] = useState<string>('')

  const activeBenchmark = useMemo(
    () =>
      report.profileBenchmarks.find((p) => p.profileId === selectedProfileId) ??
      report.profileBenchmarks[0],
    [report.profileBenchmarks, selectedProfileId],
  )

  const simResults = useMemo(() => {
    const runsPerMonth = Math.round((1440 / Math.max(intervalMin, 1)) * 30)
    const zeroTokens = 0
    const minTokensPerRun = Math.min(novelPerRun, 3) * 300
    const minTokensMonth = minTokensPerRun * runsPerMonth
    const hybridTokensPerRun = novelPerRun * 2400 + 3500
    const hybridTokensMonth = hybridTokensPerRun * runsPerMonth
    const maxTokens = Math.max(hybridTokensMonth, 1)
    return {
      runsPerMonth,
      zeroTokens,
      minTokensPerRun,
      minTokensMonth,
      hybridTokensPerRun,
      hybridTokensMonth,
      maxTokens,
    }
  }, [intervalMin, novelPerRun])

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(''), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  const exportCsv = () => {
    const lines = ['section,key,metric_a,metric_b,detail']
    for (const d of report.domainDistribution) {
      lines.push(`domain,${d.key},${d.count},${d.sharePct}%,signals_domain`)
    }
    for (const s of report.sourceEfficiency) {
      lines.push(
        `source,"${s.name.replace(/"/g, '""')}",${s.fetchedCount},${s.reliabilityScore},status=${s.status};latency_ms=${s.latencyMs}`,
      )
    }
    for (const p of report.platformAnalytics) {
      lines.push(
        `platform,"${p.platform.replace(/"/g, '""')}",${p.postCount},${p.avgEngagement},top_score=${p.topScore}`,
      )
    }
    for (const b of report.profileBenchmarks) {
      lines.push(
        `profile,${b.profileId},${b.tokensPerRun},${b.overallScore},monthly_tokens=${b.monthlyTokens};cost_usd=${b.estimatedMonthlyCostUsd}`,
      )
    }
    downloadText(`aikjx-analytics-${report.activeProfile}.csv`, lines.join('\n'), 'text/csv;charset=utf-8')
  }

  const exportMarkdown = () => {
    const rows = report.profileBenchmarks
      .map(
        (b) =>
          `| ${b.profileId} | ${b.tokensPerRun} | ${b.runsPerDay} | ${b.monthlyTokens.toLocaleString()} | $${b.estimatedMonthlyCostUsd.toFixed(2)} | ${b.estimatedRunLatencySec}s | ${b.overallScore}/100 |`,
      )
      .join('\n')
    const md = `# AIKJX Data Analytics Report (${report.activeProfile})

- Generated At: \`${report.generatedAt}\`
- Effective Mode: \`${report.effectiveMode}\`
- Tokens Spent: \`${report.tokenSpentThisRun}\` (Saved \`${report.tokensSavedVsFullLlmPct}%\`)
- Funnel: \`${report.funnel.rawCandidates}\` raw -> \`${report.funnel.dedupedFiltered}\` deduped -> \`${report.funnel.publishedSignals}\` signals + \`${report.funnel.socialPosts}\` social + \`${report.funnel.historyArchive}\` archive

## Profile Comparison
| Profile | Tokens/Run | Runs/Day | Monthly Tokens | Est. Cost | Latency | Score |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
${rows}

> ${lang === 'zh' ? report.recommendationZh : report.recommendationEn}
`
    downloadText(`aikjx-analytics-${report.activeProfile}.md`, md, 'text/markdown;charset=utf-8')
  }

  const maxDomainCount = Math.max(...report.domainDistribution.map((d) => d.count), 1)
  const maxKeywordWeight = Math.max(...report.topKeywords.map((k) => k.weight), 1)

  return (
    <div className="space-y-6">
      {/* Top Banner + Export Actions */}
      <section className="rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-500/10 via-sky-500/5 to-emerald-500/10 p-5 shadow-sm dark:border-indigo-500/30 dark:bg-slate-900/80">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <Zap className="h-3.5 w-3.5" />
              {ta.badge}
            </div>
            <h2 className="mt-2 text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              {ta.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
              {lang === 'zh' ? report.recommendationZh : report.recommendationEn}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              {ta.exportCsv}
            </button>
            <button
              onClick={exportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              {ta.exportMd}
            </button>
            <button
              onClick={() =>
                downloadText(
                  'analytics-report.json',
                  JSON.stringify(report, null, 2),
                  'application/json;charset=utf-8',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500"
            >
              <Download className="h-3.5 w-3.5" />
              {ta.exportJson}
            </button>
          </div>
        </div>

        {/* 4 Key Telemetry KPIs */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-white/85 p-3.5 dark:border-slate-800 dark:bg-slate-950/75">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
              {ta.kpiTokens}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {report.tokenSpentThisRun} Tokens
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {ta.savedLabel}: {report.tokensSavedVsFullLlmPct}%
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white/85 p-3.5 dark:border-slate-800 dark:bg-slate-950/75">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Filter className="h-3.5 w-3.5 text-indigo-500" />
              {ta.kpiDedup}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
              {report.funnel.noiseReductionPct}%
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {report.funnel.dedupedFiltered} / {report.funnel.rawCandidates} {ta.filteredLabel}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white/85 p-3.5 dark:border-slate-800 dark:bg-slate-950/75">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Activity className="h-3.5 w-3.5 text-sky-500" />
              {ta.kpiHealth}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-sky-600 dark:text-sky-400">
              {report.funnel.activeSourcesOk} / {report.funnel.activeSourcesTotal}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {ta.avgLatency}: {report.funnel.avgSourceLatencyMs} ms
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white/85 p-3.5 dark:border-slate-800 dark:bg-slate-950/75">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Database className="h-3.5 w-3.5 text-violet-500" />
              {ta.kpiArchive}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-violet-600 dark:text-violet-400">
              {report.funnel.publishedSignals + report.funnel.socialPosts}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {report.funnel.historyArchive} {ta.gitRecords}
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Profile Comparator + Interactive Profile Detail */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-indigo-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {ta.profileSectionTitle}
            </h3>
          </div>
          <span className="text-xs text-slate-500">{ta.profileHint}</span>
        </div>

        {/* 3 Profile Cards */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {report.profileBenchmarks.map((prof) => {
            const selected = prof.profileId === activeBenchmark.profileId
            return (
              <button
                key={prof.profileId}
                type="button"
                onClick={() => setSelectedProfileId(prof.profileId)}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                  selected
                    ? 'border-indigo-500 bg-indigo-500/5 ring-2 ring-indigo-500/20 dark:bg-indigo-500/10'
                    : 'border-slate-200 bg-slate-50/70 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-950/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                      {prof.profileId}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        prof.isRecommendedDefault
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {lang === 'zh' ? prof.badgeZh : prof.badgeEn}
                    </span>
                  </div>
                  <h4 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                    {lang === 'zh' ? prof.nameZh : prof.nameEn}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {lang === 'zh' ? prof.verdictZh : prof.verdictEn}
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-3 text-center dark:border-slate-800">
                  <div>
                    <div className="text-[10px] text-slate-500">{ta.colScore}</div>
                    <div className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
                      {prof.overallScore}/100
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">{ta.colLatency}</div>
                    <div className="font-mono text-sm font-bold text-slate-800 dark:text-slate-200">
                      {prof.estimatedRunLatencySec}s
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">{ta.colRam}</div>
                    <div className="font-mono text-sm font-bold text-slate-800 dark:text-slate-200">
                      {prof.memoryFootprintMb} MB
                    </div>
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        {/* Selected Profile Deep Breakdown + CLI Command */}
        <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Cpu className="h-4 w-4 text-indigo-500" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'zh' ? activeBenchmark.nameZh : activeBenchmark.nameEn}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                {activeBenchmark.licenseSafety}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/20 bg-white p-3 dark:bg-slate-900/70">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {ta.prosLabel}
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {(lang === 'zh' ? activeBenchmark.prosZh : activeBenchmark.prosEn).map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-500/20 bg-white p-3 dark:bg-slate-900/70">
                <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  {ta.tradeoffsLabel}
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {(lang === 'zh' ? activeBenchmark.tradeoffsZh : activeBenchmark.tradeoffsEn).map(
                    (item) => (
                      <li key={item}>• {item}</li>
                    ),
                  )}
                </ul>
              </div>
            </div>
          </div>

          {/* CLI Runner Box */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Terminal className="h-3.5 w-3.5 text-indigo-500" />
                {ta.cliTitle}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">{ta.cliDesc}</p>
              <pre className="mt-2.5 overflow-x-auto rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-emerald-300">
                {`cargo run --release -p aikjx-cli -- sync --profile ${activeBenchmark.profileId}\ncargo run --release -p aikjx-cli -- analyze --profile ${activeBenchmark.profileId} --format csv`}
              </pre>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>
                {ta.monthlyEst}:{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {activeBenchmark.monthlyTokens.toLocaleString()} tokens (${activeBenchmark.estimatedMonthlyCostUsd.toFixed(2)})
                </strong>
              </span>
              <button
                onClick={() =>
                  handleCopy(
                    'cli',
                    `cargo run --release -p aikjx-cli -- sync --profile ${activeBenchmark.profileId}`,
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:text-slate-200"
              >
                {copiedKey === 'cli' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                {copiedKey === 'cli' ? ta.copied : ta.copyCmd}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Token & Cost Simulator + Funnel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-indigo-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {ta.simTitle}
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">{ta.simDesc}</p>

          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs font-medium">
                <span>{ta.sliderInterval}</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400">
                  {intervalMin} min ({simResults.runsPerMonth.toLocaleString()} {ta.runsPerMonth})
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={720}
                step={10}
                value={intervalMin}
                onChange={(e) => setIntervalMin(Number(e.target.value))}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium">
                <span>{ta.sliderNovel}</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400">
                  {novelPerRun} items / run
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={15}
                step={1}
                value={novelPerRun}
                onChange={(e) => setNovelPerRun(Number(e.target.value))}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    zero-token
                  </span>
                  <span className="font-mono font-bold text-emerald-600">0 tokens / mo ($0)</span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className="h-2 w-1 rounded-full bg-emerald-500" />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                    min-token (Top-3 cap)
                  </span>
                  <span className="font-mono">
                    {simResults.minTokensMonth.toLocaleString()} tokens / mo
                  </span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-2 rounded-full bg-indigo-500 transition-all"
                    style={{
                      width: `${Math.max(4, Math.round((simResults.minTokensMonth / simResults.maxTokens) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                    browser-hybrid (Full DOM)
                  </span>
                  <span className="font-mono">
                    {simResults.hybridTokensMonth.toLocaleString()} tokens / mo
                  </span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className="h-2 w-full rounded-full bg-rose-500/80" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Domain Distribution & Zero-Token Keyword Matrix */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-indigo-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {ta.domainTitle}
            </h3>
          </div>
          <div className="mt-4 space-y-2.5">
            {report.domainDistribution.map((d) => (
              <div key={d.key}>
                <div className="flex justify-between text-xs">
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                    {d.key}
                  </span>
                  <span className="font-mono text-slate-500">
                    {d.count} ({d.sharePct}%)
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500"
                    style={{ width: `${Math.round((d.count / maxDomainCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
              <Layers className="h-3.5 w-3.5 text-violet-500" />
              {ta.keywordsTitle}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {report.topKeywords.map((kw) => (
                <span
                  key={kw.term}
                  title={`df=${kw.docFreq}, weight=${kw.weight}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
                  style={{
                    opacity: Math.max(0.65, kw.weight / maxKeywordWeight),
                  }}
                >
                  <span>{kw.term}</span>
                  <span className="text-[10px] text-indigo-500">{kw.docFreq}</span>
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Source Health Table + Social Platform Engagement */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <Gauge className="h-5 w-5 text-emerald-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {ta.sourceTableTitle}
            </h3>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">{ta.colSource}</th>
                  <th className="py-2 pr-3">{ta.colStatus}</th>
                  <th className="py-2 pr-3 text-right">{ta.colFetched}</th>
                  <th className="py-2 pr-3 text-right">{ta.colSourceLatency}</th>
                  <th className="py-2 text-right">{ta.colReliability}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {report.sourceEfficiency.map((s) => (
                  <tr key={s.name}>
                    <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200">
                      {s.name}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] ${
                          s.status === 'ok'
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right font-mono">{s.fetchedCount}</td>
                    <td className="py-2 pr-3 text-right font-mono">{s.latencyMs} ms</td>
                    <td className="py-2 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {s.reliabilityScore}/100
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {ta.platformTitle}
            </h3>
          </div>
          <div className="mt-3 space-y-3">
            {report.platformAnalytics.map((p) => (
              <div
                key={p.platform}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">{p.platform}</span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400">
                    {p.postCount} posts · avg {p.avgEngagement} · max {p.topScore}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">{p.topTitle}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
