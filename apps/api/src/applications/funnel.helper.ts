import type { CampaignFunnel } from '@picode-hr/shared'

/**
 * Minimal application shape needed by computeFunnel.
 * The service passes the application plus the persisted screening, interview,
 * feedback, and offer data used to determine each funnel milestone.
 */
export interface FunnelApp {
  status: string
  currentStage: { key: string; order: number } | null
  matchScore: number | null
  interviews: Array<{
    stageKey: string | null
    status: string
    feedback: Array<{ recommendation: string }>
  }>
  offer: { status: string } | null
}

const POSITIVE_RECOMMENDATIONS = new Set(['HIRE', 'STRONG_HIRE'])

const ASSIGNMENT_STAGE_KEYS = new Set([
  'ASSIGNMENT',
  'TECH_INTERVIEW_1',
  'TECH_INTERVIEW_2',
  'CULTURAL_FIT',
  'OFFER',
  'JOINED',
  'SELECTED',
])

function isRoundCleared(app: FunnelApp, stageKey: string): boolean {
  const interviews = app.interviews.filter(
    (interview) => interview.stageKey === stageKey,
  )

  return (
    interviews.length > 0 &&
    interviews.every(
      (interview) =>
        interview.status === 'COMPLETED' &&
        interview.feedback.length > 0 &&
        interview.feedback.every((feedback) =>
          POSITIVE_RECOMMENDATIONS.has(feedback.recommendation),
        ),
    )
  )
}

function isTech1Completed(app: FunnelApp): boolean {
  return (
    app.interviews.some(
      (interview) =>
        interview.stageKey === 'TECH_INTERVIEW_1' &&
        interview.status === 'COMPLETED',
    ) ||
    app.interviews.some(
      (interview) =>
        interview.stageKey === 'TECH_INTERVIEW' &&
        interview.status === 'COMPLETED',
    )
  )
}

function isTech2Completed(app: FunnelApp): boolean {
  return app.interviews.some(
    (interview) =>
      interview.stageKey === 'TECH_INTERVIEW_2' &&
      interview.status === 'COMPLETED',
  )
}

function isCulturalFitCleared(app: FunnelApp): boolean {
  if (isRoundCleared(app, 'CULTURAL_FIT')) return true
  return (
    isRoundCleared(app, 'TECH_INTERVIEW') &&
    isRoundCleared(app, 'HM_INTERVIEW')
  )
}

/**
 * Pure function — no side effects, easily unit-tested.
 * Accepts applications with persisted screening, interview, feedback, and offer state.
 * Returns a CampaignFunnel (without roleId — caller adds it).
 */
export function computeFunnel(apps: FunnelApp[]): Omit<CampaignFunnel, 'roleId'> {
  let cvReviewed = 0
  let screened = 0
  let assignment = 0
  let firstInterview = 0
  let secondInterview = 0
  let culturalFit = 0
  let offer = 0
  let joined = 0
  let rejected = 0
  let withdrawn = 0

  for (const app of apps) {
    if (app.status === 'REJECTED') rejected++
    if (app.status === 'WITHDRAWN') withdrawn++

    cvReviewed++
    if (app.matchScore !== null) screened++

    if (
      app.currentStage &&
      ASSIGNMENT_STAGE_KEYS.has(app.currentStage.key)
    ) {
      assignment++
    }

    if (isTech1Completed(app)) firstInterview++
    if (isTech2Completed(app)) secondInterview++
    if (isCulturalFitCleared(app)) culturalFit++

    if (app.offer) offer++
    if (
      app.status === 'HIRED' ||
      app.currentStage?.key === 'JOINED' ||
      app.offer?.status === 'JOINED'
    ) joined++
  }

  return {
    peopleAdded: apps.length,
    cvReviewed,
    screened,
    assignment,
    firstInterview,
    secondInterview,
    culturalFit,
    offer,
    joined,
    rejected,
    withdrawn,
  }
}