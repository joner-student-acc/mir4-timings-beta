export interface BossEntry {
  world: string;
  map: string;
  boss: string;
  times: string[]; // "HH:MM" in 24h Regional Server Time (MIR4 Global standard)
}

export interface EventEntry {
  name: string;
  period?: string;
  times: string; // descriptive Regional Server Time label
  startHour: number; // 0-23 in Regional Server Time
  startMin: number; // 0-59
  endHour: number; // 0-23 in Regional Server Time
  endMin: number; // 0-59
  world?: string; // optional world/location for filtering
  daysOfWeek?: number[]; // 0=Sun .. 6=Sat, based on server day
}

// Rotate a sorted array of "HH:MM" strings so it starts at or after 06:00
function rotateTimes(times24: string[]): string[] {
  const s = [...times24].sort();
  const idx = s.findIndex((t) => t >= "06:00");
  if (idx === -1) return s;
  return s.slice(idx).concat(s.slice(0, idx));
}

/**
 * Generate a complete, deduplicated 24h schedule starting at `startHHMM`
 * stepping every `intervalHours` hours, rotated to start at or after 06:00.
 */
export function everyHours(startHHMM: string, intervalHours: number): string[] {
  if (!Number.isFinite(intervalHours) || intervalHours <= 0) {
    throw new Error(`Invalid intervalHours: ${intervalHours}`);
  }
  const [startH, startM] = startHHMM.split(":").map(Number);
  if (
    Number.isNaN(startH) ||
    Number.isNaN(startM) ||
    startH < 0 ||
    startH > 23 ||
    startM < 0 ||
    startM > 59
  ) {
    throw new Error(`Invalid startHHMM: ${startHHMM}`);
  }

  const startTotalMin = startH * 60 + startM;
  const stepMin = Math.round(intervalHours * 60);
  const seen = new Set<string>();
  const result: string[] = [];

  for (let offset = 0; offset < 1440; offset += stepMin) {
    const mins = (startTotalMin + offset) % 1440;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const formatted = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    if (!seen.has(formatted)) {
      seen.add(formatted);
      result.push(formatted);
    }
  }

  return rotateTimes(result);
}

// Ensure every boss times array starts from 06:00 (or next available after 06:00)
function applyRotationToAll(bosses: BossEntry[]) {
  bosses.forEach((b) => {
    b.times = rotateTimes(b.times);
  });
}

