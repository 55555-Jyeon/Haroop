import { useEffect } from 'react';
import { useDraftStore } from '../store/useDraftStore';
import { useShareStore } from '../store/useShareStore';

/** 여행을 벗어나거나 창을 닫을 때, 그 여행에서 하던 일(초안 만들기, 함께 짜기 편집)을 정리한다 */
export function useTripSessionCleanup(tripId: string | null) {
  const cancelExcept = useDraftStore((s) => s.cancelExcept);

  useEffect(
    function cancelDraftOfOtherTrips() {
      cancelExcept(tripId);
    },
    [tripId, cancelExcept],
  );

  useEffect(
    function finishEditingOtherTrips() {
      useShareStore.getState().releaseExcept(tripId);
    },
    [tripId],
  );

  useEffect(function watchActivityAndClose() {
    const { touch, release } = useShareStore.getState();
    const leave = () => void release();
    const activity = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
    activity.forEach((type) => window.addEventListener(type, touch, { passive: true }));
    window.addEventListener('pagehide', leave);
    return () => {
      activity.forEach((type) => window.removeEventListener(type, touch));
      window.removeEventListener('pagehide', leave);
    };
  }, []);
}
