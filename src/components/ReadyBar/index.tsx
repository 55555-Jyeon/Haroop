import { PartyPopper } from 'lucide-react';
import { allConfirmed, planSignature } from '../../lib/stage';
import { toDateString } from '../../lib/trip';
import { usePlaceStore } from '../../store/usePlaceStore';
import { useShareStore } from '../../store/useShareStore';
import type { Folder } from '../../types';
import styles from './style.module.scss';

/** 모든 날을 확정하면 보이는 줄. 함께 짜는 여행은 여기서 동의를 모은다 */
export function ReadyBar({ folder }: { folder: Folder }) {
  const shared = usePlaceStore((s) => s.sharedIds.includes(folder.id));
  const meta = useShareStore((s) => s.trips[folder.id]);
  const me = useShareStore((s) => s.me);
  const agree = useShareStore((s) => s.agree);
  const past = folder.trip && folder.trip.endDate < toDateString(new Date());
  if (past || !allConfirmed(folder) || (shared && (!meta || !me))) return null;

  const signature = planSignature(folder);
  // 함께 가는 사람이 있을 때만 동의를 모은다
  const together = shared && meta.members.length > 1;
  const waiting = together ? meta.members.filter((uid) => meta.agreed?.[uid] !== signature) : [];
  const mine = together && me ? !waiting.includes(me.uid) : true;

  return (
    <div className={styles.bar} role="status">
      <PartyPopper size={18} />
      <p>
        {waiting.length === 0
          ? '모두 확정했어요. 떠나기만 하면 돼요!'
          : `동의 ${meta.members.length - waiting.length}/${meta.members.length} · 기다리는 사람: ${waiting
              .map((uid) => meta.names[uid] ?? '이름 없음')
              .join(', ')}`}
      </p>
      {!mine && (
        <button type="button" onClick={() => void agree(folder.id, signature)}>
          이 일정에 동의해요
        </button>
      )}
    </div>
  );
}
