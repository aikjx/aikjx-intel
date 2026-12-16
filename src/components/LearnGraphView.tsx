import { useMemo, useState } from 'react'
import { Atom, BookOpen, Check, Copy, Cpu, Sigma, TerminalSquare } from 'lucide-react'
import type { LearnNode, LearnTrack } from '../types/intel'

interface LearnGraphViewProps {
  nodes: LearnNode[]
  selectedId: string
  onSelectId: (id: string) => void
}

const TRACK_META: Record<LearnTrack, { label: string; color: string; pill: string }> = {
  math: {
    label: '数学基础',
    color: 'stroke-indigo-500',
    pill: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/25 dark:text-indigo-300',
  },
  physics: {
    label: '物理直觉',
    color: 'stroke-violet-500',
    pill: 'bg-violet-500/10 text-violet-600 border-violet-500/25 dark:text-violet-300',
  },
  'ai-core': {
    label: 'AI 核心规律',
    color: 'stroke-emerald-500',
    pill: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300',
  },
  systems: {
    label: '可信系统',
    color: 'stroke-amber-500',
    pill: 'bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-300',
  },
}

export function LearnGraphView({ nodes, selectedId, onSelectId }: LearnGraphViewProps) {
  const [trackFilter, setTrackFilter] = useState<'all' | LearnTrack>('all')
  const [copiedCode, setCopiedCode] = useState(false)

  const active = useMemo(
    () => nodes.find((n) => n.id === selectedId) ?? nodes[0],
    [nodes, selectedId],
  )

  const edges = useMemo(() => {
    const out: Array<{ from: LearnNode; to: LearnNode }> = []
    for (const n of nodes) {
      for (const nextId of n.nextIds) {
        const target = nodes.find((x) => x.id === nextId)
        if (target) out.push({ from: n, to: target })
      }
    }
    return out
  }, [nodes])

  const visibleNodes = useMemo(
    () => (trackFilter === 'all' ? nodes : nodes.filter((n) => n.track === trackFilter)),
    [nodes, trackFilter],
  )

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 1600)
    } catch {
      setCopiedCode(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            AI × 数学 × 物理 · 30 年常青知识图谱
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            框架每两年都会换代，但线性代数、信息论、统计物理与分布式一致性 30 年不变。点击图谱节点查看原理与可执行代码。
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setTrackFilter('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              trackFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-indigo-500'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            全图谱
          </button>
          {(Object.keys(TRACK_META) as LearnTrack[]).map((t) => (
            <button
              key={t}
              onClick={() => setTrackFilter(t)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                trackFilter === t
                  ? 'bg-slate-900 text-white dark:bg-indigo-500'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {TRACK_META[t].label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive SVG Graph */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
          <span>知识依赖图谱（点击任意节点切换下方精讲）</span>
          <span className="font-mono">{visibleNodes.length} 个核心节点</span>
        </div>

        <div className="relative h-72 w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-50/70 bg-tech-grid dark:border-slate-800 dark:bg-slate-950/70">
          <svg className="h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <marker
                id="arrow"
                markerWidth="5"
                markerHeight="5"
                refX="4"
                refY="2.5"
                orient="auto"
              >
                <path d="M0,0 L5,2.5 L0,5 Z" fill="#6366f1" fillOpacity="0.65" />
              </marker>
            </defs>
            {edges.map(({ from, to }) => {
              const highlighted =
                active?.id === from.id || active?.id === to.id
              return (
                <line
                  key={`${from.id}-${to.id}`}
                  x1={from.position.x}
                  y1={from.position.y}
                  x2={to.position.x}
                  y2={to.position.y}
                  stroke={highlighted ? '#6366f1' : '#94a3b8'}
                  strokeOpacity={highlighted ? 0.9 : 0.35}
                  strokeWidth={highlighted ? 0.7 : 0.45}
                  strokeDasharray={highlighted ? undefined : '1.5 1.5'}
                  markerEnd="url(#arrow)"
                />
              )
            })}
          </svg>

          {visibleNodes.map((node) => {
            const isSelected = active?.id === node.id
            const meta = TRACK_META[node.track]
            return (
              <button
                key={node.id}
                onClick={() => onSelectId(node.id)}
                style={{
                  left: `${node.position.x}%`,
                  top: `${node.position.y}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border px-3 py-2 text-left shadow-sm transition ${
                  isSelected
                    ? 'z-10 scale-105 border-indigo-500 bg-indigo-600 text-white shadow-indigo-500/25'
                    : 'border-slate-200 bg-white/95 text-slate-800 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] opacity-80">
                  {node.track === 'math' && <Sigma className="h-3 w-3" />}
                  {node.track === 'physics' && <Atom className="h-3 w-3" />}
                  {node.track === 'ai-core' && <Cpu className="h-3 w-3" />}
                  {node.track === 'systems' && <TerminalSquare className="h-3 w-3" />}
                  <span>{meta.label}</span>
                </div>
                <div className="mt-0.5 max-w-[165px] truncate text-xs font-semibold">
                  {node.title}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Selected Knowledge Card */}
      {active && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/85">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${TRACK_META[active.track].pill}`}
              >
                {TRACK_META[active.track].label}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                难度：{active.difficulty}
              </span>
              <span className="text-xs text-slate-500">
                预计精读 {active.readMinutes} 分钟
              </span>
            </div>

            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                {active.title}
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {active.subtitle}
              </p>
            </div>

            {active.formula && (
              <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-4 py-3 font-mono text-sm text-indigo-700 dark:text-indigo-300">
                {active.formula}
              </div>
            )}

            <div className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <div>
                <div className="mb-1 text-xs font-semibold text-slate-900 dark:text-white">
                  底层直觉
                </div>
                <p>{active.intuition}</p>
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold text-slate-900 dark:text-white">
                  与 AI / 现代工程的连接
                </div>
                <p>{active.aiConnection}</p>
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                <span className="font-semibold">为什么 30 年不过时：</span>
                {active.evergreenReason}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/85">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <BookOpen className="h-4 w-4 text-indigo-500" />
                  可运行验证片段（{active.codeLanguage}）
                </span>
                <button
                  onClick={() => copyCode(active.codeSnippet)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" /> 已复制
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> 复制代码
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                <code>{active.codeSnippet}</code>
              </pre>
            </div>

            <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
              {active.prereqIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-500">前置知识：</span>
                  {active.prereqIds.map((id) => {
                    const p = nodes.find((n) => n.id === id)
                    if (!p) return null
                    return (
                      <button
                        key={id}
                        onClick={() => onSelectId(id)}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700 hover:bg-indigo-100 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {p.title}
                      </button>
                    )
                  })}
                </div>
              )}
              {active.nextIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-500">延伸阅读：</span>
                  {active.nextIds.map((id) => {
                    const nxt = nodes.find((n) => n.id === id)
                    if (!nxt) return null
                    return (
                      <button
                        key={id}
                        onClick={() => onSelectId(id)}
                        className="rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                      >
                        {nxt.title} →
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
