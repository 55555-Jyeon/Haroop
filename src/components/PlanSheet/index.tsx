import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { nearestSnap, snapHeight, tapSnap, type SheetSnapType } from '../../lib/sheet';
import styles from './style.module.scss';

const SNAP_LABELS: Record<SheetSnapType, string> = { peek: '접힘', half: '반', full: '펼침' };
/** 이만큼은 움직여야 누르기가 아니라 끌기로 본다 */
const DRAG_PX = 6;

/** 넓은 화면에서는 지도 왼쪽에 뜬 판, 좁은 화면에서는 끌어 올리는 시트 */
export function PlanSheet({ children }: { children: ReactNode }) {
  const sheetRef = useRef<HTMLElement>(null);
  const start = useRef<{ y: number; height: number } | null>(null);
  const [snap, setSnap] = useState<SheetSnapType>('half');
  const [dragHeight, setDragHeight] = useState<number | null>(null);

  const stageHeight = () => sheetRef.current?.parentElement?.clientHeight ?? window.innerHeight;

  const handleDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { y: e.clientY, height: sheetRef.current?.offsetHeight ?? 0 };
  };

  const handleMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!start.current) return;
    const moved = start.current.y - e.clientY;
    if (dragHeight === null && Math.abs(moved) < DRAG_PX) return;
    setDragHeight(Math.max(snapHeight('peek', stageHeight()), Math.min(start.current.height + moved, stageHeight())));
  };

  const handleUp = () => {
    if (!start.current) return;
    start.current = null;
    setSnap(dragHeight === null ? tapSnap(snap) : nearestSnap(dragHeight, stageHeight()));
    setDragHeight(null);
  };

  return (
    <section
      ref={sheetRef}
      className={styles.sheet}
      data-snap={snap}
      data-dragging={dragHeight !== null || undefined}
      style={dragHeight === null ? undefined : { height: dragHeight }}
      aria-label="여행 일정"
    >
      <button
        type="button"
        className={styles.handle}
        aria-label={`일정 높이 바꾸기 (지금 ${SNAP_LABELS[snap]})`}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        // 키보드로 누른 경우. 손가락·마우스는 위에서 처리한다
        onClick={(e) => e.detail === 0 && setSnap(tapSnap(snap))}
      />
      <div className={styles.body}>{children}</div>
    </section>
  );
}
