// Tideledger — main loop and input. Owns the moment-to-moment state
// machine (aim -> charge -> cast -> wait -> bite -> fight -> catch),
// paints the scene through art.js, and delegates money/records to
// engine.js and panels to ui.js.

import { LOCATIONS, RARITY } from "./data.js";
import {
  loadSave, storeSave, locationOf, rodOf, biteDelay, pickSpecies,
  rollWeight, Fight, recordCatch, recordLoss, sellCreel, buyRod, buyLure,
  buyBait, spendBait, travelTo, startDay, weatherFor, drawQuests,
} from "./engine.js";
import { W, H, HORIZON, ANGLER, drawScene, drawAngler, drawFish, drawBobber, drawRipple } from "./art.js";
import { sfx, setMuted } from "./audio.js";
import { refreshHud, toast, showCatchCard, hideCatchCard, openPanel, closePanel, panelKind } from "./ui.js";

const canvas = document.getElementById("game");
const g = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");
const AUTO = params.get("auto") === "1";
const SPEED = Math.min(24, Math.max(1, Number(params.get("speed")) || 1));

const save = loadSave();
if (!save.quests.length) save.quests = drawQuests(save.day);
setMuted(save.muted);

const game = {
  state: "idle",           // idle|charging|casting|waiting|bite|reeling|caught|lost
  time: 0,
  hour: 7.1,
  weather: weatherFor(save.day, 7.1),
  aim: { x: 820, y: 612 },
  power: 0,
  powerDir: 1,
  castFrom: null,
  castTo: null,
  castT: 0,
  bobber: null,
  depth: 0.5,
  biteIn: 0,
  nibbleIn: 0,
  biteWindow: 0,
  biteAge: 0,
  species: null,
  kg: 0,
  fight: null,
  fishPos: null,
  perfect: false,
  stateTime: 0,
  rodAngle: -0.62,
  bend: 0.08,
  holding: false,
  shadows: [],
  ripples: [],
  particles: [],
  floaters: [],
  message: "",
  messageTime: 0,
  reelTickIn: 0,
  strainIn: 0,
  hudIn: 0,
};

for (let i = 0; i < 8; i++) {
  game.shadows.push({
    x: 430 + Math.random() * 780,
    y: 500 + Math.random() * 250,
    dir: Math.random() < 0.5 ? -1 : 1,
    speed: 14 + Math.random() * 26,
    size: 17 + Math.random() * 26,
    phase: Math.random() * 9,
    alpha: 0.16 + Math.random() * 0.2,
    turnIn: 3 + Math.random() * 6,
  });
}

function loc() { return locationOf(save); }
function persist() { storeSave(save); }
function hud() { refreshHud(save, game.hour, game.weather); }

function say(message, seconds = 2.6) {
  game.message = message;
  game.messageTime = seconds;
}

function splash(x, y, count = 22, color = "#dff3ff") {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
    const v = 90 + Math.random() * 210;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.55 + Math.random() * 0.5, age: 0, r: 1.6 + Math.random() * 2.6, color,
    });
  }
  game.ripples.push({ x, y: y + 3, age: 0, strength: 1 + count / 30 });
}

function sparkle(x, y, color) {
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 130;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.8 + Math.random() * 0.6, age: 0, r: 1.8 + Math.random() * 2.4, color,
    });
  }
}

function floater(x, y, text, color = "#ffd166") {
  game.floaters.push({ x, y, text, color, age: 0 });
}

// ---------- actions ----------

function startCharge() {
  if (game.state !== "idle") return;
  game.state = "charging";
  game.power = 0;
  game.powerDir = 1;
  hideCatchCard();
}

function releaseCast() {
  if (game.state !== "charging") return;
  const rod = rodOf(save);
  const required = aimDepth();
  const error = (game.power - required) * 1.15;
  const reach = Math.max(0.04, Math.min(1.06, required + error)) * rod.cast;
  const landX = Math.max(400, Math.min(1215, 415 + reach * 790));
  const landY = 492 + Math.min(1, reach) * 218 + (Math.random() - 0.5) * 14;
  const baitUsed = spendBait(save);
  save.totals.casts++;
  game.castFrom = { x: ANGLER.x + 190, y: ANGLER.y - 235 };
  game.castTo = { x: landX, y: landY };
  game.castT = 0;
  game.depth = Math.max(0, Math.min(1, (landX - 415) / 790));
  game.state = "casting";
  sfx.cast();
  if (!baitUsed) say("No bait left — bare hook. Buy more in the shop (B).", 3.2);
  persist();
  hud();
}

