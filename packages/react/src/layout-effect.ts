import type { DependencyList, EffectCallback } from 'react';
import { useEffect, useLayoutEffect } from 'react';

/**
 * `useLayoutEffect` where there is a DOM, `useEffect` (which a server never runs) where there is
 * none: React 18 warns about a layout effect on the server. Looked up when the hook runs, not
 * when the module loads: importing this package reads no global.
 */
export function useIsomorphicLayoutEffect(effect: EffectCallback, deps?: DependencyList): void {
  const useEffectOfHost = typeof document === 'undefined' ? useEffect : useLayoutEffect;
  useEffectOfHost(effect, deps);
}
