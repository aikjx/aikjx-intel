import { useMemo, useState } from 'react'
import { BellRing, Check, Copy, Crown, Rss, Webhook } from 'lucide-react'

import { MESSAGES, type Lang } from '../i18n'

interface WatchViewProps {
  lang: Lang
  availableProjects: string[]
  watchedProjects: string[]
  onToggleWatch: (project: string) => void
}

type ChannelType = 'mcp' | 'webhook' | 'rss'

export function WatchView({
  lang,
  availableProjects,
  watchedProjects,
  onToggleWatch,
}: WatchViewProps) {
  const tw = MESSAGES[lang].watch
  const [channel, setChannel] = useState<ChannelType>('mcp')
  const [copiedCfg, setCopiedCfg] = useState(false)

  const configSnippet = useMemo(() => {
    if (channel === 'mcp') {
      return JSON.stringify(
        {
          mcpServers: {
            'aikjx-radar': {
              url: 'https://aikjx.com/mcp',
              transport: 'streamable-http',
              watchProjects: watchedProjects,
            },
          },
        },
        null,
        2,
      )
    }
    if (channel === 'webhook') {
      return JSON.stringify(
        {
          endpoint: 'https://your-team.example.com/hooks/aikjx',
          events: ['breaking', 'security', 'pricing'],
          projects: watchedProjects,
          schedule: 'daily-06:00-utc8',
        },
        null,
        2,
      )
    }
    return `https://aikjx.com/rss.xml?watch=${encodeURIComponent(watchedProjects.join(','))}`
  }, [channel, watchedProjects])

  const copyConfig = async () => {
    try {
      await navigator.clipboard.writeText(configSnippet)
      setCopiedCfg(true)
      setTimeout(() => setCopiedCfg(false), 1600)
    } catch {
      setCopiedCfg(false)
    }
  }

  return (
    <div className="space-y-8">
      {/* Interactive Watchlist & Delivery Config */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-indigo-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {tw.title} ({watchedProjects.length})
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {tw.desc}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {availableProjects.map((proj) => {
              const active = watchedProjects.includes(proj)
              return (
                <button
                  key={proj}
                  onClick={() => onToggleWatch(proj)}
                  className={`rounded-xl border px-3 py-1.5 font-mono text-xs transition ${
                    active
                      ? 'border-indigo-500 bg-indigo-500 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {proj}
                </button>
              )
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {tw.deliveryTitle}
            </h3>
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                onClick={() => setChannel('mcp')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  channel === 'mcp'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                MCP 接入
              </button>
              <button
                onClick={() => setChannel('webhook')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                  channel === 'webhook'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                <Webhook className="h-3 w-3" /> Webhook
              </button>
              <button
                onClick={() => setChannel('rss')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                  channel === 'rss'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                <Rss className="h-3 w-3" /> RSS
              </button>
            </div>
          </div>

          <div className="relative mt-4">
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
              <code>{configSnippet}</code>
            </pre>
            <button
              onClick={copyConfig}
              className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
            >
              {copiedCfg ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" /> {tw.copied}
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> {tw.copyCfg}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Pricing & Monetization Architecture */}
      <div>
        <div className="mb-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {tw.pricingTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {tw.pricingDesc}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/80">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Community 免费探索
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">¥0</div>
            <p className="mt-1 text-xs text-slate-500">面向所有技术与数理爱好者</p>
            <ul className="mt-5 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li>✓ 每日 AI 情报雷达与全站搜索</li>
              <li>✓ 开源工具命令与避坑指南</li>
              <li>✓ 数理 × AI 知识图谱全量阅读</li>
              <li>✓ 公共 RSS 订阅与社区讨论</li>
            </ul>
          </div>

          <div className="relative rounded-2xl border-2 border-indigo-500 bg-white p-6 shadow-lg shadow-indigo-500/10 dark:bg-slate-900">
            <span className="absolute -top-3 right-5 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-0.5 text-[11px] font-semibold text-white">
              <Crown className="h-3 w-3" /> 核心变现层
            </span>
            <div className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              Pro 个人订阅
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
              ¥149 <span className="text-sm font-normal text-slate-500">/ 年</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">面向独立开发者、AI 工程师</p>
            <ul className="mt-5 space-y-2 text-xs text-slate-700 dark:text-slate-200">
              <li>✓ 最多 50 个自定义技术栈/仓库实时监控</li>
              <li>✓ 破坏性变更 & API 调价即时微信/邮件预警</li>
              <li>✓ 专属 MCP Server 端点直连本地 AI IDE</li>
              <li>✓ 完整可运行模板与迁移脚本下载</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/80">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Team / API 企业版
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
              ¥1,999 <span className="text-sm font-normal text-slate-500">/ 年起</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">面向研发团队与内部知识库</p>
            <ul className="mt-5 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li>✓ 团队 10+ 席位与企微/飞书/Slack 群机器人</li>
              <li>✓ 每周自动生成定制《技术栈风险雷达周报》</li>
              <li>✓ REST API 与审计日志回执接入</li>
              <li>✓ 私有知识库与行业信源定制扩展</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
