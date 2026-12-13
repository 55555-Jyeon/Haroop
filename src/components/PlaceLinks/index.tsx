import * as Menu from '@radix-ui/react-dropdown-menu';
import clsx from 'clsx';
import { Info } from 'lucide-react';
import { placeLinks } from '../../lib/placeLinks';
import type { Place } from '../../types';
import styles from './style.module.scss';

/** 장소 이름을 누르면 네이버·구글에서 정보를 볼 수 있다 */
export function PlaceLinks({ place, city, className }: { place: Place; city: string; className?: string }) {
  const links = placeLinks(place, city);
  return (
    <Menu.Root>
      <Menu.Trigger className={clsx(styles.trigger, className)} aria-label={`${place.name} 정보 보기`}>
        {place.name}
        <Info size={13} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className={styles.menu} align="start" sideOffset={4}>
          <Menu.Item className={styles.item} asChild>
            <a href={links.naver} target="_blank" rel="noopener noreferrer">
              네이버 검색 <span>후기·블로그</span>
            </a>
          </Menu.Item>
          <Menu.Item className={styles.item} asChild>
            <a href={links.google} target="_blank" rel="noopener noreferrer">
              구글 지도 <span>평점·영업시간</span>
            </a>
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
