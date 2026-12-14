/**
 * iCalendar text (RFC 5545) for a member's private agenda link, which
 * Google Calendar, Apple Calendar and Outlook subscribe to. Pure, tested in
 * __tests__/ical.test.ts.
 */

export interface IcalEvent {
  readonly allDay: boolean;
  readonly description?: string;
  /** Exclusive end (ms). For whole days, 00:00 of the day after. */
  readonly end: number;
  /** Whole days: the first and the day after the last, «YYYY-MM-DD». */
  readonly endDay?: string;
  readonly start: number;
  readonly startDay?: string;
  readonly summary: string;
  /** Stable across downloads, so calendars update instead of duplicating. */
  readonly uid: string;
  readonly url?: string;
}

// Control characters other than tab and line breaks: dropped, so a stray
// one can't end a line or a field in a lenient calendar parser.
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are exactly what this removes
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/**
 * Text values: backslash, semicolon, comma and every kind of line break
 * (CRLF, a lone CR or LF) escaped; other control characters removed.
 */
export const escapeText = (value: string) =>
  value
    .replace(CONTROL, "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");

const encoder = new TextEncoder();

/**
 * Lines longer than 75 octets continue on the next line after a space;
 * never inside a multi-byte character.
 */
export const foldLine = (line: string) => {
  const parts: string[] = [];
  let current = "";
  let size = 0;
  const limit = () => (parts.length === 0 ? 75 : 74);

  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > limit()) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }

  parts.push(current);
  return parts.join("\r\n ");
};

const STAMP_SEPARATORS = /[-:]/g;
const MILLISECONDS = /\.\d{3}/;
const DASHES = /-/g;
const HTTP = /^https?:\/\//;

/** 1765717200000 → «20251214T130000Z». */
export const utcStamp = (value: number) =>
  new Date(value)
    .toISOString()
    .replace(STAMP_SEPARATORS, "")
    .replace(MILLISECONDS, "");

const dateValue = (day: string) => day.replace(DASHES, "");

export const buildCalendar = (input: {
  readonly events: readonly IcalEvent[];
  readonly name: string;
  readonly now: number;
  readonly timeZone: string;
}) => {
  const stamp = utcStamp(input.now);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Uphotox//Agenda//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(input.name)}`,
    `X-WR-TIMEZONE:${input.timeZone}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];

  for (const event of input.events) {
    lines.push("BEGIN:VEVENT", `UID:${event.uid}`, `DTSTAMP:${stamp}`);

    if (event.allDay && event.startDay && event.endDay) {
      lines.push(
        `DTSTART;VALUE=DATE:${dateValue(event.startDay)}`,
        `DTEND;VALUE=DATE:${dateValue(event.endDay)}`
      );
    } else {
      lines.push(
        `DTSTART:${utcStamp(event.start)}`,
        `DTEND:${utcStamp(event.end)}`
      );
    }

    lines.push(`SUMMARY:${escapeText(event.summary)}`);

    if (event.description) {
      lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    }

    if (event.url) {
      lines.push(`URL:${event.url}`);
    }

    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
};

/** Links to subscribe: the https feed, Apple's webcal and Google's add page. */
export const feedLinks = (feedUrl: string) => {
  const webcal = feedUrl.replace(HTTP, "webcal://");
  return {
    https: feedUrl,
    webcal,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
  };
};
