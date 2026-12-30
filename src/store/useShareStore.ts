import { create } from 'zustand';
import type { HolderType, ProfileType, ShareCloudType, UserType } from '../lib/cloud';
import { activeLock, fromShared, LOCK_TTL_MS, MAX_MEMBERS, type LockType, type SharedDocType } from '../lib/share';
import { serialize, type SnapshotType } from '../lib/sync';
import { hasGooglePlaces } from '../lib/googlePlaces';
import type { Folder, ReviewType } from '../types';
import { usePlaceStore } from './usePlaceStore';

const SAVE_DELAY_MS = 800;
const HEARTBEAT_MS = 30_000;
const RELEASE_TIMEOUT_MS = 4000;

export type ShareMetaType = Omit<SharedDocType, 'id' | 'data'>;
export type ShareSavingType = 'saving' | 'saved' | 'error';

interface ShareStore {
  me: { uid: string; name: string } | null;
  /** 참여한 여행 목록을 받았거나, 받지 못하는 것이 확실해졌는지 */
  loaded: boolean;
  failed: boolean;
  /** 목록을 못 받은 원인 */
  failedCode: string;
  trips: Record<string, ShareMetaType>;
  /** 이 탭에서 수정 중인 여행 */
  editingId: string | null;
  starting: boolean;
  saving: ShareSavingType;
  message: string | null;
  connect: (cloud: ShareCloudType, user: UserType) => void;
  disconnect: () => void;
  /** 내 여행을 함께 짜는 여행으로 바꾸고 새 id를 돌려준다. 실패하면 null */
  share: (folderId: string, id?: string) => Promise<string | null>;
  /** 참여자 창을 띄울 여행. copied는 초대 링크를 복사했는지 */
  invited: { id: string; copied: boolean } | null;
  /** 공유 전이면 공유하고, 초대 링크를 복사한 뒤 참여자 창을 연다. 여행 id를 돌려준다 */
  invite: (folderId: string, copy: (id: string) => Promise<boolean>) => Promise<string | null>;
  closeInvite: () => void;
  join: (id: string) => Promise<boolean>;
  /** 수정 시작 */
  begin: (id: string) => Promise<void>;
  /** 수정 끝. 남은 변경을 저장하고 권한을 놓는다 */
  release: () => Promise<void>;
  /** 다른 여행으로 옮겨 가면 수정을 끝낸다 */
  releaseExcept: (id: string | null) => void;
  /** 조작이 있었음을 알린다. 한동안 없으면 수정 권한을 놓는다 */
  touch: () => void;
  /** 만든 사람: 공유를 그만하고 내 여행으로 되돌린다 */
  stopSharing: (id: string) => Promise<void>;
  /** 만든 사람은 모두에게서 삭제, 참여한 사람은 나가기 */
  remove: (id: string) => Promise<boolean>;
  /** 계정 삭제 전에 함께 짜는 여행을 정리한다 */
  removeAll: () => Promise<void>;
  /** 내가 고친 닉네임·사진을 참여한 여행 모두에 알린다 */
  applyProfile: (profile: ProfileType) => void;
  /** 지금 일정에 동의한다 */
  agree: (id: string, signature: string) => Promise<void>;
  dismissMessage: () => void;
  /** 여행 id → uid → 평가 */
  reviews: Record<string, Record<string, ReviewType>>;
  /** 평가를 불러오지 못한 여행의 오류 안내 */
  reviewErrors: Record<string, string>;
  /** 함께 짜는 여행의 내 평가. 수정 권한이 없어도 된다 */
  saveReview: (id: string, review: ReviewType) => Promise<boolean>;
  removeReview: (id: string) => Promise<boolean>;
}

/** 이 탭을 구분하는 값 */
export const SESSION = crypto.randomUUID();

let cloud: ShareCloudType | null = null;
let stopWatch: (() => void) | null = null;
/** 계정에서 마지막으로 확인한 여행 JSON */
let remote: SnapshotType = {};
/** 내가 없앤 여행. 늦게 온 목록에 남아 있어도 되살리지 않는다 */
const dropped = new Set<string>();
let stopEditing: (() => void) | null = null;
let lastSent = '';
/** 내가 고친 프로필. 없으면 여행의 이름을 건드리지 않는다 */
let myProfile: ProfileType | null = null;
/** 이미 보낸 것. 실패해도 목록을 받을 때마다 다시 보내지 않는다 */
const profileSent = new Set<string>();
let lastActive = 0;
/** 수정 시작 요청. 그 사이 다른 화면으로 가면 버린다 */
let wanted: string | null = null;

