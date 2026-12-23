import { useCallback, useEffect, useRef, useState } from 'react';

/** Where in the visible spec (0 = top) a part must have reached to count as "in view". */
const READING_LINE = 0.3;
const SETTLE_MS = 150;

interface Pin {
  top: number;
  settled: boolean;
}

/**
 * Tracks and controls which exam part is in view in the spec document.
 *
 * On wide screens the spec body scrolls; below 960px it has `overflow: visible`
 * and the page scrolls instead. Parts are the `[data-spec-part]` children.
 *
 * A jump pins its part until the reader scrolls away, so a part too close to the
 * end to reach the top of the pane still becomes (and stays) the active one.
 */
export function useSpecNavigation() {
  const navRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const pinRef = useRef<Pin | null>(null);
  // Where a pinned jump is headed, kept while the spec is hidden behind the editor.
  const pinTarget = useRef<number | null>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  const [activePartIdx, setActivePartIdx] = useState(0);

  const updateFromScroll = useCallback(() => {
    const nav = navRef.current;
    const body = bodyRef.current;
    // Hidden behind the editor on a narrow screen: keep the current part.
    if (!nav || !body || body.getClientRects().length === 0) return;

    const parts = getParts(body);
    const scroller = getScroller(body);
    const top = nav.getBoundingClientRect().bottom;
    const bottom = Math.min(window.innerHeight, body.getBoundingClientRect().bottom);
    const line = top + (bottom - top) * READING_LINE;

    const max = scroller.scrollHeight - scroller.clientHeight;
    if (scroller.scrollTop > 0 && scroller.scrollTop >= max - 2) {
      setActivePartIdx(parts.length - 1);
      return;
    }
    const reached = parts.filter((p) => p.getBoundingClientRect().top <= line).length;
    setActivePartIdx(Math.max(0, reached - 1));
  }, []);

  /** Once scrolling stops, a pin holds only if the jump got where it was going. */
  const settleSoon = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      const body = bodyRef.current;
      const pin = pinRef.current;
      if (!body || !pin) return;
      if (Math.abs(getScroller(body).scrollTop - pin.top) <= 4) {
        pin.settled = true;
      } else {
        pinRef.current = null;
        updateFromScroll();
      }
    }, SETTLE_MS);
  }, [updateFromScroll]);

  useEffect(() => {
    const onScroll = () => {
      const body = bodyRef.current;
      if (!body || body.getClientRects().length === 0) return;
      const pin = pinRef.current;
      if (pin) {
        if (!pin.settled) {
          settleSoon();
          return;
        }
        if (Math.abs(getScroller(body).scrollTop - pin.top) <= 4) return;
        pinRef.current = null;
      }
      updateFromScroll();
    };
    const body = bodyRef.current;
    body?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      body?.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(settleTimer.current);
    };
  }, [settleSoon, updateFromScroll]);

  /**
   * The reading position to come back to when the spec is shown again on a narrow
   * screen: a pinned jump's destination if it had not finished, else where the
   * reader is now.
   */
  const readingOffset = useCallback(() => {
    const body = bodyRef.current;
    if (!body) return window.scrollY;
    const pin = pinRef.current;
    if (pin && !pin.settled && pinTarget.current !== null) return pinTarget.current;
    return getScroller(body).scrollTop;
  }, []);

  /** Back on the spec: hold the pinned part at the restored position. */
  const reanchorPin = useCallback(() => {
    const body = bodyRef.current;
    const pin = pinRef.current;
    if (!body || !pin) return;
    pin.top = getScroller(body).scrollTop;
    pin.settled = true;
  }, []);

  /** Make a part active without scrolling, until the reader next scrolls the spec. */
  const pinPart = useCallback((index: number) => {
    const body = bodyRef.current;
    if (!body) return;
    pinRef.current = { top: getScroller(body).scrollTop, settled: true };
    pinTarget.current = null;
    setActivePartIdx(index);
  }, []);

  /** Scroll a part to the top of the spec, focus its heading, and make it active. */
  const scrollToPart = useCallback(
    (index: number) => {
      const nav = navRef.current;
      const body = bodyRef.current;
      const part = body && getParts(body)[index];
      if (!nav || !body || !part) return;

      const scroller = getScroller(body);
      // Page scrolling: the part has to clear the sticky bars, wherever they are now.
      const viewTop =
        scroller === body
          ? body.getBoundingClientRect().top
          : parseFloat(getComputedStyle(nav).top) + nav.offsetHeight;
      const max = scroller.scrollHeight - scroller.clientHeight;
      const wanted = scroller.scrollTop + part.getBoundingClientRect().top - viewTop;
      const top = Math.min(max, Math.max(0, wanted));

      pinRef.current = { top, settled: false };
      pinTarget.current = top;
      setActivePartIdx(index);
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      part.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      scroller.scrollTo({ top, behavior: reduceMotion ? 'instant' : 'smooth' });
      settleSoon();
    },
    [settleSoon],
  );

  return { navRef, bodyRef, activePartIdx, pinPart, scrollToPart, readingOffset, reanchorPin };
}

function getParts(body: HTMLElement): HTMLElement[] {
  return Array.from(body.querySelectorAll<HTMLElement>('[data-spec-part]'));
}

function getScroller(body: HTMLElement): Element {
  return getComputedStyle(body).overflowY === 'visible'
    ? (document.scrollingElement ?? document.documentElement)
    : body;
}