function aimDepth() {
  return Math.max(0.05, Math.min(1, (game.aim.x - 415) / 790));
}

function landCast() {
  game.bobber = { ...game.castTo };
  game.state = "waiting";
  game.biteIn = biteDelay(save, loc(), game.weather, game.depth);
  game.nibbleIn = 1.2 + Math.random() * 2.4;
  splash(game.bobber.x, game.bobber.y, 16);
  sfx.splash();
  say(depthLabel(), 2.2);
}

function depthLabel() {
  if (game.depth < 0.3) return "Shallows — small, eager fish.";
  if (game.depth < 0.65) return "Mid-water. Something is circling…";
  if (game.depth < 0.88) return "Deep cast. The big shadows live out here.";
  return "The far deep. Hold your nerve.";
}

function beginBite() {
  game.state = "bite";
  game.biteAge = 0;
  game.biteWindow = 0.9;
  game.species = pickSpecies(save, loc(), game.hour, game.weather, game.depth);
  game.kg = rollWeight(game.species);
  splash(game.bobber.x, game.bobber.y, 26);
  sfx.bite();
}

function hookFish() {
  game.perfect = game.biteAge <= 0.34;
  game.fight = new Fight(game.species, game.kg, rodOf(save));
  game.fishPos = { ...game.bobber };
  game.state = "reeling";
  game.stateTime = 0;
  sfx.hook();
  splash(game.bobber.x, game.bobber.y, 34);
  if (game.perfect) floater(game.bobber.x, game.bobber.y - 56, "PERFECT HOOK", "#8fd8a8");
  say(game.perfect ? "Perfect hook! Reel it in — ease off when it surges." : "Hooked! Hold to reel, ease off on the surge.", 3);
}

function missBite() {
  game.state = "waiting";
  game.biteIn = biteDelay(save, loc(), game.weather, game.depth) * 0.75;
  game.nibbleIn = 1 + Math.random() * 2;
  say("Too slow — it spat the hook and sulked off.", 2.4);
  sfx.escape();
}

function landFish() {
  const species = game.species;
  const kg = game.kg;
  const result = recordCatch(save, species, kg, game.perfect);
  result.perfect = game.perfect;
  game.state = "caught";
  game.stateTime = 0;
  sfx.catchJingle(species.rarity);
  sparkle(game.fishPos.x, game.fishPos.y - 30, RARITY[species.rarity].color);
  showCatchCard(species, kg, result);
  if (result.levels > 0) {
    sfx.levelUp();
    const unlocked = LOCATIONS.filter((l) => l.unlockLevel === save.level);
    toast(`Level ${save.level}!${unlocked.length ? ` ${unlocked[0].name} is now open.` : ""}`, "good");
  }
  for (const quest of result.questsDone) {
    sfx.quest();
    toast(`Goal complete: ${quest.label} (+${quest.reward} coins)`, "good");
  }
  persist();
  hud();
}

function loseFish(kind) {
  recordLoss(save, kind);
  game.state = "lost";
  game.stateTime = 0;
  if (kind === "snapped") {
    sfx.snap();
    toast("The line snapped! Ease off the reel when it surges.", "bad");
    say("SNAP. The tension bar was screaming for a reason.", 3);
  } else {
    sfx.escape();
    toast("It took too much line and escaped.", "bad");
    say("Gone. Reel steadier, rest it less.", 3);
  }
  persist();
  hud();
}

function pressAction() {
  if (panelKind()) return;
  if (game.state === "idle") startCharge();
  else if (game.state === "bite") hookFish();
  else if (game.state === "waiting") {
    // Striking at a nibble spooks the fish a little.
    game.biteIn += 1.6;
    say("That was just a nibble. Wait for the plunge…", 1.8);
    sfx.nibble();
  }
}

function releaseAction() {
  if (game.state === "charging") releaseCast();
}

// ---------- update ----------

