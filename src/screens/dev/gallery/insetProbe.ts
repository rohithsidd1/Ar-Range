import {useCallback, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import {useEdges} from '../../../platform';

/**
 * MEASURE, DO NOT ASSERT — the top inset, read off a real `AppHeader`.
 *
 * The header is the only component allowed to apply `insets.top`, and a rule
 * nobody measures is a rule that quietly comes back. This pins an `AppHeader`
 * to the top of the window and reads back the title's window offset, so a
 * second application of the inset (or a navigator's own header above it) shows
 * up as a number on this screen instead of as a gap on Home.
 */
export type InsetProbe = {
  /** Ref for the probe's title, handed to `AppHeader`. */
  titleRef: React.RefObject<View>;
  /** Measured y of the title in the window, or null before the first read. */
  y: number | null;
  /** The top inset the measurement should equal. */
  inset: number;
  /** `y - inset`. Zero means applied exactly once. */
  delta: number | null;
  measure: () => void;
};

export const useHeaderInsetProbe = (): InsetProbe => {
  const titleRef = useRef<View>(null);
  const {top} = useEdges();
  const [y, setY] = useState<number | null>(null);

  const measure = useCallback(() => {
    titleRef.current?.measureInWindow((_x, measuredY) => {
      setY(Math.round(measuredY));
    });
  }, []);

  // Re-read whenever the inset changes (rotation, an iPad split view) and once
  // on mount, after the first layout.
  useEffect(() => {
    const id = setTimeout(measure, 60);
    return () => clearTimeout(id);
  }, [measure, top]);

  return {
    titleRef,
    y,
    inset: Math.round(top),
    delta: y === null ? null : y - Math.round(top),
    measure,
  };
};

export const insetStyles = {
  /** Two equal halves, the shape Home's quick actions take. */
  cell: {flex: 1, minWidth: 0},
  /**
   * Pinned to the top of the window and invisible. `opacity: 0` rather than
   * `display: 'none'`, because an un-laid-out view cannot be measured.
   */
  probe: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    opacity: 0,
  },
};

/* ------------------------------------------------------------------ */
/* Behaviour-section helpers                                           */
