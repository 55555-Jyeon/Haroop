import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, CircleUserRound, Copy, Lock, Pencil, Users, X } from 'lucide-react';
import clsx from 'clsx';
import { copyText } from '../../lib/clipboard';
import { activeLock } from '../../lib/share';
import { joinHash, TRIPS_HASH, tripHash } from '../../lib/route';
import { useAccountStore } from '../../store/useAccountStore';
import { SESSION, useShareStore } from '../../store/useShareStore';
import type { Folder } from '../../types';
import styles from './style.module.scss';

const SAVING_TEXT = { saving: '저장 중…', saved: '저장됨', error: '저장 실패' } as const;
/** 끊긴 잠금이 풀린 것을 화면에 반영하는 간격 */
const TICK_MS = 10_000;

const inviteLink = (id: string) => `${window.location.origin}${window.location.pathname}${joinHash(id)}`;

/** 함께 짜기: 공유, 누가 수정 중인지, 수정 시작·끝 */
export function ShareBar({ folder }: { folder: Folder }) {
  const status = useAccountStore((s) => s.status);
  const signIn = useAccountStore((s) => s.signIn);
  const { me, trips, editingId, starting, saving, message, invited, invite, begin, release, dismissMessage } =
    useShareStore();
  const trip = trips[folder.id];
  const [working, setWorking] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(
    function refreshWhileShared() {
      if (!trip) return;
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), TICK_MS);
      return () => clearInterval(timer);
    },
    [trip],
  );

  if (status === 'off' || status === 'loading') return null;

  const editing = editingId === folder.id;
  const other = trip ? activeLock(trip.lock, SESSION, now) : null;
  // 내 다른 기기가 잡은 권한은 이어받을 수 있다
  const blocked = Boolean(other) && other?.uid !== me?.uid;
  const friends = trip ? trip.members.filter((uid) => uid !== me?.uid).map((uid) => trip.names[uid]) : [];

  const handleInvite = async () => {
    setWorking(true);
    const id = await invite(folder.id, (tripId) => copyText(inviteLink(tripId)));
    setWorking(false);
    // 처음 공유하면 여행 id가 바뀐다
    if (id && id !== folder.id) window.location.replace(tripHash(id));
  };

  return (
    <>
      <div className={clsx(styles.bar, { [styles.editing]: editing, [styles.busy]: Boolean(other) })}>
        {trip ? (
          <>
            <p className={styles.text} role="status">
              {editing ? (
                <>
                  <Pencil size={14} /> 수정 중 · {SAVING_TEXT[saving]}
                </>
              ) : other ? (
                <>
                  <Lock size={14} />
                  {blocked ? `${other.name}님이 수정 중이에요` : '내 다른 기기에서 수정 중이에요'}
                </>
              ) : (
                <>
                  <Users size={14} />
                  {friends.length ? `${friends.join(', ')}님과 함께` : '아직 참여한 사람이 없어요'}
                </>
              )}
            </p>
            <button type="button" className={styles.button} onClick={() => void handleInvite()}>
              <Users size={14} /> 공유
            </button>
            {editing ? (
              <button type="button" className={styles.primary} onClick={() => void release()}>
                <Check size={16} /> 완료
              </button>
            ) : (
              <button
                type="button"
                className={styles.primary}
                disabled={blocked || starting}
                onClick={() => void begin(folder.id)}
              >
                <Pencil size={14} /> {starting ? '여는 중' : '수정'}
              </button>
            )}
          </>
        ) : (
          <>
            <p className={styles.text}>
              <Users size={14} /> 같이 가는 사람과 일정을 함께 짤 수 있어요
            </p>
            <button
              type="button"
              className={styles.button}
              disabled={working}
              onClick={() => void (me ? handleInvite() : signIn())}
            >
              {me ? (working ? '만드는 중' : '공유') : '로그인하고 공유'}
            </button>
          </>
        )}
      </div>

      {message && (
        <p className={styles.message} role="alert">
          <span>{message}</span>
          <button type="button" aria-label="알림 닫기" onClick={dismissMessage}>
            <X size={14} />
          </button>
        </p>
      )}

      {trip && invited?.id === folder.id && <ShareDialog folder={folder} copied={invited.copied} />}
    </>
  );
}

/** 공유를 누르면 뜨는 창: 초대 링크와 함께하는 사람 */
function ShareDialog({ folder, copied }: { folder: Folder; copied: boolean }) {
  const { me, trips, closeInvite, stopSharing, remove } = useShareStore();
  const trip = trips[folder.id];
  const [copiedAgain, setCopiedAgain] = useState(false);
  const isOwner = trip?.ownerUid === me?.uid;
  const link = inviteLink(folder.id);
  const done = copied || copiedAgain;

  const handleCopy = async () => setCopiedAgain(await copyText(link));

  const handleStop = async () => {
    if (!window.confirm('공유를 그만할까요? 함께하던 사람에게서는 이 여행이 사라지고, 내 여행으로만 남아요.')) return;
    await stopSharing(folder.id);
    closeInvite();
  };

  const handleLeave = async () => {
    if (!window.confirm(`'${folder.name}' 여행에서 나갈까요?`)) return;
    if (await remove(folder.id)) window.location.hash = TRIPS_HASH;
  };

  return (
    <Dialog.Root open onOpenChange={(next) => !next && closeInvite()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog}>
          <div className={styles.head}>
            <Dialog.Title className={styles.title}>함께 짜기</Dialog.Title>
            <Dialog.Close className={styles.close} aria-label="닫기">
              <X size={18} />
            </Dialog.Close>
          </div>
          <Dialog.Description className={styles.description}>
            {done && '초대 링크를 복사했어요. '}
            이 링크를 받은 사람은 누구나 로그인해서 참여할 수 있어요. 같이 가는 사람에게만 보내 주세요.
          </Dialog.Description>
          <div className={styles.linkRow}>
            <input readOnly value={link} aria-label="초대 링크" onFocus={(e) => e.target.select()} />
            <button type="button" className={styles.primary} onClick={() => void handleCopy()}>
              {done ? <Check size={14} /> : <Copy size={14} />} {done ? '복사됨' : '복사'}
            </button>
          </div>
          <ul className={styles.members}>
            {trip.members.map((uid) => (
              <li key={uid}>
                {trip.photos?.[uid] ? <img src={trip.photos[uid]} alt="" /> : <CircleUserRound size={28} />}
                {trip.names[uid]}
                <span>
                  {[uid === trip.ownerUid ? '만든 사람' : null, uid === me?.uid ? '나' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className={styles.danger} onClick={() => void (isOwner ? handleStop() : handleLeave())}>
            {isOwner ? '공유 그만하기' : '이 여행에서 나가기'}
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
