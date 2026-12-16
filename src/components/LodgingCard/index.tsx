import { useState, type FormEvent } from 'react';
import { BedDouble, Pencil, X } from 'lucide-react';
import { useCanEdit, usePlaceStore } from '../../store/usePlaceStore';
import type { Folder } from '../../types';
import { PlaceSearch } from '../PlaceSearch';
import styles from './style.module.scss';

interface LodgingCardProps {
  folder: Folder;
}

/** 숙소(한 곳) 검색·지정·해제. 저장된 장소의 "숙소로" 버튼으로도 지정한다 */
export function LodgingCard({ folder }: LodgingCardProps) {
  const setLodging = usePlaceStore((s) => s.setLodging);
  const lodging = folder.lodging;
  const canEdit = useCanEdit(folder.id);
  const setLodgingAlias = usePlaceStore((s) => s.setLodgingAlias);
  /** 고치는 중인 별칭. null이면 입력칸을 닫은 상태 */
  const [alias, setAlias] = useState<string | null>(null);

  const saveAlias = (event: FormEvent) => {
    event.preventDefault();
    setLodgingAlias(folder.id, alias ?? '');
    setAlias(null);
  };

  return (
    <div className={styles.wrap}>
      <h3>숙소</h3>
      {lodging ? (
        <div className={styles.card}>
          <BedDouble className={styles.icon} size={20} />
          <div className={styles.info}>
            <span className={styles.name}>
              {lodging.name}
              {lodging.localName && <span className={styles.localName}>{lodging.localName}</span>}
            </span>
            {lodging.officialName && <span className={styles.address}>{lodging.officialName}</span>}
            {lodging.address && <span className={styles.address}>{lodging.address}</span>}
          </div>
          {canEdit && (
            <button
              type="button"
              className={styles.rename}
              aria-label="숙소 별칭 정하기"
              title="별칭"
              onClick={() => setAlias(lodging.officialName ? lodging.name : '')}
            >
              <Pencil size={16} />
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              className={styles.remove}
              aria-label="숙소 지정 해제"
              onClick={() => setLodging(folder.id, null)}
            >
              <X size={16} />
            </button>
          )}
          {canEdit && alias !== null && (
            <form className={styles.alias} onSubmit={saveAlias}>
              <input
                value={alias}
                maxLength={20}
                aria-label="숙소 별칭"
                placeholder="예: 우리 숙소"
                onChange={(e) => setAlias(e.target.value)}
              />
              <button type="submit">저장</button>
              <button type="button" onClick={() => setAlias(null)}>
                취소
              </button>
              <small>비우고 저장하면 원래 이름으로 돌아가요.</small>
            </form>
          )}
        </div>
      ) : !canEdit ? (
        <p className={styles.empty}>아직 정한 숙소가 없어요.</p>
      ) : (
        <>
          <p className={styles.empty}>숙소를 지정하면 매일 숙소를 오가는 일정으로 짜 드려요.</p>
          <PlaceSearch folder={folder} purpose="lodging" />
        </>
      )}
    </div>
  );
}
