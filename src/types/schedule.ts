import { ScheduleStatus } from "@/lib/timeUtils";

export type WorldFilter = "ALL" | "EVENTS" | "L3" | "L1" | "SPECIAL";

export type UnifiedRow = {
  id: string;
  type: "boss" | "event";
  name: string;
  subName: string;
  world?: string;
  timesDisplay: { label: string; serverLabel?: string; status: ScheduleStatus; isNext?: boolean }[];
  rowStatus: ScheduleStatus;
};

export default UnifiedRow;
