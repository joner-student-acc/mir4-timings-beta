import { describe, it, expect } from "vitest";
import { worldBosses, events, everyHours } from "@/data/scheduleData";
import {
  convertTime,
  convertBaseToServerToView,
  formatTime,
  toMinutes,
  getTimesStatuses,
  getRowStatus,
  getNextUpcomingIndex,
  formatUtcOffset,
  parseLabelToMin,
  parseRangeEndToMin,
  formatCountdown,
  getOngoingCountdownLabel,
  getServerWeekKey,
  servers,
} from "@/lib/timeUtils";

const HHMM_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

describe("timeUtils", () => {
  it("converts times across integer and fractional UTC offsets", () => {
    expect(convertTime("12:00", 8, 2)).toBe("06:00");
    expect(convertTime("09:00", 2, 8)).toBe("15:00");
    expect(convertTime("10:00", 0, 5.5)).toBe("15:30");
    expect(convertTime("10:00", 0, 5.75)).toBe("15:45");
    expect(convertTime("14:30", 5.5, -3.5)).toBe("05:30");
  });

  it("wraps cleanly across midnight in both directions", () => {
    expect(convertTime("23:00", 2, 8)).toBe("05:00");
    expect(convertTime("01:30", 8, 2)).toBe("19:30");
    expect(convertTime("00:00", 0, -4)).toBe("20:00");
  });

  it("converts Server Time -> Viewing Time in a single step across ASIA, EU, NA, and SA", () => {
    const manilaOffset = 8;

    // 1st Domi Entry starts at 09:00 Server Time
    expect(convertTime("09:00", servers.ASIA.utcOffset, manilaOffset)).toBe("09:00");
    expect(convertTime("09:00", servers.EU.utcOffset, manilaOffset)).toBe("15:00");
    expect(convertTime("09:00", servers.NA.utcOffset, manilaOffset)).toBe("21:00");
    expect(convertTime("09:00", servers.SA.utcOffset, manilaOffset)).toBe("20:00");

    // Valley War starts at 22:00 Server Time
    expect(convertTime("22:00", servers.ASIA.utcOffset, manilaOffset)).toBe("22:00");
    expect(convertTime("22:00", servers.EU.utcOffset, manilaOffset)).toBe("04:00");
    expect(convertTime("22:00", servers.NA.utcOffset, manilaOffset)).toBe("10:00");
    expect(convertTime("22:00", servers.SA.utcOffset, manilaOffset)).toBe("09:00");

    // Midnight 00:00 Server Time viewed from UTC+0
    expect(convertTime("00:00", servers.ASIA.utcOffset, 0)).toBe("16:00");
    expect(convertTime("00:00", servers.EU.utcOffset, 0)).toBe("22:00");
    expect(convertTime("00:00", servers.NA.utcOffset, 0)).toBe("04:00");
    expect(convertTime("00:00", servers.SA.utcOffset, 0)).toBe("03:00");
  });

  it("converts base -> server -> view time consistently", () => {
    const res = convertBaseToServerToView(15, 0, 2, 8, 5.5);
    expect(res.serverTime).toBe("21:00");
    expect(res.viewTime).toBe("18:30");
  });

  it("formats 24h HH:MM strings to 12h AM/PM", () => {
    expect(formatTime("00:00")).toBe("12:00 AM");
    expect(formatTime("12:00")).toBe("12:00 PM");
    expect(formatTime("15:30")).toBe("3:30 PM");
    expect(formatTime("06:05")).toBe("6:05 AM");
  });

  it("computes minutes and UTC offset labels accurately", () => {
    expect(toMinutes("00:00")).toBe(0);
    expect(toMinutes("23:59")).toBe(1439);
    expect(formatUtcOffset(8)).toBe("UTC+8");
    expect(formatUtcOffset(-4)).toBe("UTC-4");
    expect(formatUtcOffset(5.5)).toBe("UTC+5:30");
    expect(formatUtcOffset(-3.5)).toBe("UTC-3:30");
  });

  it("classifies ongoing, upcoming, and finished statuses including midnight wrap", () => {
    const times = ["06:00", "12:00", "18:00", "23:50"];

    // 00:05 is 15 minutes after 23:50 -> 23:50 is ongoing, 06:00 is upcoming
    const statusesMidnight = getTimesStatuses(times, 5);
    expect(statusesMidnight).toEqual(["upcoming", "finished", "finished", "ongoing"]);
    expect(getRowStatus(statusesMidnight)).toBe("ongoing");
    expect(getNextUpcomingIndex(times, 5)).toBe(0);

    // 11:00 -> no ongoing, 12:00 is upcoming
    const statusesBeforeNoon = getTimesStatuses(times, 11 * 60);
    expect(statusesBeforeNoon).toEqual(["finished", "upcoming", "finished", "finished"]);
    expect(getRowStatus(statusesBeforeNoon)).toBe("upcoming");
  });

  it("parses single and range AM/PM labels to minutes", () => {
    expect(parseLabelToMin("12:00 AM")).toBe(0);
    expect(parseLabelToMin("12:00 PM")).toBe(720);
    expect(parseLabelToMin("2:30 PM")).toBe(870);
    expect(parseLabelToMin("3:00 PM – 7:00 PM")).toBe(900);
    expect(parseLabelToMin("invalid")).toBeNull();

    expect(parseRangeEndToMin("3:00 PM – 7:00 PM")).toBe(1140);
    expect(parseRangeEndToMin("9:00 PM – 1:00 AM")).toBe(60);
    expect(parseRangeEndToMin("5:00 PM")).toBeNull();
  });

  it("formats countdown deltas cleanly", () => {
    expect(formatCountdown(0)).toBe("<1m");
    expect(formatCountdown(14)).toBe("14m");
    expect(formatCountdown(60)).toBe("1h");
    expect(formatCountdown(80)).toBe("1h 20m");
  });

  it("computes ongoing countdown labels for bosses, range events, and point events", () => {
    // Bosses (single spawn time)
    expect(getOngoingCountdownLabel("boss", "2:30 PM", 14 * 60 + 30)).toBe("Just now");
    expect(getOngoingCountdownLabel("boss", "2:30 PM", 14 * 60 + 31)).toBe("1m ago");
    expect(getOngoingCountdownLabel("boss", "2:30 PM", 14 * 60 + 42)).toBe("12m ago");
    expect(getOngoingCountdownLabel("boss", "2:30 PM", 14 * 60 + 59)).toBe("29m ago");
    // Boss midnight wrap
    expect(getOngoingCountdownLabel("boss", "11:50 PM", 5)).toBe("15m ago");
    expect(getOngoingCountdownLabel("boss", "11:55 PM", 0)).toBe("5m ago");
    expect(getOngoingCountdownLabel("boss", "invalid", 600)).toBeNull();

    // Timed range events (including midnight wrap)
    expect(getOngoingCountdownLabel("event", "3:00 PM – 7:00 PM", 16 * 60 + 40)).toBe("Ends in 2h 20m");
    expect(getOngoingCountdownLabel("event", "9:00 PM – 1:00 AM", 23 * 60 + 30)).toBe("Ends in 1h 30m");
    expect(getOngoingCountdownLabel("event", "9:00 PM – 1:00 AM", 45)).toBe("Ends in 15m");

    // Point events (Juja, weekly bosses)
    expect(getOngoingCountdownLabel("event", "11:00 AM", 11 * 60 + 5)).toBe("Live now");
    expect(getOngoingCountdownLabel("event", "10:00 PM", 22 * 60 + 10)).toBe("Live now");
  });

  it("computes Monday 00:00 Server Time week keys across boundaries and UTC offsets", () => {
    // ASIA (UTC+8): Sunday 2026-04-19 23:59 -> Monday 2026-04-20 00:00
    const asiaSun2359 = new Date("2026-04-19T15:59:00Z"); // 23:59 UTC+8
    const asiaMon0000 = new Date("2026-04-19T16:00:00Z"); // 00:00 UTC+8
    expect(getServerWeekKey(servers.ASIA.utcOffset, asiaSun2359)).toBe("2026-04-13");
    expect(getServerWeekKey(servers.ASIA.utcOffset, asiaMon0000)).toBe("2026-04-20");

    // Mid-week days (Tue..Sat) in ASIA all resolve to the same Monday
    expect(getServerWeekKey(servers.ASIA.utcOffset, new Date("2026-04-21T04:00:00Z"))).toBe("2026-04-20"); // Tue
    expect(getServerWeekKey(servers.ASIA.utcOffset, new Date("2026-04-22T12:00:00Z"))).toBe("2026-04-20"); // Wed
    expect(getServerWeekKey(servers.ASIA.utcOffset, new Date("2026-04-24T00:00:00Z"))).toBe("2026-04-20"); // Fri
    expect(getServerWeekKey(servers.ASIA.utcOffset, new Date("2026-04-25T15:00:00Z"))).toBe("2026-04-20"); // Sat

    // Multiple server offsets at the same UTC instant (2026-04-19T22:00:00Z):
    // ASIA (+8) = Mon 06:00 -> 2026-04-20
    // INMENA (+6) = Mon 04:00 -> 2026-04-20
    // EU (+2) = Mon 00:00 -> 2026-04-20
    // SA (-3) = Sun 19:00 -> 2026-04-13
    // NA (-4) = Sun 18:00 -> 2026-04-13
    const splitInstant = new Date("2026-04-19T22:00:00Z");
    expect(getServerWeekKey(servers.ASIA.utcOffset, splitInstant)).toBe("2026-04-20");
    expect(getServerWeekKey(servers.INMENA.utcOffset, splitInstant)).toBe("2026-04-20");
    expect(getServerWeekKey(servers.EU.utcOffset, splitInstant)).toBe("2026-04-20");
    expect(getServerWeekKey(servers.SA.utcOffset, splitInstant)).toBe("2026-04-13");
    expect(getServerWeekKey(servers.NA.utcOffset, splitInstant)).toBe("2026-04-13");

    // NA (UTC-4) Sunday 23:59 -> Monday 00:00 boundary
    expect(getServerWeekKey(servers.NA.utcOffset, new Date("2026-04-20T03:59:00Z"))).toBe("2026-04-13");
    expect(getServerWeekKey(servers.NA.utcOffset, new Date("2026-04-20T04:00:00Z"))).toBe("2026-04-20");

    // Month and year boundary rollovers
    expect(getServerWeekKey(0, new Date("2026-04-01T12:00:00Z"))).toBe("2026-03-30");
    expect(getServerWeekKey(0, new Date("2026-01-01T12:00:00Z"))).toBe("2025-12-29");
  });
});

