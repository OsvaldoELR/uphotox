"use client";

import { createContext, type ReactNode, use } from "react";
import { DEFAULT_TIME_ZONE } from "@/lib/dates";

/**
 * The studio's time zone for client components, so they format dates the
 * same way as the server (see lib/dates.ts). Set by the authenticated layout
 * and by the client gallery page.
 */
const TimeZoneContext = createContext(DEFAULT_TIME_ZONE);

export const TimeZoneProvider = ({
  children,
  timeZone,
}: {
  readonly children: ReactNode;
  readonly timeZone: string;
}) => <TimeZoneContext value={timeZone}>{children}</TimeZoneContext>;

export const useTimeZone = () => use(TimeZoneContext);
