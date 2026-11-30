import { describe, it, expect } from 'vitest'
import { computeFunnel } from './funnel.helper'

type FunnelApp = Parameters<typeof computeFunnel>[0][number]

const makeInterview = (
  stageKey: string,
  status = 'COMPLETED',
  recommendations: string[] = ['HIRE'],
) => ({
  stageKey,
  status,
  feedback: recommendations.map((recommendation) => ({ recommendation })),
})

const makeApp = (
  overrides: Partial<FunnelApp> = {},
): FunnelApp => ({
  status: 'ACTIVE',
  currentStage: { key: 'CV_RECEIVED', order: 0 },
  matchScore: null,
  interviews: [],
  offer: null,
  ...overrides,
})

describe('computeFunnel', () => {
  it('returns all zeros for an empty application list', () => {
    expect(computeFunnel([])).toEqual({
      peopleAdded: 0,
      cvReviewed: 0,
      screened: 0,
      assignment: 0,
      firstInterview: 0,
      secondInterview: 0,
      culturalFit: 0,
      offer: 0,
      joined: 0,
      rejected: 0,
      withdrawn: 0,
    })
  })

  it('counts campaign membership as both people added and CV reviewed', () => {
    const result = computeFunnel([makeApp()])
    expect(result.peopleAdded).toBe(1)
    expect(result.cvReviewed).toBe(1)
    expect(result.screened).toBe(0)
  })

  it('counts screening only after a match score has been saved', () => {
    const apps = [
      makeApp({ matchScore: null, currentStage: { key: 'ASSIGNMENT', order: 2 } }),
      makeApp({ matchScore: 82 }),
    ]
    expect(computeFunnel(apps).screened).toBe(1)
  })

  it('counts assignment when current stage is at or past Assignment', () => {
    const apps = [
      makeApp({ currentStage: { key: 'CV_RECEIVED', order: 0 } }),
      makeApp({ currentStage: { key: 'ASSIGNMENT', order: 2 } }),
      makeApp({ currentStage: { key: 'TECH_INTERVIEW_1', order: 3 } }),
    ]
    expect(computeFunnel(apps).assignment).toBe(2)
  })

  it('counts each technical interview when completed', () => {
    const apps = [
      makeApp({
        interviews: [
          makeInterview('TECH_INTERVIEW_1', 'SCHEDULED'),
          makeInterview('TECH_INTERVIEW_2', 'SCHEDULED'),
        ],
      }),
      makeApp({
        interviews: [
          makeInterview('TECH_INTERVIEW_1'),
          makeInterview('TECH_INTERVIEW_2'),
        ],
      }),
    ]
    const result = computeFunnel(apps)
    expect(result.firstInterview).toBe(1)
    expect(result.secondInterview).toBe(1)
  })

  it('counts cultural fit only after the round clears with positive feedback', () => {
    const apps = [
      makeApp({
        interviews: [
          makeInterview('TECH_INTERVIEW_1'),
          makeInterview('TECH_INTERVIEW_2'),
          makeInterview('CULTURAL_FIT', 'SCHEDULED'),
        ],
      }),
      makeApp({
        interviews: [
          makeInterview('TECH_INTERVIEW_1'),
          makeInterview('TECH_INTERVIEW_2'),
          makeInterview('CULTURAL_FIT'),
        ],
      }),
    ]
    expect(computeFunnel(apps).culturalFit).toBe(1)
  })

  it('still supports legacy TECH + HM rounds for cultural fit', () => {
    const apps = [
      makeApp({
        interviews: [makeInterview('TECH_INTERVIEW'), makeInterview('HM_INTERVIEW')],
      }),
    ]
    expect(computeFunnel(apps).culturalFit).toBe(1)
    expect(computeFunnel(apps).firstInterview).toBe(1)
    expect(computeFunnel(apps).secondInterview).toBe(0)
  })

  it('counts offers from the offer record, not from the current stage', () => {
    const apps = [
      makeApp({ currentStage: { key: 'OFFER', order: 6 } }),
      makeApp({ offer: { status: 'TO_BE_PREPARED' } }),
    ]
    expect(computeFunnel(apps).offer).toBe(1)
  })

  it('counts joined, rejected, and withdrawn from persisted application or offer state', () => {
    const apps = [
      makeApp({ status: 'HIRED' }),
      makeApp({ currentStage: { key: 'JOINED', order: 7 } }),
      makeApp({ offer: { status: 'JOINED' } }),
      makeApp({ status: 'REJECTED' }),
      makeApp({ status: 'WITHDRAWN' }),
    ]
    const result = computeFunnel(apps)
    expect(result.joined).toBe(3)
    expect(result.rejected).toBe(1)
    expect(result.withdrawn).toBe(1)
  })
})