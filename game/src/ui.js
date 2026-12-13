// Tideledger — DOM interface: HUD, quest card, shop, species journal,
// help, catch card and toasts. Buttons carry data-action attributes; the
// main module owns the click handling and the game state.

import { LOCATIONS, RODS, BAITS, LURES, RARITY, QUEST_POOL, XP_FOR_LEVEL, speciesById } from "./data.js";
import { locationOf, rodOf, questProgress, formatClock, phaseLabel } from "./engine.js";
import { drawFish } from "./art.js";

const $ = (id) => document.getElementById(id);

export function refreshHud(save, hour, weather) {
  $("hud-coins").textContent = save.coins.toLocaleString();
  $("hud-level").textContent = `Lv ${save.level}`;
  $("hud-xp").style.width = `${Math.min(100, (save.xp / XP_FOR_LEVEL(save.level)) * 100)}%`;
  $("hud-clock").textContent = formatClock(hour);
  $("hud-weather").textContent = `${phaseLabel(hour)} · ${weather.label}`;
  $("hud-day").textContent = save.day;
  const loc = locationOf(save);
  $("place-line").textContent = `${loc.name} — ${loc.tagline}`;
  $("btn-mute").textContent = save.muted ? "Sound off" : "Sound on";

  const rod = rodOf(save);
  const lure = LURES.find((l) => l.id === save.lure);
  $("rod-line").textContent = lure ? `${rod.name} · ${lure.name}` : rod.name;

  const creelValue = save.creel.reduce((sum, f) => sum + f.value, 0);
  $("creel-summary").textContent = save.creel.length
    ? `Creel ${save.creel.length} · ${creelValue} coins`
    : "Creel empty";
  $("btn-sell").disabled = save.creel.length === 0;

  renderLocationTabs(save);
  renderBaitTabs(save);
  renderQuests(save);
}

function renderLocationTabs(save) {
  const wrap = $("location-tabs");
  wrap.innerHTML = LOCATIONS.map((loc, i) => {
    const locked = save.level < loc.unlockLevel;
    const active = save.location === loc.id;
    const sub = locked
      ? `Unlocks at Lv ${loc.unlockLevel}`
      : active ? "You are here" : loc.travelFee ? `Travel ${loc.travelFee} coins` : "Free travel";
    return `<button type="button" class="loc-tab${active ? " active" : ""}${locked ? " locked" : ""}"
      data-action="travel" data-id="${loc.id}" ${locked ? "disabled" : ""}>
      ${i + 1}. ${loc.name}<small>${sub}</small></button>`;
  }).join("");
}

function renderBaitTabs(save) {
  $("bait-tabs").innerHTML = BAITS.map((bait) => {
    const stock = save.baitStock[bait.id] || 0;
    return `<button type="button" class="bait-chip${save.bait === bait.id ? " active" : ""}"
      data-action="bait" data-id="${bait.id}" title="${bait.blurb}">
      ${bait.name} ×${stock}</button>`;
  }).join("");
}

function renderQuests(save) {
  const rows = save.quests.map((id) => {
    const quest = QUEST_POOL.find((q) => q.id === id);
    if (!quest) return "";
    const progress = Math.min(quest.target, questProgress(save, quest));
    const done = save.questDone.includes(id);
    const shown = quest.metric === "biggest" ? progress.toFixed(1) : Math.floor(progress);
    return `<div class="quest${done ? " done" : ""}">
      <div class="quest-row"><span>${done ? "✓ " : ""}${quest.label}</span>
      <span class="reward">${shown}/${quest.target} · +${quest.reward}</span></div>
      <div class="quest-track"><div class="quest-fill" style="width:${(progress / quest.target) * 100}%"></div></div>
    </div>`;
  }).join("");
  $("quest-card").innerHTML = `<h3>Today's goals — Day ${save.day}</h3>${rows}`;
}

export function toast(message, kind = "") {
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = message;
  $("toasts").appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity 0.4s";
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 420);
  }, 3600);
  while ($("toasts").children.length > 4) $("toasts").firstChild.remove();
}

let catchTimer = null;
export function showCatchCard(species, kg, result) {
  const rarity = RARITY[species.rarity];
  const tags = [];
  if (result.isNewSpecies) tags.push(`<span class="tag green">New species!</span>`);
  if (result.isRecord) tags.push(`<span class="tag">Personal record</span>`);
  if (result.perfect) tags.push(`<span class="tag">Perfect hook</span>`);
  const card = $("catch-card");
  card.innerHTML = `
    <div class="rarity" style="color:${rarity.color}">${rarity.label} catch</div>
    <h2>${species.name}</h2>
    <div class="catch-meta">${kg.toFixed(2)} kg · worth <strong>${result.value} coins</strong> · +${result.xp} XP</div>
    <div class="catch-note">“${species.note}”</div>
    ${tags.length ? `<div class="catch-tags">${tags.join("")}</div>` : ""}`;
  card.classList.remove("hidden");
  clearTimeout(catchTimer);
  catchTimer = setTimeout(() => card.classList.add("hidden"), 4200);
}

