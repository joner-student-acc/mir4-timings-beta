export type ServerRegion = "ASIA" | "INMENA" | "EU" | "SA" | "NA";

export interface ServerInfo {
  label: string;
  utcOffset: number;
}

export const servers: Record<ServerRegion, ServerInfo> = {
  ASIA: { label: "ASIA (UTC+8)", utcOffset: 8 },
  INMENA: { label: "INDIA / INMENA (UTC+6)", utcOffset: 6 },
  EU: { label: "EU / Europe (UTC+2)", utcOffset: 2 },
  SA: { label: "SA / South America (UTC-3)", utcOffset: -3 },
  NA: { label: "NA / North America (UTC-4)", utcOffset: -4 },
};

export interface TimezoneOption {
  label: string;
  utcOffset: number;
}

/**
 * Detect the user's local UTC offset in hours (supports fractional like 5.5 for UTC+5:30)
 */
export function detectLocalUtcOffset(): number {
  const offsetMin = -(new Date().getTimezoneOffset());
  return offsetMin / 60;
}

export const AUTO_DETECT_VALUE = "AUTO";

export const viewingTimezones: TimezoneOption[] = [
  { label: "UTC-12 (Baker Island)", utcOffset: -12 },
  { label: "UTC-11 (Pago Pago)", utcOffset: -11 },
  { label: "UTC-10 (Honolulu)", utcOffset: -10 },
  { label: "UTC-9:30 (Marquesas)", utcOffset: -9.5 },
  { label: "UTC-9 (Anchorage)", utcOffset: -9 },
  { label: "UTC-8 (Los Angeles)", utcOffset: -8 },
  { label: "UTC-7 (Denver)", utcOffset: -7 },
  { label: "UTC-6 (Chicago)", utcOffset: -6 },
  { label: "UTC-5 (New York)", utcOffset: -5 },
  { label: "UTC-4 (Santiago)", utcOffset: -4 },
  { label: "UTC-3:30 (St. John's)", utcOffset: -3.5 },
  { label: "UTC-3 (São Paulo)", utcOffset: -3 },
  { label: "UTC-2 (South Georgia)", utcOffset: -2 },
  { label: "UTC-1 (Azores)", utcOffset: -1 },
  { label: "UTC+0 (London / GMT)", utcOffset: 0 },
  { label: "UTC+1 (Paris / Berlin)", utcOffset: 1 },
  { label: "UTC+2 (Cairo / Athens)", utcOffset: 2 },
  { label: "UTC+3 (Moscow / Riyadh)", utcOffset: 3 },
  { label: "UTC+3:30 (Tehran)", utcOffset: 3.5 },
  { label: "UTC+4 (Dubai)", utcOffset: 4 },
  { label: "UTC+4:30 (Kabul)", utcOffset: 4.5 },
  { label: "UTC+5 (Karachi)", utcOffset: 5 },
  { label: "UTC+5:30 (Mumbai / Delhi)", utcOffset: 5.5 },
  { label: "UTC+5:45 (Kathmandu)", utcOffset: 5.75 },
  { label: "UTC+6 (Dhaka)", utcOffset: 6 },
  { label: "UTC+6:30 (Yangon)", utcOffset: 6.5 },
  { label: "UTC+7 (Bangkok / Jakarta)", utcOffset: 7 },
  { label: "UTC+8 (Singapore / Manila)", utcOffset: 8 },
  { label: "UTC+8:45 (Eucla)", utcOffset: 8.75 },
  { label: "UTC+9 (Tokyo / Seoul)", utcOffset: 9 },
  { label: "UTC+9:30 (Adelaide)", utcOffset: 9.5 },
  { label: "UTC+10 (Sydney / Melbourne)", utcOffset: 10 },
  { label: "UTC+10:30 (Lord Howe)", utcOffset: 10.5 },
  { label: "UTC+11 (Solomon Islands)", utcOffset: 11 },
  { label: "UTC+12 (Auckland)", utcOffset: 12 },
  { label: "UTC+12:45 (Chatham Islands)", utcOffset: 12.75 },
  { label: "UTC+13 (Tonga)", utcOffset: 13 },
  { label: "UTC+14 (Line Islands)", utcOffset: 14 },
];

/**
 * Get current time in a given UTC offset as hours & minutes
 */
export function getServerTime(utcOffset: number): { hour: number; min: number } {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const serverDate = new Date(utc + utcOffset * 3600000);
  return { hour: serverDate.getHours(), min: serverDate.getMinutes() };
}

export function getServerDate(utcOffset: number): Date {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + utcOffset * 3600000);
}

/**
 * Return the Monday "YYYY-MM-DD" week key in Server Time for the given UTC offset.
 * Rolls over at Monday 00:00 Server Time (Sunday 23:59 stays on the previous Monday).
 */
export function getServerWeekKey(serverOffset: number, now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + serverOffset * 3600000);
  const day = shifted.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = (day + 6) % 7;
  const monday = new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() - diffToMonday)
  );
  const year = monday.getUTCFullYear();
  const month = String(monday.getUTCMonth() + 1).padStart(2, "0");
  const date = String(monday.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${date}`;
}

/**
 * Convert "HH:MM" to minutes since midnight
 */
export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Convert a time "HH:MM" from one UTC offset to another, returning new "HH:MM"
 * Supports fractional offsets (e.g. UTC+5:30 = 5.5)
 */
export function convertTime(time: string, fromOffset: number, toOffset: number): string {
  const [h, m] = time.split(":").map(Number);
  const totalMinutes = h * 60 + m + (toOffset - fromOffset) * 60;
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const newH = Math.floor(wrapped / 60);
  const newM = Math.round(wrapped % 60);
  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}`;
}

