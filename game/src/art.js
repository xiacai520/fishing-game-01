// Tideledger — procedural canvas art. Every scene is painted from the
// location palette plus the hour of day: sky, sun/moon, layered hills,
// scenery silhouettes, animated water, fish shadows and the angler.

export const W = 1280;
export const H = 800;
export const HORIZON = 428;
export const ANGLER = { x: 228, y: 588 };

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
function clamp01(v) { return Math.max(0, Math.min(1, v)); }
// Smooth pulse that is 1 inside [a,b] and fades at the edges.
function band(hour, a, b, fade = 1.6) {
  const d = Math.min(Math.abs(hour - a), Math.abs(hour - b));
  const inside = hour >= a && hour <= b;
  return inside ? clamp01(d / fade + 0.35) : clamp01(1 - d / fade) * 0.35;
}

// Sky colours for an hour: night -> dawn -> day -> dusk -> night.
export function skyAt(loc, hour) {
  const day = band(hour, 7.5, 17.5, 2.2);
  const dusk = Math.max(band(hour, 5.2, 7.6, 1.1), band(hour, 17.4, 20.0, 1.1));
  let top = mix(loc.skyNight[0], loc.skyDay[0], day);
  let bottom = mix(loc.skyNight[1], loc.skyDay[1], day);
  // Blend toward the dusk palette (hex -> rgb strings need a second mix,
  // so approximate by mixing the rgb channels through a helper).
  top = mixRgbHex(top, loc.skyDusk[0], dusk * 0.85);
  bottom = mixRgbHex(bottom, loc.skyDusk[1], dusk * 0.9);
  const sunT = clamp01((hour - 5.5) / 14); // 05:30 -> 19:30 arc
  const sunVisible = hour > 5.2 && hour < 20.1;
  const moonT = clamp01(((hour + 24 - 19) % 24) / 11);
  return {
    top, bottom, day, dusk,
    night: 1 - Math.max(day, dusk * 0.7),
    sun: sunVisible ? { x: 140 + sunT * 1000, y: HORIZON - Math.sin(sunT * Math.PI) * 300 - 24 } : null,
    moon: !sunVisible || hour > 19 ? { x: 180 + moonT * 920, y: 300 - Math.sin(moonT * Math.PI) * 190 } : null,
  };
}
function mixRgbHex(rgb, hex, t) {
  const m = rgb.match(/\d+/g).map(Number);
  const B = hexRgb(hex);
  const c = m.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// Deterministic pseudo-random from a seed, for stable scenery placement.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function drawScene(g, loc, hour, weather, t, shadows) {
  const sky = skyAt(loc, hour);
  const grad = g.createLinearGradient(0, 0, 0, HORIZON + 40);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(1, sky.bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, HORIZON + 2);

  if (sky.night > 0.25) drawStars(g, sky.night, t);
  if (sky.sun) drawSun(g, sky.sun, sky.dusk);
  if (sky.moon && sky.night > 0.15) drawMoon(g, sky.moon, sky.night);
  drawClouds(g, t, sky, weather);

  // Layered hills.
  hillLayer(g, mix(loc.hillsFar, "#101c2c", sky.night * 0.55), 356, 46, 7, 11);
  hillLayer(g, mix(loc.hills, "#0c1622", sky.night * 0.6), 398, 34, 5, 29);

  drawSceneryBack(g, loc, sky, t);

  // Water body.
  const water = g.createLinearGradient(0, HORIZON, 0, H);
  water.addColorStop(0, mix(loc.water[0], "#0a1626", sky.night * 0.45));
  water.addColorStop(0.55, mix(loc.water[1], "#081222", sky.night * 0.5));
  water.addColorStop(1, mix(loc.deep, "#050d1a", sky.night * 0.4));
  g.fillStyle = water;
  g.fillRect(0, HORIZON, W, H - HORIZON);

  drawLightPath(g, sky, t);
  drawUnderwater(g, loc, t);
  for (const s of shadows) drawFishShadow(g, s, t);
  drawWaveLines(g, t, weather, sky);
  drawSceneryFront(g, loc, sky, t);
  drawDock(g, loc, sky);

  if (weather === "rain") drawRain(g, t);
  if (weather === "fog") drawFog(g, t);
  if (loc.scenery === "lake" && sky.night > 0.4) drawFireflies(g, t);
  return sky;
}

function drawStars(g, alpha, t) {
  const rnd = seeded(4242);
  g.save();
  for (let i = 0; i < 130; i++) {
    const x = rnd() * W, y = rnd() * 340, r = rnd() * 1.6 + 0.4;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + i * 1.3);
    g.globalAlpha = alpha * tw * 0.9;
    g.fillStyle = "#eaf2ff";
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

function drawSun(g, sun, dusk) {
  const glow = g.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 190);
  glow.addColorStop(0, `rgba(255,${dusk > 0.4 ? 170 : 226},120,0.85)`);
  glow.addColorStop(0.25, "rgba(255,200,110,0.35)");
  glow.addColorStop(1, "rgba(255,200,110,0)");
  g.fillStyle = glow;
  g.fillRect(sun.x - 200, sun.y - 200, 400, 400);
  g.fillStyle = dusk > 0.4 ? "#ffb066" : "#fff3c4";
  g.beginPath(); g.arc(sun.x, sun.y, 34, 0, Math.PI * 2); g.fill();
}

