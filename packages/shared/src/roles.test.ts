import { describe, expect, it } from 'vitest'
import { isRole, ROLES } from './roles'

describe('roles', () => {
  it('recognizes EMPLOYEE as a role', () => {
    expect(ROLES).toContain('EMPLOYEE')
    expect(isRole('EMPLOYEE')).toBe(true)
  })
})
