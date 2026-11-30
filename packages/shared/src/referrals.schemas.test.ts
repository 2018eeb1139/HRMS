import { describe, expect, it } from 'vitest'
import { submitEmployeeReferralSchema } from './referrals.schemas'

describe('submitEmployeeReferralSchema', () => {
  it('accepts valid payload with required fields', () => {
    const parsed = submitEmployeeReferralSchema.parse({
      roleId: 'role-1',
      name: 'Alex',
      phone: '+91 98765 43210',
      email: 'alex@example.com',
      currentCompany: 'Acme',
      currentRole: 'Developer',
      relationship: 'Former colleague',
    })
    expect(parsed.roleId).toBe('role-1')
  })

  it('rejects phone without digits', () => {
    expect(() =>
      submitEmployeeReferralSchema.parse({
        roleId: 'role-1',
        name: 'Alex',
        phone: 'abcdef',
      }),
    ).toThrow()
  })
})