import { Check } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { ScheduleStatus, parseLabelToMin, formatCountdown, getOngoingCountdownLabel } from "@/lib/timeUtils";
import { cn } from "@/lib/utils";
import type { UnifiedRow } from "@/types/schedule";

interface Props {
  items: UnifiedRow[];
  label: string;
  status: ScheduleStatus;
  currentMin: number;
  use24hYour: boolean;
  setUse24hYour: (v: boolean) => void;
  use24hServer: boolean;
  setUse24hServer: (v: boolean) => void;
  completedIds: Set<string>;
  onToggleCompleted: (id: string) => void;
}

export function ScheduleTable({
  items,
  label,
  status,
  currentMin,
  use24hYour,
  setUse24hYour,
  use24hServer,
  setUse24hServer,
  completedIds,
  onToggleCompleted,
}: Props) {
  if (items.length === 0) return null;

  /** Convert "h:MM AM/PM" to "HH:MM" 24h or keep as-is */
  const fmt = (ampmLabel: string, is24h: boolean): string => {
    if (!is24h) return ampmLabel;
    return ampmLabel.replace(/(\d{1,2}):(\d{2})\s*(AM|PM)/gi, (_match, h, m, ap) => {
      let hour = parseInt(h, 10);
      const isPM = ap.toUpperCase() === "PM";
      if (isPM && hour !== 12) hour += 12;
      if (!isPM && hour === 12) hour = 0;
      return `${String(hour).padStart(2, "0")}:${m}`;
    });
  };

  const TimeFormatBtn = ({ is24h, toggle }: { is24h: boolean; toggle: () => void }) => (
    <button
      onClick={toggle}
      className="ml-auto text-[10px] px-1.5 py-0.5 rounded border border-border bg-secondary text-muted-foreground hover:text-foreground hover:bg-accent transition-colors font-display uppercase tracking-wider"
      title={is24h ? "Switch to 12-hour format" : "Switch to 24-hour format"}
    >
      {is24h ? "24H" : "12H"}
    </button>
  );

  const getRowCountdown = (row: UnifiedRow): string | null => {
    if (status === "ongoing") {
      const ongoingEntry = row.timesDisplay.find((t) => t.status === "ongoing");
      if (!ongoingEntry) return null;
      return getOngoingCountdownLabel(row.type, ongoingEntry.label, currentMin);
    }

    if (status === "upcoming") {
      let minDelta = Infinity;
      for (const t of row.timesDisplay) {
        if (t.status !== "upcoming") continue;
        const mins = parseLabelToMin(t.label);
        if (mins === null) continue;
        const delta = ((mins - currentMin) % 1440 + 1440) % 1440;
        if (delta > 0 && delta < minDelta) minDelta = delta;
      }
      if (!Number.isFinite(minDelta)) return null;
      return `In ${formatCountdown(minDelta)}`;
    }

    return null;
  };

  // For upcoming table, find the single globally-next time across all rows (after conversion)
  let nextDelta = Infinity;
  if (status === "upcoming") {
    items.forEach((row) => {
      row.timesDisplay.forEach((t) => {
        if (t.status !== "upcoming") return;
        const mins = parseLabelToMin(t.label);
        if (mins === null) return;
        const delta = ((mins - currentMin) % 1440 + 1440) % 1440;
        if (delta > 0 && delta < nextDelta) nextDelta = delta;
      });
    });
  }
  const hasGlobalNext = Number.isFinite(nextDelta);

  // Find the last row index that contains the global next time
  let lastRowWithNext = -1;
  if (status === "upcoming" && hasGlobalNext) {
    for (let i = items.length - 1; i >= 0; i--) {
      const hasNext = items[i].timesDisplay.some((t) => {
        if (t.status !== "upcoming") return false;
        const mins = parseLabelToMin(t.label);
        if (mins === null) return false;
        const delta = ((mins - currentMin) % 1440 + 1440) % 1440;
        return delta > 0 && delta === nextDelta;
      });
      if (hasNext) {
        lastRowWithNext = i;
        break;
      }
    }
  }

  return (
    <div className="card-border rounded-lg overflow-hidden bg-card">
      <div className={cn(
        "px-4 py-2.5 border-b border-border flex items-center gap-3",
        status === "ongoing" && "bg-ongoing/10",
        status === "upcoming" && "bg-upcoming/10",
        status === "finished" && "bg-secondary",
      )}>
        <h2 className="font-display font-bold text-gold tracking-wider text-lg">{label}</h2>
        <StatusBadge status={status} />
        <span className="text-xs text-muted-foreground ml-auto font-body">{items.length} entries</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-muted-foreground font-display text-xs uppercase tracking-wider">
              <th className="text-left px-4 py-2 w-[14%]">Name</th>
              <th className="text-left px-4 py-2 hidden sm:table-cell w-[14%]">Location</th>
              <th className="text-left px-4 py-2 hidden md:table-cell whitespace-nowrap w-[12%]">Map</th>
              <th className="text-left px-4 py-2 w-[30%]">
                <span className="flex items-center gap-1">Your Time <TimeFormatBtn is24h={use24hYour} toggle={() => setUse24hYour(!use24hYour)} /></span>
              </th>
              <th className="text-left px-4 py-2 hidden lg:table-cell w-[30%]">
                <span className="flex items-center gap-1">Server Time <TimeFormatBtn is24h={use24hServer} toggle={() => setUse24hServer(!use24hServer)} /></span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((row, i) => {
              // sort Your Time starting from 6:00 AM (wraps around)
              const startBase = 6 * 60;
              const yourTimes = row.timesDisplay.slice().sort((a, b) => {
                const aa = ((parseLabelToMin(a.label) ?? 0) - startBase + 1440) % 1440;
                const bb = ((parseLabelToMin(b.label) ?? 0) - startBase + 1440) % 1440;
                return aa - bb;
              });

              const countdown = getRowCountdown(row);
              const isCompleted = completedIds.has(row.id);

              return (
                <tr key={row.id} className={cn(
                  "border-b border-border/50 transition-all",
                  row.rowStatus === "ongoing" && "bg-ongoing/5",
                  status === "upcoming" && i === lastRowWithNext && "border-b-2 border-b-upcoming/60",
                  isCompleted && "opacity-50 hover:opacity-75",
                )}>
                <td className="px-4 py-2.5 font-semibold text-foreground">
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleCompleted(row.id)}
                      aria-pressed={isCompleted}
                      aria-label={isCompleted ? `Mark ${row.name} as not completed` : `Mark ${row.name} as completed`}
                      title={isCompleted ? "Unmark completed" : "Mark as completed"}
                      className={cn(
                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                        isCompleted
                          ? "border-gold/70 bg-gold/25 text-gold"
                          : "border-border bg-secondary/70 text-transparent hover:border-gold/50",
                      )}
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </button>
                    <div className="flex flex-col items-start gap-1 min-w-0">
                      <span className={cn(isCompleted && "line-through text-muted-foreground")}>
                        {row.name}
                      </span>
                      {countdown && (
                        <span
                          className={cn(
                            "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-display font-medium tracking-wide whitespace-nowrap",
                            status === "ongoing" && "bg-ongoing/20 text-ongoing-foreground border border-ongoing/40",
                            status === "upcoming" && "bg-upcoming/20 text-upcoming-foreground border border-upcoming/40",
                          )}
                        >
                          {countdown}
                        </span>
                      )}
                      <span className="block sm:hidden text-xs text-muted-foreground font-normal mt-0.5">{row.subName}</span>
                      {row.world && <span className="block sm:hidden text-xs text-muted-foreground font-normal">{row.world}</span>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell">
                  {row.subName}
                </td>
                <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell whitespace-nowrap">
                  {row.world ? (
                    <span className="font-display text-s font-semibold text-gold-dark">{row.world}</span>
                  ) : "—"}
                </td>
                <td className="px-4 py-2.5 w-[30%]">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1">
                    {yourTimes.map((t, j) => {
                      const mins = parseLabelToMin(t.label);
                      const delta = mins === null ? Infinity : ((mins - currentMin) % 1440 + 1440) % 1440;
                      const highlightFuture = status === "upcoming" && delta > 0;
                      const isGlobalNext = status === "upcoming"
                        && t.status === "upcoming"
                        && hasGlobalNext
                        && delta > 0
                        && delta === nextDelta;

                      return (
                        <span key={j} className={cn(
                          "inline-block px-1.5 py-0.5 rounded text-xs text-center",
                          t.status === "ongoing" && "bg-ongoing/20 text-ongoing-foreground font-bold",
                          status === "upcoming" && isGlobalNext && "bg-upcoming/30 font-bold ring-1 ring-upcoming/50",
                          (!isGlobalNext && t.status === "upcoming") && (status === "upcoming" ? "bg-upcoming/30 text-upcoming-foreground font-semibold" : "bg-upcoming/15 text-upcoming-foreground font-semibold"),
                          t.status === "finished" && (highlightFuture ? "bg-upcoming/15 text-upcoming-foreground font-semibold" : "bg-upcoming/15 font-semibold"),
                        )}>
                          {isGlobalNext && <span className="mr-0.5">▶</span>}
                          {fmt(t.label, use24hYour)}
                        </span>
                      );
                    })}
                  </div>
                </td>
                <td className="px-4 py-2.5 hidden lg:table-cell w-[30%]">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1">
                    {yourTimes.map((t, j) => {
                      const mins = parseLabelToMin(t.label);
                      const delta = mins === null ? Infinity : ((mins - currentMin) % 1440 + 1440) % 1440;
                      const isGlobalNext = status === "upcoming"
                        && t.status === "upcoming"
                        && hasGlobalNext
                        && delta > 0
                        && delta === nextDelta;

                      return (
                        <span key={j} className={cn(
                          "inline-block px-1.5 py-0.5 rounded text-xs text-center",
                          t.status === "ongoing" && "bg-ongoing/20 text-ongoing-foreground font-bold",
                          status === "upcoming" && isGlobalNext && "bg-upcoming/30 font-bold ring-1 ring-upcoming/50",
                          !isGlobalNext && t.status === "upcoming" && (status === "upcoming" ? "bg-upcoming/30 text-upcoming-foreground font-semibold" : "text-upcoming-foreground font-semibold opacity-30"),
                          t.status === "finished" && "text-upcoming-foreground opacity-30 font-semibold",
                        )}>
                          {t.serverLabel ? fmt(t.serverLabel, use24hServer) : ""}
                        </span>
                      );
                    })}
                  </div>
                </td>
              </tr>
            );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
