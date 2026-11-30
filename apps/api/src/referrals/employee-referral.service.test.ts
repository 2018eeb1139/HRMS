import { ConflictException } from '@nestjs/common'
import { describe, expect, it, vi } from 'vitest'
import { EmployeeReferralService } from './employee-referral.service'

describe('EmployeeReferralService.submitReferral', () => {
  it('creates candidate, application, and referral for an open role', async () => {
    const roleFindUnique = vi.fn().mockResolvedValue({
      id: 'role-1',
      status: 'OPEN',
      title: 'Engineer',
    })
    const employeeFindUnique = vi
      .fn()
      .mockResolvedValue({ id: 'emp-1' })
    const referralCreate = vi.fn().mockResolvedValue({
      id: 'ref-1',
      submittedAt: new Date('2026-11-18'),
    })

    const candidates = {
      create: vi.fn().mockResolvedValue({ id: 'cand-1' }),
    }
    const applications = {
      create: vi.fn().mockResolvedValue({ id: 'app-1' }),
    }
    const cv = { uploadCv: vi.fn() }

    const svc = new EmployeeReferralService(
      {
        roleReq: { findUnique: roleFindUnique, findMany: vi.fn() },
        employee: { findUnique: employeeFindUnique },
        employeeReferral: { create: referralCreate, findMany: vi.fn() },
      } as never,
      candidates as never,
      applications as never,
      cv as never,
    )

    const resume = {
      buffer: Buffer.from('pdf'),
      originalname: 'resume.pdf',
      mimetype: 'application/pdf',
    }

    const result = await svc.submitReferral(
      'user-1',
      {
        roleId: 'role-1',
        name: 'Alex',
        phone: '+91 98765 43210',
        email: 'alex@example.com',
        currentCompany: 'Acme',
        currentRole: 'Developer',
        relationship: 'Former colleague',
      },
      resume,
    )

    expect(candidates.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Alex',
        source: 'REFERRAL',
        tags: ['employee-referral'],
      }),
    )
    expect(applications.create).toHaveBeenCalledWith({
      candidateId: 'cand-1',
      roleId: 'role-1',
    })
    expect(referralCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          referrerUserId: 'user-1',
          referrerEmployeeId: 'emp-1',
          candidateId: 'cand-1',
          applicationId: 'app-1',
        }),
      }),
    )
    expect(cv.uploadCv).toHaveBeenCalledWith('cand-1', resume)
    expect(result.id).toBe('ref-1')
  })

  it('surfaces duplicate application conflicts', async () => {
    const svc = new EmployeeReferralService(
      {
        roleReq: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'role-1',
            status: 'OPEN',
            title: 'Engineer',
          }),
        },
        employee: { findUnique: vi.fn().mockResolvedValue(null) },
        employeeReferral: { create: vi.fn() },
      } as never,
      {
        create: vi.fn().mockResolvedValue({ id: 'cand-1' }),
      } as never,
      {
        create: vi.fn().mockRejectedValue(new ConflictException()),
      } as never,
      { uploadCv: vi.fn() } as never,
    )

    await expect(
      svc.submitReferral(
        'user-1',
        {
          roleId: 'role-1',
          name: 'Alex',
          phone: '+91 98765 43210',
          email: 'alex@example.com',
          currentCompany: 'Acme',
          currentRole: 'Developer',
          relationship: 'Former colleague',
        },
        {
          buffer: Buffer.from('pdf'),
          originalname: 'resume.pdf',
          mimetype: 'application/pdf',
        },
      ),
    ).rejects.toBeInstanceOf(ConflictException)
  })
})