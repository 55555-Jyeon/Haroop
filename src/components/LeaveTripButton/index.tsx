import { LogOut, Trash2 } from 'lucide-react';
import { usePlaceStore } from '../../store/usePlaceStore';
import { useShareStore } from '../../store/useShareStore';
import type { Folder } from '../../types';
import styles from './style.module.scss';

interface LeaveTripButtonProps {
  folder: Folder;
  /** 처리한 뒤에 할 일. 예: 목록 화면으로 이동 */
  onDone?: () => void;
}

/** 여행을 목록에서 없앤다: 참여한 여행은 나가기, 내가 만든 여행은 삭제 */
export function LeaveTripButton({ folder, onDone }: LeaveTripButtonProps) {
  const shared = usePlaceStore((s) => s.sharedIds.includes(folder.id));
  const removeFolder = usePlaceStore((s) => s.removeFolder);
  const trip = useShareStore((s) => s.trips[folder.id]);
  const me = useShareStore((s) => s.me);
  const remove = useShareStore((s) => s.remove);

  // 함께 짜는 여행인데 정보를 아직 못 받았으면 누가 만든 여행인지 알 수 없다
  if (shared && !trip) return null;

  const isMember = shared && trip?.ownerUid !== me?.uid;
  const label = isMember ? '여행에서 나가기' : '여행 삭제';

  const handleClick = async () => {
    const question = isMember
      ? `'${folder.name}' 여행에서 나갈까요? 내 목록에서 사라져요.`
      : shared
        ? `'${folder.name}' 여행을 삭제할까요? 함께하는 모든 사람에게서 사라져요.`
        : `'${folder.name}' 여행과 저장된 장소 ${folder.places.length}곳을 삭제할까요?`;
    if (!window.confirm(question)) return;
    if (shared) {
      if (!(await remove(folder.id))) return;
    } else removeFolder(folder.id);
    onDone?.();
  };

  return (
    <button type="button" className={styles.button} aria-label={`${folder.name} ${label}`} title={label} onClick={() => void handleClick()}>
      {isMember ? <LogOut size={18} /> : <Trash2 size={18} />}
      {isMember && <span>나가기</span>}
    </button>
  );
}