/** 평가 구독을 끝내는 함수. 여행 id별 */
const reviewStops = new Map<string, () => void>();

/** 공유 여행에 올리는 형태. 평가는 각자의 문서에 둔다 */
const sharedData = ({ review: _review, ...folder }: Folder) => serialize(folder);

const findFolder = (id: string) => usePlaceStore.getState().folders.find((f) => f.id === id);

/** 공유 여행 목록과 수정 가능 여부를 여행 저장소에 반영한다 */
function applyFolders(sharedIds: string[], incoming: Folder[], editingId: string | null) {
  const { folders, sharedIds: before } = usePlaceStore.getState();
  const next = new Map(incoming.map((f) => [f.id, f]));
  const gone = new Set(before.filter((id) => !sharedIds.includes(id)));
  const kept = folders.filter((f) => !gone.has(f.id)).map((f) => next.get(f.id) ?? f);
  const present = new Set(kept.map((f) => f.id));
  usePlaceStore.setState({
    sharedIds,
    readOnlyIds: sharedIds.filter((id) => id !== editingId),
    folders: [...kept, ...incoming.filter((f) => !present.has(f.id))],
  });
}

/** 원인을 알 수 있게 안내 끝에 붙이는 오류 코드. 예: ' (permission-denied)' */
const codeOf = (error: unknown) => {
  const code = (error as { code?: string } | undefined)?.code;
  return code ? ` (${code})` : '';
};

