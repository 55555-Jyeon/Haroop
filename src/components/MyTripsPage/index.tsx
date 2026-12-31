import type { Folder } from '../../types';
import { useAccountStore, type AccountStatusType } from '../../store/useAccountStore';
import { useState } from 'react';
import clsx from 'clsx';
import { ListChecks, Luggage, Plus, Trash2 } from 'lucide-react';
import { Illust } from '../Illust';
import { MemoryGrid } from '../MemoryGrid';
import { PendingReviews } from '../PendingReviews';
import { HOME_HASH } from '../../lib/route';
import { removalPlan, selectItem, type RemovalKindType } from '../../lib/selection';
import { STAGE_LABELS, tripStage, type TripStageType } from '../../lib/stage';
import { splitTrips, toDateString } from '../../lib/trip';
import { usePlaceStore } from '../../store/usePlaceStore';
import { useShareStore } from '../../store/useShareStore';
import { TripCard } from '../TripCard';
import styles from './style.module.scss';

type TabType = TripStageType;

const EMPTY_NOTE: Record<TabType, string> = {
  planning: '계획하고 있는 여행이 없어요.',
  ready: '일정을 모두 확정하면 여기로 와요.',
  past: '추억이 된 여행이 아직 없어요.',
};

const STORAGE_NOTE: Record<AccountStatusType, string> = {
  off: '여행은 지금 쓰는 이 브라우저에 저장돼요.',
  loading: '여행은 지금 쓰는 이 브라우저에 저장돼요.',
  'signed-out': '여행은 지금 쓰는 이 브라우저에 저장돼요. 로그인하면 다른 기기에서도 볼 수 있어요.',
  'signed-in': '여행은 내 계정에 저장돼요.',
};

export function MyTripsPage() {
  const accountStatus = useAccountStore((st) => st.status);
  const folders = usePlaceStore((s) => s.folders);
  const [tab, setTab] = useState<TabType>('planning');
  const message = useShareStore((s) => s.message);
  const today = toDateString(new Date());
  const { upcoming, past } = splitTrips(folders, today);
  const sharedIds = usePlaceStore((s) => s.sharedIds);
  const removeFolder = usePlaceStore((s) => s.removeFolder);
  const metas = useShareStore((s) => s.trips);
  const me = useShareStore((s) => s.me);
  const stageOf = (folder: Folder) =>
    tripStage(folder, today, sharedIds.includes(folder.id) ? (metas[folder.id] ?? null) : undefined);
  const trips = {
    planning: upcoming.filter((f) => stageOf(f) === 'planning'),
    ready: upcoming.filter((f) => stageOf(f) === 'ready'),
    past,
  };
  const remove = useShareStore((s) => s.remove);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  /** 없앨 때의 종류. 함께 짜는 여행인데 정보를 아직 못 받았으면 null */
  const kindOf = (id: string): RemovalKindType | null => {
    if (!sharedIds.includes(id)) return 'own';
    const meta = metas[id];
    if (!meta) return null;
    return meta.ownerUid === me?.uid ? 'shared' : 'member';
  };
  const ids = trips[tab].map((f) => f.id);
  const selectableIds = ids.filter((id) => kindOf(id) !== null);
  // 그 사이 다른 곳에서 없어진 여행은 빼고 센다
  const selected = picked.filter((id) => selectableIds.includes(id));
  const plan = removalPlan(selected.map((id) => kindOf(id)!));
  const allSelected = selected.length > 0 && selected.length === selectableIds.length;

  const clearSelection = () => {
    setPicked([]);
    setAnchor(null);
  };
  const finishEditing = () => {
    clearSelection();
    setEditing(false);
  };

  const select = (id: string, range: boolean) => {
    setPicked(selectItem(selectableIds, selected, id, anchor, range));
    setAnchor(id);
  };

  const removeSelected = async () => {
    if (!window.confirm(plan.question)) return;
    setRemoving(true);
    for (const id of selected) {
      if (kindOf(id) === 'own') removeFolder(id);
      // 실패하면 남은 것은 고른 채로 두고 멈춘다. 이유는 아래에 보인다
      else if (!(await remove(id))) {
        setRemoving(false);
        return;
      }
    }
    setRemoving(false);
    finishEditing();
  };
  const tabs = (Object.keys(STAGE_LABELS) as TabType[]).map((value) => ({
    value,
    label: `${STAGE_LABELS[value]} (${trips[value].length})`,
  }));

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <h1>내 여행</h1>
        <div className={styles.actions}>
          {editing ? (
            <button type="button" className={styles.edit} disabled={removing} onClick={finishEditing}>
              완료
            </button>
          ) : (
            <>
              {folders.length > 0 && (
                <button type="button" className={styles.edit} onClick={() => setEditing(true)}>
                  <ListChecks size={16} /> 편집
                </button>
              )}
              <a className={styles.new} href={HOME_HASH}>
                <Plus size={16} /> 새 여행
              </a>
            </>
          )}
        </div>
      </div>

      <div className={styles.tabs} role="radiogroup" aria-label="여행 구분">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={tab === t.value}
            className={clsx(styles.tab, { [styles.active]: tab === t.value })}
            onClick={() => {
              setTab(t.value);
              clearSelection();
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {editing && trips[tab].length > 0 && (
        <div className={styles.toolbar}>
          <p role="status">{selected.length ? `${selected.length}개 선택` : '없앨 여행을 골라 주세요'}</p>
          <button
            type="button"
            className={styles.edit}
            disabled={removing}
            onClick={() => (allSelected ? clearSelection() : setPicked(selectableIds))}
          >
            {allSelected ? '선택 해제' : '전체 선택'}
          </button>
          <button
            type="button"
            className={styles.remove}
            disabled={!selected.length || removing}
            onClick={() => void removeSelected()}
          >
            <Trash2 size={16} /> {removing ? '처리 중' : plan.label}
          </button>
        </div>
      )}

      {tab === 'past' && !editing && <PendingReviews />}

      {trips[tab].length === 0 ? (
        <div className={styles.empty}>
          <Illust icon={Luggage} size={88} />
          <p>{EMPTY_NOTE[tab]}</p>
        </div>
      ) : tab === 'past' ? (
        <MemoryGrid
          folders={trips.past}
          selection={
            editing
              ? { selected, disabled: (id) => removing || kindOf(id) === null, onSelect: select }
              : undefined
          }
        />
      ) : (
        <ul className={styles.list}>
          {trips[tab].map((folder) => (
            <li key={folder.id}>
              <TripCard
                folder={folder}
                showFlight
                {...(editing && {
                  onSelect: (range: boolean) => select(folder.id, range),
                  selected: selected.includes(folder.id),
                  disabled: removing || kindOf(folder.id) === null,
                })}
              />
            </li>
          ))}
        </ul>
      )}
      {message && (
        <p className={styles.note} role="alert">
          {message}
        </p>
      )}
      <p className={styles.note}>{STORAGE_NOTE[accountStatus]}</p>
    </div>
  );
}
