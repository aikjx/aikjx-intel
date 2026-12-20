import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  BellRing,
  BrainCircuit,
  Flame,
  History,
  Languages,
  Layers,
  MessageSquare,
  Moon,
  Radio,
  Rss,
  Search,
  Sparkles,
  Sun,
  Wrench,
} from 'lucide-react'
import { BrandLogo } from './components/BrandLogo'
import radarData from './data/radar.json'
import toolsData from './data/tools.json'
import learnData from './data/learn.json'
import syncStatusData from './data/sync-status.json'
import historyData from './data/history-2026-12.json'
import auditLogData from './data/audit-log.json'
import socialPulseData from './data/social-pulse.json'
import complianceReportData from './data/compliance-report.json'
import analyticsReportData from './data/analytics-report.json'
import { MESSAGES, type Lang } from './i18n'
import type {
  AnalyticsReport,
  AuditLogEntry,
  ComplianceReport,
  DiscussionNote,
  HistoryArchiveItem,
  LearnNode,
  OpenSourceTool,
  RadarSignal,
  SocialPulseReport,
  SyncStatusReport,
} from './types/intel'
import { CommandSearchModal } from './components/CommandSearchModal'
import { RadarView } from './components/RadarView'
import { AnalyticsHubView } from './components/AnalyticsHubView'
import { ToolsView } from './components/ToolsView'
import { LearnGraphView } from './components/LearnGraphView'
import { WatchView } from './components/WatchView'
import { TalkView } from './components/TalkView'
import { HistoryAuditView } from './components/HistoryAuditView'
import { SocialPulseView } from './components/SocialPulseView'
import { DimensionsMatrixView } from './components/DimensionsMatrixView'

type TabKey = 'radar' | 'analytics' | 'matrix' | 'social' | 'tools' | 'learn' | 'history' | 'community'

const SEED_NOTES: DiscussionNote[] = [
  {
    id: 'note-1',
    targetId: 'sig-2026-12-lean-math-surge',
    targetTitle: '12 月数学 × AI：Lean 4 形式化证明爆发与独立复核',
    author: 'Mo · 基础设施',
    role: '站长实测',
    createdAt: '2026-12-16',
    content:
      '大模型把数学推导速度推上了新台阶，但越是重大猜想越必须经过 Lean 4 内核检查和同行独立审计。把形式化验证和软件安全审计结合起来，是极具长期工程价值的能力。',
    votes: 18,
  },
  {
    id: 'note-2',
    targetId: 'tool-llt',
    targetTitle: 'Lenovo Legion Toolkit 替代官方套件',
    author: 'R9000K 用户',
    role: '硬件调优',
    createdAt: '2026-12-16',
    content:
      '装完 LLT 2.38 后建议顺手在设置里禁用冲突的官方服务，长期插电开电池养护模式很稳。',
    votes: 9,
  },
]