export const useShareStore = create<ShareStore>()((set, get) => {
  const holder = (): HolderType => ({ uid: get().me!.uid, name: get().me!.name, session: SESSION });

  /** 아직 보내지 않은 변경. 없으면 null */
  const pending = (id: string) => {
    const folder = findFolder(id);
    if (!folder) return null;
    const json = sharedData(folder);
    return json === lastSent ? null : json;
  };

  /** 이 탭의 수정 상태를 끝내고 보기 전용으로 돌린다 */
  const lock = () => {
    stopEditing?.();
    stopEditing = null;
    set({ editingId: null });
    usePlaceStore.setState((s) => ({ readOnlyIds: s.sharedIds, lastRemoved: null }));
  };

  /** 수정 권한을 잃었다. 계정의 내용으로 되돌린다 */
  const lose = (id: string, message: string) => {
    lock();
    const folder = remote[id] ? fromShared(id, remote[id], findFolder(id)) : null;
    set({ message, saving: 'saved' });
    if (folder) applyFolders(usePlaceStore.getState().sharedIds, [folder], null);
  };

  const send = (id: string) => {
    if (!cloud || get().editingId !== id) return;
    const json = pending(id);
    if (json !== null) {
      lastSent = json;
      set({ saving: 'saving' });
    }
    cloud.write(id, holder(), json).then(
      () => {
        if (get().editingId === id && pending(id) === null) set({ saving: 'saved' });
      },
      () => {
        if (get().editingId === id) lose(id, '수정 권한이 넘어가 마지막 변경은 저장하지 못했어요.');
      },
    );
  };

  const startEditing = (id: string) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    lastActive = Date.now();
    const unsubscribe = usePlaceStore.subscribe(() => {
      if (pending(id) === null) return;
      lastActive = Date.now();
      set({ saving: 'saving' });
      clearTimeout(timer);
      timer = setTimeout(() => send(id), SAVE_DELAY_MS);
    });
    const heartbeat = setInterval(() => {
      if (Date.now() - lastActive >= LOCK_TTL_MS) {
        void get().release();
        set({ message: '한동안 조작이 없어 수정을 마쳤어요.' });
      } else send(id);
    }, HEARTBEAT_MS);
    stopEditing = () => {
      clearTimeout(timer);
      clearInterval(heartbeat);
      unsubscribe();
    };
  };

  /** 참여 중인 여행의 평가만 구독한다. 실패한 구독은 다음 목록을 받을 때 다시 건다 */
  const watchReviews = (ids: string[]) => {
    for (const [id, stop] of reviewStops) {
      if (ids.includes(id)) continue;
      stop();
      reviewStops.delete(id);
      const { [id]: _gone, ...reviews } = get().reviews;
      set({ reviews });
    }
    for (const id of ids) {
      if (!cloud || reviewStops.has(id)) continue;
      const stop = cloud.watchReviews(
        id,
        (incoming) => {
          const { [id]: _old, ...reviewErrors } = get().reviewErrors;
          set({ reviews: { ...get().reviews, [id]: incoming }, reviewErrors });
        },
        (error) => {
          reviewStops.delete(id);
          set({ reviewErrors: { ...get().reviewErrors, [id]: `평가를 불러오지 못했어요.${codeOf(error)}` } });
        },
      );
      reviewStops.set(id, stop);
    }
  };

  /** 나가기 전에 내 평가를 남기지 않는다 */
  const dropReview = async (api: ShareCloudType, id: string) => {
    const { me, reviews } = get();
    if (!me || !reviews[id]?.[me.uid]) return;
    await api.deleteReview(id, me.uid).catch(() => undefined);
  };

  const onDocs = (docs: SharedDocType[]) => {
    const live = docs.filter((d) => !dropped.has(d.id));
    const ids = live.map((d) => d.id);
    const { editingId } = get();
    remote = Object.fromEntries(live.map((d) => [d.id, d.data]));
    set({
      loaded: true,
      failed: false,
      trips: Object.fromEntries(live.map(({ id, data: _data, ...meta }) => [id, meta])),
    });

    syncProfile();
    watchReviews(ids);

    // 내가 없애는 중인 여행은 요청이 끝날 때까지 화면에 둔다. 처리는 stopSharing·remove가 맡는다
    const held = usePlaceStore.getState().sharedIds.filter((id) => dropped.has(id));
    const removed = usePlaceStore.getState().sharedIds.filter((id) => !ids.includes(id) && !dropped.has(id));
    if (removed.length) set({ message: '함께 짜던 여행의 공유가 끝났어요.' });

    // 내가 수정 중인 여행은 내 화면이 최신이다
    const incoming = live
      .filter((d) => d.id !== editingId)
      .map((d) => fromShared(d.id, d.data, findFolder(d.id)))
      .filter((f): f is Folder => f !== null);
    applyFolders([...ids, ...held], incoming, editingId);

    if (!editingId) return;
    const mine = live.find((d) => d.id === editingId);
    if (!mine) {
      lock();
      return;
    }
    const taken: LockType | null = mine.lock && mine.lock.session !== SESSION ? mine.lock : null;
    if (taken) lose(editingId, `${taken.name}님이 수정을 이어받았어요.`);
  };

  /** 목록에서 빼고 계정에서도 없앤다. 실패하면 다시 보이게 둔다 */
  const drop = async (id: string, request: () => Promise<void>) => {
    dropped.add(id);
    try {
      await request();
    } catch (error) {
      dropped.delete(id);
      throw error;
    }
  };

  /** 여행에 적힌 내 이름·사진이 프로필과 다르면 고친다 */
  const syncProfile = () => {
    const { me, trips } = get();
    if (!cloud || !me || !myProfile) return;
    const { name, photo } = myProfile;
    for (const [id, trip] of Object.entries(trips)) {
      if (trip.names[me.uid] === name && (trip.photos?.[me.uid] ?? '') === photo) continue;
      const key = `${id}|${name}|${photo}`;
      if (profileSent.has(key)) continue;
      profileSent.add(key);
      cloud.setProfile(id, me.uid, myProfile).catch((error: unknown) => {
        set({ message: `함께 짜는 여행에 프로필을 알리지 못했어요.${codeOf(error)}` });
      });
    }
  };

  /** 나가기 전에 내 사진을 남기지 않는다 */
  const dropPhoto = async (api: ShareCloudType, id: string) => {
    const { me, trips } = get();
    if (!me || !trips[id]?.photos?.[me.uid]) return;
    await api.setProfile(id, me.uid, { name: me.name, photo: '' }).catch(() => undefined);
  };

  const forget = (id: string) => {
    const { [id]: _gone, ...trips } = get().trips;
    set({ trips });
    delete remote[id];
  };

  return {
    me: null,
    loaded: false,
    failed: false,
    failedCode: '',
    trips: {},
    editingId: null,
    starting: false,
    saving: 'saved',
    message: null,
    reviews: {},
    reviewErrors: {},

    connect: (next, user) => {
      get().disconnect();
      cloud = next;
      set({ me: { uid: user.uid, name: user.name || user.email.split('@')[0] } });
      stopWatch = next.watch(user.uid, onDocs, (error) => {
        lock();
        set({ loaded: true, failed: true, failedCode: codeOf(error) });
      });
    },

    disconnect: () => {
      lock();
      stopWatch?.();
      stopWatch = null;
      watchReviews([]);
      cloud = null;
      remote = {};
      wanted = null;
      dropped.clear();
      myProfile = null;
      profileSent.clear();
      applyFolders([], [], null);
      set({ me: null, loaded: false, failed: false, trips: {}, starting: false, message: null, invited: null, reviews: {}, reviewErrors: {} });
    },

    invited: null,

    invite: async (folderId, copy) => {
      const shared = Boolean(get().trips[folderId]);
      const id = shared ? folderId : crypto.randomUUID();
      // 휴대폰 브라우저는 누른 직후에만 복사를 허용해서, 저장을 기다리기 전에 시작한다
      const copying = copy(id);
      if (!shared && !(await get().share(folderId, id))) return null;
      set({ invited: { id, copied: false } });
      void copying.then((copied) => {
        if (get().invited?.id === id) set({ invited: { id, copied } });
      });
      return id;
    },

    closeInvite: () => set({ invited: null }),

    share: async (folderId, id = crypto.randomUUID()) => {
      const { me, failed, failedCode } = get();
      const folder = findFolder(folderId);
      if (!cloud || !me || !folder || failed) {
        set({ message: `지금은 공유할 수 없어요. 잠시 후 새로고침해 주세요.${failedCode}` });
        return null;
      }
      const { review, ...rest } = folder;
      const moved = { ...rest, id };
      const api = cloud;
      try {
        await api.create(id, sharedData(moved), me);
      } catch (error) {
        set({ message: `공유하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.${codeOf(error)}` });
        return null;
      }
      if (review) {
        try {
          await api.writeReview(id, me.uid, review);
        } catch (error) {
          // 평가를 잃지 않게 공유를 없던 일로 한다
          dropped.add(id);
          await api.remove(id).catch(() => undefined);
          // 그 사이 목록에 먼저 보였으면 화면에서도 뺀다
          forget(id);
          applyFolders(
            usePlaceStore.getState().sharedIds.filter((v) => v !== id),
            [],
            get().editingId,
          );
          watchReviews(Object.keys(get().trips));
          set({ message: `평가를 옮기지 못해 공유하지 않았어요.${codeOf(error)}` });
          return null;
        }
        set({ reviews: { ...get().reviews, [id]: { [me.uid]: review } } });
      }
      remote[id] = sharedData(moved);
      set({ trips: { ...get().trips, [id]: { ownerUid: me.uid, members: [me.uid], names: { [me.uid]: me.name }, lock: null } } });
      usePlaceStore.setState((s) => ({
        sharedIds: [...new Set([...s.sharedIds, id])],
        readOnlyIds: [...new Set([...s.readOnlyIds, id])],
        folders: [...s.folders.filter((f) => f.id !== folderId && f.id !== id), moved],
      }));
      return id;
    },

    join: async (id) => {
      const { me } = get();
      if (!cloud || !me) return false;
      if (get().trips[id]) return true;
      set({ message: null });
      try {
        dropped.delete(id);
        await cloud.join(id, me);
        return true;
      } catch {
        set({
          message: `참여하지 못했어요. 링크가 끝났거나, 인원(${MAX_MEMBERS}명)이 다 찼을 수 있어요.`,
        });
        return false;
      }
    },

    begin: async (id) => {
      if (!cloud || !get().me || get().starting) return;
      await get().release();
      wanted = id;
      set({ starting: true, message: null });
      try {
        const data = await cloud.acquire(id, holder());
        if (wanted !== id) {
          await cloud.release(id, null);
          return;
        }
        remote[id] = data;
        const folder = fromShared(id, data, findFolder(id));
        set({ editingId: id, saving: 'saved' });
        applyFolders(usePlaceStore.getState().sharedIds, folder ? [folder] : [], id);
        const latest = findFolder(id);
        // 계정에 지울 식당 정보가 남아 있으면 아직 안 보낸 것으로 두고 바로 저장한다
        const stale = hasGooglePlaces(data);
        lastSent = stale ? data : latest ? sharedData(latest) : '';
        startEditing(id);
        if (stale) send(id);
      } catch {
        const other = activeLock(get().trips[id]?.lock ?? null, SESSION, Date.now());
        set({
          message: other
            ? `${other.name}님이 수정 중이에요.`
            : '수정을 시작하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.',
        });
      } finally {
        set({ starting: false });
      }
    },

    release: async () => {
      wanted = null;
      const { editingId: id } = get();
      if (!id || !cloud) return;
      const json = pending(id);
      lock();
      if (json !== null) remote[id] = json;
      const request = cloud.release(id, json).then(
        () => set({ saving: 'saved' }),
        () => set({ message: '마지막 변경을 저장하지 못했어요.' }),
      );
      // 오프라인이면 응답이 오지 않으므로 오래 기다리지 않는다
      await Promise.race([request, new Promise((resolve) => setTimeout(resolve, RELEASE_TIMEOUT_MS))]);
    },

    releaseExcept: (id) => {
      if (wanted !== id) wanted = null;
      if (get().editingId && get().editingId !== id) void get().release();
    },

    touch: () => {
      lastActive = Date.now();
    },

    stopSharing: async (id) => {
      const { me, trips } = get();
      if (!cloud || !me || trips[id]?.ownerUid !== me.uid) return;
      await get().release();
      // 지우면 구독도 비므로 내 평가를 먼저 챙긴다
      const review = get().reviews[id]?.[me.uid];
      try {
        const api = cloud;
        await drop(id, () => api.remove(id));
      } catch {
        set({ message: '공유를 그만하지 못했어요. 인터넷 연결을 확인해 주세요.' });
        return;
      }
      forget(id);
      // 공유 목록에서만 빼면 내 여행으로 남아 계정 저장이 이어받는다
      usePlaceStore.setState((s) => ({
        sharedIds: s.sharedIds.filter((v) => v !== id),
        readOnlyIds: s.readOnlyIds.filter((v) => v !== id),
        folders: review ? s.folders.map((f) => (f.id === id ? { ...f, review } : f)) : s.folders,
      }));
      watchReviews(Object.keys(get().trips));
    },

    remove: async (id) => {
      const { me, trips } = get();
      const trip = trips[id];
      if (!cloud || !me || !trip) return false;
      await get().release();
      const api = cloud;
      if (trip.ownerUid !== me.uid) {
        await dropPhoto(api, id);
        await dropReview(api, id);
      }
      try {
        await drop(id, () => (trip.ownerUid === me.uid ? api.remove(id) : api.leave(id, me.uid)));
      } catch {
        set({ message: '처리하지 못했어요. 인터넷 연결을 확인해 주세요.' });
        return false;
      }
      forget(id);
      watchReviews(Object.keys(get().trips));
      applyFolders(
        usePlaceStore.getState().sharedIds.filter((v) => v !== id),
        [],
        null,
      );
      return true;
    },

    removeAll: async () => {
      const { me, trips } = get();
      if (!cloud || !me) return;
      await get().release();
      const api = cloud;
      for (const [id, trip] of Object.entries(trips)) {
        if (trip.ownerUid !== me.uid) {
          await dropPhoto(api, id);
          await dropReview(api, id);
        }
        await drop(id, () => (trip.ownerUid === me.uid ? api.remove(id) : api.leave(id, me.uid)));
        forget(id);
        applyFolders(
          usePlaceStore.getState().sharedIds.filter((v) => v !== id),
          [],
          null,
        );
      }
    },

    applyProfile: (profile) => {
      const { me } = get();
      if (!me) return;
      myProfile = profile;
      set({ me: { ...me, name: profile.name } });
      syncProfile();
    },

    agree: async (id, signature) => {
      const { me } = get();
      if (!cloud || !me) return;
      try {
        await cloud.agree(id, me.uid, signature);
      } catch (error) {
        set({ message: `동의를 저장하지 못했어요. 잠시 후 다시 눌러 주세요.${codeOf(error)}` });
      }
    },

    dismissMessage: () => set({ message: null }),

    saveReview: async (id, review) => {
      const { me } = get();
      if (!cloud || !me) return false;
      try {
        await cloud.writeReview(id, me.uid, review);
        return true;
      } catch (error) {
        set({ message: `평가를 저장하지 못했어요. 잠시 후 다시 눌러 주세요.${codeOf(error)}` });
        return false;
      }
    },

    removeReview: async (id) => {
      const { me } = get();
      if (!cloud || !me) return false;
      try {
        await cloud.deleteReview(id, me.uid);
        return true;
      } catch (error) {
        set({ message: `평가를 지우지 못했어요. 잠시 후 다시 눌러 주세요.${codeOf(error)}` });
        return false;
      }
    },
  };
});