export const worldBosses: BossEntry[] = [
  // L3-W1
  { world: "L3-W1", map: "Demon Bull Temple 1F", boss: "Boltox", times: everyHours("07:00", 2) },
  { world: "L3-W1", map: "Bullface Forest", boss: "Mata", times: everyHours("06:00", 2) },
  { world: "L3-W1", map: "Bullface Fiend King's Sanctuary", boss: "Bullface Fiend King", times: everyHours("00:00", 3) },
  { world: "L3-W1", map: "Whitemaur Sealing Circle", boss: "Yeo Wihuang", times: everyHours("03:00", 4) },

  // L3-W7
  { world: "L3-W7", map: "Redmoon Gorge 2F", boss: "Taehyul", times: everyHours("03:00", 4) },
  { world: "L3-W7", map: "Demonic Cult Main Hall", boss: "Yiun", times: everyHours("02:00", 3) },

  // L3-W4
  { world: "L3-W4", map: "Phantasia Desert", boss: "Nefarior Obdurate Zenith", times: everyHours("06:00", 2) },
  { world: "L3-W4", map: "Overlord Sealing Circle", boss: "Kurilaica", times: everyHours("00:00", 3) },

  // L3-W2
  { world: "L3-W2", map: "Redmoon Mountain", boss: "Juhui", times: everyHours("02:30", 3) },

  // L3-W5
  { world: "L3-W5", map: "Great Sabuk Wall Camp", boss: "Faluk", times: everyHours("00:30", 3) },
  { world: "L3-W5", map: "Illusion Temple", boss: "Tale Warper Fiend", times: everyHours("01:30", 3) },

  // L3-W3
  { world: "L3-W3", map: "Viperbeast Plain", boss: "Dusk Armado Emperor", times: everyHours("01:30", 2) },
  { world: "L3-W3", map: "Rockcut Tomb", boss: "Mara", times: everyHours("02:30", 3) },
  { world: "L3-W3", map: "Nefarior Necropolis", boss: "Tombbeast Gyo", times: everyHours("02:30", 6) },
  { world: "L3-W3", map: "Rockcut Tomb", boss: "Boodo", times: everyHours("03:30", 6) },

  // L3-W6
  { world: "L3-W6", map: "Bicheon Town", boss: "Cheol Mokgang", times: everyHours("00:30", 2) },
  { world: "L3-W6", map: "Demoniac Mine Depths", boss: "Hong Yeo", times: everyHours("01:30", 2) },
  { world: "L3-W6", map: "Bicheon Town", boss: "Bicheon Sura", times: everyHours("04:30", 6) },
  { world: "L3-W6", map: "Phantom Woods", boss: "Wuihan", times: everyHours("05:30", 6) },
  { world: "L3-W6", map: "Bicheon Labyrinth", boss: "Obscene Yeticlops", times: everyHours("00:30", 6) },

  // L1-W1
  { world: "L1-W1", map: "Unseo Town", boss: "Jihwa", times: everyHours("02:30", 3) },
  { world: "L1-W1", map: "Seven Valleys Mountain", boss: "Nighteyes Yaksha", times: everyHours("03:30", 6) },
  { world: "L1-W1", map: "Seven Valleys Mountain", boss: "Black Carapace Dusk Armado", times: everyHours("00:30", 3) },
  { world: "L1-W1", map: "Roaring Flame Island", boss: "Bulhu", times: everyHours("04:30", 6) },

  // L1-W2
  { world: "L1-W2", map: "Nine Dragon Ice Field", boss: "Guemugwang", times: everyHours("05:30", 6) },
  { world: "L1-W2", map: "Underground Jail", boss: "Do Maeongryong", times: everyHours("00:30", 6) },
  { world: "L1-W2", map: "Underground Jail", boss: "Molgrash", times: everyHours("01:30", 3) },
  { world: "L1-W2", map: "Nine Dragon Palace", boss: "Wi Gwangryeong", times: everyHours("02:30", 3) },

  // L1-W3
  { world: "L1-W3", map: "Primal Nefariox Ruins", boss: "Krog", times: everyHours("01:30", 6) },
  { world: "L1-W3", map: "Frozen Gorge", boss: "Kelis", times: everyHours("02:30", 6) },
  { world: "L1-W3", map: "Frozen Gorge", boss: "Talasa", times: everyHours("02:30", 3) },
  { world: "L1-W3", map: "Ancient One's Old Castle", boss: "Barkas", times: everyHours("01:30", 4) },
  { world: "L1-W3", map: "Hydra's Temple", boss: "Bargan", times: everyHours("04:30", 6) },
  { world: "L1-W3", map: "Hydra's Temple", boss: "Morg", times: everyHours("00:30", 3) },
  { world: "L1-W3", map: "Hydra's Temple", boss: "Bordo", times: everyHours("05:30", 6) },

  // Special Areas (Pure MIR4 Global Regional Server Time)
  { world: "Purg", map: "Purgatory", boss: "Purgatory", times: everyHours("00:00", 6) },
  { world: "Lab", map: "Labyrinth", boss: "Labyrinth WB", times: ["10:00", "20:00"] },
  { world: "Valley", map: "Valley", boss: "Valley WB", times: ["12:00", "22:00"] },
  { world: "W1/W7/W2/W3", map: "Mirage", boss: "Mirage WB", times: ["08:00", "22:00"] },
  { world: "W8/W4/W5/W6", map: "Mirage", boss: "Mirage WB", times: ["10:00", "00:00"] },
  { world: "MS", map: "Leaders III", boss: "Leaders III Boss", times: everyHours("00:00", 3) },
  { world: "MS", map: "MS 11/12", boss: "Frenzy Chamber", times: everyHours("02:00", 3) },
  { world: "MS", map: "MS 11/12", boss: "Fury Chamber", times: everyHours("00:30", 3) },

  { world: "SP", map: "SP", boss: "South", times: everyHours("01:00", 6) },
  { world: "SP", map: "SP", boss: "North", times: everyHours("04:00", 6) },
  { world: "SP", map: "SP 12", boss: "Middle", times: everyHours("03:00", 6) },

  { world: "Roaring/Hydra", map: "Roaring/Hydra", boss: "Orbs", times: everyHours("03:00", 6) },
  { world: "Palace", map: "Palace", boss: "Orbs", times: everyHours("05:00", 6) },
];

// Apply rotation after worldBosses is defined
applyRotationToAll(worldBosses);

