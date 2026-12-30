import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Map as MapIcon, Plus } from 'lucide-react';
import { Illust } from '../Illust';
import type { DayStatusType } from '../../lib/dayCheck';
import { useLeaveMissingTrip } from '../../lib/useLeaveMissingTrip';
import { useDraftStore } from '../../store/useDraftStore';
import { useCanEdit, usePlaceStore } from '../../store/usePlaceStore';
import { DayTabs } from '../DayTabs';
import { MapView } from '../MapView';
import { MissedPlaces } from '../MissedPlaces';
import { PlacesDrawer } from '../PlacesDrawer';
import { PlanHeader } from '../PlanHeader';
import { PlanSheet } from '../PlanSheet';
import { Planner } from '../Planner';
import { ReadyBar } from '../ReadyBar';
import { ShareBar } from '../ShareBar';
import { TripReview } from '../TripReview';
import styles from './style.module.scss';

export function TripPage({ id }: { id: string }) {
  const folder = usePlaceStore((s) => s.folders.find((f) => f.id === id));
  const job = useDraftStore((s) => s.jobs[id]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusDay, setFocusDay] = useState<number | null>(null);
  const [statuses, setStatuses] = useState<Partial<Record<number, DayStatusType>>>({});
  const createdAt = folder?.itinerary?.createdAt;

  const canEdit = useCanEdit(id);
  useLeaveMissingTrip(id, Boolean(folder));

  useEffect(
    function showAllDaysOfNewItinerary() {
      setFocusDay(null);
    },
    [createdAt],
  );

  if (!folder) return null;

  const days = folder.itinerary?.days.map((d) => d.day) ?? [];
  const hasPins = folder.places.length > 0 || Boolean(folder.lodging);

  return (
    <div className={styles.stage}>
      <div className={styles.map}>
        {hasPins ? (
          <MapView
            places={folder.places}
            lodging={folder.lodging ?? null}
            itinerary={folder.itinerary}
            focusDay={focusDay}
            statuses={statuses}
          />
        ) : (
          <div className={styles.noMap}>
            <Illust icon={MapIcon} size={96} />
            <p>장소를 담으면 지도에 표시돼요.</p>
          </div>
        )}
      </div>

      <PlanSheet>
        <PlanHeader folder={folder} onAddPlaces={() => setDrawerOpen(true)} />
        <ShareBar folder={folder} />
        <ReadyBar folder={folder} />
        <TripReview key={folder.id} folder={folder} />
        {job && !drawerOpen && (
          <div className={styles.job}>
            <p className={clsx({ [styles.jobError]: job.status === 'error' })} role="status">
              {job.message}
            </p>
            {job.missed && <MissedPlaces folder={folder} places={job.missed} />}
          </div>
        )}
        <div className={styles.plan}>
          {days.length > 1 && (
            <div className={styles.dayTabs}>
              <DayTabs days={days} value={focusDay} label="볼 일자" startDate={folder.trip?.startDate} statuses={statuses} confirmed={folder.confirmed} onChange={setFocusDay} />
            </div>
          )}
          <Planner folder={folder} focusDay={focusDay} onStatusChange={setStatuses} />
          {canEdit && folder.places.length === 0 && (
            <button type="button" className={styles.emptyAdd} onClick={() => setDrawerOpen(true)}>
              <Plus size={16} /> 장소 담기
            </button>
          )}
        </div>
      </PlanSheet>

      <PlacesDrawer folder={folder} open={canEdit && drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}
