import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from './password'

describe('password', () => {
  it('verifies a valid password', () => {
    const stored = hashPassword('123456')
    expect(verifyPassword('123456', stored)).toBe(true)
    expect(verifyPassword('wrong', stored)).toBe(false)
  })
})