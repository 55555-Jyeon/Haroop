import { useState } from 'react';
import clsx from 'clsx';
import { SlidersHorizontal, Wand2 } from 'lucide-react';
import { Loading } from '../Loading';
import { MissedPlaces } from '../MissedPlaces';
import { useDraftStore } from '../../store/useDraftStore';
import { usePlaceStore } from '../../store/usePlaceStore';
import type { Folder } from '../../types';
import { ConceptField } from '../ConceptField';
import { PrefsDialog } from '../PrefsDialog';
import styles from './style.module.scss';

/** 여행 컨셉 수정과 AI 초안 만들기·다시 추천 */
export function DraftPanel({ folder }: { folder: Folder }) {
  const setConcept = usePlaceStore((s) => s.setConcept);
  const setPrefs = usePlaceStore((s) => s.setPrefs);
  const job = useDraftStore((s) => s.jobs[folder.id]);
  const start = useDraftStore((s) => s.start);
  const [concept, setDraftConcept] = useState(folder.concept ?? '');
  const isLoading = job?.status === 'loading';
  const hasDraft = folder.places.some((p) => p.pinned === false);

  // 'draft'면 취향을 고른 뒤 바로 초안을 만든다
  const [asking, setAsking] = useState<'edit' | 'draft' | null>(null);

  const startDraft = () => {
    setConcept(folder.id, concept.trim());
    void start(folder.id);
  };

  /** 취향을 모르면 먼저 묻는다 */
  const handleStart = () => (folder.prefs ? startDraft() : setAsking('draft'));

  return (
    <div className={styles.wrap}>
      <button type="button" className={styles.prefs} onClick={() => setAsking('edit')}>
        <SlidersHorizontal size={14} /> 여행 취향 {folder.prefs ? '다시 고르기' : '고르기'}
      </button>
      <ConceptField value={concept} onChange={setDraftConcept} />
      {isLoading && <Loading label={job?.message ?? '취향에 맞는 곳을 고르고 있어요'} />}
      <div className={styles.row}>
        <p className={clsx(styles.status, { [styles.error]: job?.status === 'error' })} role="status">
          {isLoading ? '' : job?.message ?? (hasDraft ? '꼭 가기로 정한 곳은 두고 나머지를 새로 골라요.' : '')}
        </p>
        <button type="button" className={styles.button} disabled={isLoading} onClick={handleStart}>
          <Wand2 size={16} />
          {isLoading ? '만드는 중' : hasDraft ? '장소 새로 추천' : 'AI 초안 만들기'}
        </button>
      </div>
      {job?.missed && <MissedPlaces folder={folder} places={job.missed} />}
      <PrefsDialog
        open={asking !== null}
        initial={folder.prefs}
        onClose={() => setAsking(null)}
        onDone={(prefs, withDraft) => {
          setPrefs(folder.id, prefs);
          setAsking(null);
          if (withDraft) startDraft();
        }}
      />
    </div>
  );
}
