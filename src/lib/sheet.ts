/** 좁은 화면에서 일정 시트가 멈추는 높이: 살짝, 반, 가득 */
export type SheetSnapType = 'peek' | 'half' | 'full';

const PEEK_PX = 132;
export const HALF_RATIO = 0.56;
const FULL_GAP_PX = 8;

export function snapHeight(snap: SheetSnapType, stage: number): number {
  if (snap === 'peek') return Math.min(PEEK_PX, stage);
  if (snap === 'half') return Math.round(stage * HALF_RATIO);
  return stage - FULL_GAP_PX;
}

/** 손을 뗀 높이에서 가장 가까운 자리 */
export function nearestSnap(height: number, stage: number): SheetSnapType {
  const snaps: SheetSnapType[] = ['peek', 'half', 'full'];
  return snaps.reduce((best, snap) =>
    Math.abs(snapHeight(snap, stage) - height) < Math.abs(snapHeight(best, stage) - height) ? snap : best,
  );
}

/** 손잡이를 눌렀을 때: 살짝 → 반 → 가득 → 반 */
export const tapSnap = (snap: SheetSnapType): SheetSnapType => (snap === 'half' ? 'full' : 'half');
