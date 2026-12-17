import { create } from 'zustand';
import type { CloudType, ProfileType } from '../lib/cloud';
import { useShareStore } from './useShareStore';

interface ProfileStore {
  /** 내가 고친 프로필. 고친 적이 없으면 null */
  profile: ProfileType | null;
  load: (cloud: CloudType, uid: string) => Promise<void>;
  /** 저장하지 못하면 안내 문구를 돌려준다 */
  save: (profile: ProfileType) => Promise<string | null>;
  clear: () => void;
}

let cloud: CloudType | null = null;
let owner = '';

export const useProfileStore = create<ProfileStore>()((set) => ({
  profile: null,

  load: async (next, uid) => {
    cloud = next;
    owner = uid;
    const profile = await next.readProfile?.(uid).catch(() => null);
    // 그 사이 로그아웃했으면 버린다
    if (!profile || owner !== uid) return;
    set({ profile });
    useShareStore.getState().applyProfile(profile);
  },

  save: async (profile) => {
    if (!cloud?.writeProfile || !owner) return '지금은 저장할 수 없어요.';
    try {
      await cloud.writeProfile(owner, profile);
    } catch (error) {
      const code = (error as { code?: string }).code;
      return `프로필을 저장하지 못했어요.${code ? ` (${code})` : ''}`;
    }
    set({ profile });
    useShareStore.getState().applyProfile(profile);
    return null;
  },

  clear: () => {
    owner = '';
    set({ profile: null });
  },
}));
