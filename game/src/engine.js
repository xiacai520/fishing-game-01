// Tideledger — game engine: save state, casting, bite timing, the reel-in
// tension fight, economy, quests and progression. No DOM in here; the UI
// module renders what this module decides, so the whole loop can be
// simulated headlessly by an auto-player for verification.

import { LOCATIONS, RODS, BAITS, LURES, WEATHERS, QUEST_POOL, RARITY, XP_FOR_LEVEL } from "./data.js";

const SAVE_KEY = "tideledger-save-v1";

export function defaultSave() {
  return {
    coins: 90,
    level: 1,
    xp: 0,
    rod: "twig",
    ownedRods: ["twig"],
    ownedLures: [],
    lure: null,
    bait: "crumb",
    baitStock: { crumb: 24, worm: 0, glow: 0, royal: 0 },
    location: "mistmere",
    creel: [],          // {speciesId, kg, value, rarity}
    journal: {},        // speciesId -> {count, bestKg}
    totals: { caught: 0, earned: 0, escaped: 0, snapped: 0, bestKg: 0, casts: 0 },
    day: 1,
    quests: [],
    questDone: [],
    dayStats: freshDayStats(),
    muted: false,
    seenHelp: false,
  };
}

function freshDayStats() {
  return { caught: 0, rare: 0, species: [], earned: 0, biggest: 0, streak: 0, bestStreak: 0, perfect: 0 };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    const save = Object.assign(defaultSave(), parsed);
    save.dayStats = Object.assign(freshDayStats(), parsed.dayStats || {});
    save.totals = Object.assign(defaultSave().totals, parsed.totals || {});
    save.baitStock = Object.assign(defaultSave().baitStock, parsed.baitStock || {});
    return save;
  } catch {
    return defaultSave();
  }
}

export function storeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ }
}

export function locationOf(save) {
  return LOCATIONS.find((l) => l.id === save.location) || LOCATIONS[0];
}
export function rodOf(save) {
  return RODS.find((r) => r.id === save.rod) || RODS[0];
}
export function baitOf(save) {
  return BAITS.find((b) => b.id === save.bait) || BAITS[0];
}
export function lureOf(save) {
  return LURES.find((l) => l.id === save.lure) || null;
}

// Hour-of-day feeding factor: 1 inside the species' window, tapering out.
export function hourFactor(species, hour) {
  const [a, b] = species.hours;
  const inside = a <= b ? (hour >= a && hour <= b) : (hour >= a || hour <= b);
  if (inside) return 1.6;
  const dist = Math.min(
    Math.abs(hour - a), Math.abs(hour - b),
    Math.abs(hour - a - 24), Math.abs(hour - b + 24));
  return Math.max(0.22, 1.1 - dist * 0.22);
}

// Weighted species pick for a bite at this spot. Depth (0 shallow..1 deep,
// from cast distance) and bait/lure/weather rarity bonuses tilt the table.
export function pickSpecies(save, loc, hour, weather, depth, rng = Math.random) {
  const bait = baitOf(save);
  const lure = lureOf(save);
  const rareBonus = bait.rare + (lure ? lure.rare : 0) + weather.rare;
  const weights = loc.species.map((s) => {
    const base = [100, 46, 17, 6.5, 1.6][s.rarity];
    const depthFit = 0.55 + depth * (0.35 + s.rarity * 0.38);
    const rareTilt = s.rarity >= 2 ? 1 + rareBonus * (s.rarity - 1) * 2.4 : 1;
    return base * hourFactor(s, hour) * depthFit * rareTilt;
  });
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < loc.species.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return loc.species[i];
  }
  return loc.species[0];
}

export function rollWeight(species, rng = Math.random) {
  const [lo, hi] = species.kg;
  // Skew toward the small end; a trophy is a story, not a routine.
  const t = Math.pow(rng(), 1.7);
  return Math.round((lo + (hi - lo) * t) * 100) / 100;
}

export function fishValue(species, kg) {
  return Math.max(2, Math.round(kg * species.value * RARITY[species.rarity].mult * 0.62));
}

export function xpForCatch(species, kg) {
  return Math.round(6 + species.rarity * 9 + kg * 2.2);
}

// Seconds until a bite, given everything that makes fish curious.
export function biteDelay(save, loc, weather, depth, rng = Math.random) {
  const bait = baitOf(save);
  const lure = lureOf(save);
  const curiosity = loc.biteBase * bait.bite * (lure ? lure.bite : 1) * weather.bite * (0.8 + depth * 0.5);
  const mean = 1 / Math.max(0.02, curiosity);
  return Math.max(1.1, Math.min(16, mean * (0.45 + rng() * 1.15)));
}

