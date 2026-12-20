export type SignalSeverity = 'breaking' | 'pricing' | 'release' | 'security' | 'paper'

export type SignalDomain =
  | 'ai-infra'
  | 'llm-api'
  | 'world-model'
  | 'hardware'
  | 'open-source'
  | 'frontend'
  | 'systems'
  | 'math-physics'

export type VerificationStatus =
  | 'verified-primary'
  | 'ai-extracted'
  | 'community-auditing'

export interface SignalDiff {
  before: string
  after: string
  impactScope: string
  migrationCommand?: string
}

export interface RadarSignal {
  id: string
  title: string
  summary: string
  severity: SignalSeverity
  domain: SignalDomain
  project: string
  version: string
  publishedAt: string
  sourceName: string
  sourceUrl: string
  tags: string[]
  confidence: VerificationStatus
  fusionNote?: string
  diff: SignalDiff
  actionChecklist: string[]
}

export type ToolCategory =
  | 'llm-hub'
  | 'coding-agent'
  | 'ai-runtime'
  | 'world-hardware'
  | 'math-science'
  | 'system-ops'
  | 'dev-infra'

export interface OpenSourceTool {
  id: string
  name: string
  kind: 'website' | 'open-source' | 'hybrid'
  tagline: string
  category: ToolCategory
  license: string
  pricing: string
  repo: string
  starsLabel: string
  platforms: string[]
  installCommand: string
  quickStart: string
  pros: string[]
  caveats: string[]
  alternatives: string[]
}

export type LearnTrack = 'math' | 'physics' | 'ai-core' | 'systems'

export interface LearnNode {
  id: string
  title: string
  subtitle: string
  track: LearnTrack
  difficulty: '基础' | '进阶' | '硬核'
  readMinutes: number
  evergreenReason: string
  formula?: string
  intuition: string
  aiConnection: string
  codeSnippet: string
  codeLanguage: string
  prereqIds: string[]
  nextIds: string[]
  position: { x: number; y: number }
}

export interface SyncSourceStatus {
  name: string
  kind: 'github-releases' | 'arxiv-rss' | 'changelog' | 'physics-rss'
  status: 'ok' | 'skipped' | 'error' | 'circuit-open'
  fetchedCount: number
  latencyMs?: number
  consecutiveErrors?: number
  lastCheckedAt: string
  note: string
}

export interface SyncStatusReport {
  runId: string
  lastRunAt: string
  scheduleInterval: string
  mode: 'seed' | 'auto-rss' | 'llm-enriched'
  executionReady: boolean
  totalSignals: number
  addedCount: number
  dedupedCount: number
  summaryNote: string
  sources: SyncSourceStatus[]
}

export interface HistoryArchiveItem {
  id: string
  date: string
  month: string
  category: 'AI' | '世界模型' | '硬件' | '科技' | '物理' | '数学' | '融合'
  title: string
  summary: string
  verification: VerificationStatus
  sourceName: string
  sourceUrl: string
  contentHash: string
}

export interface AuditLogEntry {
  runId: string
  timestamp: string
  mode: string
  added: number
  deduped: number
  errors: number
  prevHash: string
  hash: string
}

export interface DiscussionNote {
  id: string
  targetId: string
  targetTitle: string
  author: string
  role: string
  createdAt: string
  content: string
  votes: number
}

export interface SocialTopicCluster {
  topic: string
  count: number
  sharePct: number
  takeaway: string
  keywords: string[]
}

export interface SocialPostItem {
  id: string
  platform: 'Hacker News' | 'V2EX' | 'HuggingFace' | 'Lobsters' | 'Mastodon' | 'AI Search'
  title: string
  summary: string
  url: string
  topic: string
  engagementScore: number
  publishedAt: string
}

export interface SocialSourceHealth {
  platform: string
  status: 'ok' | 'skipped' | 'error'
  fetchedCount: number
  latencyMs: number
  note: string
}

export interface SocialPulseReport {
  runId: string
  generatedAt: string
  mode: 'auto-social' | 'llm-synthesized' | 'seed'
  overallTakeaway: string
  clusters: SocialTopicCluster[]
  posts: SocialPostItem[]
  sources: SocialSourceHealth[]
}

export interface ComplianceCheckItem {
  name: string
  passed: boolean
  detail: string
}

export interface ComplianceReport {
  checkedAt: string
  passed: boolean
  datasetSha256: string
  checks: ComplianceCheckItem[]
}

export interface SourceAnalyticsItem {
  name: string
  kind: string
  status: string
  fetchedCount: number
  latencyMs: number
  reliabilityScore: number
}

export interface DistributionItem {
  key: string
  count: number
  sharePct: number
}

export interface PlatformAnalyticsItem {
  platform: string
  postCount: number
  avgEngagement: number
  topScore: number
  topTitle: string
}

export interface KeywordMetric {
  term: string
  docFreq: number
  weight: number
}

export interface ProfileBenchmarkEntry {
  profileId: string
  nameZh: string
  nameEn: string
  badgeZh: string
  badgeEn: string
  tokensPerRun: number
  runsPerDay: number
  monthlyTokens: number
  estimatedMonthlyCostUsd: number
  estimatedRunLatencySec: number
  memoryFootprintMb: number
  noiseFilterPct: number
  overallScore: number
  licenseSafety: string
  isRecommendedDefault: boolean
  verdictZh: string
  verdictEn: string
  prosZh: string[]
  prosEn: string[]
  tradeoffsZh: string[]
  tradeoffsEn: string[]
}

export interface FunnelMetrics {
  rawCandidates: number
  dedupedFiltered: number
  publishedSignals: number
  socialPosts: number
  historyArchive: number
  noiseReductionPct: number
  activeSourcesOk: number
  activeSourcesTotal: number
  avgSourceLatencyMs: number
}

export interface AnalyticsReport {
  generatedAt: string
  activeProfile: string
  effectiveMode: string
  tokenSpentThisRun: number
  llmCallsThisRun: number
  tokensSavedVsFullLlmPct: number
  funnel: FunnelMetrics
  sourceEfficiency: SourceAnalyticsItem[]
  domainDistribution: DistributionItem[]
  severityDistribution: DistributionItem[]
  platformAnalytics: PlatformAnalyticsItem[]
  topKeywords: KeywordMetric[]
  profileBenchmarks: ProfileBenchmarkEntry[]
  recommendationZh: string
  recommendationEn: string
}
