import type { Driver, DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useEffect, useEffectEvent } from 'react';

export default function TourComponent(props: {
  steps: DriveStep[];
  tourName: string;
  onBeforeChange?: (nextPosition: number) => void;
}) {
  const key = `BN_TOUR_${props.tourName.toUpperCase()}`;

  // Effect events read the latest props without restarting the tour when the parent re-renders.
  const beforeChange = useEffectEvent((index: number) => props.onBeforeChange?.(index));
  const createTour = useEffectEvent(({ driver }: typeof import('driver.js')) =>
    driver({
      steps: props.steps,
      popoverClass: 'bn-tour',
      showProgress: true,
      prevBtnText: 'Back',
      disableActiveInteraction: true,
      onHighlightStarted: (_element, _step, { index }) => beforeChange(index),
      onDestroyed: (_element, _step, { reason }) => {
        // 'api' is our own destroy() on unmount, not the user leaving the tour.
        if (reason === 'api') return;
        try {
          localStorage.setItem(key, '1');
        } catch {
          // Storage full or blocked: the tour may run again on the next visit.
        }
      },
    })
  );

  useEffect(() => {
    try {
      if (localStorage.getItem(key) === '1') return;
    } catch {
      return; // Storage blocked: without a record, the tour would run on every visit.
    }

    let tour: Driver | undefined;
    let unmounted = false;
    // Most visits never show the tour. If it fails to load, the editor works without it.
    const loading = import('driver.js').catch(() => null);
    const timer = setTimeout(async () => {
      const library = await loading;
      if (!library || unmounted) return;
      tour = createTour(library);
      tour.drive();
    }, 500);

    return () => {
      unmounted = true;
      clearTimeout(timer);
      tour?.destroy();
    };
  }, [key]);

  return (
    <style>{`
      .bn-tour .driver-popover-title {
        color: var(--colors-teal11);
      }

      .bn-tour .driver-popover-close-btn {
        color: var(--colors-gray11);
      }

      .bn-tour .driver-popover-description {
        text-align: center;
        font-size: 16px;
      }

      .bn-tour .driver-popover-footer button {
        font-size: 14px;
      }
    `}</style>
  );
}
