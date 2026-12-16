import { ArrowDown, ArrowRight, Cpu, Globe2, Layers, ShieldCheck, Sigma, Atom, Wrench } from 'lucide-react'
import { MESSAGES, type Lang } from '../i18n'
import type {
  HistoryArchiveItem,
  LearnNode,
  OpenSourceTool,
  RadarSignal,
  SocialPulseReport,
} from '../types/intel'

interface DimensionsMatrixViewProps {
  lang: Lang
  signals: RadarSignal[]
  tools: OpenSourceTool[]
  learnNodes: LearnNode[]
  historyItems: HistoryArchiveItem[]
  socialReport: SocialPulseReport
  onJumpSignal: (id: string) => void
  onJumpTool: (id: string) => void
  onJumpLearn: (id: string) => void
}

interface DimensionChainNode {
  key: string
  step: string
  titleZh: string
  titleEn: string
  upstreamZh: string
  upstreamEn: string
  coreBreakthroughZh: string
  coreBreakthroughEn: string
  downstreamZh: string
  downstreamEn: string
  icon: typeof Cpu
  accent: string
  signalMatch: (s: RadarSignal) => boolean
  toolMatch: (t: OpenSourceTool) => boolean
  learnMatch: (l: LearnNode) => boolean
  historyCategories: string[]
}

const CHAIN: DimensionChainNode[] = [
  {
    key: 'math',
    step: 'L1',
    titleZh: '数学与形式化验证',
    titleEn: 'Mathematics & Formal Proofs',
    upstreamZh: '公理体系与信息论',
    upstreamEn: 'Axioms & Info Theory',
    coreBreakthroughZh: '12 月 Lean 4 + AI 自动定理证明爆发，矩阵投影与 KL 散度决定表征上限',
    coreBreakthroughEn: 'Dec 2026 surge in AI + Lean 4 formal proofs; matrix rank & KL divergence govern capacity',
    downstreamZh: '算法正确性机检与零幻觉边界',
    downstreamEn: 'Machine-checked proof kernels & zero-hallucination bounds',
    icon: Sigma,
    accent: 'border-indigo-500/30 bg-indigo-500/5 text-indigo-600 dark:text-indigo-300',
    signalMatch: (s) => s.tags.some((t) => t.includes('数学') || t.includes('Lean') || t.includes('信息论')),
    toolMatch: (t) => t.category === 'math-science',
    learnMatch: (l) => l.track === 'math',
    historyCategories: ['数学'],
  },
  {
    key: 'physics',
    step: 'L2',
    titleZh: '物理定律与前沿材料',
    titleEn: 'Physics & Frontier Materials',
    upstreamZh: '统计物理、量子力学与 SDE',
    upstreamEn: 'Statistical Physics & SDEs',
    coreBreakthroughZh: '斯坦福磷化铌越薄越导电突破铜线限制；反向音爆实验验证与时空涨落精度下限',
    coreBreakthroughEn: 'Niobium phosphide defies copper scaling; inverted sonic boom & quantum clock fluctuation bounds',
    downstreamZh: '为芯片纳米互连与物理仿真器提供物理常数基线',
    downstreamEn: 'Provides physical limits for chip interconnects & simulators',
    icon: Atom,
    accent: 'border-violet-500/30 bg-violet-500/5 text-violet-600 dark:text-violet-300',
    signalMatch: (s) => s.tags.some((t) => t.includes('物理') || t.includes('磷化铌')),
    toolMatch: (t) => t.category === 'math-science',
    learnMatch: (l) => l.track === 'physics',
    historyCategories: ['物理'],
  },
  {
    key: 'hardware',
    step: 'L3',
    titleZh: 'AI 硬件、芯片与算力链路',
    titleEn: 'AI Hardware, Chips & Silicon',
    upstreamZh: '纳米材料、HBM3e/4 与 CoWoS 封装',
    upstreamEn: 'Materials, HBM3e/4 & CoWoS Packaging',
    coreBreakthroughZh: 'Nvidia 暂停 L20/RTX Pro 对华交付；自研 ASIC 加速替代；Roofline 内存墙成推理核心约束',
    coreBreakthroughEn: 'Nvidia export pauses; custom ASIC rise; Roofline HBM bandwidth limits token decode speed',
    downstreamZh: 'SGLang / vLLM / Triton 异构算子与本地量化部署',
    downstreamEn: 'Heterogeneous SGLang/vLLM/Triton kernels & quantized local inference',
    icon: Cpu,
    accent: 'border-rose-500/30 bg-rose-500/5 text-rose-600 dark:text-rose-300',
    signalMatch: (s) => s.domain === 'hardware',
    toolMatch: (t) => t.category === 'world-hardware' || t.category === 'system-ops',
    learnMatch: (l) => l.id === 'learn-hardware-memory-wall',
    historyCategories: ['硬件'],
  },
  {
    key: 'world-model',
    step: 'L4',
    titleZh: '世界模型与具身智能',
    titleEn: 'World Models & Embodied AI',
    upstreamZh: '物理动力学仿真 + 硬件真机算力',
    upstreamEn: 'Physics Dynamics + Robotics Compute',
    coreBreakthroughZh: 'Genie/Cosmos 动作条件世界仿真与 JEPA 抽象状态预测打通 Sim-to-Real 机器人闭环',
    coreBreakthroughEn: 'Genie/Cosmos action simulation & JEPA latent dynamics power Sim-to-Real robotics',
    downstreamZh: 'LeRobot / 物理仿真学习框架（AGX Cave）真机控制',
    downstreamEn: 'LeRobot & physics-based learning (AGX Cave) policy transfer',
    icon: Globe2,
    accent: 'border-cyan-500/30 bg-cyan-500/5 text-cyan-700 dark:text-cyan-300',
    signalMatch: (s) => s.domain === 'world-model',
    toolMatch: (t) => t.id === 'tool-lerobot' || t.category === 'world-hardware',
    learnMatch: (l) => l.id === 'learn-world-model-jepa',
    historyCategories: ['世界模型'],
  },
  {
    key: 'llm-agent',
    step: 'L5',
    titleZh: '大模型与自治编程 Agent',
    titleEn: 'Foundation Models & Coding Agents',
    upstreamZh: 'Scaling Laws 与异构推理集群',
    upstreamEn: 'Scaling Laws & Inference Clusters',
    coreBreakthroughZh: 'GPT-6.3 Astra、Qwen4-35B-A3B、DeepSeek-V4.1 与 MicroVM 持久化自治会话落地生产',
    coreBreakthroughEn: 'GPT-6.3 Astra, Qwen4, DeepSeek-V4.1 & MicroVM durable agent execution in production',
    downstreamZh: 'Claude Code / Antigravity / Dify / n8n 自动化工作流',
    downstreamEn: 'Claude Code / Antigravity / Dify / n8n automated pipelines',
    icon: Layers,
    accent: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300',
    signalMatch: (s) => s.domain === 'ai-infra' || s.domain === 'llm-api',
    toolMatch: (t) => t.category === 'llm-hub' || t.category === 'coding-agent',
    learnMatch: (l) => l.id === 'learn-transformer-scaling',
    historyCategories: ['AI', '融合'],
  },
  {
    key: 'engineering-compliance',
    step: 'L6',
    titleZh: 'Rust 工程底座与安全合规',
    titleEn: 'Rust Infrastructure & Compliance',
    upstreamZh: '分布式 Outbox、SimHash 与 Aho-Corasick',
    upstreamEn: 'Outbox, SimHash LSH & Aho-Corasick',
    coreBreakthroughZh: '每 10 分钟全链路采集 → SimHash 去重 → BM25 检索 → 合规闸门拦截 → Git 审计落盘',
    coreBreakthroughEn: '10m sync → SimHash dedup → BM25 search → Compliance gate → Git hash-chain audit',
    downstreamZh: '零幻觉可追溯知识资产与商业订阅 API 交付',
    downstreamEn: 'Traceable knowledge assets & commercial subscription feeds',
    icon: ShieldCheck,
    accent: 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300',
    signalMatch: (s) => s.domain === 'systems' || s.domain === 'frontend',
    toolMatch: (t) => t.category === 'dev-infra' || t.category === 'system-ops',
    learnMatch: (l) => l.id === 'learn-consensus-audit',
    historyCategories: ['科技'],
  },
]

