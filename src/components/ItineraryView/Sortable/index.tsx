import type { ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import clsx from 'clsx';
import { GripVertical } from 'lucide-react';
// 일정 한 줄의 모양은 목록 쪽 스타일이고, 끌기 상태만 여기에 둔다
import listStyles from '../style.module.scss';
import styles from './style.module.scss';

interface DroppableDayProps {
  day: number;
  /** 놓는 자리에서 뺀다 */
  disabled: boolean;
  className: string;
  children: ReactNode;
}

/** 일자 카드. 빈 날에도 끌어다 놓을 수 있다 */
export function DroppableDay({ day, disabled, className, children }: DroppableDayProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `day-${day}`, data: { day }, disabled });
  return (
    <li ref={setNodeRef} className={clsx(className, { [styles.over]: isOver })}>
      {children}
    </li>
  );
}

interface SortableStopProps {
  id: string;
  name: string;
  day: number;
  index: number;
  /** 수정 중이 아니면 손잡이를 없앤다 */
  disabled: boolean;
  className?: string;
  children: ReactNode;
}

/** 끌어서 옮길 수 있는 방문지. 손잡이를 잡아야 끌려서 스크롤과 헷갈리지 않는다 */
export function SortableStop({ id, name, day, index, disabled, className, children }: SortableStopProps) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging, isOver } =
    useSortable({ id, data: { day, index }, disabled });
  return (
    <li
      ref={setNodeRef}
      className={clsx(listStyles.stop, className, { [styles.dragging]: isDragging, [styles.over]: isOver && !isDragging })}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {children}
      {!disabled && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          className={styles.handle}
          {...attributes}
          {...listeners}
          aria-label={`${name} 끌어서 옮기기`}
        >
          <GripVertical size={16} />
        </button>
      )}
    </li>
  );
}
