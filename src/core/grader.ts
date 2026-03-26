import type { Grade } from './types'

const S_TIME_THRESHOLD = 65
const A_TIME_THRESHOLD = 80
const B_TIME_THRESHOLD = 95
const C_TIME_THRESHOLD = 115
const D_TIME_THRESHOLD = 135
const TIME_BONUS_PER_STARLING = 0.05

export function computeGrade(timeSec: number, starlings: number, success: boolean): Grade {
  if (!success) {
    return 'Fail'
  }

  const adjustedTime = timeSec - starlings * TIME_BONUS_PER_STARLING

  if (adjustedTime <= S_TIME_THRESHOLD) {
    return 'S'
  }
  if (adjustedTime <= A_TIME_THRESHOLD) {
    return 'A'
  }
  if (adjustedTime <= B_TIME_THRESHOLD) {
    return 'B'
  }
  if (adjustedTime <= C_TIME_THRESHOLD) {
    return 'C'
  }
  if (adjustedTime <= D_TIME_THRESHOLD) {
    return 'D'
  }

  return 'Fail'
}