function drawMoon(g, moon, alpha) {
  const glow = g.createRadialGradient(moon.x, moon.y, 6, moon.x, moon.y, 130);
  glow.addColorStop(0, `rgba(210,228,255,${0.5 * alpha})`);
  glow.addColorStop(1, "rgba(210,228,255,0)");
  g.fillStyle = glow;
  g.fillRect(moon.x - 140, moon.y - 140, 280, 280);
  g.fillStyle = "#eef4ff";
  g.beginPath(); g.arc(moon.x, moon.y, 27, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(170,190,220,0.55)";
  for (const [dx, dy, r] of [[-8, -4, 6], [7, 8, 4.5], [10, -10, 3.5], [-3, 12, 3]]) {
    g.beginPath(); g.arc(moon.x + dx, moon.y + dy, r, 0, Math.PI * 2); g.fill();
  }
}

function drawClouds(g, t, sky, weather) {
  const rnd = seeded(777);
  const dark = weather === "rain" ? 0.45 : 0;
  g.save();
  for (let i = 0; i < 9; i++) {
    const speed = 4 + rnd() * 7;
    const x = ((rnd() * (W + 420) + t * speed) % (W + 420)) - 210;
    const y = 36 + rnd() * 170;
    const s = 0.7 + rnd() * 1.15;
    const shade = mix("#ffffff", "#5a6b80", Math.max(sky.night * 0.75, dark));
    g.globalAlpha = 0.5 + sky.day * 0.35;
    g.fillStyle = shade;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -14, 26], [-14, -10, 22]]) {
      g.beginPath();
      g.ellipse(x + dx * s, y + dy * s, r * s * 1.5, r * s * 0.62, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function hillLayer(g, color, baseY, amp, peaks, seed) {
  const rnd = seeded(seed);
  const pts = [];
  for (let i = 0; i <= peaks; i++) {
    pts.push([ (W / peaks) * i, baseY - rnd() * amp - Math.sin(i * 1.7 + seed) * amp * 0.35 ]);
  }
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-10, HORIZON + 2);
  g.lineTo(-10, pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    const [px, py] = pts[i - 1];
    g.quadraticCurveTo(px + (x - px) / 2, Math.min(py, y) - amp * 0.22, x, y);
  }
  g.lineTo(W + 10, HORIZON + 2);
  g.closePath();
  g.fill();
}

function pine(g, x, y, s, color) {
  g.fillStyle = color;
  g.fillRect(x - 2.2 * s, y - 14 * s, 4.4 * s, 14 * s);
  for (let i = 0; i < 3; i++) {
    const wdt = (30 - i * 7) * s, top = y - (30 + i * 20) * s;
    g.beginPath();
    g.moveTo(x - wdt / 2, top + 26 * s);
    g.lineTo(x, top);
    g.lineTo(x + wdt / 2, top + 26 * s);
    g.closePath(); g.fill();
  }
}

function roundTree(g, x, y, s, color, trunk) {
  g.fillStyle = trunk;
  g.fillRect(x - 3 * s, y - 26 * s, 6 * s, 26 * s);
  g.fillStyle = color;
  for (const [dx, dy, r] of [[0, -44, 26], [-20, -30, 18], [20, -30, 18], [0, -62, 19]]) {
    g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); g.fill();
  }
}

