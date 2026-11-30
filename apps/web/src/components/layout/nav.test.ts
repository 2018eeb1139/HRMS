import { describe, it, expect } from 'vitest'
import { visibleNavItems, NAV_ITEMS } from './navConfig'

describe('visibleNavItems', () => {
  it('shows Admin only to ADMIN', () => {
    expect(visibleNavItems('ADMIN').some((i) => i.path === '/admin')).toBe(true)
    expect(visibleNavItems('HR').some((i) => i.path === '/admin')).toBe(false)
  })

  it('shows Payslips only to ADMIN', () => {
    expect(visibleNavItems('ADMIN').some((i) => i.path === '/payslips')).toBe(true)
    expect(visibleNavItems('HR').some((i) => i.path === '/payslips')).toBe(false)
  })

  it('shows Dashboard, Roles, Interviews, Notifications to ADMIN and HR', () => {
    for (const role of ['HR', 'ADMIN']) {
      const paths = visibleNavItems(role).map((i) => i.path)
      expect(paths).toContain('/')
      expect(paths).toContain('/roles')
      expect(paths).toContain('/interviews')
      expect(paths).toContain('/notifications')
    }
  })

  it('shows Employees only to ADMIN and HR', () => {
    expect(visibleNavItems('ADMIN').some((i) => i.path === '/employees')).toBe(
      true,
    )
    expect(visibleNavItems('HR').some((i) => i.path === '/employees')).toBe(true)
    expect(visibleNavItems('MANAGER').some((i) => i.path === '/employees')).toBe(
      false,
    )
  })

  it('keeps managers and employees out of the staff navigation', () => {
    expect(visibleNavItems('EMPLOYEE')).toEqual([])
    expect(visibleNavItems('MANAGER')).toEqual([])
  })

  it('shows Offboarding only to ADMIN and HR', () => {
    expect(visibleNavItems('ADMIN').some((i) => i.path === '/offboarding')).toBe(true)
    expect(visibleNavItems('HR').some((i) => i.path === '/offboarding')).toBe(true)
  })

  it('returns a subset of NAV_ITEMS', () => {
    const all = new Set(NAV_ITEMS.map((i) => i.path))
    for (const item of visibleNavItems('ADMIN')) expect(all.has(item.path)).toBe(true)
  })
})