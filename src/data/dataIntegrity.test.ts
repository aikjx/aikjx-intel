import { describe, expect, it } from 'vitest'
import radar from './radar.json'
import tools from './tools.json'
import learn from './learn.json'
import syncStatus from './sync-status.json'
import historyItems from './history-2026-12.json'
import auditLogs from './audit-log.json'
import socialPulse from './social-pulse.json'
import complianceReport from './compliance-report.json'
import analyticsReport from './analytics-report.json'
import { MESSAGES } from '../i18n'

describe('AI科级星 data integrity', () => {
  it('validates radar signals have primary sources and diff fields', () => {
    expect(radar.length).toBeGreaterThanOrEqual(5)
    for (const sig of radar) {
      expect(sig.id).toBeTruthy()
      expect(sig.sourceUrl).toMatch(/^https:\/\//)
      expect(sig.diff.before.length).toBeGreaterThan(0)
      expect(sig.diff.after.length).toBeGreaterThan(0)
      expect(sig.actionChecklist.length).toBeGreaterThan(0)
    }
  })

  it('validates core AI tools and websites directory', () => {
    expect(tools.length).toBeGreaterThanOrEqual(10)
    for (const tool of tools) {
      expect(tool.installCommand.length).toBeGreaterThan(0)
      expect(tool.repo).toMatch(/^https:\/\//)
    }
  })

  it('validates learn graph references', () => {
    const ids = new Set(learn.map((n) => n.id))
    for (const node of learn) {
      for (const p of node.prereqIds) expect(ids.has(p)).toBe(true)
      for (const nxt of node.nextIds) expect(ids.has(nxt)).toBe(true)
    }
  })

  it('validates history archive, audit chain, and sync telemetry', () => {
    expect(historyItems.length).toBeGreaterThanOrEqual(4)
    expect(auditLogs.length).toBeGreaterThanOrEqual(1)
    expect(auditLogs[0].hash.length).toBe(64)
    expect(syncStatus.sources.length).toBeGreaterThan(0)
    expect(typeof syncStatus.executionReady).toBe('boolean')
    expect(typeof socialPulse.overallTakeaway).toBe('string')
    expect(typeof complianceReport.passed).toBe('boolean')
    expect(analyticsReport.profileBenchmarks.length).toBeGreaterThanOrEqual(3)
    expect(analyticsReport.tokenSpentThisRun).toBe(0)
  })

  it('validates Chinese default and English i18n keys stay aligned', () => {
    expect(MESSAGES.zh.brandTitle).toContain('AI科级星')
    expect(Object.keys(MESSAGES.zh.nav)).toEqual(Object.keys(MESSAGES.en.nav))
    expect(Object.keys(MESSAGES.zh.analytics)).toEqual(Object.keys(MESSAGES.en.analytics))
    expect(Object.keys(MESSAGES.zh.tools.categories)).toEqual(
      Object.keys(MESSAGES.en.tools.categories),
    )
  })
})