function update(dt) {
  game.time += dt;
  game.messageTime = Math.max(0, game.messageTime - dt);

  if (!SHOT) {
    game.hour += dt / 30; // one game hour per 30 seconds
    if (game.hour >= 24) {
      game.hour -= 24;
      save.day++;
      startDay(save);
      toast(`Day ${save.day} dawns — fresh goals on the board.`, "good");
      persist();
      hud();
    }
    const weather = weatherFor(save.day, game.hour);
    if (weather.id !== game.weather.id) {
      game.weather = weather;
      toast(`Weather turns: ${weather.label}. ${weather.blurb}`);
      hud();
    }
  }

  game.hudIn -= dt;
  if (game.hudIn <= 0) { game.hudIn = 0.5; hud(); }

  updateShadows(dt);
  for (const r of game.ripples) r.age += dt;
  game.ripples = game.ripples.filter((r) => r.age < 1.6);
  for (const p of game.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
  }
  game.particles = game.particles.filter((p) => p.age < p.life);
  for (const f of game.floaters) { f.age += dt; f.y -= dt * 34; }
  game.floaters = game.floaters.filter((f) => f.age < 1.7);

  const targetBend = game.state === "reeling" && game.fight
    ? 0.25 + game.fight.tension * 0.75
    : game.state === "charging" ? 0.3 + game.power * 0.4 : 0.08;
  game.bend += (targetBend - game.bend) * Math.min(1, dt * 7);
  const targetAngle = game.state === "charging" ? -0.95
    : game.state === "reeling" ? -0.78
    : game.state === "waiting" || game.state === "bite" ? -0.52 : -0.62;
  game.rodAngle += (targetAngle - game.rodAngle) * Math.min(1, dt * 6);

  switch (game.state) {
    case "charging": {
      game.power += game.powerDir * dt * 1.15;
      if (game.power >= 1) { game.power = 1; game.powerDir = -1; }
      if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
      break;
    }
    case "casting": {
      game.castT += dt * 1.7;
      if (game.castT >= 1) landCast();
      break;
    }
    case "waiting": {
      game.biteIn -= dt;
      game.nibbleIn -= dt;
      if (game.nibbleIn <= 0 && game.biteIn > 0.7) {
        game.nibbleIn = 1.4 + Math.random() * 3;
        game.ripples.push({ x: game.bobber.x, y: game.bobber.y + 3, age: 0, strength: 0.55 });
        sfx.nibble();
      }
      if (game.biteIn <= 0) beginBite();
      break;
    }
    case "bite": {
      game.biteAge += dt;
      if (Math.random() < dt * 9) splash(game.bobber.x, game.bobber.y, 5);
      if (game.biteAge > game.biteWindow) missBite();
      break;
    }
    case "reeling": {
      const fight = game.fight;
      const result = fight.step(dt, game.holding);
      const home = { x: 372, y: 648 };
      const far = game.bobber;
      const t = Math.max(0, Math.min(1, fight.distance));
      const wobble = Math.sin(game.time * (fight.state === "surge" ? 11 : 5)) * (fight.state === "surge" ? 17 : 7);
      game.fishPos = {
        x: home.x + (far.x - home.x) * t + wobble,
        y: home.y + (far.y - home.y) * t + Math.sin(game.time * 3.4) * 6,
      };
      if (Math.random() < dt * (fight.state === "surge" ? 16 : 6)) {
        splash(game.fishPos.x, game.fishPos.y, fight.state === "surge" ? 9 : 4);
      }
      if (game.holding) {
        game.reelTickIn -= dt;
        if (game.reelTickIn <= 0) { game.reelTickIn = 0.09; sfx.reelTick(); }
      }
      if (fight.tension > 0.78) {
        game.strainIn -= dt;
        if (game.strainIn <= 0) { game.strainIn = 0.34; sfx.strain(); }
      }
      if (result === "landed") landFish();
      else if (result === "snapped" || result === "escaped") loseFish(result);
      break;
    }
    case "caught": {
      game.stateTime += dt;
      const t = Math.min(1, game.stateTime / 0.85);
      const from = game.fishPos;
      const to = { x: ANGLER.x + 86, y: ANGLER.y - 128 };
      game.fishPos = {
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 130,
      };
      if (game.stateTime > 2.5) { game.state = "idle"; game.fight = null; }
      break;
    }
    case "lost": {
      game.stateTime += dt;
      if (game.stateTime > 1.4) { game.state = "idle"; game.fight = null; }
      break;
    }
    default:
      break;
  }

  if (AUTO) autopilot(dt);
}

