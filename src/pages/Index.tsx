import { useState, useEffect, useMemo, useCallback } from "react";
import { schedule, BossEntry, EventEntry } from "@/data/scheduleData";
import { ScheduleHeader } from "@/components/ScheduleHeader";
import { ScheduleTable } from "@/components/ScheduleTable";
import {
  convertTime,
  formatTime,
  toMinutes,
  getTimesStatuses,
  getRowStatus,
  getServerDate,
  getServerTime,
  getServerWeekKey,
  ScheduleStatus,
  ServerRegion,
  servers,
  AUTO_DETECT_VALUE,
  detectLocalUtcOffset,
  parseLabelToMin,
} from "@/lib/timeUtils";
import type { UnifiedRow, WorldFilter } from "@/types/schedule";

function toHHMM(hour: number, min: number): string {
  return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function isEventEntry(entry: BossEntry | EventEntry): entry is EventEntry {
  return "startHour" in entry;
}

function getEventStatus(
  event: EventEntry,
  currentMin: number,
  viewOffset: number,
  srvOffset: number
): ScheduleStatus {
  const serverStart = toHHMM(event.startHour, event.startMin);
  const serverEnd = toHHMM(event.endHour, event.endMin);

  const viewStartStr = convertTime(serverStart, srvOffset, viewOffset);
  const viewEndStr = convertTime(serverEnd, srvOffset, viewOffset);

  const start = toMinutes(viewStartStr) % 1440;
  const end = toMinutes(viewEndStr) % 1440;

  const isPoint = event.startHour === event.endHour && event.startMin === event.endMin;
  if (isPoint) {
    if (currentMin === start) return "ongoing";
    if (currentMin < start) return "upcoming";
    return "finished";
  }

  if (end <= start) {
    if (currentMin >= start || currentMin < end) return "ongoing";
    if (currentMin < start) return "upcoming";
    return "finished";
  }
  if (currentMin >= start && currentMin < end) return "ongoing";
  if (currentMin < start) return "upcoming";
  return "finished";
}

function formatEventTimes(
  event: EventEntry,
  viewOffset: number,
  srvOffset: number
): { label: string; serverLabel: string } {
  const serverStart = toHHMM(event.startHour, event.startMin);
  const serverEnd = toHHMM(event.endHour, event.endMin);

  const viewStart = convertTime(serverStart, srvOffset, viewOffset);
  const viewEnd = convertTime(serverEnd, srvOffset, viewOffset);

  const isPoint = event.startHour === event.endHour && event.startMin === event.endMin;

  const label = isPoint
    ? formatTime(viewStart)
    : `${formatTime(viewStart)} – ${formatTime(viewEnd)}`;
  const serverLabel = isPoint
    ? formatTime(serverStart)
    : `${formatTime(serverStart)} – ${formatTime(serverEnd)}`;

  return { label, serverLabel };
}

const statusOrder: Record<ScheduleStatus, number> = { ongoing: 0, upcoming: 1, finished: 2 };

const COMPLETED_STORAGE_KEY = "mir4-completed-v1";

type CompletedServerState = {
  weekKey: string;
  ids: string[];
};

type CompletedStore = Partial<Record<ServerRegion, CompletedServerState>>;

function loadCompletedStore(): CompletedStore {
  try {
    const raw = localStorage.getItem(COMPLETED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const sanitized: CompletedStore = {};
    for (const region of Object.keys(servers) as ServerRegion[]) {
      const entry = (parsed as Record<string, unknown>)[region];
      if (
        entry &&
        typeof entry === "object" &&
        !Array.isArray(entry) &&
        typeof (entry as CompletedServerState).weekKey === "string" &&
        Array.isArray((entry as CompletedServerState).ids)
      ) {
        sanitized[region] = {
          weekKey: (entry as CompletedServerState).weekKey,
          ids: (entry as CompletedServerState).ids.filter((id): id is string => typeof id === "string"),
        };
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v !== null ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

const Index = () => {
  const [worldFilter, setWorldFilter] = useState<WorldFilter>("ALL");
  const [search, setSearch] = useState("");
  const [server, setServer] = useState<ServerRegion>(() => loadFromStorage("mir4-server", "ASIA"));
  const [viewingMode, setViewingMode] = useState<string>(() =>
    loadFromStorage("mir4-viewing-mode", AUTO_DETECT_VALUE)
  );
  const [viewingOffset, setViewingOffset] = useState<number>(() => {
    const mode = loadFromStorage("mir4-viewing-mode", AUTO_DETECT_VALUE);
    if (mode === AUTO_DETECT_VALUE) return detectLocalUtcOffset();
    return loadFromStorage("mir4-viewing-offset", 8);
  });
  const [use24hYour, setUse24hYour] = useState<boolean>(() =>
    loadFromStorage("mir4-use24h-your", false)
  );
  const [use24hServer, setUse24hServer] = useState<boolean>(() =>
    loadFromStorage("mir4-use24h-server", false)
  );
  const [completedByServer, setCompletedByServer] = useState<CompletedStore>(() =>
    loadCompletedStore()
  );
  const [, setTick] = useState(0);

  useEffect(() => {
    localStorage.setItem("mir4-server", JSON.stringify(server));
  }, [server]);

  useEffect(() => {
    localStorage.setItem("mir4-viewing-mode", JSON.stringify(viewingMode));
    localStorage.setItem("mir4-viewing-offset", JSON.stringify(viewingOffset));
  }, [viewingOffset, viewingMode]);

  useEffect(() => {
    localStorage.setItem("mir4-use24h-your", JSON.stringify(use24hYour));
  }, [use24hYour]);

  useEffect(() => {
    localStorage.setItem("mir4-use24h-server", JSON.stringify(use24hServer));
  }, [use24hServer]);

  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  const serverOffset = servers[server].utcOffset;
  const currentWeekKey = getServerWeekKey(serverOffset);

  useEffect(() => {
    setCompletedByServer((prev) => {
      const existing = prev[server];
      if (existing && existing.weekKey !== currentWeekKey) {
        return {
          ...prev,
          [server]: { weekKey: currentWeekKey, ids: [] },
        };
      }
      return prev;
    });
  }, [server, currentWeekKey]);

  useEffect(() => {
    try {
      localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify(completedByServer));
    } catch {
      // Ignore storage quota/availability errors
    }
  }, [completedByServer]);

  const activeCompletedIds = useMemo(() => {
    const entry = completedByServer[server];
    if (!entry || entry.weekKey !== currentWeekKey) return [];
    return entry.ids;
  }, [completedByServer, server, currentWeekKey]);

  const completedSet = useMemo(() => new Set(activeCompletedIds), [activeCompletedIds]);

  const toggleCompleted = useCallback(
    (id: string) => {
      setCompletedByServer((prev) => {
        const existing = prev[server];
        const currentIds =
          existing && existing.weekKey === currentWeekKey ? existing.ids : [];
        const nextIds = currentIds.includes(id)
          ? currentIds.filter((item) => item !== id)
          : [...currentIds, id];
        return {
          ...prev,
          [server]: { weekKey: currentWeekKey, ids: nextIds },
        };
      });
    },
    [server, currentWeekKey]
  );

  const resetCompleted = useCallback(() => {
    setCompletedByServer((prev) => ({
      ...prev,
      [server]: { weekKey: currentWeekKey, ids: [] },
    }));
  }, [server, currentWeekKey]);

  const searchLower = search.toLowerCase();
  const { hour, min } = getServerTime(viewingOffset);
  const currentMin = hour * 60 + min;

  const rows = useMemo(() => {
    const result: UnifiedRow[] = [];
    const serverDay = getServerDate(serverOffset).getDay();

    schedule.forEach((entry) => {
      if (isEventEntry(entry)) {
        if (worldFilter !== "ALL" && worldFilter !== "EVENTS") return;
        if (
          searchLower &&
          !entry.name.toLowerCase().includes(searchLower) &&
          !(entry.period && entry.period.toLowerCase().includes(searchLower)) &&
          !(entry.world && entry.world.toLowerCase().includes(searchLower))
        ) {
          return;
        }
        if (entry.daysOfWeek && !entry.daysOfWeek.includes(serverDay)) return;

        const status = getEventStatus(entry, currentMin, viewingOffset, serverOffset);
        const { label, serverLabel } = formatEventTimes(entry, viewingOffset, serverOffset);
        const subName = entry.period || "Event";
        result.push({
          id: `event:${entry.world ?? ""}:${subName}:${entry.name}`,
          type: "event",
          name: entry.name,
          subName,
          world: entry.world,
          timesDisplay: [{ label, serverLabel, status, isNext: status === "upcoming" }],
          rowStatus: status,
        });
        return;
      }

      // BossEntry handling (pure Regional Server Time -> Viewing Time in one step)
      if (worldFilter === "EVENTS") return;
      if (worldFilter === "L3" && !entry.world.startsWith("L3-")) return;
      if (worldFilter === "L1" && !entry.world.startsWith("L1-")) return;
      if (
        worldFilter === "SPECIAL" &&
        (entry.world.startsWith("L3-") || entry.world.startsWith("L1-"))
      ) {
        return;
      }
      if (
        searchLower &&
        !entry.boss.toLowerCase().includes(searchLower) &&
        !entry.map.toLowerCase().includes(searchLower) &&
        !entry.world.toLowerCase().includes(searchLower)
      ) {
        return;
      }

      const convertedServer = entry.times;
      const convertedView = entry.times.map((t) => convertTime(t, serverOffset, viewingOffset));
      const statuses = getTimesStatuses(convertedView, currentMin);

      // Build timesDisplay and mark the earliest upcoming time as `isNext`
      const rawTimes = convertedView.map((t, i) => ({
        label: formatTime(t),
        serverLabel: formatTime(convertedServer[i]),
        status: statuses[i],
        isNext: false,
      }));

      // find earliest upcoming time index
      let bestIdx = -1;
      let bestMin = Infinity;
      rawTimes.forEach((rt, idx) => {
        if (rt.status === "upcoming") {
          const mins = parseLabelToMin(rt.label) ?? Infinity;
          if (mins < bestMin) {
            bestMin = mins;
            bestIdx = idx;
          }
        }
      });

      const rowStatus = getRowStatus(statuses);
      // only mark `isNext` when the entire row is classified as upcoming
      if (rowStatus === "upcoming" && bestIdx >= 0) rawTimes[bestIdx].isNext = true;

      result.push({
        id: `boss:${entry.world ?? ""}:${entry.map}:${entry.boss}`,
        type: "boss",
        name: entry.boss,
        subName: entry.map,
        world: entry.world,
        timesDisplay: rawTimes,
        rowStatus,
      });
    });

    result.sort((a, b) => statusOrder[a.rowStatus] - statusOrder[b.rowStatus]);
    return result;
  }, [worldFilter, searchLower, currentMin, viewingOffset, serverOffset]);

  const grouped = useMemo(() => {
    const ongoing = rows.filter((r) => r.rowStatus === "ongoing");
    const upcoming = rows.filter((r) => r.rowStatus === "upcoming");
    const finished = rows.filter((r) => r.rowStatus === "finished");

    // Sort upcoming by their earliest upcoming time
    upcoming.sort((a, b) => {
      const getSoonestDelta = (row: UnifiedRow) => {
        let minDelta = Infinity;
        for (const t of row.timesDisplay) {
          if (t.status === "upcoming") {
            const mins = parseLabelToMin(t.label);
            if (mins === null) continue;
            const delta = (((mins - currentMin) % 1440) + 1440) % 1440;
            if (delta > 0 && delta < minDelta) minDelta = delta;
          }
        }
        return minDelta;
      };

      return getSoonestDelta(a) - getSoonestDelta(b);
    });

    return { ongoing, upcoming, finished };
  }, [rows, currentMin]);

  return (
    <div className="min-h-screen bg-background">
      <ScheduleHeader
        worldFilter={worldFilter}
        setWorldFilter={setWorldFilter}
        search={search}
        setSearch={setSearch}
        server={server}
        setServer={setServer}
        viewingOffset={viewingOffset}
        setViewingOffset={setViewingOffset}
        viewingMode={viewingMode}
        setViewingMode={setViewingMode}
        completedCount={activeCompletedIds.length}
        onResetCompleted={resetCompleted}
      />
      <main className="container py-6 space-y-6">
        <ScheduleTable
          items={grouped.ongoing}
          label="Ongoing Now"
          status="ongoing"
          currentMin={currentMin}
          use24hYour={use24hYour}
          setUse24hYour={setUse24hYour}
          use24hServer={use24hServer}
          setUse24hServer={setUse24hServer}
          completedIds={completedSet}
          onToggleCompleted={toggleCompleted}
        />
        <ScheduleTable
          items={grouped.upcoming}
          label="Upcoming"
          status="upcoming"
          currentMin={currentMin}
          use24hYour={use24hYour}
          setUse24hYour={setUse24hYour}
          use24hServer={use24hServer}
          setUse24hServer={setUse24hServer}
          completedIds={completedSet}
          onToggleCompleted={toggleCompleted}
        />
        <ScheduleTable
          items={grouped.finished}
          label="Finished"
          status="finished"
          currentMin={currentMin}
          use24hYour={use24hYour}
          setUse24hYour={setUse24hYour}
          use24hServer={use24hServer}
          setUse24hServer={setUse24hServer}
          completedIds={completedSet}
          onToggleCompleted={toggleCompleted}
        />

        {rows.length === 0 && (
          <p className="text-center text-muted-foreground py-8 font-body text-lg">
            No entries match your filter.
          </p>
        )}

        <footer className="text-center py-8 text-muted-foreground text-md font-body">
          <div className="ornament-line mx-auto w-32 mb-3" />
          <p>MIR4 Timing Guide by Striker丶· © 2026 All rights reserved.</p>
          <p>
            Suggestions? Msg me on{" "}
            <a
              className="underline text-upcoming-foreground"
              href="https://discord.com/users/1311568159966494800"
              target="_blank"
              rel="noreferrer"
            >
              Discord
            </a>
          </p>
        </footer>
      </main>
    </div>
  );
};

export default Index;
