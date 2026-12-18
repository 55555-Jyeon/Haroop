import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send } from 'lucide-react';
import type { MissedPlace } from '../../lib/draft';
import { runEdit } from '../../lib/editCommand';
import { usePlaceStore } from '../../store/usePlaceStore';
import type { Folder } from '../../types';
import { MissedPlaces } from '../MissedPlaces';
import styles from './style.module.scss';

const MAX_LENGTH = 200;
const ERRORS = {
  'not-configured': 'AI가 아직 연결되지 않아 문장으로 고칠 수 없어요.',
  'rate-limited': 'AI 무료 사용량을 잠시 다 썼어요. 잠시 후 다시 시도해 주세요.',
  busy: 'AI가 지금 많이 붐벼요. 1~2분 뒤에 다시 시도해 주세요.',
  error: 'AI 응답을 받지 못했어요. 다시 시도해 주세요.',
  unclear: '무슨 수정인지 알아듣지 못했어요. 예) 1일차에 센소지 추가해줘',
};

/** "1일차에 OO 추가해줘" 같은 문장으로 일정을 고친다. 추가·빼기·일차 옮기기 */
export function EditCommand({ folder }: { folder: Folder }) {
  const [text, setText] = useState('');
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; lines: string[]; missed?: MissedPlace[] } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 쓴 만큼 아래로 늘어나서 안에서 스크롤할 일이 없게 한다
  useLayoutEffect(
    function fitHeightToText() {
      const el = inputRef.current;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
    },
    [text],
  );

  useEffect(function abortEditOnUnmount() {
    return () => abortRef.current?.abort();
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const instruction = text.trim();
    if (!instruction || working) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setWorking(true);
    setResult(null);
    try {
      const outcome = await runEdit(folder, instruction, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (outcome.status !== 'ok') return setResult({ ok: false, lines: [ERRORS[outcome.status]] });

      // 기다리는 사이 바뀐 일정이 아니라 지금 일정에 하나씩 적용한다
      const { addPlaceToDay, removePlaceFromFolder, movePlaceInPlan } = usePlaceStore.getState();
      for (const op of outcome.ops) {
        if (op.kind === 'add') addPlaceToDay(folder.id, op.place, op.day, op.meal);
        else if (op.kind === 'remove') removePlaceFromFolder(folder.id, op.placeId);
        else movePlaceInPlan(folder.id, op.placeId, op.day, Infinity);
      }
      const done = outcome.ops.length > 0 ? [`${outcome.ops.length}건을 적용했어요.`] : [];
      const { missed } = outcome;
      const guide = missed.length > 0 ? ['지도에서 못 찾은 곳이 있어요. 누르면 구글 지도에서 검색해요.'] : [];
      setResult({ ok: outcome.ops.length > 0, lines: [...done, ...outcome.notes, ...guide], missed });
      if (outcome.ops.length > 0) setText('');
    } catch {
      // 닫히거나 다시 요청해서 중단된 경우
    } finally {
      if (abortRef.current === controller) setWorking(false);
    }
  };

  // 키보드에서는 Enter로 적용하고 Shift+Enter로 줄을 바꾼다. 터치 키보드의 Enter는 줄바꿈 그대로 둔다
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <div className={styles.wrap}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          maxLength={MAX_LENGTH}
          aria-label="일정 수정 문장"
          placeholder="예) 1일차에 센소지 추가해줘"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button type="submit" disabled={!text.trim() || working}>
          <Send size={15} /> {working ? '고치는 중' : '적용'}
        </button>
      </form>
      {result && (
        <div className={styles.result} role="status">
          {result.lines.map((line) => (
            <p key={line} className={result.ok ? undefined : styles.error}>
              {line}
            </p>
          ))}
          {result.missed && result.missed.length > 0 && <MissedPlaces folder={folder} places={result.missed} />}
        </div>
      )}
    </div>
  );
}