export function DimensionsMatrixView({
  lang,
  signals,
  tools,
  learnNodes,
  historyItems,
  socialReport,
  onJumpSignal,
  onJumpTool,
  onJumpLearn,
}: DimensionsMatrixViewProps) {
  const tm = MESSAGES[lang].matrix
  const isZh = lang === 'zh'

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {tm.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {tm.desc}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono dark:border-slate-800 dark:bg-slate-950">
              {tm.totalChain}: 6 {tm.layers}
            </span>
            <span className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3 py-1.5 font-mono text-indigo-600 dark:text-indigo-300">
              {tm.socialThreads}: {socialReport.posts.length}
            </span>
          </div>
        </div>
      </div>

      {/* Full-Chain 6-Layer Matrix */}
      <div className="space-y-4">
        {CHAIN.map((node, idx) => {
          const Icon = node.icon
          const matchedSignals = signals.filter(node.signalMatch)
          const matchedTools = tools.filter(node.toolMatch)
          const matchedLearn = learnNodes.filter(node.learnMatch)
          const matchedHistory = historyItems.filter((h) =>
            node.historyCategories.includes(h.category),
          )
          const topSignal = matchedSignals[0]
          const topTool = matchedTools[0]
          const topLearn = matchedLearn[0]

          return (
            <div key={node.key} className="space-y-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
                  {/* Layer Title */}
                  <div className="lg:col-span-4">
                    <div className="flex items-center gap-2.5">
                      <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${node.accent}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-500">
                            {node.step}
                          </span>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {isZh ? node.titleZh : node.titleEn}
                          </h3>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {tm.upstream}: {isZh ? node.upstreamZh : node.upstreamEn}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Breakthrough & Downstream */}
                  <div className="space-y-1.5 lg:col-span-5">
                    <p className="text-xs font-medium leading-relaxed text-slate-800 dark:text-slate-200">
                      {isZh ? node.coreBreakthroughZh : node.coreBreakthroughEn}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {tm.downstream}:
                      </span>{' '}
                      {isZh ? node.downstreamZh : node.downstreamEn}
                    </p>
                  </div>

                  {/* Live Counts & Jump Actions */}
                  <div className="flex flex-col gap-2 lg:col-span-3 lg:items-end">
                    <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {tm.signalBadge} {matchedSignals.length}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {tm.toolBadge} {matchedTools.length}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {tm.archiveBadge} {matchedHistory.length}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {topSignal && (
                        <button
                          onClick={() => onJumpSignal(topSignal.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300"
                        >
                          {tm.viewSignal} <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                      {topTool && (
                        <button
                          onClick={() => onJumpTool(topTool.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:text-slate-300"
                        >
                          <Wrench className="h-3 w-3" /> {topTool.name.split(' ')[0]}
                        </button>
                      )}
                      {topLearn && (
                        <button
                          onClick={() => onJumpLearn(topLearn.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                        >
                          {tm.viewLearn}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              {idx < CHAIN.length - 1 && (
                <div className="flex justify-center text-slate-400">
                  <ArrowDown className="h-4 w-4" />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