// The auto-player: plays the real loop through the same actions a person
// uses, so a headless run verifies casting, hooking, fighting and selling.
const autoStats = { casts: 0, hooks: 0, landed: 0, lost: 0, sold: 0, lastPower: 0 };
function autopilot() {
  if (panelKind()) closePanel();
  switch (game.state) {
    case "idle": {
      if (save.creel.length >= 6) {
        const sale = sellCreel(save);
        autoStats.sold += sale.coins;
        persist(); hud();
      }
      game.aim.x = 560 + Math.random() * 600;
      game.aim.y = 560 + Math.random() * 140;
      game.holding = true;
      pressAction();
      autoStats.casts++;
      autoStats.chargeStart = game.time;
      autoStats.lastPower = 0;
      break;
    }
    case "charging": {
      const crossed = game.powerDir > 0 && autoStats.lastPower < aimDepth() && game.power >= aimDepth();
      const waited = game.time - (autoStats.chargeStart || 0) > 2.4;
      if (crossed || waited || Math.abs(game.power - aimDepth()) < 0.06) {
        game.holding = false;
        releaseAction();
      }
      autoStats.lastPower = game.power;
      break;
    }
    case "bite":
      if (game.biteAge > 0.12) { autoStats.hooks++; pressAction(); }
      break;
    case "reeling": {
      const fight = game.fight;
      const danger = fight.tension > 0.7 || (fight.state === "surge" && fight.tension > 0.5);
      game.holding = !danger;
      break;
    }
    case "caught":
      if (game.stateTime < 0.1) autoStats.landed++;
      break;
    case "lost":
      if (game.stateTime < 0.1) autoStats.lost++;
      break;
    default:
      break;
  }
  const el = document.getElementById("sim-stats");
  if (el) {
    el.textContent = JSON.stringify({
      ...autoStats,
      caught: save.totals.caught,
      coins: save.coins,
      level: save.level,
      species: Object.keys(save.journal).length,
      state: game.state,
      day: save.day,
    });
  }
}

function updateShadows(dt) {
  for (const s of game.shadows) {
    s.turnIn -= dt;
    if (s.turnIn <= 0) {
      s.turnIn = 3 + Math.random() * 6;
      if (Math.random() < 0.6) s.dir *= -1;
    }
    let vx = s.dir * s.speed;
    let vy = Math.sin(game.time * 0.8 + s.phase) * 7;
    // One curious shadow drifts toward the bobber as the bite nears.
    if ((game.state === "waiting" || game.state === "bite") && game.bobber && s === game.shadows[0]) {
      const dx = game.bobber.x - s.x;
      const dy = game.bobber.y + 26 - s.y;
      vx = dx * 0.55;
      vy = dy * 0.55;
      s.dir = dx >= 0 ? 1 : -1;
      s.alpha = 0.34;
    }
    s.x += vx * dt;
    s.y += vy * dt;
    if (s.x < 390) { s.x = 390; s.dir = 1; }
    if (s.x > 1245) { s.x = 1245; s.dir = -1; }
    s.y = Math.max(478, Math.min(768, s.y));
  }
}

// ---------- drawing ----------

