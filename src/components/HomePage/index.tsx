import { useState } from 'react';
import { Luggage } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import { tripHash, TRIPS_HASH } from '../../lib/route';
import { splitTrips, toDateString } from '../../lib/trip';
import { useAccountStore } from '../../store/useAccountStore';
import { useDraftStore } from '../../store/useDraftStore';
import { usePlaceStore } from '../../store/usePlaceStore';
import type { TripPrefs } from '../../types';
import { Illust } from '../Illust';
import { PendingReviews } from '../PendingReviews';
import { PrefsDialog } from '../PrefsDialog';
import { TripCard } from '../TripCard';
import { TripForm, type TripRangeType } from '../TripForm';
import { TripReview } from '../TripReview';
import styles from './style.module.scss';

export function HomePage() {
  const folders = usePlaceStore((s) => s.folders);
  const createTrip = usePlaceStore((s) => s.createTrip);
  const startDraft = useDraftStore((s) => s.start);
  const [next] = splitTrips(folders, toDateString(new Date())).upcoming;
  const status = useAccountStore((s) => s.status);
  const signIn = useAccountStore((s) => s.signIn);
  const isSignedIn = status === 'signed-in';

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
      <section className={styles.search}>
        <h1>어디로 떠나세요?</h1>
        <p className={styles.lead}>가는 곳과 날짜를 넣으면 저장한 장소를 동선별로 묶어 드려요.</p>
        <TripForm
          submitLabel="다음"
          draftLabel="다음"
          onSubmit={(range, concept) => setPending({ range, concept })}
        />
      </section>

      {folders.length > 0 && isSignedIn && (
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

      {!isSignedIn && <PendingReviews />}

      {folders.length > 0 && !isSignedIn && (
        <section className={styles.section}>
          <Illust icon={Luggage} size={64} className={styles.luggage} />
          <h2>지금 만든 여행</h2>
          <p className={styles.temp}>
            로그인하지 않아 저장되지 않아요. 탭을 닫으면 사라져요.
            {status === 'signed-out' && (
              <button type="button" onClick={() => void signIn()}>
                로그인하고 저장하기
              </button>
            )}
          </p>
          {folders.map((folder) => (
            <div key={folder.id}>
              <TripCard folder={folder} />
              <TripReview folder={folder} />
            </div>
          ))}
        </section>
      )}

      <PrefsDialog open={pending !== null} onClose={() => setPending(null)} onDone={handleCreate} />
    </div>
  );
}
