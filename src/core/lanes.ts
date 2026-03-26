export interface LanePoint {
  x: number
  y: number
}

// Locked lane indices:
// 0=Top-Left, 1=Top-Right, 2=Mid-Left, 3=Mid-Right, 4=Bottom-Left, 5=Bottom-Right
export const LANE_POINTS: LanePoint[] = [
  { x: -1.2, y: 2.2 },
  { x: 1.2, y: 2.2 },
  { x: -2.4, y: 0 },
  { x: 2.4, y: 0 },
  { x: -1.2, y: -2.2 },
  { x: 1.2, y: -2.2 },
]

export function laneToRowSide(index: number): { row: number; side: 0 | 1 } {
  switch (index) {
    case 0:
      return { row: 0, side: 0 }
    case 1:
      return { row: 0, side: 1 }
    case 2:
      return { row: 1, side: 0 }
    case 3:
      return { row: 1, side: 1 }
    case 4:
      return { row: 2, side: 0 }
    case 5:
      return { row: 2, side: 1 }
    default:
      return { row: 1, side: 0 }
  }
}

export function rowSideToLane(row: number, side: number): number {
  const safeRow = Math.max(0, Math.min(2, row))
  const safeSide = Math.max(0, Math.min(1, side))

  if (safeRow === 0) {
    return safeSide === 0 ? 0 : 1
  }
  if (safeRow === 1) {
    return safeSide === 0 ? 2 : 3
  }
  return safeSide === 0 ? 4 : 5
}
