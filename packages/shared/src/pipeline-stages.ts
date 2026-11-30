/** Canonical hiring pipeline order (excludes terminal / admin stages). */
export const HIRING_PIPELINE_STAGE_KEYS = [
  'CV_RECEIVED',
  'AI_SCREENING',
  'ASSIGNMENT',
  'TECH_INTERVIEW_1',
  'TECH_INTERVIEW_2',
  'CULTURAL_FIT',
  'OFFER',
  'JOINED',
] as const

export type HiringPipelineStageKey = (typeof HIRING_PIPELINE_STAGE_KEYS)[number]

export const INTERVIEW_ROUND_STAGE_KEYS = [
  'TECH_INTERVIEW_1',
  'TECH_INTERVIEW_2',
  'CULTURAL_FIT',
] as const

/** @deprecated Legacy keys still honored in funnel / offer gates */
export const LEGACY_INTERVIEW_ROUND_KEYS = [
  'TECH_INTERVIEW',
  'HM_INTERVIEW',
] as const