/**
 * Convert a base-local time to selected server time, then to viewing time.
 */
export function convertBaseToServerToView(
  baseHour: number,
  baseMin: number,
  baseOffset: number,
  serverOffset: number,
  viewOffset: number
): { serverTime: string; viewTime: string } {
  const baseTime = `${String(baseHour).padStart(2, "0")}:${String(baseMin).padStart(2, "0")}`;
  const serverTime = convertTime(baseTime, baseOffset, serverOffset);
  const viewTime = convertTime(serverTime, serverOffset, viewOffset);
  return { serverTime, viewTime };
}

/**
 * Format "HH:MM" 24h to "h:MM AM/PM"
 */
export function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

export type ScheduleStatus = "ongoing" | "upcoming" | "finished";

/**
 * Find the next upcoming time index from a list of "HH:MM" times
 */
export function getNextUpcomingIndex(times: string[], currentMinutes: number): number {
  // Find the index with smallest forward delta from currentMinutes,
  // treating times as repeating every 24h (wrap-around).
  let bestIdx = -1;
  let bestDelta = 1441;
  for (let i = 0; i < times.length; i++) {
    const spawn = toMinutes(times[i]);
    const delta = ((spawn - currentMinutes) % 1440 + 1440) % 1440; // 0..1439
    if (delta > 0 && delta < bestDelta) {
      bestDelta = delta;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Get status for each time in a list
 */
export function getTimesStatuses(
  times: string[],
  currentMinutes: number
): ScheduleStatus[] {
  // Compute normalized deltas and determine the nearest upcoming spawn
  const deltas = times.map((t) => {
    const spawn = toMinutes(t);
    const forward = ((spawn - currentMinutes) % 1440 + 1440) % 1440; // minutes until spawn
    const since = ((currentMinutes - spawn) % 1440 + 1440) % 1440; // minutes since spawn
    return { spawn, forward, since };
  });

  // find smallest positive forward (next upcoming)
  let minForward = 1441;
  let nextIdx = -1;
  deltas.forEach((d, i) => {
    if (d.forward > 0 && d.forward < minForward) {
      minForward = d.forward;
      nextIdx = i;
    }
  });

  return deltas.map((d, i) => {
    if (d.since >= 0 && d.since < 30) return "ongoing";
    if (i === nextIdx) return "upcoming";
    return "finished";
  });
}

/**
 * Get the overall row status (prioritize ongoing > upcoming > finished)
 */
export function getRowStatus(statuses: ScheduleStatus[]): ScheduleStatus {
  if (statuses.includes("ongoing")) return "ongoing";
  if (statuses.includes("upcoming")) return "upcoming";
  return "finished";
}

/**
 * Format a UTC offset number to a display string like "UTC+5:30"
 */
export function formatUtcOffset(offset: number): string {
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  const h = Math.floor(abs);
  const m = Math.round((abs - h) * 60);
  if (m === 0) return `UTC${sign}${h}`;
  return `UTC${sign}${h}:${String(m).padStart(2, "0")}`;
}

/**
 * Parse the first "h:MM AM/PM" time in a label (including the start time of range labels)
 * into minutes since midnight (0..1439), or null if no valid time is found.
 */
export function parseLabelToMin(label: string): number | null {
  const match = label.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (h < 1 || h > 12 || m < 0 || m > 59) return null;
  const ampm = match[3].toUpperCase();
  if (ampm === "PM" && h !== 12) h += 12;
  if (ampm === "AM" && h === 12) h = 0;
  return h * 60 + m;
}

/**
 * Parse the end "h:MM AM/PM" time from a range label like "3:00 PM – 7:00 PM"
 * into minutes since midnight, or null if not a range label.
 */
export function parseRangeEndToMin(label: string): number | null {
  const matches = [...label.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)/gi)];
  if (matches.length < 2) return null;
  const last = matches[matches.length - 1];
  let h = parseInt(last[1], 10);
  const m = parseInt(last[2], 10);
  if (h < 1 || h > 12 || m < 0 || m > 59) return null;
  const ampm = last[3].toUpperCase();
  if (ampm === "PM" && h !== 12) h += 12;
  if (ampm === "AM" && h === 12) h = 0;
  return h * 60 + m;
}

/**
 * Format a positive minute delta into a concise countdown string (e.g. "14m", "1h 20m", "2h").
 */
export function formatCountdown(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total < 1) return "<1m";
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Compute the ongoing badge label for an active boss or event entry.
 * - Range events ("3:00 PM – 7:00 PM"): "Ends in Xh Ym"
 * - Point events ("5:00 PM"): "Live now"
 * - Bosses ("2:30 PM"): "Just now" (0m) or "Xm ago" (with midnight wrap)
 */
export function getOngoingCountdownLabel(
  type: "boss" | "event",
  label: string,
  currentMin: number
): string | null {
  if (type === "event") {
    const endMin = parseRangeEndToMin(label);
    if (endMin === null) return "Live now";
    const remaining = ((endMin - currentMin) % 1440 + 1440) % 1440;
    return `Ends in ${formatCountdown(remaining)}`;
  }

  const startMin = parseLabelToMin(label);
  if (startMin === null) return null;
  const since = ((currentMin - startMin) % 1440 + 1440) % 1440;
  if (since === 0) return "Just now";
  return `${formatCountdown(since)} ago`;
}
