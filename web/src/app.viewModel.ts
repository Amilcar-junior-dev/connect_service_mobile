import { useEffect, useState } from 'react';

import { scrollToTop } from '~/platform/device';
import { onHistoryChange, readRoute } from '~/platform/route';

export function useAppViewModel() {
  const [route, setRoute] = useState(() => readRoute());
  const refresh = () => setRoute(readRoute());
  useEffect(() => onHistoryChange(refresh), []);
  useEffect(() => {
    scrollToTop();
  }, [route.screen]);
  return { route, refresh };
}
