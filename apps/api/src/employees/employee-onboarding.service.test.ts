import { describe, expect, it, vi } from 'vitest'
import { EmployeeOnboardingService } from './employee-onboarding.service'

describe('EmployeeOnboardingService.computeProgress', () => {
  const svc = new EmployeeOnboardingService({} as never, {} as never)

  it('marks all tasks complete when requirements are met', () => {
    const progress = svc.computeProgress({
      phone: '+91 90000 00000',
      emergencyContactName: 'Parent',
      emergencyContactPhone: '+91 90000 00001',
      companyOverviewAcknowledgedAt: new Date(),
      policiesAcknowledgedAt: new Date(),
      onboardingDocuments: [{ kind: 'ID_PROOF' }, { kind: 'ADDRESS_PROOF' }],
    })

    expect(progress.complete).toBe(true)
    expect(progress.completedCount).toBe(4)
    expect(progress.percent).toBe(100)
  })

  it('requires both mandatory document uploads', () => {
    const progress = svc.computeProgress({
      phone: '+91 90000 00000',
      emergencyContactName: 'Parent',
      emergencyContactPhone: '+91 90000 00001',
      companyOverviewAcknowledgedAt: null,
      policiesAcknowledgedAt: null,
      onboardingDocuments: [{ kind: 'ID_PROOF' }],
    })

    expect(progress.complete).toBe(false)
    expect(progress.tasks.find((task) => task.key === 'documents')?.done).toBe(
      false,
    )
  })
})

describe('EmployeeOnboardingService.acknowledgePolicies', () => {
  it('stores acknowledgment timestamp', async () => {
    const update = vi.fn().mockResolvedValue({})
    const findUnique = vi
      .fn()
      .mockResolvedValueOnce({ id: 'emp-1' })
      .mockResolvedValueOnce({
        id: 'emp-1',
        phone: null,
        emergencyContactName: null,
        emergencyContactPhone: null,
        policiesAcknowledgedAt: new Date(),
        onboardingDocuments: [],
      })
    const svc = new EmployeeOnboardingService(
      {
        employee: { findUnique, update },
        employeeOnboardingDocument: { upsert: vi.fn() },
      } as never,
      {} as never,
    )

    await svc.acknowledgePolicies('user-1')

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'emp-1' },
        data: { policiesAcknowledgedAt: expect.any(Date) },
      }),
    )
  })
})