function draw() {
  const location = loc();
  drawScene(g, location, game.hour, game.weather, game.time, game.shadows);

  for (const r of game.ripples) drawRipple(g, r.x, r.y, r.age, r.strength);

  if (game.state === "idle" || game.state === "charging") drawAim();

  const tip = drawAngler(g, game.time, game.rodAngle, game.bend,
    game.state === "reeling" && game.holding);

  drawLineAndBobber(tip);

  if ((game.state === "reeling" || game.state === "caught") && game.species && game.fishPos) {
    const size = 34 + Math.min(66, game.kg * 7);
    const leap = game.state === "reeling" && game.fight && game.fight.state === "surge"
      ? Math.abs(Math.sin(game.time * 7)) * 26 : 0;
    drawFish(g, game.fishPos.x, game.fishPos.y - 12 - leap, size, game.species.look,
      game.state === "caught" ? 1 : -1, game.time,
      { flop: game.state === "caught", angle: game.state === "reeling" ? Math.sin(game.time * 6) * 0.14 : -0.2 });
  }

  for (const p of game.particles) {
    g.globalAlpha = Math.max(0, 1 - p.age / p.life);
    g.fillStyle = p.color;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;

  for (const f of game.floaters) {
    g.globalAlpha = Math.max(0, 1 - f.age / 1.7);
    g.font = "800 21px 'Avenir Next', system-ui, sans-serif";
    g.textAlign = "center";
    g.lineWidth = 4;
    g.strokeStyle = "rgba(6,26,38,0.8)";
    g.strokeText(f.text, f.x, f.y);
    g.fillStyle = f.color;
    g.fillText(f.text, f.x, f.y);
  }
  g.globalAlpha = 1;

  if (game.state === "charging") drawPowerBar();
  if (game.state === "bite") drawBiteRing();
  if (game.state === "reeling" && game.fight) drawFightHud();
  drawPrompt();
}

function drawAim() {
  const { x, y } = game.aim;
  g.save();
  g.strokeStyle = "rgba(255,209,102,0.9)";
  g.lineWidth = 2.4;
  g.setLineDash([7, 7]);
  g.beginPath();
  g.ellipse(x, y, 42 + Math.sin(game.time * 3) * 4, 15, 0, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  g.moveTo(x - 12, y); g.lineTo(x + 12, y);
  g.moveTo(x, y - 7); g.lineTo(x, y + 7);
  g.stroke();
  g.font = "700 13px 'Avenir Next', system-ui, sans-serif";
  g.textAlign = "center";
  g.fillStyle = "rgba(255,240,200,0.95)";
  const depth = aimDepth();
  g.fillText(depth < 0.3 ? "shallows" : depth < 0.65 ? "mid-water" : depth < 0.88 ? "deep" : "far deep", x, y + 34);
  g.restore();
}

function castPoint() {
  const t = Math.min(1, game.castT);
  const from = game.castFrom;
  const to = game.castTo;
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * (150 + game.depth * 90),
  };
}

function drawLineAndBobber(tip) {
  g.save();
  g.strokeStyle = "rgba(240,248,255,0.85)";
  g.lineWidth = 1.7;
  if (game.state === "casting") {
    const p = castPoint();
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    g.quadraticCurveTo((tip.x + p.x) / 2, Math.min(tip.y, p.y) - 46, p.x, p.y);
    g.stroke();
    drawBobber(g, p.x, p.y, game.time, false);
  } else if ((game.state === "waiting" || game.state === "bite") && game.bobber) {
    const dunked = game.state === "bite";
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    g.quadraticCurveTo((tip.x + game.bobber.x) / 2, Math.min(tip.y, game.bobber.y) - 26,
      game.bobber.x, game.bobber.y - 12);
    g.stroke();
    drawBobber(g, game.bobber.x, game.bobber.y, game.time, dunked);
  } else if (game.state === "reeling" && game.fishPos) {
    const tension = game.fight ? game.fight.tension : 0.3;
    g.strokeStyle = tension > 0.78 ? "rgba(255,120,100,0.95)" : "rgba(240,248,255,0.9)";
    g.lineWidth = 1.4 + tension * 1.6;
    const sag = (1 - tension) * 42;
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    g.quadraticCurveTo((tip.x + game.fishPos.x) / 2, (tip.y + game.fishPos.y) / 2 + sag,
      game.fishPos.x + 30, game.fishPos.y - 16);
    g.stroke();
  } else if (game.state === "idle" || game.state === "charging") {
    const lureX = tip.x + 6;
    const lureY = tip.y + 44 + Math.sin(game.time * 2.2) * 4;
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    g.lineTo(lureX, lureY);
    g.stroke();
    drawBobber(g, lureX, lureY + 6, game.time, false);
  }
  g.restore();
}

function pill(x, y, w, h, radius = 14) {
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
}

function drawPowerBar() {
  const w = 430, h = 30;
  const x = W / 2 - w / 2, y = H - 176;
  g.save();
  g.fillStyle = "rgba(7,26,38,0.86)";
  pill(x - 16, y - 38, w + 32, h + 58, 16);
  g.fill();
  g.strokeStyle = "rgba(168,216,208,0.4)";
  g.stroke();
  g.font = "800 14px 'Avenir Next', system-ui, sans-serif";
  g.textAlign = "center";
  g.fillStyle = "#eef6f4";
  g.fillText("CAST POWER — release on the gold mark to hit your aim", W / 2, y - 14);
  const grad = g.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#57c98a");
  grad.addColorStop(0.62, "#ffd166");
  grad.addColorStop(1, "#e86a5e");
  g.fillStyle = "rgba(255,255,255,0.14)";
  pill(x, y, w, h, 9); g.fill();
  g.fillStyle = grad;
  pill(x, y, Math.max(10, w * game.power), h, 9); g.fill();
  const markX = x + w * aimDepth();
  g.fillStyle = "#fff3c4";
  g.fillRect(markX - 2.5, y - 7, 5, h + 14);
  g.beginPath();
  g.moveTo(markX - 9, y - 16); g.lineTo(markX + 9, y - 16); g.lineTo(markX, y - 7);
  g.closePath(); g.fill();
  g.restore();
}

function drawBiteRing() {
  const { x, y } = game.bobber;
  const frac = 1 - game.biteAge / game.biteWindow;
  g.save();
  g.strokeStyle = frac > 0.55 ? "#8fd8a8" : "#ffb84d";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(x, y - 34, 34, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  g.stroke();
  g.font = "900 34px 'Avenir Next', system-ui, sans-serif";
  g.textAlign = "center";
  g.lineWidth = 6;
  g.strokeStyle = "rgba(6,26,38,0.85)";
  const label = "BITE!";
  g.strokeText(label, x, y - 88);
  g.fillStyle = "#ffd166";
  g.fillText(label, x, y - 88);
  g.font = "700 15px 'Avenir Next', system-ui, sans-serif";
  g.fillStyle = "#ffffff";
  g.strokeText("click / Space NOW", x, y - 62);
  g.fillText("click / Space NOW", x, y - 62);
  g.restore();
}

function drawFightHud() {
  const fight = game.fight;
  const w = 520, x = W / 2 - w / 2, y = 96;
  g.save();
  g.fillStyle = "rgba(7,26,38,0.86)";
  pill(x - 20, y - 16, w + 40, 118, 18);
  g.fill();
  g.strokeStyle = fight.state === "surge" ? "rgba(232,106,94,0.9)" : "rgba(168,216,208,0.4)";
  g.lineWidth = fight.state === "surge" ? 2.6 : 1.4;
  g.stroke();

  g.textAlign = "left";
  g.font = "800 17px 'Avenir Next', system-ui, sans-serif";
  g.fillStyle = RARITY[game.species.rarity].color;
  g.fillText(`${game.species.name} · ${game.kg.toFixed(2)} kg`, x, y + 10);
  g.textAlign = "right";
  g.font = "900 16px 'Avenir Next', system-ui, sans-serif";
  g.fillStyle = fight.state === "surge" ? "#ff8a7a" : fight.state === "tired" ? "#8fd8a8" : "#bfe0d8";
  g.fillText(fight.state === "surge" ? "SURGING — EASE OFF!" : fight.state === "tired" ? "TIRED — REEL IT IN!" : "cruising", x + w, y + 10);

  // Tension bar with danger zone.
  bar(x, y + 24, w, 17, fight.tension, "LINE TENSION",
    fight.tension > 0.78 ? "#e86a5e" : fight.tension > 0.55 ? "#ffb84d" : "#57c98a");
  g.fillStyle = "rgba(232,106,94,0.35)";
  g.fillRect(x + w * 0.82, y + 24, w * 0.18, 17);
  // Distance bar.
  bar(x, y + 52, w, 13, 1 - Math.max(0, Math.min(1, fight.distance)), "REELING IN", "#5fb2e8");
  // Stamina bar.
  bar(x, y + 76, w, 11, fight.staminaFrac, "FISH STAMINA", "#c792ea");
  g.restore();
}

function bar(x, y, w, h, frac, label, color) {
  g.fillStyle = "rgba(255,255,255,0.14)";
  pill(x, y, w, h, h / 2); g.fill();
  g.fillStyle = color;
  if (frac > 0.01) { pill(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); g.fill(); }
  g.font = "800 10.5px 'Avenir Next', system-ui, sans-serif";
  g.textAlign = "left";
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.fillText(label, x + 9, y + h - 3.5);
}

function drawPrompt() {
  let text = "";
  if (game.messageTime > 0) text = game.message;
  else if (game.state === "idle") text = "Move to aim · hold mouse or Space to charge your cast";
  else if (game.state === "waiting") text = "Watch the bobber… nibbles lie, the plunge tells the truth";
  else if (game.state === "reeling") text = game.holding ? "Reeling… watch the tension" : "Hold to reel — rest it only while it surges";
  if (!text || panelKind()) return;
  g.save();
  g.font = "700 16.5px 'Avenir Next', system-ui, sans-serif";
  const w = g.measureText(text).width + 44;
  const x = W / 2 - w / 2, y = H - 140;
  g.fillStyle = "rgba(7,26,38,0.82)";
  pill(x, y, w, 38, 19);
  g.fill();
  g.strokeStyle = "rgba(168,216,208,0.35)";
  g.stroke();
  g.textAlign = "center";
  g.fillStyle = "#eef6f4";
  g.fillText(text, W / 2, y + 25);
  g.restore();
}

// ---------- input ----------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}

canvas.addEventListener("pointermove", (event) => {
  const p = canvasPoint(event);
  game.aim.x = Math.max(430, Math.min(1205, p.x));
  game.aim.y = Math.max(HORIZON + 42, Math.min(748, p.y));
});
canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  game.holding = true;
  pressAction();
});
window.addEventListener("pointerup", () => {
  if (game.holding) releaseAction();
  game.holding = false;
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === " ") {
    event.preventDefault();
    game.holding = true;
    pressAction();
  } else if (key === "arrowleft" || key === "a") {
    game.aim.x = Math.max(430, game.aim.x - 34);
  } else if (key === "arrowright" || key === "d") {
    game.aim.x = Math.min(1205, game.aim.x + 34);
  } else if (key === "arrowup" || key === "w") {
    game.aim.y = Math.max(HORIZON + 42, game.aim.y - 22);
  } else if (key === "arrowdown" || key === "s") {
    game.aim.y = Math.min(748, game.aim.y + 22);
  } else if (key >= "1" && key <= "4") {
    tryTravel(LOCATIONS[Number(key) - 1].id);
  } else if (key === "b") togglePanel("shop");
  else if (key === "j") togglePanel("journal");
  else if (key === "h") togglePanel("help");
  else if (key === "m") toggleMute();
  else if (key === "escape") closePanel();
});
window.addEventListener("keyup", (event) => {
  if (event.key === " ") {
    releaseAction();
    game.holding = false;
  }
});