function drawSceneryBack(g, loc, sky, t) {
  const dark = sky.night * 0.6;
  if (loc.scenery === "pond") {
    const rnd = seeded(31);
    for (let i = 0; i < 16; i++) {
      const x = 30 + rnd() * (W - 60);
      if (x > 300 && x < 980 && rnd() < 0.55) continue;
      roundTree(g, x, HORIZON + 4, 0.8 + rnd() * 0.9, mix("#3f7048", "#0d1d16", dark), mix("#5d4630", "#1a120a", dark));
    }
    // Heron standing in the shallows.
    const hx = 1092, hy = HORIZON + 66;
    g.strokeStyle = mix("#dfe9ea", "#33424e", dark);
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + 2, hy - 34); g.stroke();
    g.fillStyle = mix("#c9dadd", "#2c3c48", dark);
    g.beginPath(); g.ellipse(hx + 4, hy - 44, 22, 11, -0.25, 0, Math.PI * 2); g.fill();
    g.strokeStyle = mix("#c9dadd", "#2c3c48", dark);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(hx + 20, hy - 50);
    g.quadraticCurveTo(hx + 34, hy - 66, hx + 30, hy - 82);
    g.stroke();
    g.fillStyle = "#e8a33d";
    g.beginPath();
    g.moveTo(hx + 30, hy - 84); g.lineTo(hx + 52, hy - 78); g.lineTo(hx + 31, hy - 76);
    g.closePath(); g.fill();
  } else if (loc.scenery === "coast") {
    // Lighthouse on the right headland.
    const lx = 1136, ly = HORIZON + 2;
    g.fillStyle = mix("#5a5a5e", "#141a22", dark);
    g.beginPath();
    g.moveTo(lx - 90, ly); g.lineTo(lx - 30, ly - 66); g.lineTo(lx + 60, ly - 58); g.lineTo(lx + 120, ly);
    g.closePath(); g.fill();
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? mix("#e8e2d4", "#3a4250", dark) : mix("#c84a3d", "#3d2020", dark);
      const y0 = ly - 58 - i * 34, w0 = 30 - i * 3;
      g.beginPath();
      g.moveTo(lx - w0 / 2, y0); g.lineTo(lx + w0 / 2, y0);
      g.lineTo(lx + (w0 - 3) / 2, y0 - 34); g.lineTo(lx - (w0 - 3) / 2, y0 - 34);
      g.closePath(); g.fill();
    }
    g.fillStyle = "#2e3440";
    g.fillRect(lx - 13, ly - 212, 26, 18);
    g.beginPath(); g.moveTo(lx - 17, ly - 212); g.lineTo(lx, ly - 234); g.lineTo(lx + 17, ly - 212); g.closePath(); g.fill();
    if (sky.night > 0.3) {
      const sweep = Math.sin(t * 0.45) * 0.5;
      g.save();
      g.globalAlpha = 0.16 * sky.night;
      g.fillStyle = "#ffe9a8";
      g.beginPath();
      g.moveTo(lx, ly - 203);
      g.lineTo(lx - 620, ly - 203 + Math.tan(sweep) * 620 - 60);
      g.lineTo(lx - 620, ly - 203 + Math.tan(sweep) * 620 + 60);
      g.closePath(); g.fill();
      g.restore();
      g.fillStyle = "#ffe9a8";
      g.beginPath(); g.arc(lx, ly - 203, 6, 0, Math.PI * 2); g.fill();
    }
    // Gulls.
    g.strokeStyle = mix("#ffffff", "#46586e", dark);
    g.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      const gx = ((i * 263 + t * (16 + i * 3)) % (W + 160)) - 80;
      const gy = 120 + (i % 3) * 44 + Math.sin(t * 1.3 + i * 2) * 7;
      const flap = Math.sin(t * 6 + i * 1.7) * 6;
      g.beginPath();
      g.moveTo(gx - 13, gy + flap);
      g.quadraticCurveTo(gx - 4, gy - 5, gx, gy);
      g.quadraticCurveTo(gx + 4, gy - 5, gx + 13, gy + flap);
      g.stroke();
    }
  } else if (loc.scenery === "reef") {
    // Volcano with a glowing seam.
    g.fillStyle = mix("#5e4040", "#180f14", dark);
    g.beginPath();
    g.moveTo(880, HORIZON + 2); g.lineTo(1052, 176); g.lineTo(1096, 176); g.lineTo(1280, HORIZON + 2);
    g.closePath(); g.fill();
    g.fillStyle = mix("#7a5250", "#20141a", dark);
    g.beginPath();
    g.moveTo(1052, 176); g.lineTo(1096, 176); g.lineTo(1160, HORIZON + 2); g.lineTo(1010, HORIZON + 2);
    g.closePath(); g.fill();
    const pulse = 0.6 + 0.4 * Math.sin(t * 2.1);
    g.strokeStyle = `rgba(255,${120 + Math.floor(pulse * 60)},50,${0.55 + pulse * 0.4})`;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(1074, 180);
    g.quadraticCurveTo(1062, 262, 1088, 330);
    g.quadraticCurveTo(1104, 380, 1096, HORIZON);
    g.stroke();
    g.fillStyle = `rgba(255,150,70,${0.5 + pulse * 0.4})`;
    g.beginPath(); g.ellipse(1074, 178, 24, 6, 0, 0, Math.PI * 2); g.fill();
    const rnd = seeded(53);
    for (let i = 0; i < 10; i++) {
      const x = 24 + rnd() * 760;
      pine(g, x, HORIZON + 4, 0.7 + rnd() * 0.7, mix("#3d5c46", "#0e1a14", dark));
    }
  } else if (loc.scenery === "lake") {
    // Snow-capped peaks.
    for (const [x, hgt, wdt] of [[300, 210, 340], [640, 260, 420], [980, 190, 320]]) {
      g.fillStyle = mix("#5a738c", "#101c2e", dark);
      g.beginPath();
      g.moveTo(x - wdt / 2, HORIZON + 2); g.lineTo(x, HORIZON - hgt); g.lineTo(x + wdt / 2, HORIZON + 2);
      g.closePath(); g.fill();
      g.fillStyle = mix("#f4f9ff", "#5a6f8c", dark);
      g.beginPath();
      g.moveTo(x - wdt * 0.13, HORIZON - hgt * 0.72);
      g.lineTo(x, HORIZON - hgt);
      g.lineTo(x + wdt * 0.13, HORIZON - hgt * 0.72);
      g.lineTo(x + wdt * 0.05, HORIZON - hgt * 0.64);
      g.lineTo(x - wdt * 0.04, HORIZON - hgt * 0.68);
      g.closePath(); g.fill();
    }
    const rnd = seeded(97);
    for (let i = 0; i < 26; i++) {
      const x = 16 + rnd() * (W - 32);
      pine(g, x, HORIZON + 6, 0.65 + rnd() * 0.95, mix("#2e4d3e", "#0a1712", dark));
    }
  }
}

