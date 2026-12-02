import { useEffect, useState } from 'react';

/**
 * Returns `true` while `isLoading` is true, and keeps returning `true` until at
 * least `minMs` has elapsed since the first render. This keeps the skeleton
 * placeholder on screen for a consistent, minimum duration before the real
 * content is revealed.
 */
export function useMinLoading(isLoading: boolean, minMs = 3000): boolean {
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinElapsed(true), minMs);
    return () => window.clearTimeout(timer);
  }, [minMs]);

  return isLoading || !minElapsed;
}
