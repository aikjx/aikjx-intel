import { useEffect, useMemo, useState } from 'react'
import {
  BellRing,
  BrainCircuit,
  Flame,
  History,
  MessageSquare,
  Moon,
  Radio,
  Rss,
  Search,
  Sun,
  Wrench,
  Zap,
} from 'lucide-react'
import radarData from './data/radar.json'
import toolsData from './data/tools.json'
import learnData from './data/learn.json'
import syncStatusData from './data/sync-status.json'
import historyData from './data/history-2026-12.json'
import auditLogData from './data/audit-log.json'
import socialPulseData from './data/social-pulse.json'
import complianceReportData from './data/compliance-report.json'
import type {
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
import { ToolsView } from './components/ToolsView'
import { LearnGraphView } from './components/LearnGraphView'
import { WatchView } from './components/WatchView'
import { TalkView } from './components/TalkView'
import { HistoryAuditView } from './components/HistoryAuditView'
import { SocialPulseView } from './components/SocialPulseView'

type TabKey = 'radar' | 'social' | 'tools' | 'learn' | 'history' | 'watch' | 'talk'

const SEED_NOTES: DiscussionNote[] = [
  {
    id: 'note-1',
    targetId: 'sig-2026-12-lean-math-surge',
    targetTitle: '12 月数学 × AI：Lean 4 形式化证明爆发与独立复核',
    author: 'Mo · 基础设施',
    role: '站长实测',
    createdAt: '2026-12-16',
    content:
      '大模型把数学推导速度推上了新台阶，但越是重大猜想越必须经过 Lean 4 内核检查和同行独立审计。把形式化验证和软件安全审计结合起来，是未来 30 年最值钱的能力。',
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

  const [tab, setTab] = useState<TabKey>('radar')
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
      ...tools.map((t) => ({ id: t.id, title: t.name })),
      ...learnNodes.map((n) => ({ id: n.id, title: n.title })),
    ],
    [signals, tools, learnNodes],
  )

  const addNote = (targetId: string, author: string, content: string) => {
    const targetTitle =
      discussionTargets.find((t) => t.id === targetId)?.title ?? targetId
    const next: DiscussionNote = {
      id: `note-${Date.now()}`,
      targetId,
      targetTitle,
      author,
      role: '社区实测',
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
    { key: 'radar', label: '12月雷达', icon: Radio },
    { key: 'social', label: '社交热议', icon: Flame },
    { key: 'tools', label: 'AI 工具网址', icon: Wrench },
    { key: 'learn', label: '数理图谱', icon: BrainCircuit },
    { key: 'history', label: 'Git 归档', icon: History },
    { key: 'watch', label: '监控订阅', icon: BellRing },
    { key: 'talk', label: '交流区', icon: MessageSquare },
  ]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#090b10] dark:text-slate-100">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#090b10]/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20">
              <Zap className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="whitespace-nowrap font-mono text-sm font-bold tracking-tight">
                  AI科级星 · AIKJX.com
                </span>
                <span className="hidden whitespace-nowrap rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 xl:inline-block dark:text-emerald-400">
                  10m 企业级自动同步
                </span>
              </div>
              <p className="hidden truncate text-[11px] text-slate-500 xl:block">
                所有人的 AI 网 · 12 月 AI / 科技 / 物理 / 数学融合与 Git 历史归档
              </p>
            </div>
          </div>

          <nav className="hidden shrink-0 items-center gap-1 lg:flex">
            {navItems.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition ${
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
              <span className="hidden sm:inline">全局搜索</span>
              <kbd className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] dark:bg-slate-800">
                Ctrl K
              </kbd>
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
        <div className="flex gap-1 overflow-x-auto border-t border-slate-200/70 px-4 py-2 lg:hidden dark:border-slate-800">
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
        {/* Compact Overview Metrics */}
        <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="text-xs text-slate-500">12 月融合情报</div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
              {signals.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="text-xs text-slate-500">核心 AI 工具与网站</div>
            <div className="mt-1 font-mono text-2xl font-bold text-indigo-500">
              {tools.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="text-xs text-slate-500">数理图谱 & Git 归档</div>
            <div className="mt-1 font-mono text-2xl font-bold text-violet-500">
              {learnNodes.length + historyItems.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="text-xs text-slate-500">审计链记录 / 监控</div>
            <div className="mt-1 font-mono text-2xl font-bold text-emerald-500">
              {auditLogs.length} / {watchedProjects.length}
            </div>
          </div>
        </section>

        {tab === 'radar' && (
          <RadarView
            signals={signals}
            syncStatus={syncStatus}
            selectedId={selectedSignalId}
            onSelectId={setSelectedSignalId}
            watchedProjects={watchedProjects}
            onToggleWatch={toggleWatch}
          />
        )}

        {tab === 'social' && (
          <SocialPulseView
            socialReport={socialReport}
            complianceReport={complianceReport}
          />
        )}

        {tab === 'tools' && (
          <ToolsView tools={tools} highlightedId={highlightedToolId} />
        )}

        {tab === 'learn' && (
          <LearnGraphView
            nodes={learnNodes}
            selectedId={selectedLearnId}
            onSelectId={setSelectedLearnId}
          />
        )}

        {tab === 'history' && (
          <HistoryAuditView
            historyItems={historyItems}
            auditLogs={auditLogs}
            syncStatus={syncStatus}
          />
        )}

        {tab === 'watch' && (
          <WatchView
            availableProjects={availableProjects}
            watchedProjects={watchedProjects}
            onToggleWatch={toggleWatch}
          />
        )}

        {tab === 'talk' && (
          <TalkView
            notes={notes}
            targets={discussionTargets}
            onAddNote={addNote}
            onUpvote={upvoteNote}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-slate-200/80 py-6 text-xs text-slate-500 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <div>
            AI科级星 (AIKJX.com) · 所有人的 AI 网 · 每 10 分钟企业级自动搜集与 Git 历史留证
          </div>
          <div className="flex items-center gap-4">
            <a
              href="/rss.xml"
              className="inline-flex items-center gap-1 hover:text-indigo-500"
            >
              <Rss className="h-3.5 w-3.5" /> RSS 订阅
            </a>
            <a
              href="https://github.com/aikjx/aikjx-intel"
              target="_blank"
              rel="noreferrer"
              className="hover:text-indigo-500"
            >
              GitHub 开源仓库
            </a>
          </div>
        </div>
      </footer>

      <CommandSearchModal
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
