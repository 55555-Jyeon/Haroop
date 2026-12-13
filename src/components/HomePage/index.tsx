import { useState } from 'react';
import { findAirport } from '../../lib/airports';
import { tripHash, TRIPS_HASH } from '../../lib/route';
import { splitTrips, toDateString } from '../../lib/trip';
import { useDraftStore } from '../../store/useDraftStore';
import { usePlaceStore } from '../../store/usePlaceStore';
import type { TripPrefs } from '../../types';
import { ScriptLogo } from '../Logo';
import { PrefsDialog } from '../PrefsDialog';
import { TripCard } from '../TripCard';
import { TripForm, type TripRangeType } from '../TripForm';
import styles from './style.module.scss';

export function HomePage() {
  const folders = usePlaceStore((s) => s.folders);
  const createTrip = usePlaceStore((s) => s.createTrip);
  const startDraft = useDraftStore((s) => s.start);
  const [next] = splitTrips(folders, toDateString(new Date())).upcoming;

  const [pending, setPending] = useState<{ range: TripRangeType; concept: string } | null>(null);

  const handleCreate = (prefs: TripPrefs, withDraft: boolean) => {
    const destination = pending && findAirport(pending.range.destinationCode);
    if (!pending || !destination) return;
    const id = createTrip(destination.city, destination.country, pending.range, pending.concept, prefs);
    if (withDraft) void startDraft(id);
    window.location.hash = tripHash(id);
  };

  return (
    <div className={styles.home}>
      <div className={styles.brand}>
        <ScriptLogo />
        <p>맑은 하루를 잇는 여행 일정</p>
      </div>

      <section className={styles.search}>
        <h1>어디로 떠나세요?</h1>
        <p className={styles.lead}>가는 곳과 날짜를 넣으면 저장한 장소를 동선별로 묶어 드려요.</p>
        <TripForm
          submitLabel="다음"
          draftLabel="다음"
          onSubmit={(range, concept) => setPending({ range, concept })}
        />
      </section>

      {folders.length > 0 && (
        <section className={styles.section}>
          {next && (
            <>
              <h2>계획 마저 짜기</h2>
              <TripCard folder={next} />
            </>
          )}
          <a className={styles.all} href={TRIPS_HASH}>
            내 여행 모두 보기 ({folders.length})
          </a>
        </section>
      )}

      <PrefsDialog open={pending !== null} onClose={() => setPending(null)} onDone={handleCreate} />
    </div>
  );
}