function togglePanel(kind) {
  if (panelKind() === kind) closePanel();
  else { openPanel(kind, save); sfx.ui(); }
  hud();
}

function toggleMute() {
  save.muted = !save.muted;
  setMuted(save.muted);
  persist();
  hud();
}

function tryTravel(locationId) {
  if (game.state !== "idle") {
    toast("Finish this cast before travelling.", "bad");
    return;
  }
  const target = LOCATIONS.find((l) => l.id === locationId);
  if (save.location === locationId) return;
  if (travelTo(save, locationId)) {
    game.shadows.forEach((s) => { s.x = 430 + Math.random() * 780; });
    toast(`Welcome to ${target.name}. ${target.tagline}`, "good");
    sfx.splash(true);
    persist();
  } else if (save.level < target.unlockLevel) {
    toast(`${target.name} unlocks at level ${target.unlockLevel}.`, "bad");
    sfx.deny();
  } else {
    toast(`Travel to ${target.name} costs ${target.travelFee} coins.`, "bad");
    sfx.deny();
  }
  hud();
}

document.getElementById("btn-shop").addEventListener("click", () => togglePanel("shop"));
document.getElementById("btn-journal").addEventListener("click", () => togglePanel("journal"));
document.getElementById("btn-help").addEventListener("click", () => togglePanel("help"));
document.getElementById("btn-mute").addEventListener("click", toggleMute);
document.getElementById("panel-close").addEventListener("click", closePanel);
document.getElementById("btn-sell").addEventListener("click", () => doSell());

