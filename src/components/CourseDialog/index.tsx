import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import { asStops, requestCourse, splitNames } from '../../lib/course';
import { resolveSuggestions, type Suggestion } from '../../lib/draft';
import { usePlaceStore } from '../../store/usePlaceStore';
import { Loading } from '../Loading';
import styles from './style.module.scss';

/** 투어는 도시에서 먼 곳까지 다녀온다(삿포로 → 비에이 약 110km) */
const TOUR_RADIUS_KM = 300;

const ERRORS = {
  'not-configured': 'AI가 아직 연결되지 않아 코스를 제안할 수 없어요. 장소 이름을 직접 적어 주세요.',
  'rate-limited': 'AI 무료 사용량을 잠시 다 썼어요. 잠시 후 다시 시도해 주세요.',
  busy: 'AI가 지금 많이 붐벼요. 1~2분 뒤에 다시 시도해 주세요.',
  error: 'AI 응답을 받지 못했어요. 다시 시도해 주세요.',
};

interface CourseDialogProps {
  folderId: string;
  day: number;
  tour: string;
  onClose: () => void;
}

/** 투어 코스를 한 번에 담기: 안내문의 이름을 붙여 넣거나 대표 코스에서 고른다 */
export function CourseDialog({ folderId, day, tour, onClose }: CourseDialogProps) {
  const folder = usePlaceStore((s) => s.folders.find((f) => f.id === folderId));
  const [text, setText] = useState('');
  const [suggested, setSuggested] = useState<Suggestion[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(function abortOnUnmount() {
    return () => abortRef.current?.abort();
  }, []);

  if (!folder) return null;

  const airport = folder.trip && findAirport(folder.trip.destinationCode);
  const city = airport?.city ?? folder.country;
  const country = airport?.country ?? folder.country;

  const start = (label: string) => {
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setBusy(label);
    setError('');
    return abortRef.current.signal;
  };

  const suggest = async () => {
    const signal = start('대표 코스를 찾는 중이에요…');
    try {
      const result = await requestCourse({ city, country, tour, names: [] }, signal);
      if (result.status !== 'ok') return setError(ERRORS[result.status]);
      if (result.stops.length === 0) return setError('이 투어의 코스를 알지 못해요. 장소 이름을 직접 적어 주세요.');
      setSuggested(result.stops);
      setPicked(result.stops.map((s) => s.name));
    } catch {
      // 닫혀서 중단된 경우
    } finally {
      setBusy('');
    }
  };

  /** 지도에서 위치를 확인해 일정에 넣고, 못 찾은 곳은 이름만 남긴다 */
  const add = async (stops: Suggestion[] | null, names: string[]) => {
    const signal = start('지도에서 위치를 확인하는 중이에요…');
    try {
      let list = stops;
      if (!list) {
        const result = await requestCourse({ city, country, tour, names }, signal);
        list = result.status === 'ok' && result.stops.length === names.length ? result.stops : asStops(names);
      }
      const center = airport ?? folder.places[0];
      const found = center
        ? await resolveSuggestions(list, {
            city,
            center,
            maxKm: TOUR_RADIUS_KM,
            signal,
            onProgress: (done, total) => setBusy(`지도에서 위치를 확인하는 중이에요 (${done}/${total})`),
          })
        : { places: [], spares: [], missed: list };
      if (signal.aborted) return;
      const { addPlaceToDay, addUnlocated } = usePlaceStore.getState();
      for (const place of found.places) addPlaceToDay(folderId, place, day, undefined, undefined, true);
      if (found.missed.length) addUnlocated(folderId, day, found.missed);
      onClose();
    } catch {
      // 닫혀서 중단된 경우
    } finally {
      setBusy('');
    }
  };

  const names = splitNames(text);
  const toggle = (name: string) =>
    setPicked((list) => (list.includes(name) ? list.filter((n) => n !== name) : [...list, name]));

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} aria-describedby={undefined}>
          <div className={styles.head}>
            <Dialog.Title className={styles.title}>{tour} 코스 담기</Dialog.Title>
            <Dialog.Close className={styles.close} aria-label="닫기">
              <X size={18} />
            </Dialog.Close>
          </div>

          {suggested.length > 0 ? (
            <>
              <p className={styles.hint}>업체와 계절에 따라 코스가 달라요. 안내문과 맞춰 보고 골라 주세요.</p>
              <ul className={styles.stops}>
                {suggested.map((stop) => (
                  <li key={stop.name}>
                    <label>
                      <input type="checkbox" checked={picked.includes(stop.name)} onChange={() => toggle(stop.name)} />
                      {stop.name}
                      <small>{stop.localName}</small>
                    </label>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={styles.primary}
                disabled={Boolean(busy) || picked.length === 0}
                onClick={() => void add(suggested.filter((s) => picked.includes(s.name)), [])}
              >
                {picked.length}곳 담기
              </button>
            </>
          ) : (
            <>
              <label className={styles.field}>
                <span>업체 안내문의 장소 이름을 붙여 넣으세요 (쉼표나 줄바꿈)</span>
                <textarea
                  rows={4}
                  maxLength={600}
                  value={text}
                  placeholder={'크리스마스 트리, 비에이 역, 흰수염 폭포'}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              <button
                type="button"
                className={styles.primary}
                disabled={Boolean(busy) || names.length === 0}
                onClick={() => void add(null, names)}
              >
                {names.length > 0 ? `${names.length}곳 담기` : '담기'}
              </button>
              <button type="button" className={styles.secondary} disabled={Boolean(busy)} onClick={() => void suggest()}>
                대표 코스 제안받기
              </button>
            </>
          )}
          {busy && <Loading label={busy} />}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <p className={styles.hint}>입력한 내용은 AI에 전달돼요(Google, 무료 등급).</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