// The reel-in fight. Distance 1 (far) -> 0 (landed). Holding reel pulls the
// fish in and raises tension; the fish surges in patterns, and reeling
// through a surge spikes tension toward a snap. Letting go bleeds tension
// but the fish takes line back. Stamina drains while it fights you.
export class Fight {
  constructor(species, kg, rod) {
    this.species = species;
    this.kg = kg;
    this.rod = rod;
    const sizeFactor = 0.55 + Math.min(1.6, kg / Math.max(0.4, species.kg[1])) * 0.75;
    this.strength = species.fight.str * sizeFactor;
    this.stamina = species.fight.stam * (0.8 + sizeFactor * 0.5);
    this.maxStamina = this.stamina;
    this.temper = species.fight.temper;
    this.distance = 1;
    this.tension = 0.18;
    this.state = "cruise";      // cruise | surge | tired
    this.stateTime = 1.2 + Math.random() * 1.6;
    this.time = 0;
    this.surgeCount = 0;
  }

  // Returns "fighting" | "landed" | "snapped" | "escaped".
  step(dt, reeling) {
    this.time += dt;
    this.stateTime -= dt;
    if (this.stateTime <= 0) this.nextState();

    const tired = this.stamina <= 0;
    if (tired) this.state = "tired";
    const pull = this.state === "surge" ? this.strength * 1.55
      : this.state === "tired" ? this.strength * 0.32
      : this.strength * 0.78;

    if (reeling) {
      const gain = (0.132 * this.rod.reel) / (0.5 + pull * 0.42);
      this.distance -= gain * dt * (this.state === "tired" ? 1.7 : 1);
      const strain = (pull * 0.3 + 0.09) / this.rod.tension;
      this.tension += strain * dt * (this.state === "surge" ? 1.85 : 1);
      this.stamina -= dt * (0.2 + pull * 0.13);
    } else {
      this.tension -= dt * 0.55;
      this.distance += dt * 0.016 * pull * (this.state === "surge" ? 1.7 : 1);
      this.stamina -= dt * 0.035;
    }
    this.tension = Math.max(0.02, this.tension);
    this.distance = Math.min(1.18, this.distance);

    if (this.tension >= 1) return "snapped";
    if (this.distance >= 1.18) return "escaped";
    if (this.distance <= 0) return "landed";
    if (this.time > 75) return "escaped";
    return "fighting";
  }

  nextState() {
    if (this.stamina <= 0) {
      this.state = "tired";
      this.stateTime = 3;
      return;
    }
    if (this.state === "surge") {
      this.state = "cruise";
      this.stateTime = 1.1 + Math.random() * 1.8;
    } else if (Math.random() < 0.34 + this.temper * 0.42) {
      this.state = "surge";
      this.surgeCount++;
      this.stateTime = 0.85 + Math.random() * 1.15;
    } else {
      this.state = "cruise";
      this.stateTime = 0.9 + Math.random() * 1.5;
    }
  }

  get staminaFrac() {
    return Math.max(0, this.stamina / this.maxStamina);
  }
}

// Record a landed fish: creel, journal, streaks, quests, XP. Returns a
// summary the UI turns into the catch card and toasts.
export function recordCatch(save, species, kg, perfect) {
  const value = fishValue(species, kg);
  save.creel.push({ speciesId: species.id, kg, value, rarity: species.rarity });
  const entry = save.journal[species.id] || { count: 0, bestKg: 0 };
  const isNewSpecies = entry.count === 0;
  const isRecord = kg > entry.bestKg && entry.count > 0;
  entry.count++;
  entry.bestKg = Math.max(entry.bestKg, kg);
  save.journal[species.id] = entry;

  save.totals.caught++;
  save.totals.bestKg = Math.max(save.totals.bestKg, kg);
  const ds = save.dayStats;
  ds.caught++;
  if (species.rarity >= 2) ds.rare++;
  if (!ds.species.includes(species.id)) ds.species.push(species.id);
  ds.biggest = Math.max(ds.biggest, kg);
  ds.streak++;
  ds.bestStreak = Math.max(ds.bestStreak, ds.streak);
  if (perfect) ds.perfect++;

  const xp = xpForCatch(species, kg) + (isNewSpecies ? 14 : 0);
  const levels = gainXp(save, xp);
  const questsDone = checkQuests(save);
  return { value, xp, isNewSpecies, isRecord, levels, questsDone };
}

export function recordLoss(save, kind) {
  save.dayStats.streak = 0;
  if (kind === "snapped") save.totals.snapped++;
  else save.totals.escaped++;
}

export function gainXp(save, xp) {
  save.xp += xp;
  let levels = 0;
  while (save.xp >= XP_FOR_LEVEL(save.level)) {
    save.xp -= XP_FOR_LEVEL(save.level);
    save.level++;
    levels++;
  }
  return levels;
}

export function unlockedLocations(save) {
  return LOCATIONS.filter((l) => save.level >= l.unlockLevel);
}