export function hideCatchCard() {
  $("catch-card").classList.add("hidden");
}

// ---------- panels ----------

export function openPanel(kind, save) {
  const panel = $("panel");
  panel.classList.remove("hidden");
  if (kind === "shop") {
    $("panel-title").textContent = "Tackle shop & creel";
    $("panel-body").innerHTML = shopHtml(save);
  } else if (kind === "journal") {
    $("panel-title").textContent = "Species journal";
    $("panel-body").innerHTML = journalHtml(save);
    paintJournalFish(save);
  } else {
    $("panel-title").textContent = "How to fish";
    $("panel-body").innerHTML = helpHtml();
  }
  panel.dataset.kind = kind;
}

export function closePanel() {
  $("panel").classList.add("hidden");
  $("panel").dataset.kind = "";
}

export function panelKind() {
  return $("panel").dataset.kind || "";
}

function shopHtml(save) {
  const creelValue = save.creel.reduce((sum, f) => sum + f.value, 0);
  const creelRows = save.creel.length
    ? [...save.creel].sort((a, b) => b.value - a.value).slice(0, 8).map((f) => {
        const found = speciesById(f.speciesId);
        const name = found ? found.species.name : f.speciesId;
        return `<div class="creel-row"><span style="color:${RARITY[f.rarity].color}">${name}</span>
          <span>${f.kg.toFixed(2)} kg</span><span class="val">${f.value} coins</span></div>`;
      }).join("") + (save.creel.length > 8 ? `<div class="creel-row"><span>…and ${save.creel.length - 8} more</span></div>` : "")
    : `<p class="panel-note">Your creel is empty. Land a fish and it lands here; sell the lot for coins, with a bonus for a long catch streak (best today: ${save.dayStats.bestStreak}).</p>`;

  const rodRows = RODS.map((rod) => {
    const owned = save.ownedRods.includes(rod.id);
    const equipped = save.rod === rod.id;
    const action = equipped
      ? `<span class="equipped-label">EQUIPPED</span>`
      : owned
        ? `<button type="button" class="buy-btn" data-action="equip-rod" data-id="${rod.id}">Equip</button>`
        : `<button type="button" class="buy-btn" data-action="buy-rod" data-id="${rod.id}" ${save.coins < rod.price ? "disabled" : ""}>Buy <span class="price">${rod.price}</span></button>`;
    return `<div class="shop-item${equipped ? " equipped" : ""}"><div class="grow">
      <div class="name">${rod.name}</div>
      <div class="blurb">${rod.blurb} Tension ×${rod.tension}, reel ×${rod.reel}.</div></div>${action}</div>`;
  }).join("");

  const baitRows = BAITS.map((bait) => {
    const stock = save.baitStock[bait.id] || 0;
    const cost = bait.price * 10;
    return `<div class="shop-item${save.bait === bait.id ? " equipped" : ""}"><div class="grow">
      <div class="name">${bait.name} <span class="stock">×${stock} in pouch</span></div>
      <div class="blurb">${bait.blurb} Bite rate ×${bait.bite}${bait.rare ? `, rare pull +${Math.round(bait.rare * 100)}%` : ""}.</div></div>
      <button type="button" class="buy-btn" data-action="buy-bait" data-id="${bait.id}" ${save.coins < cost ? "disabled" : ""}>10 for <span class="price">${cost}</span></button></div>`;
  }).join("");

  const lureRows = LURES.map((lure) => {
    const owned = save.ownedLures.includes(lure.id);
    const equipped = save.lure === lure.id;
    const action = equipped
      ? `<span class="equipped-label">TIED ON</span>`
      : owned
        ? `<button type="button" class="buy-btn" data-action="equip-lure" data-id="${lure.id}">Tie on</button>`
        : `<button type="button" class="buy-btn" data-action="buy-lure" data-id="${lure.id}" ${save.coins < lure.price ? "disabled" : ""}>Buy <span class="price">${lure.price}</span></button>`;
    return `<div class="shop-item${equipped ? " equipped" : ""}"><div class="grow">
      <div class="name">${lure.name}</div>
      <div class="blurb">${lure.blurb} Bite rate ×${lure.bite}, rare pull +${Math.round(lure.rare * 100)}%.</div></div>${action}</div>`;
  }).join("");

  return `
    <h3>Creel — ${save.creel.length} fish, ${creelValue} coins</h3>
    ${creelRows}
    <button type="button" class="big-sell" data-action="sell" ${save.creel.length ? "" : "disabled"}>
      Sell the whole creel${creelValue ? ` for about ${creelValue} coins` : ""}</button>
    <h3>Rods</h3>${rodRows}
    <h3>Bait (one per cast)</h3>${baitRows}
    <h3>Lures (permanent)</h3>${lureRows}
    <p class="panel-note">Balance: <strong>${save.coins.toLocaleString()} coins</strong>. Better rods hold more tension and reel faster; better bait and lures bring bites sooner and coax out the rare ones.</p>`;
}

