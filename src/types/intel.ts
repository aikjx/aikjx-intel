export type SignalSeverity = 'breaking' | 'pricing' | 'release' | 'security' | 'paper'

export type SignalDomain =
  | 'ai-infra'
  | 'llm-api'
  | 'open-source'
  | 'frontend'
  | 'systems'
  | 'math-physics'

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
  confidence: 'verified-primary' | 'ai-extracted'
  diff: SignalDiff
  actionChecklist: string[]
}

export interface OpenSourceTool {
  id: string
  name: string
  tagline: string
  category: 'ai-runtime' | 'system-ops' | 'dev-infra' | 'agent-mcp'
  license: string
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
  kind: 'github-releases' | 'arxiv-rss' | 'changelog'
  status: 'ok' | 'skipped' | 'error'
  fetchedCount: number
  lastCheckedAt: string
  note: string
}

export interface SyncStatusReport {
  lastRunAt: string
  mode: 'seed' | 'auto-rss' | 'llm-enriched'
  executionReady: boolean
  summaryNote: string
  sources: SyncSourceStatus[]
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