export function App() {
  const signals = radarData as RadarSignal[]
  const tools = toolsData as OpenSourceTool[]
  const learnNodes = learnData as LearnNode[]
  const syncStatus = syncStatusData as SyncStatusReport
  const historyItems = historyData as HistoryArchiveItem[]
  const auditLogs = auditLogData as AuditLogEntry[]
  const socialReport = socialPulseData as SocialPulseReport
  const complianceReport = complianceReportData as ComplianceReport
  const analyticsReport = analyticsReportData as AnalyticsReport

  const [tab, setTab] = useState<TabKey>('radar')
  const [communitySubTab, setCommunitySubTab] = useState<'watch' | 'talk'>('watch')
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem('aikjx-lang') === 'en' ? 'en' : 'zh'
    } catch {
      return 'zh'
    }
  })
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aikjx-theme') !== 'light'
    } catch {
      return true
    }
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [selectedSignalId, setSelectedSignalId] = useState(signals[0]?.id ?? '')
  const [highlightedToolId, setHighlightedToolId] = useState<string | undefined>()
  const [selectedLearnId, setSelectedLearnId] = useState(learnNodes[0]?.id ?? '')
  const [watchedProjects, setWatchedProjects] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('aikjx-watch')
      return saved ? JSON.parse(saved) : ['vllm-project/vllm', 'tailwindlabs/tailwindcss']
    } catch {
      return ['vllm-project/vllm', 'tailwindlabs/tailwindcss']
    }
  })
  const [notes, setNotes] = useState<DiscussionNote[]>(() => {
    try {
      const saved = localStorage.getItem('aikjx-notes')
      return saved ? JSON.parse(saved) : SEED_NOTES
    } catch {
      return SEED_NOTES
    }
  })

  const t = MESSAGES[lang]

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
    try {
      localStorage.setItem('aikjx-lang', lang)
    } catch {
      // ignore
    }
  }, [lang])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try {
      localStorage.setItem('aikjx-theme', dark ? 'dark' : 'light')
    } catch {
      // ignore storage errors
    }
  }, [dark])

  useEffect(() => {
    try {
      localStorage.setItem('aikjx-watch', JSON.stringify(watchedProjects))
    } catch {
      // ignore
    }
  }, [watchedProjects])

  useEffect(() => {
    try {
      localStorage.setItem('aikjx-notes', JSON.stringify(notes))
    } catch {
      // ignore
    }
  }, [notes])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const toggleWatch = (project: string) => {
    setWatchedProjects((prev) =>
      prev.includes(project) ? prev.filter((p) => p !== project) : [...prev, project],
    )
  }

  const availableProjects = useMemo(() => {
    const set = new Set<string>([
      ...signals.map((s) => s.project),
      ...tools.map((t) => t.name),
    ])
    return Array.from(set)
  }, [signals, tools])

  const discussionTargets = useMemo(
    () => [
      ...signals.map((s) => ({ id: s.id, title: s.title })),
      ...tools.map((tl) => ({ id: tl.id, title: tl.name })),
      ...learnNodes.map((n) => ({ id: n.id, title: n.title })),
    ],
    [signals, tools, learnNodes],
  )

  const addNote = (targetId: string, author: string, content: string) => {
    const targetTitle =
      discussionTargets.find((item) => item.id === targetId)?.title ?? targetId
    const next: DiscussionNote = {
      id: `note-${Date.now()}`,
      targetId,
      targetTitle,
      author,
      role: lang === 'zh' ? '社区实测' : 'Community Note',
      createdAt: new Date().toISOString().slice(0, 10),
      content,
      votes: 1,
    }
    setNotes((prev) => [next, ...prev])
  }

  const upvoteNote = (id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, votes: n.votes + 1 } : n)),
    )
  }

  const navItems: Array<{ key: TabKey; label: string; icon: typeof Radio }> = [
    { key: 'radar', label: t.nav.radar, icon: Radio },
    { key: 'analytics', label: t.nav.analytics, icon: BarChart3 },
    { key: 'matrix', label: t.nav.matrix, icon: Layers },
    { key: 'social', label: t.nav.social, icon: Flame },
    { key: 'tools', label: t.nav.tools, icon: Wrench },
    { key: 'learn', label: t.nav.learn, icon: BrainCircuit },
    { key: 'history', label: t.nav.history, icon: History },
    { key: 'community', label: t.nav.community, icon: BellRing },
  ]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#090b10] dark:text-slate-100">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#090b10]/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo size={40} className="drop-shadow-[0_4px_12px_rgba(79,70,229,0.28)] transition-transform duration-300 hover:scale-105" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="whitespace-nowrap font-mono text-sm font-bold tracking-tight">
                  {t.brandTitle}
                </span>
                <span className="hidden whitespace-nowrap rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 2xl:inline-block dark:text-emerald-400">
                  {t.brandBadge}
                </span>
              </div>
              <p className="hidden truncate text-[11px] text-slate-500 2xl:block">
                {t.brandSubtitle}
              </p>
            </div>
          </div>

          <nav className="hidden shrink-0 items-center gap-1 xl:flex">
            {navItems.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  tab === key
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {label}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.searchBtn}</span>
              <kbd className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] dark:bg-slate-800">
                Ctrl K
              </kbd>
            </button>

            <button
              onClick={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-200 dark:hover:text-indigo-400"
              aria-label="切换语言 / Switch Language"
            >
              <Languages className="h-3.5 w-3.5" />
              <span>{t.langToggleLabel}</span>
            </button>

            <button
              onClick={() => setDark((d) => !d)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="切换明暗主题"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Nav */}
        <div className="flex gap-1 overflow-x-auto border-t border-slate-200/70 px-4 py-2 xl:hidden dark:border-slate-800">
          {navItems.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium ${
                tab === key
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Site & Repository Positioning Banner */}
        <section className="mb-5 rounded-2xl border border-indigo-500/20 bg-gradient-to-r from-indigo-500/10 via-violet-500/5 to-emerald-500/10 p-5 dark:border-indigo-500/30 dark:bg-slate-900/70">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex max-w-3xl items-start gap-4">
              <BrandLogo
                size={52}
                className="mt-0.5 hidden sm:block drop-shadow-[0_6px_18px_rgba(56,189,248,0.22)]"
              />
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                  <Sparkles className="h-3 w-3" />
                  {t.positioningBadge}
                </div>
                <h1 className="mt-2 text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
                  {t.positioningTitle}
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                  {t.positioningDesc}
                </p>
              </div>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
              {t.pillars.map((pillar) => (
                <div
                  key={pillar.label}
                  className="rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/70"
                >
                  <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {pillar.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    {pillar.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Compact Overview Metrics */}
        <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="text-xs text-slate-500">{t.stats.signals}</div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
              {signals.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="text-xs text-slate-500">{t.stats.tools}</div>
            <div className="mt-1 font-mono text-2xl font-bold text-indigo-500">
              {tools.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="text-xs text-slate-500">{t.stats.learnHistory}</div>
            <div className="mt-1 font-mono text-2xl font-bold text-violet-500">
              {learnNodes.length + historyItems.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="text-xs text-slate-500">{t.stats.auditWatch}</div>
            <div className="mt-1 font-mono text-2xl font-bold text-emerald-500">
              {auditLogs.length} / {watchedProjects.length}
            </div>
          </div>
        </section>

        {tab === 'radar' && (
          <RadarView
            lang={lang}
            signals={signals}
            syncStatus={syncStatus}
            selectedId={selectedSignalId}
            onSelectId={setSelectedSignalId}
            watchedProjects={watchedProjects}
            onToggleWatch={toggleWatch}
          />
        )}

        {tab === 'analytics' && <AnalyticsHubView lang={lang} report={analyticsReport} />}

        {tab === 'matrix' && (
          <DimensionsMatrixView
            lang={lang}
            signals={signals}
            tools={tools}
            learnNodes={learnNodes}
            historyItems={historyItems}
            socialReport={socialReport}
            onJumpSignal={(id) => {
              setSelectedSignalId(id)
              setTab('radar')
            }}
            onJumpTool={(id) => {
              setHighlightedToolId(id)
              setTab('tools')
            }}
            onJumpLearn={(id) => {
              setSelectedLearnId(id)
              setTab('learn')
            }}
          />
        )}

        {tab === 'social' && (
          <SocialPulseView
            lang={lang}
            socialReport={socialReport}
            complianceReport={complianceReport}
          />
        )}

        {tab === 'tools' && (
          <ToolsView lang={lang} tools={tools} highlightedId={highlightedToolId} />
        )}

        {tab === 'learn' && (
          <LearnGraphView
            lang={lang}
            nodes={learnNodes}
            selectedId={selectedLearnId}
            onSelectId={setSelectedLearnId}
          />
        )}

        {tab === 'history' && (
          <HistoryAuditView
            lang={lang}
            historyItems={historyItems}
            auditLogs={auditLogs}
            syncStatus={syncStatus}
          />
        )}

        {tab === 'community' && (
          <div className="space-y-5">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setCommunitySubTab('watch')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  communitySubTab === 'watch'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <BellRing className="h-3.5 w-3.5" />
                {t.community.subWatch}
              </button>
              <button
                type="button"
                onClick={() => setCommunitySubTab('talk')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  communitySubTab === 'talk'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                {t.community.subTalk}
              </button>
            </div>

            {communitySubTab === 'watch' ? (
              <WatchView
                lang={lang}
                availableProjects={availableProjects}
                watchedProjects={watchedProjects}
                onToggleWatch={toggleWatch}
              />
            ) : (
              <TalkView
                lang={lang}
                notes={notes}
                targets={discussionTargets}
                onAddNote={addNote}
                onUpvote={upvoteNote}
              />
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-slate-200/80 py-6 text-xs text-slate-500 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={24} />
            <span>{t.footerText}</span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="/rss.xml"
              className="inline-flex items-center gap-1 hover:text-indigo-500"
            >
              <Rss className="h-3.5 w-3.5" /> {t.rssLabel}
            </a>
            <a
              href="https://github.com/aikjx/aikjx-intel"
              target="_blank"
              rel="noreferrer"
              className="hover:text-indigo-500"
            >
              {t.githubLabel}
            </a>
          </div>
        </div>
      </footer>

      <CommandSearchModal
        lang={lang}
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        signals={signals}
        tools={tools}
        learnNodes={learnNodes}
        onSelectSignal={(id) => {
          setSelectedSignalId(id)
          setTab('radar')
        }}
        onSelectTool={(id) => {
          setHighlightedToolId(id)
          setTab('tools')
        }}
        onSelectLearn={(id) => {
          setSelectedLearnId(id)
          setTab('learn')
        }}
      />
    </div>
  )
}

export default App
