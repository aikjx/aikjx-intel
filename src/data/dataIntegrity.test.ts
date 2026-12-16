import { describe, expect, it } from 'vitest'
import radar from './radar.json'
import tools from './tools.json'
import learn from './learn.json'
import syncStatus from './sync-status.json'

describe('AIKJX data integrity', () => {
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

  it('validates tools catalog entries', () => {
    expect(tools.length).toBeGreaterThanOrEqual(4)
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

  it('validates sync status telemetry', () => {
    expect(syncStatus.sources.length).toBeGreaterThan(0)
    expect(typeof syncStatus.executionReady).toBe('boolean')
  })
})
