
import { Check, RotateCcw } from "lucide-react";
import { getServerDate, ServerRegion, servers, viewingTimezones, formatUtcOffset, AUTO_DETECT_VALUE, detectLocalUtcOffset } from "@/lib/timeUtils";
import { cn } from "@/lib/utils";
import type { WorldFilter } from "@/types/schedule";
import { useEffect, useState } from "react";

const CATEGORY_FILTERS: { key: WorldFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "EVENTS", label: "Events" },
  { key: "L3", label: "L3" },
  { key: "L1", label: "L1" },
  { key: "SPECIAL", label: "Special" },
];

interface Props {
  worldFilter: WorldFilter;
  setWorldFilter: (w: WorldFilter) => void;
  search: string;
  setSearch: (s: string) => void;
  server: ServerRegion;
  setServer: (s: ServerRegion) => void;
  viewingOffset: number;
  setViewingOffset: (o: number) => void;
  viewingMode: string;
  setViewingMode: (m: string) => void;
  completedCount: number;
  onResetCompleted: () => void;
}

export function ScheduleHeader({
  worldFilter, setWorldFilter, search, setSearch,
  server, setServer, viewingOffset, setViewingOffset,
  viewingMode, setViewingMode,
  completedCount, onResetCompleted,
}: Props) {
  const viewingTzOffset = viewingOffset;
  const [clock, setClock] = useState(getServerDate(viewingTzOffset));

  useEffect(() => {
    const interval = setInterval(() => setClock(getServerDate(viewingTzOffset)), 1000);
    return () => clearInterval(interval);
  }, [viewingTzOffset]);

  // track the selected server's current time
  const [serverClock, setServerClock] = useState(getServerDate(servers[server].utcOffset));

  useEffect(() => {
    const interval = setInterval(() => setServerClock(getServerDate(servers[server].utcOffset)), 1000);
    return () => clearInterval(interval);
  }, [server]);

  const timeStr = clock.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const serverTimeStr = serverClock.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const viewingLabel = viewingMode === AUTO_DETECT_VALUE
    ? `Auto (${formatUtcOffset(viewingOffset)})`
    : viewingTimezones.find(tz => tz.utcOffset === viewingOffset)?.label ?? formatUtcOffset(viewingOffset);

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
      <div className="container py-3">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-display font-bold text-gold gold-glow tracking-wide">
                MIR4 Timing Guide <span className="text-sm sm:text-base">by Striker丶</span>
              </h1>
              <p className="text-sm text-muted-foreground font-body">
                Server Time: <span className="text-gold-light font-semibold">{servers[server].label} — {serverTimeStr}</span>
                {" · "}
                Your Time:
                <span className="text-gold-light font-semibold"> {viewingLabel} — {timeStr}</span>
              </p>
            </div>

            {completedCount > 0 && (
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-gold/40 bg-gold/15 text-gold text-xs font-display font-semibold uppercase tracking-wider"
                  title="Resets automatically every Monday at 12:00 AM Server Time"
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Done ({completedCount})
                </span>
                <button
                  type="button"
                  onClick={onResetCompleted}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-secondary text-muted-foreground hover:text-foreground hover:bg-accent transition-colors text-xs font-display font-semibold uppercase tracking-wider focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  title="Clear all completed entries for the active server"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Done
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex flex-col gap-0.5">
              <label className="text-sm uppercase tracking-wider text-muted-foreground font-display">Select Server</label>
              <select
                value={server}
                onChange={(e) => setServer(e.target.value as ServerRegion)}
                className="bg-secondary text-secondary-foreground border border-border rounded px-3 py-1.5 text-sm font-display focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {(Object.keys(servers) as ServerRegion[]).map((s) => (
                  <option key={s} value={s}>{servers[s].label}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-0.5">
              <label className="text-sm uppercase tracking-wider text-muted-foreground font-display">Select Viewing Region</label>
              <select
                value={viewingMode}
                onChange={(e) => {
                  const val = e.target.value;
                  setViewingMode(val);
                  if (val === AUTO_DETECT_VALUE) {
                    setViewingOffset(detectLocalUtcOffset());
                  } else {
                    setViewingOffset(parseFloat(val));
                  }
                }}
                className="bg-secondary text-secondary-foreground border border-border rounded px-3 py-1.5 text-sm font-display focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value={AUTO_DETECT_VALUE}>Auto (Detect My Timezone)</option>
                {viewingTimezones.map((tz) => (
                  <option key={tz.utcOffset} value={tz.utcOffset}>{tz.label}</option>
                ))}
              </select>

            </div>

            <div className="flex flex-col gap-0.5">
              <label className="text-sm uppercase tracking-wider text-muted-foreground font-display">Search</label>
              <input
                type="text"
                placeholder="Search boss or event..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-secondary text-secondary-foreground border border-border rounded px-3 py-1.5 text-sm font-body placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring w-48"
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="text-sm uppercase tracking-wider text-muted-foreground font-display">Category</span>
              <div role="group" aria-label="Filter by category" className="flex items-center gap-1 flex-wrap">
                {CATEGORY_FILTERS.map((cat) => {
                  const active = worldFilter === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setWorldFilter(cat.key)}
                      className={cn(
                        "px-2.5 py-1.5 rounded border text-xs font-display font-semibold uppercase tracking-wider transition-colors",
                        active
                          ? "bg-gold/20 text-gold border-gold/50"
                          : "bg-secondary text-muted-foreground border-border hover:text-foreground hover:bg-accent",
                      )}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
