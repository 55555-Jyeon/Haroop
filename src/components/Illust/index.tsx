import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import styles from './style.module.scss';

/** 질문·빈 화면에 크게 한 개 두는 그림. 조작 아이콘과 같은 선 규칙을 쓴다 */
export function Illust({ icon: Icon, size, className }: { icon: LucideIcon; size: number; className?: string }) {
  return (
    <span className={clsx(styles.illust, className)} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={Math.round(size * 0.55)} strokeWidth={1.75} />
    </span>
  );
}