function doSell() {
  const sale = sellCreel(save);
  if (sale.count) {
    sfx.coin();
    toast(`Sold ${sale.count} fish for ${sale.coins} coins${sale.bonus ? ` (streak bonus +${sale.bonus})` : ""}.`, "good");
    persist();
  }
  hud();
  if (panelKind() === "shop") openPanel("shop", save);
}

document.body.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || button.disabled) return;
  const { action, id } = button.dataset;
  if (action === "travel") tryTravel(id);
  else if (action === "bait") {
    save.bait = id;
    persist(); hud();
  } else if (action === "sell") doSell();
  else if (action === "buy-rod") {
    if (buyRod(save, id)) { sfx.buy(); toast("New rod equipped. Feel that backbone.", "good"); }
    else sfx.deny();
    persist(); hud(); openPanel("shop", save);
  } else if (action === "equip-rod") {
    save.rod = id; sfx.ui(); persist(); hud(); openPanel("shop", save);
  } else if (action === "buy-bait") {
    if (buyBait(save, id, 10)) { sfx.buy(); toast("Bait pouch topped up.", "good"); }
    else sfx.deny();
    persist(); hud(); openPanel("shop", save);
  } else if (action === "buy-lure") {
    if (buyLure(save, id)) { sfx.buy(); toast("Lure tied on. The water just got interesting.", "good"); }
    else sfx.deny();
    persist(); hud(); openPanel("shop", save);
  } else if (action === "equip-lure") {
    save.lure = save.lure === id ? null : id;
    sfx.ui(); persist(); hud(); openPanel("shop", save);
  }
});

// ---------- screenshot staging ----------
// ?shot=1..4 stages four honest gameplay moments (real state, real
// rendering) so the entry screenshots show the game at its best.