describe("everyHours helper", () => {
  it("generates complete 24h cycles rotated to start at or after 06:00", () => {
    expect(everyHours("00:00", 3)).toEqual([
      "06:00", "09:00", "12:00", "15:00", "18:00", "21:00", "00:00", "03:00",
    ]);
    expect(everyHours("02:30", 3)).toEqual([
      "08:30", "11:30", "14:30", "17:30", "20:30", "23:30", "02:30", "05:30",
    ]);
    expect(everyHours("01:30", 4)).toEqual([
      "09:30", "13:30", "17:30", "21:30", "01:30", "05:30",
    ]);
    expect(everyHours("03:00", 4)).toEqual([
      "07:00", "11:00", "15:00", "19:00", "23:00", "03:00",
    ]);
    expect(everyHours("07:00", 2)).toHaveLength(12);
    expect(everyHours("00:00", 6)).toEqual(["06:00", "12:00", "18:00", "00:00"]);
  });

  it("rejects invalid start times or intervals", () => {
    expect(() => everyHours("00:00", 0)).toThrow();
    expect(() => everyHours("00:00", -3)).toThrow();
    expect(() => everyHours("25:00", 3)).toThrow();
    expect(() => everyHours("12:60", 3)).toThrow();
  });
});

describe("scheduleData integrity", () => {
  it("stores zero baseServerOffset properties on any boss or event", () => {
    for (const boss of worldBosses) {
      expect("baseServerOffset" in boss, `${boss.boss} should not have baseServerOffset`).toBe(
        false
      );
    }
    for (const ev of events) {
      expect("baseServerOffset" in ev, `${ev.name} should not have baseServerOffset`).toBe(false);
    }
  });

  it("has valid 24h HH:MM times and zero duplicate times per boss", () => {
    expect(worldBosses.length).toBeGreaterThan(0);

    for (const boss of worldBosses) {
      expect(boss.world.trim().length, `${boss.boss} world`).toBeGreaterThan(0);
      expect(boss.map.trim().length, `${boss.boss} map`).toBeGreaterThan(0);
      expect(boss.boss.trim().length, `boss name`).toBeGreaterThan(0);
      expect(boss.times.length, `${boss.boss} times`).toBeGreaterThan(0);

      for (const t of boss.times) {
        expect(t, `${boss.boss} invalid time "${t}"`).toMatch(HHMM_24H_REGEX);
      }

      const unique = new Set(boss.times);
      expect(unique.size, `${boss.boss} has duplicate times: ${boss.times.join(", ")}`).toBe(
        boss.times.length
      );
    }
  });

  it("contains corrected and complete cycles for fixed bosses and special World Bosses", () => {
    const findBoss = (name: string) => worldBosses.find((b) => b.boss === name);

    // Iteration 1 fixes
    expect(findBoss("Faluk")?.times).toEqual([
      "06:30", "09:30", "12:30", "15:30", "18:30", "21:30", "00:30", "03:30",
    ]);
    expect(findBoss("Jihwa")?.times).toEqual([
      "08:30", "11:30", "14:30", "17:30", "20:30", "23:30", "02:30", "05:30",
    ]);
    expect(findBoss("Talasa")?.times).toEqual([
      "08:30", "11:30", "14:30", "17:30", "20:30", "23:30", "02:30", "05:30",
    ]);
    expect(findBoss("Morg")?.times).toEqual([
      "06:30", "09:30", "12:30", "15:30", "18:30", "21:30", "00:30", "03:30",
    ]);

    // Iteration 1.5 missing-slot fixes & baseServerOffset removal
    expect(findBoss("Bullface Fiend King")?.times).toEqual([
      "06:00", "09:00", "12:00", "15:00", "18:00", "21:00", "00:00", "03:00",
    ]);
    expect(findBoss("Wi Gwangryeong")?.times).toEqual([
      "08:30", "11:30", "14:30", "17:30", "20:30", "23:30", "02:30", "05:30",
    ]);
    expect(findBoss("Barkas")?.times).toEqual([
      "09:30", "13:30", "17:30", "21:30", "01:30", "05:30",
    ]);
    expect(findBoss("Yeo Wihuang")?.times).toEqual([
      "07:00", "11:00", "15:00", "19:00", "23:00", "03:00",
    ]);

    // Pure MIR4 Global Server Time World Bosses
    expect(findBoss("Labyrinth WB")?.times).toEqual(["10:00", "20:00"]);
    expect(findBoss("Valley WB")?.times).toEqual(["12:00", "22:00"]);

    const mirageEntries = worldBosses.filter((b) => b.boss === "Mirage WB");
    expect(mirageEntries.map((b) => b.world)).toEqual(["W1/W7/W2/W3", "W8/W4/W5/W6"]);
    expect(mirageEntries[0].times).toEqual(["22:00"]);
    expect(mirageEntries[1].times).toEqual(["00:00"]);
  });

  it("has valid event start/end hours, minutes, and daysOfWeek", () => {
    expect(events.length).toBeGreaterThan(0);

    for (const ev of events) {
      expect(ev.name.trim().length).toBeGreaterThan(0);
      expect(ev.startHour).toBeGreaterThanOrEqual(0);
      expect(ev.startHour).toBeLessThanOrEqual(23);
      expect(ev.startMin).toBeGreaterThanOrEqual(0);
      expect(ev.startMin).toBeLessThanOrEqual(59);
      expect(ev.endHour).toBeGreaterThanOrEqual(0);
      expect(ev.endHour).toBeLessThanOrEqual(23);
      expect(ev.endMin).toBeGreaterThanOrEqual(0);
      expect(ev.endMin).toBeLessThanOrEqual(59);

      if (ev.daysOfWeek) {
        for (const day of ev.daysOfWeek) {
          expect(day).toBeGreaterThanOrEqual(0);
          expect(day).toBeLessThanOrEqual(6);
        }
      }
    }
  });

  it("contains pure MIR4 Global Server Time daily and weekly events", () => {
    const findEvent = (name: string) => events.find((e) => e.name === name);

    // Domi entries
    expect(findEvent("1st Domi Entry")).toMatchObject({ startHour: 9, startMin: 0, endHour: 13, endMin: 0 });
    expect(findEvent("2nd Domi Entry")).toMatchObject({ startHour: 15, startMin: 0, endHour: 19, endMin: 0 });
    expect(findEvent("3rd Domi Entry")).toMatchObject({ startHour: 21, startMin: 0, endHour: 1, endMin: 0 });

    // Domi Tower Juja
    expect(findEvent("1st Domi Entry | Juja")).toMatchObject({ startHour: 11, startMin: 0, endHour: 11, endMin: 0 });
    expect(findEvent("2nd Domi Entry | Juja")).toMatchObject({ startHour: 17, startMin: 0, endHour: 17, endMin: 0 });
    expect(findEvent("3rd Domi Entry | Juja")).toMatchObject({ startHour: 23, startMin: 0, endHour: 23, endMin: 0 });

    // Server Expedition & Weekly Events
    expect(findEvent("Server Expedition")).toMatchObject({ startHour: 21, startMin: 0, endHour: 1, endMin: 0 });
    expect(findEvent("Valley War")).toMatchObject({ startHour: 22, startMin: 0, endHour: 23, endMin: 0, daysOfWeek: [3] });
    expect(findEvent("Attack of the Living Wraiths")).toMatchObject({ startHour: 22, startMin: 0, endHour: 23, endMin: 0, daysOfWeek: [4] });
    expect(findEvent("Rallying of Void")).toMatchObject({ startHour: 23, startMin: 0, endHour: 0, endMin: 0, daysOfWeek: [4] });

    // Weekly Abaddon / Purgatory 7F World Bosses
    expect(findEvent("Krukan")).toMatchObject({ startHour: 22, startMin: 0, endHour: 22, endMin: 0, daysOfWeek: [1] });
    expect(findEvent("Nerkan")).toMatchObject({ startHour: 23, startMin: 0, endHour: 23, endMin: 0, daysOfWeek: [2] });
    expect(findEvent("Helbar")).toMatchObject({ startHour: 23, startMin: 0, endHour: 23, endMin: 0, daysOfWeek: [3] });
    expect(findEvent("Turkan")).toMatchObject({ startHour: 23, startMin: 0, endHour: 23, endMin: 0, daysOfWeek: [4] });
    expect(findEvent("Utukan")).toMatchObject({ startHour: 22, startMin: 0, endHour: 22, endMin: 0, daysOfWeek: [5] });
  });
});
