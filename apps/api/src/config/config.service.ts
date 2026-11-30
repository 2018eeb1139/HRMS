import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type {
  CreateDepartment,
  CreateHoliday,
  CreateSkill,
  CreateSeniority,
  CreateStage,
  CreateTemplate,
  UpdateHoliday,
  UpdateOrgSetting,
  UpdateStage,
  UpdateTemplate,
} from '@picode-hr/shared'
import { PrismaService } from '../prisma/prisma.service'

function weekdayFromDateString(date: string): string {
  const value = new Date(`${date}T00:00:00.000Z`)
  return value.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
}

function toDateOnly(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`)
}

@Injectable()
export class ConfigService {
  constructor(private prisma: PrismaService) {}

  listDepartments() { return this.prisma.department.findMany({ orderBy: { name: 'asc' } }) }
  createDepartment(input: CreateDepartment) { return this.prisma.department.create({ data: input }) }

  listHolidays() { return this.prisma.holiday.findMany({ orderBy: { date: 'asc' } }) }

  async createHoliday(input: CreateHoliday) {
    const day = input.day?.trim() || weekdayFromDateString(input.date)
    try {
      return await this.prisma.holiday.create({
        data: {
          date: toDateOnly(input.date),
          holiday: input.holiday.trim(),
          type: input.type,
          day,
        },
      })
    } catch (error: unknown) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('A holiday already exists on this date with the same name')
      }
      throw error
    }
  }

  async updateHoliday(id: string, input: UpdateHoliday) {
    const existing = await this.prisma.holiday.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Holiday not found')

    const dateStr =
      input.date ??
      existing.date.toISOString().slice(0, 10)
    const day =
      input.day?.trim() ||
      (input.date ? weekdayFromDateString(input.date) : undefined) ||
      existing.day

    try {
      return await this.prisma.holiday.update({
        where: { id },
        data: {
          ...(input.date !== undefined ? { date: toDateOnly(input.date) } : {}),
          ...(input.holiday !== undefined ? { holiday: input.holiday.trim() } : {}),
          ...(input.type !== undefined ? { type: input.type } : {}),
          day,
        },
      })
    } catch (error: unknown) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('A holiday already exists on this date with the same name')
      }
      throw error
    }
  }

  listSkills() { return this.prisma.skill.findMany({ orderBy: { name: 'asc' } }) }
  createSkill(input: CreateSkill) { return this.prisma.skill.create({ data: input }) }

  listSeniority() { return this.prisma.seniorityLevel.findMany({ orderBy: { rank: 'asc' } }) }
  createSeniority(input: CreateSeniority) { return this.prisma.seniorityLevel.create({ data: input }) }

  getOrgSetting() {
    return this.prisma.orgSetting.upsert({
      where: { id: 'singleton' }, update: {}, create: { id: 'singleton' },
    })
  }

  updateOrgSetting(input: UpdateOrgSetting) {
    return this.prisma.orgSetting.upsert({
      where: { id: 'singleton' },
      update: { headcountCountsOn: input.headcountCountsOn },
      create: { id: 'singleton', headcountCountsOn: input.headcountCountsOn },
    })
  }

  listStages() {
    return this.prisma.pipelineStage.findMany({ orderBy: { order: 'asc' } })
  }

  createStage(input: CreateStage) {
    return this.prisma.pipelineStage.create({ data: input })
  }

  updateStage(id: string, input: UpdateStage) {
    return this.prisma.pipelineStage.update({ where: { id }, data: input })
  }

  listFeedbackTemplates() {
    return this.prisma.feedbackTemplate.findMany({ orderBy: { createdAt: 'asc' } })
  }

  createFeedbackTemplate(input: CreateTemplate) {
    const { fields, ...rest } = input
    return this.prisma.feedbackTemplate.create({ data: { ...rest, fields } })
  }

  updateFeedbackTemplate(id: string, input: UpdateTemplate) {
    const { fields, ...rest } = input
    return this.prisma.feedbackTemplate.update({
      where: { id },
      data: { ...rest, ...(fields !== undefined ? { fields } : {}) },
    })
  }
}
