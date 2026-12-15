"use client";

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { markTourSeen } from "@/app/actions/tours";
import type { TourId } from "@/lib/tours";

interface TourState {
  readonly markSeen: (id: TourId) => void;
  readonly seen: ReadonlySet<string>;
}

// Outside the app (no provider) every guide counts as seen: nothing starts.
const TourContext = createContext<TourState>({
  seen: new Set(["*"]),
  markSeen: () => undefined,
});

/**
 * The first-visit guides this person already saw (public.tours_seen, read
 * by the authenticated layout). Marking one updates the screen at once and
 * saves it in the background.
 */
export const TourProvider = ({
  children,
  seen: initial,
}: {
  readonly children: ReactNode;
  readonly seen: readonly string[];
}) => {
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set(initial));

  const saved = useRef(new Set(initial));
  const markSeen = useCallback((id: TourId) => {
    if (saved.current.has(id)) {
      return;
    }
    saved.current.add(id);
    setSeen((current) => new Set([...current, id]));
    markTourSeen(id).catch(() => undefined);
  }, []);

  const value = useMemo(() => ({ seen, markSeen }), [seen, markSeen]);

  return <TourContext value={value}>{children}</TourContext>;
};

export const useTours = () => use(TourContext);
