import { InternalServerErrorException } from '@nestjs/common'

export interface CompensationComponent {
  name: string
  monthly: number
  annual: number
}

export function calculateCompensation(annualCtc: number): CompensationComponent[] {
  if (!Number.isFinite(annualCtc) || annualCtc <= 0) {
    throw new InternalServerErrorException('Offer salary must be a positive amount')
  }

  const annualGross = annualCtc / 1.1
  const annualBonus = annualCtc - annualGross
  const monthlyGross = annualGross / 12
  const basic = monthlyGross * 0.5
  const hra = basic * 0.5
  const conveyance = 3342
  const medical = 2611
  const special = monthlyGross - basic - hra - conveyance - medical

  return [
    { name: 'Annual CTC', monthly: annualCtc / 12, annual: annualCtc },
    { name: 'Annual Bonus (10%)', monthly: annualBonus / 12, annual: annualBonus },
    { name: 'Annual Gross', monthly: monthlyGross, annual: annualGross },
    { name: 'Basic Allowance', monthly: basic, annual: basic * 12 },
    { name: 'HRA Allowance', monthly: hra, annual: hra * 12 },
    { name: 'Conveyance Allowance', monthly: conveyance, annual: conveyance * 12 },
    { name: 'Medical Allowance', monthly: medical, annual: medical * 12 },
    { name: 'Special Allowance', monthly: special, annual: special * 12 },
    { name: 'Monthly Gross', monthly: monthlyGross, annual: annualGross },
    { name: 'Professional Tax (deduction)', monthly: -200, annual: -2400 },
  ]
}