function journalHtml(save) {
  const totalSpecies = LOCATIONS.reduce((n, l) => n + l.species.length, 0);
  const foundCount = Object.keys(save.journal).length;
  let html = `<p class="panel-note">${foundCount} of ${totalSpecies} species recorded · ${save.totals.caught} fish landed all-time · biggest ${save.totals.bestKg.toFixed(2)} kg · ${save.totals.earned.toLocaleString()} coins earned.</p>`;
  for (const loc of LOCATIONS) {
    const locked = save.level < loc.unlockLevel;
    html += `<h3>${loc.name}${locked ? ` — unlocks at Lv ${loc.unlockLevel}` : ""}</h3><div class="journal-grid">`;
    for (const species of loc.species) {
      const record = save.journal[species.id];
      const rarity = RARITY[species.rarity];
      if (record) {
        html += `<div class="journal-cell">
          <canvas width="300" height="104" data-fish="${species.id}"></canvas>
          <div class="jname" style="color:${rarity.color}">${species.name}</div>
          <div class="jmeta">${rarity.label} · caught ×${record.count}<br>best ${record.bestKg.toFixed(2)} kg</div></div>`;
      } else {
        html += `<div class="journal-cell unknown">
          <canvas width="300" height="104" data-fish="${species.id}" data-unknown="1"></canvas>
          <div class="jname">???</div>
          <div class="jmeta">${rarity.label} · not yet caught<br>${species.note}</div></div>`;
      }
    }
    html += `</div>`;
  }
  return html;
}

function paintJournalFish(save) {
  document.querySelectorAll("#panel-body canvas[data-fish]").forEach((canvas) => {
    const found = speciesById(canvas.dataset.fish);
    if (!found) return;
    const g = canvas.getContext("2d");
    const look = canvas.dataset.unknown
      ? { ...found.species.look, body: "#274b5c", belly: "#274b5c", fin: "#1b3644", glow: null }
      : found.species.look;
    drawFish(g, 150, 52, 62, look, 1, 0.6, { noGlow: !!canvas.dataset.unknown });
  });
}

function helpHtml() {
  return `<div class="help-block">
    <p><strong>Cast.</strong> Move the mouse to aim over the water, then press and hold to charge the cast — the power ring fills and drains, so release at the distance you want. Deeper casts (further right) meet bigger, rarer fish. One bait is spent per cast.</p>
    <p><strong>Wait for the bite.</strong> Small nibbles dip the bobber and lie to you. When it plunges and the <strong>BITE!</strong> ring flashes, click or tap Space at once — the closer to the plunge, the surer the hook. A perfect hook earns bonus XP progress toward goals.</p>
    <p><strong>Reel the fight.</strong> Hold mouse or Space to reel. The tension bar is your line's temper: reeling while the fish <em>surges</em> (red flash, thrashing) spikes tension toward a snap, so ease off and let it run, then reel while it cruises or tires. Drain its stamina and it comes in easy. Let it take too much line and it escapes.</p>
    <p><strong>Grow the ledger.</strong> Sell your creel for coins, buy rods, bait and lures, finish the three daily goals, and level up to unlock Brinewood Coast, Ember Reef and Moonfall Lake. Species feed at their own hours — dawn, dusk and night each have their own table — and rain and fog change your luck. The journal keeps every species and your best weight.</p>
    <h3>Keys</h3>
    <div class="key-row"><span>Hold / release mouse or Space</span><span>Charge cast, hook, reel</span></div>
    <div class="key-row"><span>← → or A / D</span><span>Nudge aim</span></div>
    <div class="key-row"><span>1 – 4</span><span>Travel to a location</span></div>
    <div class="key-row"><span>B / J / H</span><span>Shop / Journal / Help</span></div>
    <div class="key-row"><span>M</span><span>Mute</span></div>
    <div class="key-row"><span>Esc</span><span>Close panel</span></div>
    <p style="margin-top:12px">Your progress saves automatically in this browser. A new day dawns every few minutes of fishing, with fresh goals.</p>
  </div>`;
}