function seedShowcase() {
  save.coins = 1240;
  save.level = 7;
  save.xp = 180;
  save.rod = "carbon";
  save.ownedRods = ["twig", "reed", "carbon"];
  save.ownedLures = ["spoon", "minnow"];
  save.lure = "minnow";
  save.bait = "glow";
  save.baitStock = { crumb: 18, worm: 14, glow: 9, royal: 3 };
  save.totals = { caught: 63, earned: 5210, escaped: 7, snapped: 3, bestKg: 11.4, casts: 88 };
  save.journal = {
    "pale-dace": { count: 9, bestKg: 0.42 }, "reed-perch": { count: 7, bestKg: 0.95 },
    "mudcat": { count: 4, bestKg: 2.8 }, "amber-carp": { count: 3, bestKg: 3.9 },
    "glass-eel": { count: 2, bestKg: 1.1 },
    "sprat": { count: 8, bestKg: 0.3 }, "shore-mackerel": { count: 6, bestKg: 1.15 },
    "brine-bass": { count: 5, bestKg: 3.6 }, "lantern-squidfish": { count: 2, bestKg: 1.5 },
    "gale-runner": { count: 1, bestKg: 4.8 },
    "ember-goby": { count: 5, bestKg: 0.34 }, "coral-parrot": { count: 3, bestKg: 1.9 },
    "ash-ray": { count: 1, bestKg: 4.2 },
    "moon-minnow": { count: 4, bestKg: 0.26 }, "frost-trout": { count: 2, bestKg: 2.1 },
  };
  save.creel = [
    { speciesId: "brine-bass", kg: 3.62, value: 168, rarity: 1 },
    { speciesId: "gale-runner", kg: 4.81, value: 612, rarity: 3 },
    { speciesId: "lantern-squidfish", kg: 1.44, value: 198, rarity: 2 },
    { speciesId: "shore-mackerel", kg: 0.92, value: 31, rarity: 0 },
    { speciesId: "amber-carp", kg: 2.7, value: 112, rarity: 1 },
  ];
  save.day = 6;
  save.quests = drawQuests(6);
  save.dayStats = { caught: 7, rare: 2, species: ["brine-bass", "gale-runner", "sprat", "shore-mackerel"], earned: 340, biggest: 4.81, streak: 4, bestStreak: 4, perfect: 1 };
}

function stageShot(which) {
  seedShowcase();
  if (which === "1") {
    // Cover: dusk on the coast, a Gale Runner surging at the end of the line.
    save.location = "brinewood";
    game.hour = 18.6;
    game.weather = weatherFor(save.day, 12);
    game.species = loc().species.find((s) => s.id === "gale-runner");
    game.kg = 5.24;
    game.bobber = { x: 952, y: 596 };
    game.depth = 0.72;
    game.fight = new Fight(game.species, game.kg, rodOf(save));
    game.fight.distance = 0.58;
    game.fight.tension = 0.74;
    game.fight.state = "surge";
    game.fight.stateTime = 30;
    game.fight.stamina = game.fight.maxStamina * 0.46;
    game.fishPos = { x: 726, y: 622 };
    game.state = "reeling";
    game.holding = false;
    say("A Gale Runner! Ease off while it surges…", 60);
  } else if (which === "2") {
    // Morning at the pond, charging a cast at the deep marker.
    save.location = "mistmere";
    game.hour = 7.4;
    game.weather = weatherFor(save.day, 8);
    game.aim = { x: 1010, y: 640 };
    game.state = "charging";
    game.power = 0.71;
    game.powerDir = 1;
  } else if (which === "3") {
    // Midday reef, an epic catch card over the water.
    save.location = "ember";
    game.hour = 12.8;
    game.weather = weatherFor(save.day, 4);
    game.species = loc().species.find((s) => s.id === "phoenix-koi");
    game.kg = 2.86;
    game.state = "caught";
    game.stateTime = 0.55;
    game.fishPos = { x: 468, y: 430 };
    showCatchCard(game.species, game.kg,
      { value: 964, xp: 58, isNewSpecies: true, isRecord: false, perfect: true });
  } else if (which === "4") {
    // Night at Moonfall Lake with the shop open: the day's worth, itemised.
    save.location = "moonfall";
    game.hour = 21.7;
    game.weather = weatherFor(save.day, 20);
    game.aim = { x: 880, y: 618 };
    game.state = "idle";
    openPanel("shop", save);
  }
  hud();
}

// ---------- boot ----------

if (AUTO) {
  const el = document.createElement("div");
  el.id = "sim-stats";
  el.style.display = "none";
  document.body.appendChild(el);
  save.baitStock.crumb = Math.max(save.baitStock.crumb, 400);
}

if (SHOT) stageShot(SHOT);
else {
  hud();
  if (!save.seenHelp) {
    save.seenHelp = true;
    persist();
    say("Welcome to Mistmere Pond. Hold to charge your first cast.", 4.5);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000) * SPEED;
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for headless verification of the real loop.
window.__tideledger = { game, save, autoStats };