// Three daily goals, drawn deterministically from the day number so a
// reload keeps the same board.
export function drawQuests(day) {
  let s = (day * 2654435761) >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pool = [...QUEST_POOL];
  const picked = [];
  while (picked.length < 3 && pool.length) {
    picked.push(pool.splice(Math.floor(next() * pool.length), 1)[0]);
  }
  return picked.map((q) => q.id);
}

export function questProgress(save, quest) {
  const ds = save.dayStats;
  switch (quest.metric) {
    case "caught": return ds.caught;
    case "rare": return ds.rare;
    case "species": return ds.species.length;
    case "earned": return ds.earned;
    case "biggest": return ds.biggest;
    case "streak": return ds.bestStreak;
    case "perfect": return ds.perfect;
    default: return 0;
  }
}

export function checkQuests(save) {
  const done = [];
  for (const id of save.quests) {
    if (save.questDone.includes(id)) continue;
    const quest = QUEST_POOL.find((q) => q.id === id);
    if (quest && questProgress(save, quest) >= quest.target) {
      save.questDone.push(id);
      save.coins += quest.reward;
      done.push(quest);
    }
  }
  return done;
}

// Sell the whole creel. A streak bonus rewards a good run of catches.
export function sellCreel(save) {
  if (!save.creel.length) return { coins: 0, count: 0, bonus: 0 };
  const base = save.creel.reduce((sum, f) => sum + f.value, 0);
  const bonus = Math.round(base * Math.min(0.3, save.dayStats.bestStreak * 0.03));
  const total = base + bonus;
  const count = save.creel.length;
  save.creel = [];
  save.coins += total;
  save.totals.earned += total;
  save.dayStats.earned += total;
  checkQuests(save);
  return { coins: total, count, bonus };
}

export function buyRod(save, rodId) {
  const rod = RODS.find((r) => r.id === rodId);
  if (!rod || save.ownedRods.includes(rodId)) return false;
  if (save.coins < rod.price) return false;
  save.coins -= rod.price;
  save.ownedRods.push(rodId);
  save.rod = rodId;
  return true;
}

export function buyLure(save, lureId) {
  const lure = LURES.find((l) => l.id === lureId);
  if (!lure || save.ownedLures.includes(lureId)) return false;
  if (save.coins < lure.price) return false;
  save.coins -= lure.price;
  save.ownedLures.push(lureId);
  save.lure = lureId;
  return true;
}

export function buyBait(save, baitId, qty = 10) {
  const bait = BAITS.find((b) => b.id === baitId);
  if (!bait) return false;
  const cost = bait.price * qty;
  if (save.coins < cost) return false;
  save.coins -= cost;
  save.baitStock[baitId] = (save.baitStock[baitId] || 0) + qty;
  save.bait = baitId;
  return true;
}

// Consume one bait for a cast; falls back to crumb, then to bare hook.
export function spendBait(save) {
  if ((save.baitStock[save.bait] || 0) > 0) {
    save.baitStock[save.bait]--;
    return save.bait;
  }
  if ((save.baitStock.crumb || 0) > 0) {
    save.baitStock.crumb--;
    save.bait = "crumb";
    return "crumb";
  }
  return null;
}

export function travelTo(save, locationId) {
  const loc = LOCATIONS.find((l) => l.id === locationId);
  if (!loc || save.level < loc.unlockLevel) return false;
  if (save.location === locationId) return true;
  if (save.coins < loc.travelFee) return false;
  save.coins -= loc.travelFee;
  save.location = locationId;
  return true;
}

// A new in-game day: fresh goals, fresh streaks, a small dawn stipend so a
// broke angler can always buy crumb and keep fishing.
export function startDay(save) {
  save.dayStats = freshDayStats();
  save.quests = drawQuests(save.day);
  save.questDone = [];
  if (save.coins < 30) save.coins = 30;
  if ((save.baitStock.crumb || 0) < 6) save.baitStock.crumb = 6;
}

export function weatherFor(day, hour) {
  const slot = Math.floor(hour / 4);
  let s = ((day * 97 + slot * 389) * 2654435761) >>> 0;
  s = (s * 1664525 + 1013904223) >>> 0;
  const roll = (s / 4294967296);
  if (roll < 0.48) return WEATHERS[0];
  if (roll < 0.72) return WEATHERS[1];
  if (roll < 0.89) return WEATHERS[2];
  return WEATHERS[3];
}

export function phaseLabel(hour) {
  if (hour < 5) return "Night";
  if (hour < 7.5) return "Dawn";
  if (hour < 11.5) return "Morning";
  if (hour < 15) return "Midday";
  if (hour < 18) return "Afternoon";
  if (hour < 20.5) return "Dusk";
  return "Night";
}

export function formatClock(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
