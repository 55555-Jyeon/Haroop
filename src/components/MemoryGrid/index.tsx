import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import { coverPhoto } from '../../lib/review';
import { tripHash } from '../../lib/route';
import { useMyReview } from '../../store/useMyReview';
import type { Folder } from '../../types';
import { TripReview } from '../TripReview';
import styles from './style.module.scss';

const dotted = (date: string) => date.replace(/-/g, '.');

const destinationOf = (folder: Folder) => folder.trip && findAirport(folder.trip.destinationCode)?.city;

const periodOf = ({ trip }: Folder) => trip && `${dotted(trip.startDate)} ~ ${dotted(trip.endDate).slice(5)}`;

interface TileProps {
  folder: Folder;
  onOpen: (event: { shiftKey: boolean }) => void;
  /** 고르는 중이면 골랐는지. 아니면 undefined */
  selected?: boolean;
  disabled?: boolean;
}

/** 정사각형 사진 한 칸. 사진이 없으면 여행지 이름을 적는다 */
function Tile({ folder, onOpen, selected, disabled }: TileProps) {
  const cover = coverPhoto(folder, useMyReview(folder));
  const destination = destinationOf(folder);

  return (
    <button
      type="button"
      className={clsx(styles.tile, { [styles.plain]: !cover, [styles.selected]: selected })}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onOpen}
    >
      {cover && <img src={cover} alt="" />}
      <span className={styles.caption}>
        <strong>{folder.name}</strong>
        {destination && destination !== folder.name && <small>{destination}</small>}
        <small>{periodOf(folder)}</small>
      </span>
      {selected && <Check size={18} className={styles.check} />}
    </button>
  );
}

/** 사진을 눌렀을 때 보이는 여행 하나의 평가 */
function Memory({ folder }: { folder: Folder }) {
  const cover = coverPhoto(folder, useMyReview(folder));

  return (
    <>
      <div className={styles.head}>
        <Dialog.Title className={styles.title}>{folder.name}</Dialog.Title>
        <Dialog.Close className={styles.close} aria-label="닫기">
          <X size={18} />
        </Dialog.Close>
      </div>
      <p className={styles.period}>{periodOf(folder)}</p>
      {cover && <img className={styles.cover} src={cover} alt={`${folder.name}의 대표 사진`} />}
      <TripReview key={folder.id} folder={folder} inDialog />
      <a className={styles.plan} href={tripHash(folder.id)}>
        일정 보기
      </a>
    </>
  );
}

interface MemoryGridProps {
  folders: Folder[];
  /** 있으면 여는 대신 고른다 */
  selection?: {
    selected: string[];
    disabled: (id: string) => boolean;
    onSelect: (id: string, range: boolean) => void;
  };
}

/** 끝난 여행을 사진 격자로 보여 준다 */
export function MemoryGrid({ folders, selection }: MemoryGridProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = folders.find((f) => f.id === openId);

  return (
    <>
      <ul className={clsx(styles.grid, { [styles.selecting]: selection })}>
        {folders.map((folder) => (
          <li key={folder.id}>
            <Tile
              folder={folder}
              selected={selection?.selected.includes(folder.id)}
              disabled={selection?.disabled(folder.id)}
              onOpen={(event) =>
                selection ? selection.onSelect(folder.id, event.shiftKey) : setOpenId(folder.id)
              }
            />
          </li>
        ))}
      </ul>

      <Dialog.Root open={Boolean(open)} onOpenChange={(next) => !next && setOpenId(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          {/* 바깥을 잘못 눌러 고치던 평가가 사라지지 않게 한다 */}
          <Dialog.Content
            className={styles.dialog}
            aria-describedby={undefined}
            onInteractOutside={(event) => event.preventDefault()}
          >
            {open && <Memory folder={open} />}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