// All events are stored in pure 24h MIR4 Global Regional Server Time
export const events: EventEntry[] = [
  // Domi Server & Domi Tower (Daily)
  { name: "1st Domi Entry", period: "Domi Server", times: "09:00 – 13:00", startHour: 9, startMin: 0, endHour: 13, endMin: 0, world: "DOMI" },
  { name: "1st Domi Entry | 1st LW", period: "Domi Tower", times: "10:00 – 10:30", startHour: 10, startMin: 0, endHour: 10, endMin: 30, world: "LW1-1" },
  { name: "1st Domi Entry | Juja", period: "Domi Tower", times: "11:00", startHour: 11, startMin: 0, endHour: 11, endMin: 0, world: "JUJA" },
  { name: "1st Domi Entry | 2nd LW", period: "Domi Tower", times: "12:00 – 12:30", startHour: 12, startMin: 0, endHour: 12, endMin: 30, world: "LW1-2" },

  { name: "2nd Domi Entry", period: "Domi Server", times: "15:00 – 19:00", startHour: 15, startMin: 0, endHour: 19, endMin: 0, world: "DOMI" },
  { name: "2nd Domi Entry | 1st LW", period: "Domi Tower", times: "16:00 – 16:30", startHour: 16, startMin: 0, endHour: 16, endMin: 30, world: "LW2-1" },
  { name: "2nd Domi Entry | Juja", period: "Domi Tower", times: "17:00", startHour: 17, startMin: 0, endHour: 17, endMin: 0, world: "JUJA" },
  { name: "2nd Domi Entry | 2nd LW", period: "Domi Tower", times: "18:00 – 18:30", startHour: 18, startMin: 0, endHour: 18, endMin: 30, world: "LW2-2" },

  { name: "3rd Domi Entry", period: "Domi Server", times: "21:00 – 01:00", startHour: 21, startMin: 0, endHour: 1, endMin: 0, world: "DOMI" },
  { name: "3rd Domi Entry | 1st LW", period: "Domi Tower", times: "22:00 – 22:30", startHour: 22, startMin: 0, endHour: 22, endMin: 30, world: "LW3-1" },
  { name: "3rd Domi Entry | Juja", period: "Domi Tower", times: "23:00", startHour: 23, startMin: 0, endHour: 23, endMin: 0, world: "JUJA" },
  { name: "3rd Domi Entry | 2nd LW", period: "Domi Tower", times: "00:00 – 00:30", startHour: 0, startMin: 0, endHour: 0, endMin: 30, world: "LW3-2" },

  // Daily Server Events
  { name: "Server Expedition", period: "Daily Event", times: "21:00 – 01:00", startHour: 21, startMin: 0, endHour: 1, endMin: 0, world: "Server" },

  // Weekly MIR4 Global Events
  { name: "Valley War", period: "Hidden Valley Capture", times: "22:00 – 23:00", startHour: 22, startMin: 0, endHour: 23, endMin: 0, world: "Valley", daysOfWeek: [3] },
  { name: "Attack of the Living Wraiths", period: "Valley Living Wraith", times: "22:00 – 23:00", startHour: 22, startMin: 0, endHour: 23, endMin: 0, world: "Valley", daysOfWeek: [4] },
  { name: "Rallying of Void", period: "Mirage Ship", times: "23:00 – 00:00", startHour: 23, startMin: 0, endHour: 0, endMin: 0, world: "Mirage Ship", daysOfWeek: [4] },

  // Weekly Abaddon / Purgatory 7F World Bosses
  { name: "Krukan", period: "Weekly World Boss", times: "22:00", startHour: 22, startMin: 0, endHour: 22, endMin: 0, world: "Abaddon", daysOfWeek: [1] },
  { name: "Nerkan", period: "Weekly World Boss", times: "23:00", startHour: 23, startMin: 0, endHour: 23, endMin: 0, world: "Abaddon", daysOfWeek: [2] },
  { name: "Helbar", period: "Weekly World Boss", times: "23:00", startHour: 23, startMin: 0, endHour: 23, endMin: 0, world: "Abaddon", daysOfWeek: [3] },
  { name: "Turkan", period: "Weekly World Boss", times: "23:00", startHour: 23, startMin: 0, endHour: 23, endMin: 0, world: "Abaddon", daysOfWeek: [4] },
  { name: "Utukan", period: "Weekly World Boss", times: "22:00", startHour: 22, startMin: 0, endHour: 22, endMin: 0, world: "Purgatory 7F", daysOfWeek: [5] },
];

// Unified schedule combining boss spawns and events. Consumers can iterate
// this array and handle entries dynamically based on the presence of
// `startHour`/`endHour` (events) vs `times` (boss spawns).
export const schedule: Array<BossEntry | EventEntry> = [
  ...worldBosses,
  ...events,
];
