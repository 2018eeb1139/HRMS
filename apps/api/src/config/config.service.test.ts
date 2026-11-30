import { describe, it, expect, vi } from 'vitest'
import { ConflictException, NotFoundException } from '@nestjs/common'
import { ConfigService } from './config.service'

describe('ConfigService', () => {
  it('lists holidays ordered by date', async () => {
    const holidays = [
      { id: 'h1', date: new Date('2025-01-26'), holiday: 'Republic Day', type: 'National', day: 'Sunday' },
    ]
    const prisma = { holiday: { findMany: vi.fn().mockResolvedValue(holidays) } }
    const svc = new ConfigService(prisma as never)

    expect(await svc.listHolidays()).toEqual(holidays)
    expect(prisma.holiday.findMany).toHaveBeenCalledWith({
      orderBy: { date: 'asc' },
    })
  })

  it('creates a holiday with weekday derived from the date', async () => {
    const create = vi.fn().mockResolvedValue({
      id: 'h1',
      date: new Date('2026-08-15'),
      holiday: 'Independence Day',
      type: 'National',
      day: 'Saturday',
    })
    const prisma = { holiday: { create } }
    const svc = new ConfigService(prisma as never)

    await svc.createHoliday({
      date: '2026-08-15',
      holiday: 'Independence Day',
      type: 'National',
    })

    expect(create).toHaveBeenCalledWith({
      data: {
        date: new Date('2026-08-15T00:00:00.000Z'),
        holiday: 'Independence Day',
        type: 'National',
        day: 'Saturday',
      },
    })
  })

  it('rejects updating a missing holiday', async () => {
    const prisma = {
      holiday: {
        findUnique: vi.fn().mockResolvedValue(null),
        update: vi.fn(),
      },
    }
    const svc = new ConfigService(prisma as never)

    await expect(
      svc.updateHoliday('missing', { holiday: 'Updated' }),
    ).rejects.toThrow(NotFoundException)
  })

  it('maps duplicate holiday conflicts', async () => {
    const prisma = {
      holiday: {
        create: vi.fn().mockRejectedValue({ code: 'P2002' }),
      },
    }
    const svc = new ConfigService(prisma as never)

    await expect(
      svc.createHoliday({
        date: '2026-01-26',
        holiday: 'Republic Day',
        type: 'National',
      }),
    ).rejects.toThrow(ConflictException)
  })

  it('creates a department', async () => {
    const prisma = { department: { create: vi.fn().mockResolvedValue({ id: 'd1', name: 'Engineering' }) } }
    const svc = new ConfigService(prisma as never)
    expect(await svc.createDepartment({ name: 'Engineering' })).toEqual({ id: 'd1', name: 'Engineering' })
  })

  it('updates the singleton org setting', async () => {
    const prisma = {
      orgSetting: { upsert: vi.fn().mockResolvedValue({ id: 'singleton', headcountCountsOn: 'JOINED' }) },
    }
    const svc = new ConfigService(prisma as never)
    const res = await svc.updateOrgSetting({ headcountCountsOn: 'JOINED' })
    expect(res.headcountCountsOn).toBe('JOINED')
    expect(prisma.orgSetting.upsert).toHaveBeenCalledWith({
      where: { id: 'singleton' },
      update: { headcountCountsOn: 'JOINED' },
      create: { id: 'singleton', headcountCountsOn: 'JOINED' },
    })
  })
})