function drawLightPath(g, sky, t) {
  const body = sky.sun || (sky.night > 0.2 ? sky.moon : null);
  if (!body) return;
  const warm = !!sky.sun;
  g.save();
  for (let i = 0; i < 46; i++) {
    const y = HORIZON + 12 + i * 8.2;
    const spread = 26 + i * 3.4;
    const wob = Math.sin(t * 2.2 + i * 1.35) * (10 + i * 0.7);
    const len = spread * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.7 + t * 1.4)));
    g.globalAlpha = (warm ? 0.34 : 0.26) * (1 - i / 52);
    g.fillStyle = warm ? "#ffd98a" : "#cfe2ff";
    g.beginPath();
    g.ellipse(body.x + wob, y, len, 2.6, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawUnderwater(g, loc, t) {
  const rnd = seeded(loc.id.length * 131 + 7);
  g.save();
  if (loc.scenery === "reef") {
    // Coral silhouettes along the bottom.
    for (let i = 0; i < 26; i++) {
      const x = 360 + rnd() * 900;
      const y = 742 + rnd() * 52;
      const s = 0.6 + rnd() * 1.2;
      g.globalAlpha = 0.5;
      g.fillStyle = ["#c85a7a", "#e8834d", "#7a5fd0", "#3fbfae"][i % 4];
      for (let b = 0; b < 4; b++) {
        g.beginPath();
        g.ellipse(x + (b - 1.5) * 9 * s, y - b * 3 * s, 7 * s, (16 + b * 5) * s, (b - 1.5) * 0.35, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else {
    // Weed beds swaying.
    for (let i = 0; i < 34; i++) {
      const x = 330 + rnd() * 920;
      const hgt = 40 + rnd() * 90;
      const sway = Math.sin(t * 0.9 + i * 1.9) * 9;
      g.globalAlpha = 0.34;
      g.strokeStyle = loc.scenery === "coast" ? "#2e7a6b" : "#2e6b4f";
      g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(x, H + 4);
      g.quadraticCurveTo(x + sway * 0.4, H - hgt * 0.6, x + sway, H - hgt);
      g.stroke();
    }
  }
  // Rising bubbles.
  g.globalAlpha = 0.5;
  g.strokeStyle = "rgba(220,245,255,0.8)";
  g.lineWidth = 1.2;
  for (let i = 0; i < 22; i++) {
    const bx = 380 + ((i * 173) % 860);
    const by = H - ((t * (14 + (i % 5) * 5) + i * 67) % 330);
    g.beginPath(); g.arc(bx + Math.sin(t * 2 + i) * 4, by, 1.6 + (i % 3), 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

function drawWaveLines(g, t, weather, sky) {
  g.save();
  const rows = weather === "rain" ? 15 : 11;
  for (let r = 0; r < rows; r++) {
    const y = HORIZON + 22 + r * 33;
    const amp = 2 + r * 0.55;
    g.globalAlpha = 0.1 + r * 0.016;
    g.strokeStyle = sky.night > 0.5 ? "#9fc4e8" : "#ffffff";
    g.lineWidth = 1.6 + r * 0.14;
    g.beginPath();
    for (let x = 0; x <= W; x += 26) {
      const yy = y + Math.sin(x * 0.016 + t * (1.1 + r * 0.07) + r * 1.8) * amp;
      if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
    }
    g.stroke();
  }
  g.restore();
}

function drawSceneryFront(g, loc, sky, t) {
  const dark = sky.night * 0.55;
  if (loc.scenery === "pond") {
    // Lily pads and reed clumps.
    const rnd = seeded(61);
    for (let i = 0; i < 14; i++) {
      const x = 420 + rnd() * 820, y = 500 + rnd() * 260, r = 14 + rnd() * 22;
      g.fillStyle = mix("#3e7d4c", "#10231a", dark);
      g.beginPath();
      g.ellipse(x, y + Math.sin(t * 1.2 + i) * 2, r, r * 0.36, 0, 0.35, Math.PI * 2 - 0.35);
      g.lineTo(x, y);
      g.closePath(); g.fill();
      if (i % 4 === 0) {
        g.fillStyle = "#f2a7c3";
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          g.beginPath();
          g.ellipse(x + Math.cos(a) * 6, y - 4 + Math.sin(a) * 3, 6, 4, a, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "#ffd166";
        g.beginPath(); g.arc(x, y - 4, 3.4, 0, Math.PI * 2); g.fill();
      }
    }
    reedClump(g, 352, 640, t, dark);
    reedClump(g, 1216, 700, t, dark);
    reedClump(g, 1170, 560, t, dark);
  } else if (loc.scenery === "coast") {
    for (const [x, y, s] of [[392, 726, 1.1], [1188, 640, 0.9], [1064, 756, 1.3]]) {
      g.fillStyle = mix("#6b6f75", "#161c24", dark);
      g.beginPath();
      g.moveTo(x - 56 * s, y);
      g.quadraticCurveTo(x - 30 * s, y - 34 * s, x + 6 * s, y - 30 * s);
      g.quadraticCurveTo(x + 48 * s, y - 26 * s, x + 58 * s, y);
      g.closePath(); g.fill();
      g.strokeStyle = "rgba(255,255,255,0.5)";
      g.lineWidth = 2.4;
      g.beginPath();
      g.ellipse(x, y + 4, (64 + Math.sin(t * 1.8 + x) * 7) * s, 9 * s, 0, 0, Math.PI * 2);
      g.stroke();
    }
  } else if (loc.scenery === "lake") {
    reedClump(g, 366, 690, t, dark);
    reedClump(g, 1224, 620, t, dark);
  }
}

function reedClump(g, x, y, t, dark) {
  g.save();
  for (let i = 0; i < 9; i++) {
    const dx = (i - 4) * 7;
    const hgt = 74 + ((i * 37) % 44);
    const sway = Math.sin(t * 1.15 + i * 0.9 + x) * 6;
    g.strokeStyle = mix("#4a7d4e", "#12241a", dark);
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(x + dx, y);
    g.quadraticCurveTo(x + dx + sway * 0.4, y - hgt * 0.6, x + dx + sway, y - hgt);
    g.stroke();
    if (i % 3 === 0) {
      g.fillStyle = mix("#7a5230", "#241708", dark);
      g.beginPath();
      g.ellipse(x + dx + sway, y - hgt - 8, 4, 13, sway * 0.02, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function drawDock(g, loc, sky) {
  const dark = sky.night * 0.5;
  const deckY = 622;
  // Shore bank behind the dock.
  g.fillStyle = mix(loc.shore, "#0d1016", dark);
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, 520);
  g.quadraticCurveTo(150, 560, 268, 612);
  g.quadraticCurveTo(330, 646, 318, H);
  g.closePath(); g.fill();
  // Posts.
  g.fillStyle = mix("#4e3823", "#140d06", dark);
  for (const px of [120, 210, 300]) g.fillRect(px, deckY, 13, 128);
  // Planks.
  for (let i = 0; i < 7; i++) {
    g.fillStyle = mix(i % 2 ? loc.dock : "#86643f", "#1a1208", dark);
    g.fillRect(56 + i * 44, deckY - 8, 42, 15);
  }
  g.fillStyle = mix("#3d2b18", "#100a04", dark);
  g.fillRect(52, deckY + 7, 312, 7);
  // Bucket and lantern on the dock.
  g.fillStyle = mix("#8a4a3a", "#241210", dark);
  g.beginPath();
  g.moveTo(140, deckY - 8); g.lineTo(146, deckY - 38); g.lineTo(176, deckY - 38); g.lineTo(182, deckY - 8);
  g.closePath(); g.fill();
  g.strokeStyle = mix("#5e5e66", "#1c1c22", dark);
  g.lineWidth = 3;
  g.beginPath(); g.arc(161, deckY - 38, 15, Math.PI, 0); g.stroke();
  if (sky.night > 0.25) {
    const glow = g.createRadialGradient(330, deckY - 52, 4, 330, deckY - 52, 92);
    glow.addColorStop(0, `rgba(255,196,96,${0.55 * sky.night})`);
    glow.addColorStop(1, "rgba(255,196,96,0)");
    g.fillStyle = glow;
    g.fillRect(232, deckY - 150, 196, 196);
  }
  g.fillStyle = "#2e2a26";
  g.fillRect(322, deckY - 66, 16, 26);
  g.fillStyle = sky.night > 0.25 ? "#ffcf7d" : "#b9c4c4";
  g.fillRect(325, deckY - 62, 10, 17);
  g.strokeStyle = "#2e2a26";
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(330, deckY - 40); g.lineTo(330, deckY - 8); g.stroke();
}

function drawRain(g, t) {
  g.save();
  g.strokeStyle = "rgba(200,228,255,0.5)";
  g.lineWidth = 1.6;
  const rnd = seeded(1234);
  for (let i = 0; i < 150; i++) {
    const x = (rnd() * (W + 200) + t * 190) % (W + 200) - 100;
    const y = (rnd() * H + t * 620) % H;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7, y + 22); g.stroke();
  }
  // Rain rings on the water.
  g.strokeStyle = "rgba(220,240,255,0.4)";
  for (let i = 0; i < 26; i++) {
    const x = 360 + ((i * 211) % 880);
    const y = 470 + ((i * 97) % 300);
    const r = 3 + ((t * 26 + i * 13) % 15);
    g.globalAlpha = 0.5 * (1 - r / 18);
    g.beginPath(); g.ellipse(x, y, r * 1.7, r * 0.55, 0, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

function drawFog(g, t) {
  g.save();
  for (let i = 0; i < 7; i++) {
    const y = 360 + i * 52;
    const x = ((i * 340 + t * (9 + i * 3)) % (W + 700)) - 350;
    const grad = g.createRadialGradient(x, y, 10, x, y, 340);
    grad.addColorStop(0, "rgba(232,240,244,0.34)");
    grad.addColorStop(1, "rgba(232,240,244,0)");
    g.fillStyle = grad;
    g.fillRect(x - 350, y - 90, 700, 180);
  }
  g.restore();
}

function drawFireflies(g, t) {
  g.save();
  for (let i = 0; i < 26; i++) {
    const x = 90 + ((i * 197) % 1100) + Math.sin(t * 0.7 + i * 2.4) * 34;
    const y = 470 + ((i * 83) % 240) + Math.cos(t * 0.9 + i * 1.6) * 18;
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i * 2.1));
    g.globalAlpha = glow;
    g.fillStyle = "#ffe9a0";
    g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

// A fish silhouette swimming under the surface, seen from above-ish.
export function drawFishShadow(g, s, t) {
  g.save();
  g.translate(s.x, s.y);
  g.scale(s.dir, 1);
  g.globalAlpha = s.alpha;
  g.fillStyle = "#06222e";
  const wig = Math.sin(t * 5 + s.phase) * 0.16;
  g.beginPath();
  g.ellipse(0, 0, s.size, s.size * 0.3, wig * 0.4, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(-s.size * 0.85, 0);
  g.lineTo(-s.size * 1.45, -s.size * 0.42 + wig * s.size);
  g.lineTo(-s.size * 1.45, s.size * 0.42 + wig * s.size);
  g.closePath(); g.fill();
  g.restore();
}

// Full-colour fish, side view, centred at (x, y). size = half-length px.
export function drawFish(g, x, y, size, look, dir = 1, t = 0, opts = {}) {
  const len = size * (look.len || 1.1);
  const tall = size * (look.tall || 0.38) * 2;
  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  if (opts.angle) g.rotate(opts.angle);
  if (look.glow && !opts.noGlow) {
    const glow = g.createRadialGradient(0, 0, 4, 0, 0, len * 1.7);
    glow.addColorStop(0, look.glow + "55");
    glow.addColorStop(1, look.glow + "00");
    g.fillStyle = glow;
    g.fillRect(-len * 1.8, -len * 1.8, len * 3.6, len * 3.6);
  }
  const wig = Math.sin(t * (opts.flop ? 14 : 6) + (opts.phase || 0)) * (opts.flop ? 0.3 : 0.12);
  // Tail.
  g.fillStyle = look.fin;
  g.beginPath();
  g.moveTo(-len * 0.78, 0);
  g.quadraticCurveTo(-len * 1.18, -tall * 0.62 + wig * tall, -len * 1.3, -tall * 0.78 + wig * tall);
  g.quadraticCurveTo(-len * 1.08, 0, -len * 1.3, tall * 0.78 + wig * tall);
  g.quadraticCurveTo(-len * 1.18, tall * 0.62 + wig * tall, -len * 0.78, 0);
  g.closePath(); g.fill();
  // Dorsal fin.
  g.beginPath();
  g.moveTo(-len * 0.34, -tall * 0.4);
  g.quadraticCurveTo(0, -tall * 0.95, len * 0.34, -tall * 0.42);
  g.quadraticCurveTo(0, -tall * 0.6, -len * 0.34, -tall * 0.4);
  g.closePath(); g.fill();
  // Body.
  const bodyGrad = g.createLinearGradient(0, -tall / 2, 0, tall / 2);
  bodyGrad.addColorStop(0, look.body);
  bodyGrad.addColorStop(0.62, look.body);
  bodyGrad.addColorStop(1, look.belly);
  g.fillStyle = bodyGrad;
  g.beginPath();
  g.moveTo(-len, 0);
  g.quadraticCurveTo(-len * 0.4, -tall * 0.58, len * 0.45, -tall * 0.44);
  g.quadraticCurveTo(len * 0.96, -tall * 0.2, len, 0);
  g.quadraticCurveTo(len * 0.96, tall * 0.24, len * 0.4, tall * 0.46);
  g.quadraticCurveTo(-len * 0.42, tall * 0.56, -len, 0);
  g.closePath(); g.fill();
  g.save();
  g.clip();
  drawPattern(g, look, len, tall);
  // Belly sheen.
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.beginPath();
  g.ellipse(len * 0.1, tall * 0.3, len * 0.7, tall * 0.3, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // Pectoral fin.
  g.fillStyle = look.fin;
  g.globalAlpha = 0.92;
  g.beginPath();
  g.moveTo(len * 0.28, tall * 0.14);
  g.quadraticCurveTo(len * 0.02, tall * 0.52 + wig * tall * 0.5, -len * 0.16, tall * 0.44);
  g.quadraticCurveTo(len * 0.06, tall * 0.1, len * 0.28, tall * 0.14);
  g.closePath(); g.fill();
  g.globalAlpha = 1;
  // Gill curve.
  g.strokeStyle = "rgba(20,40,50,0.35)";
  g.lineWidth = Math.max(1.4, size * 0.045);
  g.beginPath();
  g.arc(len * 0.42, 0, tall * 0.42, -1.1, 1.1);
  g.stroke();
  // Eye.
  g.fillStyle = "#ffffff";
  g.beginPath(); g.arc(len * 0.68, -tall * 0.14, size * 0.105, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#16222c";
  g.beginPath(); g.arc(len * 0.7, -tall * 0.14, size * 0.075, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath(); g.arc(len * 0.73, -tall * 0.19, size * 0.028, 0, Math.PI * 2); g.fill();
  // Mouth.
  g.strokeStyle = "rgba(20,40,50,0.5)";
  g.lineWidth = Math.max(1.2, size * 0.04);
  g.beginPath();
  g.arc(len * 0.94, tall * 0.06, size * 0.11, 0.4, 2.2);
  g.stroke();
  if (look.whiskers) {
    g.strokeStyle = look.fin;
    g.lineWidth = Math.max(1.4, size * 0.04);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(len * 0.92, tall * 0.1 * s);
      g.quadraticCurveTo(len * 1.24, tall * 0.34 * s, len * 1.42, tall * 0.16 * s);
      g.stroke();
    }
  }
  g.restore();
}

function drawPattern(g, look, len, tall) {
  g.save();
  if (look.pattern === "bars") {
    g.fillStyle = "rgba(24,44,40,0.4)";
    for (let i = 0; i < 5; i++) {
      const x = -len * 0.62 + i * len * 0.3;
      g.beginPath();
      g.ellipse(x, 0, len * 0.075, tall * 0.55, 0.18, 0, Math.PI * 2);
      g.fill();
    }
  } else if (look.pattern === "spots") {
    const rnd = seeded(look.body.length * 97 + 13);
    g.fillStyle = look.glow ? "rgba(255,255,255,0.75)" : "rgba(24,44,52,0.42)";
    for (let i = 0; i < 26; i++) {
      const x = (rnd() * 1.8 - 0.9) * len;
      const y = (rnd() * 0.8 - 0.45) * tall;
      g.beginPath(); g.arc(x, y, len * (0.03 + rnd() * 0.045), 0, Math.PI * 2); g.fill();
    }
  } else if (look.pattern === "waves") {
    g.strokeStyle = "rgba(18,40,58,0.45)";
    g.lineWidth = tall * 0.09;
    for (let r = 0; r < 3; r++) {
      g.beginPath();
      for (let x = -len; x <= len; x += len / 14) {
        const y = -tall * 0.32 + r * tall * 0.24 + Math.sin(x / len * 5 + r) * tall * 0.07;
        if (x === -len) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  } else if (look.pattern === "scales") {
    g.strokeStyle = "rgba(255,255,255,0.32)";
    g.lineWidth = 1.6;
    const step = len * 0.17;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 10; col++) {
        const x = -len * 0.85 + col * step + (row % 2) * step * 0.5;
        const y = -tall * 0.36 + row * tall * 0.22;
        g.beginPath(); g.arc(x, y, step * 0.52, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      }
    }
  } else if (look.pattern === "mottle") {
    const rnd = seeded(look.body.length * 57 + 5);
    g.fillStyle = "rgba(16,30,28,0.34)";
    for (let i = 0; i < 16; i++) {
      const x = (rnd() * 1.8 - 0.9) * len;
      const y = (rnd() * 0.8 - 0.42) * tall;
      g.beginPath();
      g.ellipse(x, y, len * (0.08 + rnd() * 0.13), tall * (0.1 + rnd() * 0.16), rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
  } else if (look.pattern === "patches") {
    g.fillStyle = look.fin;
    g.globalAlpha = 0.85;
    for (const [x, y, rx, ry] of [[-0.45, -0.16, 0.3, 0.3], [0.18, 0.14, 0.34, 0.34], [0.62, -0.2, 0.2, 0.26]]) {
      g.beginPath();
      g.ellipse(x * len, y * tall, rx * len, ry * tall, 0.4, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  g.restore();
}

// The angler on the dock; rodAngle in radians, bend 0..1 flexes the tip.
export function drawAngler(g, t, rodAngle, bend, reeling) {
  const { x, y } = ANGLER;
  const bob = Math.sin(t * 1.6) * 1.6;
  g.save();
  g.translate(x, y + bob);
  // Legs and boots.
  g.strokeStyle = "#3d4a56";
  g.lineWidth = 11;
  g.lineCap = "round";
  g.beginPath(); g.moveTo(-4, -52); g.lineTo(-12, -4); g.stroke();
  g.beginPath(); g.moveTo(6, -52); g.lineTo(16, -4); g.stroke();
  g.fillStyle = "#2c2620";
  g.fillRect(-24, -9, 22, 9);
  g.fillRect(8, -9, 24, 9);
  // Coat.
  const coat = g.createLinearGradient(0, -128, 0, -44);
  coat.addColorStop(0, "#2e7d6b");
  coat.addColorStop(1, "#1f5a4c");
  g.fillStyle = coat;
  g.beginPath();
  g.moveTo(-19, -44);
  g.quadraticCurveTo(-23, -96, -13, -122);
  g.quadraticCurveTo(2, -132, 16, -122);
  g.quadraticCurveTo(24, -92, 19, -44);
  g.quadraticCurveTo(0, -36, -19, -44);
  g.closePath(); g.fill();
  g.fillStyle = "#e8b64c";
  g.fillRect(-19, -58, 38, 6);
  // Head and hat.
  g.fillStyle = "#eebd93";
  g.beginPath(); g.arc(3, -140, 16, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#7a4a2c";
  g.beginPath(); g.arc(3, -146, 16.5, Math.PI * 0.95, Math.PI * 2.02); g.fill();
  g.fillStyle = "#c96f3b";
  g.beginPath(); g.ellipse(3, -150, 27, 7, -0.06, 0, Math.PI * 2); g.fill();
  g.beginPath();
  g.moveTo(-14, -150);
  g.quadraticCurveTo(-12, -172, 3, -173);
  g.quadraticCurveTo(18, -172, 20, -150);
  g.closePath(); g.fill();
  g.fillStyle = "#8a4a24";
  g.fillRect(-14, -156, 34, 6);
  // Face.
  g.fillStyle = "#24303a";
  g.beginPath(); g.arc(13, -140, 2.1, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#b57a52";
  g.lineWidth = 2;
  g.beginPath(); g.arc(12, -131, 5, 0.2, 1.5); g.stroke();
  // Arms to the rod grip.
  const grip = { x: 34, y: -96 };
  g.strokeStyle = "#27685a";
  g.lineWidth = 10;
  g.beginPath(); g.moveTo(8, -114); g.quadraticCurveTo(26, -108, grip.x, grip.y); g.stroke();
  g.strokeStyle = "#1f5a4c";
  g.beginPath(); g.moveTo(4, -104); g.quadraticCurveTo(18, -90, grip.x - 9, grip.y + 7); g.stroke();
  g.fillStyle = "#eebd93";
  g.beginPath(); g.arc(grip.x, grip.y, 6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(grip.x - 9, grip.y + 7, 5.4, 0, Math.PI * 2); g.fill();
  // Reel.
  g.fillStyle = "#39424c";
  g.beginPath(); g.arc(grip.x - 4, grip.y + 13, 8, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#c8d2d8";
  g.lineWidth = 2.4;
  const crank = reeling ? t * 14 : 0.8;
  g.beginPath();
  g.moveTo(grip.x - 4, grip.y + 13);
  g.lineTo(grip.x - 4 + Math.cos(crank) * 11, grip.y + 13 + Math.sin(crank) * 11);
  g.stroke();
  g.restore();
  return rodTip(g, rodAngle, bend, bob);
}

// Rod drawn from the grip; returns the tip position for the line.
export function rodTip(g, rodAngle, bend, bob = 0) {
  const grip = { x: ANGLER.x + 34, y: ANGLER.y - 96 + bob };
  const len = 238;
  const tipAngle = rodAngle + bend * 0.55;
  const mid = {
    x: grip.x + Math.cos(rodAngle + bend * 0.18) * len * 0.55,
    y: grip.y + Math.sin(rodAngle + bend * 0.18) * len * 0.55,
  };
  const tip = {
    x: mid.x + Math.cos(tipAngle) * len * 0.45,
    y: mid.y + Math.sin(tipAngle) * len * 0.45,
  };
  g.save();
  g.strokeStyle = "#5e4630";
  g.lineWidth = 6;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(grip.x - Math.cos(rodAngle) * 26, grip.y - Math.sin(rodAngle) * 26);
  g.lineTo(grip.x, grip.y);
  g.stroke();
  g.strokeStyle = "#8a6a44";
  g.lineWidth = 4.2;
  g.beginPath();
  g.moveTo(grip.x, grip.y);
  g.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
  g.stroke();
  g.strokeStyle = "#d8c49a";
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(mid.x, mid.y);
  g.quadraticCurveTo(
    mid.x + Math.cos(tipAngle) * len * 0.24,
    mid.y + Math.sin(tipAngle) * len * 0.24,
    tip.x, tip.y);
  g.stroke();
  // Guides.
  g.fillStyle = "#c8d2d8";
  for (const f of [0.3, 0.55, 0.8, 1]) {
    const px = grip.x + (tip.x - grip.x) * f;
    const py = grip.y + (tip.y - grip.y) * f + bend * f * f * 16;
    g.beginPath(); g.arc(px, py, 2.6, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  return tip;
}

export function drawBobber(g, x, y, t, dunked) {
  const bobY = y + Math.sin(t * 2.6 + x * 0.05) * 2.4 + (dunked ? 7 : 0);
  g.save();
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.lineWidth = 1.8;
  g.beginPath();
  g.ellipse(x, y + 4, 15 + Math.sin(t * 2.2) * 3, 4.6, 0, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "#f4f6f6";
  g.beginPath(); g.arc(x, bobY, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e8483f";
  g.beginPath(); g.arc(x, bobY, 8, Math.PI, Math.PI * 2); g.fill();
  g.fillRect(x - 1.6, bobY - 19, 3.2, 12);
  g.fillStyle = "#ffd166";
  g.beginPath(); g.arc(x, bobY - 20, 3.6, 0, Math.PI * 2); g.fill();
  g.restore();
  return bobY;
}

export function drawRipple(g, x, y, age, strength = 1) {
  g.save();
  for (let i = 0; i < 3; i++) {
    const r = (age * 46 - i * 13) * strength;
    if (r <= 2) continue;
    g.globalAlpha = Math.max(0, 0.55 - age * 0.5 - i * 0.13);
    g.strokeStyle = "#eaf7ff";
    g.lineWidth = 2.2;
    g.beginPath();
    g.ellipse(x, y, r * 1.7, r * 0.5, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
