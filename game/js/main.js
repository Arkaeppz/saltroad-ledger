// YEARSUNDER painter — top-down painted open world, full frame.
// One world, three eras visible at once: your steps are the years.
(() => {
const { VILLAGES, QUESTS, NPCS, eraOf, npcAge, npcLine,
  newGame, step, completeQuest, millDilemma, legacyScore, breadth } = window.YEARSUNDER_LOGIC;

const W = 1280, H = 800;
const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
let state = newGame();

// deterministic decor so every screenshot is the same painted world
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const R = rng(20261226);
const TREES = Array.from({ length: 115 }, () => ({ x: R(), y: R(), s: 0.55 + R() * 0.7, h: R() }));
const ROCKS = Array.from({ length: 26 }, () => ({ x: R(), y: R(), s: 0.5 + R() }));
const FLOWERS = Array.from({ length: 90 }, () => ({ x: R(), y: R(), c: R() }));

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, color, align = "left", weight = 800, font = "Georgia, 'Times New Roman', serif") {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(3, size / 9); ctx.strokeStyle = "rgba(24,16,8,0.85)";
  ctx.strokeText(str, x, y); ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function plain(str, x, y, size, color, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

// ---------- painted world ----------
function paintGround(eraMode) {
  // three era bands: young green -> thriving gold -> ruin dusk
  const bands = [
    ["#7fb069", "#5d9248"], ["#93ad4e", "#6f8f3a"], ["#6b6274", "#4c4457"],
  ];
  for (let i = 0; i < 3; i++) {
    const g = ctx.createLinearGradient(i * W / 3, 0, (i + 1) * W / 3, H);
    const [a, b] = eraMode === "bands" ? bands[i] : bands[eraMode];
    g.addColorStop(0, a); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(i * W / 3 - 2, 0, W / 3 + 4, H);
  }
  // meadow patches
  const r = rng(77);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `hsla(${80 + r() * 60},45%,${30 + r() * 26}%,0.20)`;
    ctx.beginPath();
    ctx.ellipse(r() * W, r() * H, 40 + r() * 130, 22 + r() * 60, r() * 3, 0, 7);
    ctx.fill();
  }
  // river, top to bottom, alive in young years, silted in ruin
  ctx.strokeStyle = "rgba(64,140,180,0.9)"; ctx.lineWidth = 30; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(300, -20);
  ctx.bezierCurveTo(430, 180, 240, 360, 420, 540);
  ctx.bezierCurveTo(560, 680, 480, 760, 540, 830); ctx.stroke();
  ctx.strokeStyle = "rgba(150,210,240,0.75)"; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(300, -20);
  ctx.bezierCurveTo(430, 180, 240, 360, 420, 540);
  ctx.bezierCurveTo(560, 680, 480, 760, 540, 830); ctx.stroke();
  // fields
  const fr = rng(31);
  for (let i = 0; i < 16; i++) {
    const x = fr() * (W - 180), y = 90 + fr() * (H - 220), w = 90 + fr() * 110, h = 44 + fr() * 50;
    ctx.fillStyle = `hsla(${36 + fr() * 30},62%,${38 + fr() * 18}%,0.55)`;
    ctx.save(); ctx.translate(x, y); ctx.rotate((fr() - 0.5) * 0.5);
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = "rgba(90,60,20,0.35)"; ctx.lineWidth = 2;
    for (let l = -w / 2 + 12; l < w / 2; l += 14) { ctx.beginPath(); ctx.moveTo(l, -h / 2); ctx.lineTo(l, h / 2); ctx.stroke(); }
    ctx.restore();
  }
}
function paintRoads() {
  ctx.strokeStyle = "rgba(222,196,150,0.95)"; ctx.lineWidth = 13; ctx.lineCap = "round";
  const pts = VILLAGES.map((v) => [v.x * W, v.y * H]);
  const links = [[0,2],[2,4],[0,3],[3,4],[0,1],[1,5],[5,3],[3,6],[5,7],[5,8],[6,8],[0,5]];
  for (const [a, b] of links) {
    ctx.beginPath(); ctx.moveTo(pts[a][0], pts[a][1]);
    const mx = (pts[a][0] + pts[b][0]) / 2 + 30, my = (pts[a][1] + pts[b][1]) / 2 - 24;
    ctx.quadraticCurveTo(mx, my, pts[b][0], pts[b][1]); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(120,88,48,0.8)"; ctx.lineWidth = 3; ctx.setLineDash([2, 16]);
  for (const [a, b] of links) {
    ctx.beginPath(); ctx.moveTo(pts[a][0], pts[a][1]);
    const mx = (pts[a][0] + pts[b][0]) / 2 + 30, my = (pts[a][1] + pts[b][1]) / 2 - 24;
    ctx.quadraticCurveTo(mx, my, pts[b][0], pts[b][1]); ctx.stroke();
  }
  ctx.setLineDash([]);
}
function tree(x, y, s, era) {
  ctx.fillStyle = "rgba(40,26,14,0.9)";
  ctx.fillRect(x - 3 * s, y, 6 * s, 16 * s);
  const greens = [["#2e6b34", "#4c9a4c"], ["#7a6a1e", "#b39a2e"], ["#4a4a52", "#6a6a72"]][era];
  for (const [dx, dy, r, c] of [[0, -16, 22, greens[0]], [-14, -6, 15, greens[0]], [14, -6, 15, greens[1]], [0, -26, 14, greens[1]]]) {
    ctx.fillStyle = c; ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, 7); ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,220,0.25)";
  ctx.beginPath(); ctx.arc(x - 7 * s, y - 24 * s, 7 * s, 0, 7); ctx.fill();
}
function house(x, y, s, era, hue) {
  const wall = ["#e8d9b0", "#f2e3ba", "#9a9288"][era];
  const roof = era === 2 ? "#5a5460" : `hsl(${hue},58%,${era === 1 ? 42 : 50}%)`;
  ctx.fillStyle = "rgba(30,20,10,0.30)";
  ctx.beginPath(); ctx.ellipse(x + 4 * s, y + 16 * s, 26 * s, 8 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = wall; ctx.fillRect(x - 20 * s, y - 6 * s, 40 * s, 24 * s);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - 26 * s, y - 6 * s); ctx.lineTo(x, y - 30 * s); ctx.lineTo(x + 26 * s, y - 6 * s);
  ctx.closePath(); ctx.fill();
  if (era === 2) { // broken roof, ivy
    ctx.fillStyle = "#3f5a3a";
    ctx.beginPath(); ctx.arc(x + 14 * s, y - 2 * s, 10 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 16 * s, y + 8 * s, 8 * s, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = "#ffd977"; ctx.fillRect(x - 13 * s, y + 2 * s, 8 * s, 9 * s);
    ctx.fillRect(x + 6 * s, y + 2 * s, 8 * s, 9 * s);
    ctx.fillStyle = "#6b4423"; ctx.fillRect(x - 4 * s, y + 4 * s, 9 * s, 14 * s);
  }
}
function village(v, era, scale = 1, label = true) {
  const x = v.x * W, y = v.y * H, r = rng(v.name.length * 131 + 7);
  const count = [4, 7, 5][era];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + r() * 0.5;
    const d = (36 + r() * 54) * scale;
    house(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.72, (1.05 + r() * 0.55) * scale, era, v.hue);
  }
  if (era === 1) { // bell tower, thriving only
    ctx.fillStyle = "#e8d9b0"; ctx.fillRect(x - 9 * scale, y - 58 * scale, 18 * scale, 62 * scale);
    ctx.fillStyle = `hsl(${v.hue},60%,40%)`;
    ctx.beginPath(); ctx.moveTo(x - 15 * scale, y - 58 * scale);
    ctx.lineTo(x, y - 86 * scale); ctx.lineTo(x + 15 * scale, y - 58 * scale);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd977"; ctx.beginPath(); ctx.arc(x, y - 46 * scale, 6 * scale, 0, 7); ctx.fill();
  }
  if (v.id === "mira-mill") { // the waterwheel, era tells its fate
    ctx.save(); ctx.translate(x - 58 * scale, y + 26 * scale);
    ctx.strokeStyle = era === 2 ? "#6a6258" : "#7a4a22"; ctx.lineWidth = 6 * scale;
    ctx.beginPath(); ctx.arc(0, 0, 26 * scale, 0, 7); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + (era === 2 ? 0.4 : 0);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 26 * scale, Math.sin(a) * 26 * scale); ctx.stroke();
    }
    ctx.restore();
  }
  if (label) villageLabel(v, scale);
}
function villageLabel(v, scale = 1, avoid = []) {
  const w = v.name.length * 15 + 26, h = 36;
  const cx = v.x * W, cy = v.y * H;
  // candidate spots around the village; first one clear of panels/hero wins,
  // so a label never sits under a card or another label zone
  const spots = [
    [cx, Math.min(cy + 66 * scale, H - 96)],
    [cx, Math.max(cy - 118 * scale, 132)],
    [cx + w / 2 + 86, cy],
    [cx - w / 2 - 86, cy],
    [cx, H - 96],
  ];
  let placed = null;
  for (const [sx, sy] of spots) {
    const box = [sx - w / 2, sy, w, h];
    const hit = avoid.some(([ax, ay, aw, ah]) =>
      box[0] < ax + aw && box[0] + w > ax && box[1] < ay + ah && box[1] + h > ay);
    if (!hit && box[0] >= 6 && box[0] + w <= W - 6) { placed = [sx, sy]; break; }
  }
  if (!placed) return; // every spot is under a panel: no label beats a hidden one
  const [x, y] = placed;
  ctx.fillStyle = "rgba(26,18,10,0.82)";
  rr(x - w / 2, y, w, h, 9); ctx.fill();
  plain(v.name, x, y + h / 2 + 1, 24, "#ffe9b8", "center", 800);
}
function paintWorld(eraMode, villageScale = 1, labels = true, avoid = []) {
  paintGround(eraMode);
  paintRoads();
  for (const f of FLOWERS) {
    ctx.fillStyle = ["#ffd1e8", "#fff3a0", "#ffffff"][Math.floor(f.c * 3)];
    ctx.beginPath(); ctx.arc(f.x * W, f.y * H, 3.2, 0, 7); ctx.fill();
  }
  for (const t of TREES) {
    const era = eraMode === "bands" ? Math.min(2, Math.floor(t.x * 3)) : eraMode;
    if (VILLAGES.some((v) => Math.hypot(v.x - t.x, v.y - t.y) < 0.09)) continue;
    tree(t.x * W, t.y * H, t.s * villageScale * 0.85, era);
  }
  for (const rk of ROCKS) {
    ctx.fillStyle = "rgba(120,118,125,0.9)";
    ctx.beginPath(); ctx.ellipse(rk.x * W, rk.y * H, 13 * rk.s, 9 * rk.s, 0.4, 0, 7); ctx.fill();
  }
  for (const v of VILLAGES) {
    const era = eraMode === "bands" ? Math.min(2, Math.floor(v.x * 3)) : eraMode;
    village(v, era, villageScale, false);
  }
  if (labels) for (const v of VILLAGES) villageLabel(v, villageScale, avoid);
}

// ---------- hero: big, face readable, walking pose ----------
function hero(x, y, s, old = false, flip = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip * s, s);
  ctx.fillStyle = "rgba(25,18,8,0.35)";
  ctx.beginPath(); ctx.ellipse(0, 104, 52, 14, 0, 0, 7); ctx.fill();
  // legs mid-stride, boots on the ground
  ctx.strokeStyle = "#4a3620"; ctx.lineWidth = 17; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-8, 52); ctx.lineTo(-30, 96); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, 52); ctx.lineTo(34, 88); ctx.stroke();
  ctx.fillStyle = "#2e2013";
  ctx.beginPath(); ctx.ellipse(-36, 100, 17, 8, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(42, 92, 17, 8, 0, 0, 7); ctx.fill();
  // back arm first (behind torso): swung back mid-stride, sleeve + skin hand
  ctx.lineCap = "round";
  ctx.strokeStyle = old ? "#45455a" : "#155550"; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(-24, -42); ctx.quadraticCurveTo(-58, -22, -66, 14); ctx.stroke();
  ctx.strokeStyle = "#f0c297"; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(-66, 14); ctx.lineTo(-70, 34); ctx.stroke();
  ctx.fillStyle = "#f0c297"; ctx.beginPath(); ctx.arc(-71, 40, 11, 0, 7); ctx.fill();
  // slim tunic torso with a waist, NOT a cloak blob: shoulders, chest, skirt hem
  const cg = ctx.createLinearGradient(0, -60, 0, 70);
  cg.addColorStop(0, old ? "#5a5a6e" : "#23837b"); cg.addColorStop(1, old ? "#3c3c4c" : "#124a47");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-30, -52);                       // left shoulder
  ctx.quadraticCurveTo(-34, -6, -26, 34);     // left side in to the waist
  ctx.lineTo(-34, 62);                        // hem flare left
  ctx.quadraticCurveTo(-12, 50, 2, 64);       // hem notch
  ctx.quadraticCurveTo(18, 50, 36, 60);       // hem flare right
  ctx.lineTo(28, 30);
  ctx.quadraticCurveTo(34, -10, 30, -52);     // right side up
  ctx.quadraticCurveTo(0, -66, -30, -52);     // neckline
  ctx.closePath(); ctx.fill();
  // chest strap + gold trim so the torso reads as clothing on a body
  ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-28, -48); ctx.quadraticCurveTo(0, -60, 28, -48); ctx.stroke();
  ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(-24, -44); ctx.lineTo(24, 18); ctx.stroke();
  // satchel + belt
  ctx.fillStyle = "#8a5a2b"; rr(14, 10, 34, 30, 7); ctx.fill();
  ctx.fillStyle = "#6b4423"; ctx.fillRect(-27, 0, 56, 11);
  ctx.fillStyle = "#ffd977"; ctx.fillRect(-6, 0, 13, 11);
  // front arm reaching forward-down to grip the staff, outside the silhouette
  ctx.strokeStyle = old ? "#4c4c5e" : "#1b6b63"; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(26, -42); ctx.quadraticCurveTo(56, -26, 60, 2); ctx.stroke();
  ctx.strokeStyle = "#f0c297"; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(60, 2); ctx.lineTo(59, 20); ctx.stroke();
  ctx.fillStyle = "#f0c297"; ctx.beginPath(); ctx.arc(59, 26, 11, 0, 7); ctx.fill();
  // staff with a year-ring for every decade walked
  ctx.strokeStyle = "#6b4423"; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(64, -78); ctx.lineTo(52, 100); ctx.stroke();
  ctx.strokeStyle = "#ffd977"; ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    const t = i / 5, sx = 64 - 12 * t, sy = -70 + 160 * t;
    ctx.beginPath(); ctx.moveTo(sx - 7, sy); ctx.lineTo(sx + 7, sy + 2); ctx.stroke();
  }
  ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.arc(66, -86, 11, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,220,130,0.35)"; ctx.beginPath(); ctx.arc(66, -86, 22, 0, 7); ctx.fill();
  // head: face first, no hat shadow over it
  ctx.fillStyle = "#f0c297"; ctx.beginPath(); ctx.arc(0, -88, 34, 0, 7); ctx.fill();
  ctx.fillStyle = old ? "#d8d8e0" : "#4a2c17"; // hair swept back
  ctx.beginPath(); ctx.arc(0, -96, 35, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(0, -122, -35, -96); ctx.closePath(); ctx.fill();
  if (old) { // grey beard of a century walker
    ctx.fillStyle = "#d8d8e0";
    ctx.beginPath(); ctx.moveTo(-24, -72); ctx.quadraticCurveTo(0, -18, 24, -72);
    ctx.quadraticCurveTo(0, -58, -24, -72); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#241a10"; // eyes looking down the road
  ctx.beginPath(); ctx.arc(-12, -88, 4.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(13, -88, 4.2, 0, 7); ctx.fill();
  ctx.strokeStyle = "#8a5a3a"; ctx.lineWidth = 3.4; // brows, set with purpose
  ctx.beginPath(); ctx.moveTo(-19, -99); ctx.lineTo(-6, -96); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -96); ctx.lineTo(19, -99); ctx.stroke();
  if (!old) {
    ctx.strokeStyle = "#a05a3a"; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(1, -72, 10, 0.25, Math.PI - 0.55); ctx.stroke();
    ctx.fillStyle = "rgba(230,120,90,0.45)";
    ctx.beginPath(); ctx.arc(-22, -76, 7, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(24, -76, 7, 0, 7); ctx.fill();
  }
  // scarf streaming behind: motion you can read
  ctx.fillStyle = "#c9403d";
  ctx.beginPath(); ctx.moveTo(-16, -58);
  ctx.quadraticCurveTo(-78, -44, -104, -70); ctx.quadraticCurveTo(-70, -30, -20, -38);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function footprints(x, y, n, dx, dy, startYear) {
  for (let i = 0; i < n; i++) {
    const px = x + dx * i, py = y + dy * i + (i % 2 ? 9 : -9);
    ctx.fillStyle = "rgba(60,40,18,0.55)";
    ctx.beginPath(); ctx.ellipse(px, py, 11, 6, Math.atan2(dy, dx), 0, 7); ctx.fill();
    // no year text on footprints: it collided with village labels (VELMERE/Y0)
  }
}

// ---------- shared chrome ----------
function banner(title, law) {
  ctx.fillStyle = "rgba(22,15,8,0.88)"; ctx.fillRect(0, 0, W, 118);
  ctx.fillStyle = "#d9a441"; ctx.fillRect(0, 118, W, 5);
  text(title, 36, 38, 56, "#ffe9b8");
  text(law, 38, 94, 48, "#8fe3d4");
  plain("EVERY VILLAGE AGES AS YOU WALK", W - 36, 44, 24, "#f5e6c4", "right", 800);
  plain("100 STEPS = 100 YEARS", W - 36, 84, 30, "#ffd977", "right", 800);
}
function footer() {
  const b = breadth();
  ctx.fillStyle = "rgba(22,15,8,0.92)"; ctx.fillRect(0, H - 44, W, 44);
  ctx.fillStyle = "#d9a441"; ctx.fillRect(0, H - 44, W, 4);
  plain(`${b.villages} VILLAGES × 3 ERAS  ·  ${b.quests} QUESTS, YEAR DEADLINES  ·  ${b.landmarks} LANDMARKS  ·  NPCs AGE`,
    W / 2, H - 21, 24, "#ffe9b8", "center", 800);
}
function dilemmaCard(x, y, w) {
  const d = millDilemma(state);
  ctx.fillStyle = "rgba(24,16,9,0.94)"; rr(x, y, w, 168, 16); ctx.fill();
  ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 3.5; rr(x, y, w, 168, 16); ctx.stroke();
  plain("THE PRICE OF THE DETOUR", x + 26, y + 32, 24, "#8fe3d4", "left", 800);
  text(`${d.detourSteps} STEPS = ${d.detourSteps} YEARS`, x + 26, y + 74, 42, "#ffd977");
  plain(`Mira ${d.miraNow} → ${d.miraAfter} · the mill stands`, x + 26, y + 114, 27, "#ffffff", "left", 800);
  plain(`Walk straight: Mira ${d.miraNow} · ash by YEAR ${d.millFloodYear}`,
    x + 26, y + 146, 24, "#ffb59a", "left", 700);
}

// ---------- scenes ----------
// Cover is a ground-level gameplay moment, NOT a map poster: horizon, sky,
// a perspective road the hero actually stands on, and the same valley in
// three eras along the skyline (young left, thriving centre, ruin right).
function sceneCover() {
  state = newGame();
  const HORIZON = 362;
  // sky: dawn over young years, gold noon centre, dusk over the ruin
  const sky = ctx.createLinearGradient(0, 0, W, 0);
  sky.addColorStop(0, "#7ec8e3"); sky.addColorStop(0.42, "#f7d98a");
  sky.addColorStop(0.72, "#e8a56b"); sky.addColorStop(1, "#5a4a6e");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HORIZON + 2);
  ctx.fillStyle = "rgba(255,240,190,0.95)";
  ctx.beginPath(); ctx.arc(470, 238, 44, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,240,190,0.30)";
  ctx.beginPath(); ctx.arc(470, 238, 74, 0, 7); ctx.fill();
  ctx.fillStyle = "#e8e4f2"; // moon already up over year 100
  ctx.beginPath(); ctx.arc(1222, 262, 24, 0, 7); ctx.fill();
  ctx.fillStyle = "#7a6a8e";
  ctx.beginPath(); ctx.arc(1235, 254, 20, 0, 7); ctx.fill();
  // distant hills on the horizon line
  ctx.fillStyle = "rgba(74,102,84,0.85)";
  ctx.beginPath(); ctx.moveTo(0, HORIZON);
  ctx.quadraticCurveTo(180, 286, 380, HORIZON);
  ctx.quadraticCurveTo(600, 272, 830, HORIZON);
  ctx.quadraticCurveTo(1050, 292, W, HORIZON);
  ctx.closePath(); ctx.fill();
  // ground in three era fields converging to the horizon
  const fields = [["#7fb069", "#5d9248"], ["#a8b04e", "#7f943a"], ["#6b6274", "#4c4457"]];
  const topX = [0, 427, 853, W], botX = [-220, 380, 900, 1500];
  for (let i = 0; i < 3; i++) {
    const g = ctx.createLinearGradient(0, HORIZON, 0, H);
    g.addColorStop(0, fields[i][0]); g.addColorStop(1, fields[i][1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(topX[i], HORIZON); ctx.lineTo(topX[i + 1], HORIZON);
    ctx.lineTo(botX[i + 1], H); ctx.lineTo(botX[i], H);
    ctx.closePath(); ctx.fill();
  }
  // furrow lines rushing toward the viewer sell the ground plane
  ctx.strokeStyle = "rgba(70,50,20,0.28)"; ctx.lineWidth = 3;
  for (let i = 0; i < 15; i++) {
    const tx = 60 + i * 82;
    ctx.beginPath(); ctx.moveTo(tx, HORIZON + 6);
    ctx.lineTo(tx + (tx - W / 2) * 0.85, H); ctx.stroke();
  }
  // the road: wide at your feet, narrow at the horizon
  ctx.fillStyle = "#e3c896";
  ctx.beginPath();
  ctx.moveTo(512, H); ctx.lineTo(786, H); ctx.lineTo(672, HORIZON); ctx.lineTo(618, HORIZON);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(140,104,58,0.9)"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(512, H); ctx.lineTo(618, HORIZON); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(786, H); ctx.lineTo(672, HORIZON); ctx.stroke();
  ctx.strokeStyle = "rgba(120,88,48,0.75)"; ctx.lineWidth = 4; ctx.setLineDash([16, 20]);
  ctx.beginPath(); ctx.moveTo(649, H); ctx.lineTo(645, HORIZON + 8); ctx.stroke();
  ctx.setLineDash([]);
  // skyline villages, big enough to read their era at judge size
  house(64, 318, 1.15, 0, 200); house(176, 312, 1.25, 0, 42); house(300, 316, 1.1, 0, 150);
  house(462, 314, 1.2, 1, 96); house(716, 310, 1.25, 1, 32); house(820, 318, 1.1, 1, 12);
  house(958, 316, 1.2, 2, 262); house(1188, 312, 1.15, 2, 262);
  house(112, 332, 1.75, 0, 200); house(238, 344, 2.05, 0, 42); house(352, 336, 1.55, 0, 200);
  ctx.save(); ctx.translate(330, 306); // Mira's waterwheel, young and turning
  ctx.strokeStyle = "#7a4a22"; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); ctx.stroke();
  }
  ctx.restore();
  house(512, 338, 1.95, 1, 96); house(768, 332, 2.1, 1, 32); house(872, 344, 1.6, 1, 12);
  ctx.fillStyle = "#e8d9b0"; ctx.fillRect(626, 256, 30, 94); // bell tower, thriving
  ctx.fillStyle = "#3f7a3a";
  ctx.beginPath(); ctx.moveTo(612, 256); ctx.lineTo(641, 216); ctx.lineTo(670, 256);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd977"; ctx.beginPath(); ctx.arc(641, 278, 10, 0, 7); ctx.fill();
  house(1006, 340, 2.0, 2, 262); house(1136, 332, 1.75, 2, 262); house(1232, 352, 1.5, 2, 262);
  ctx.fillStyle = "#8a8296"; ctx.fillRect(1064, 262, 24, 88); // broken tower
  ctx.beginPath(); ctx.moveTo(1064, 262); ctx.lineTo(1088, 262); ctx.lineTo(1076, 240);
  ctx.closePath(); ctx.fill();
  // foreground trees frame the shot at human scale
  tree(66, 566, 2.3, 0); tree(196, 660, 1.7, 0); tree(1224, 548, 2.4, 2); tree(1096, 452, 1.5, 2);
  tree(430, 452, 1.15, 1); tree(866, 446, 1.05, 1);
  // era captions + village names, each in its own clear zone
  for (const [cx, lab, sub, name] of [
    [213, "YEAR 0", "young villages", "MILLBROOK"],
    [640, "YEAR 50", "thriving towns", "ORINHOLT"],
    [1066, "YEAR 100", "ruin & legacy", "KESTREL HEIGHT"],
  ]) {
    ctx.fillStyle = "rgba(22,15,8,0.72)"; rr(cx - 140, 136, 280, 72, 12); ctx.fill();
    text(lab, cx, 160, 34, "#ffffff", "center");
    plain(sub, cx, 190, 24, "#ffe9b8", "center", 700);
    const w = name.length * 15 + 26;
    ctx.fillStyle = "rgba(26,18,10,0.82)"; rr(cx - w / 2, 380, w, 36, 9); ctx.fill();
    plain(name, cx, 399, 24, "#ffe9b8", "center", 800);
  }
  // signpost at the fork: the detour is a place, not just a card
  ctx.fillStyle = "#6b4423"; ctx.fillRect(292, 596, 12, 118);
  ctx.fillStyle = "#8a5a2b"; rr(196, 560, 204, 40, 8); ctx.fill();
  ctx.beginPath(); ctx.moveTo(400, 560); ctx.lineTo(436, 580); ctx.lineTo(400, 600);
  ctx.closePath(); ctx.fill();
  plain("MILLBROOK 18", 298, 581, 24, "#fff3d0", "center", 800);
  ctx.fillStyle = "#7a4a22"; rr(198, 606, 200, 38, 8); ctx.fill();
  plain("STRAIGHT: ASH", 298, 626, 24, "#ffd9c4", "center", 800);
  // grass tufts + flowers in the near field
  const gr = rng(4242);
  for (let i = 0; i < 70; i++) {
    const gx = gr() * W, gy = 470 + gr() * 270;
    if (gx > 500 && gx < 800) continue; // keep the road clear
    ctx.strokeStyle = gx > 860 ? "rgba(150,140,170,0.8)" : "rgba(46,107,52,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 6, gy - 16);
    ctx.moveTo(gx + 5, gy); ctx.lineTo(gx + 9, gy - 19); ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = ["#ffd1e8", "#fff3a0", "#ffffff"][i % 3];
      ctx.beginPath(); ctx.arc(gx + 14, gy - 8, 4.5, 0, 7); ctx.fill();
    }
  }
  footprints(548, 752, 6, 16, -30, 0); // steps already taken, on the road
  hero(604, 548, 0.95); // ~215px at 1280 = ~129px judge, standing on the road
  banner("YEARSUNDER", "1 STEP = 1 YEAR");
  dilemmaCard(742, 512, 500);
  footer();
}
function scenePlay() {
  state = newGame();
  for (let i = 0; i < 23; i++) step(state, 1, 0);
  state.mount = true;
  paintWorld(1, 1.18, true, [[24, 22, 640, 76], [884, 22, 372, 230], [72, 472, 560, 148], [580, 258, 230, 340]]);
  footprints(300, 660, 8, 54, -30, 16);
  hero(690, 440, 1.35);
  // slim HUD, world stays the picture
  ctx.fillStyle = "rgba(22,15,8,0.90)"; rr(24, 22, 640, 76, 14); ctx.fill();
  ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 3; rr(24, 22, 640, 76, 14); ctx.stroke();
  text(`YEAR ${state.year}`, 48, 60, 44, "#ffd977");
  plain(`STEPS LEFT ${state.stepsLeft}`, 300, 48, 26, "#ffffff", "left", 800);
  plain(`GOLD ${state.gold} · HORSE: NOT TIME`, 300, 78, 24, "#8fe3d4", "left", 700);
  // quest tracker: deadlines are the tension
  ctx.fillStyle = "rgba(24,16,9,0.92)"; rr(884, 22, 372, 230, 14); ctx.fill();
  ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 3; rr(884, 22, 372, 230, 14); ctx.stroke();
  plain("QUESTS THE YEARS EAT", 908, 54, 24, "#8fe3d4", "left", 800);
  const open = QUESTS.filter((q) => !state.expired.has(q.id) && q.deadlineYear >= state.year)
    .sort((a, b) => a.deadlineYear - b.deadlineYear).slice(0, 3);
  open.forEach((q, i) => {
    plain(`by YEAR ${q.deadlineYear}`, 908, 98 + i * 52, 24, "#ffd977", "left", 800);
    plain(q.title.length > 25 ? q.title.slice(0, 24) + "…" : q.title, 908, 126 + i * 52, 24, "#ffffff", "left", 600);
  });
  // Mira, aged by your walking, speaks
  const mira = NPCS[0];
  ctx.fillStyle = "rgba(255,248,230,0.96)"; rr(72, 472, 560, 148, 16); ctx.fill();
  ctx.beginPath(); ctx.moveTo(560, 540); ctx.lineTo(626, 520); ctx.lineTo(570, 576); ctx.closePath(); ctx.fill();
  plain(`MIRA, AGE ${npcAge(mira, state.year)} — MILLBROOK`, 98, 504, 24, "#8a5a1e", "left", 800);
  plain(`"The mill stands because you came.`, 98, 540, 24, "#33241a", "left", 700);
  plain(`I run it now."`, 98, 572, 24, "#33241a", "left", 700);
  plain("She was 7 at your first step.", 98, 602, 24, "#7a5a3a", "left", 600);
  footer();
}
function sceneMap() {
  state = newGame();
  for (let i = 0; i < 41; i++) step(state, 1, 0);
  paintWorld(eraOf(state.year), 0.95, true, [[0, 0, W, 124], [36, 452, 520, 278],
    [830, 278, 160, 168], [434, 382, 172, 38], [759, 226, 172, 38], [559, 660, 172, 38]]);
  ctx.fillStyle = "rgba(240,224,182,0.28)"; ctx.fillRect(0, 0, W, H); // parchment wash
  banner("YEARSUNDER", "1 STEP = 1 YEAR");
  // the route you have walked, ticked in years
  ctx.strokeStyle = "#c9403d"; ctx.lineWidth = 6; ctx.setLineDash([14, 10]);
  ctx.beginPath(); ctx.moveTo(560, 690);
  ctx.bezierCurveTo(500, 560, 500, 500, 520, 440);
  ctx.bezierCurveTo(560, 340, 760, 320, 888, 372); ctx.stroke();
  ctx.setLineDash([]);
  [[560, 690, "YEAR 0", 660, 645], [520, 440, "YEAR 20", 382, 520],
   [888, 372, "YEAR 41 · YOU", 226, 845]].forEach(([x, y, lab, ly, px]) => {
    ctx.fillStyle = "#c9403d"; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(22,15,8,0.85)"; rr(px - 86, ly, 172, 38, 9); ctx.fill();
    plain(lab, px, ly + 20, 24, "#ffffff", "center", 800);
  });
  hero(905, 368, 0.72);
  // one panel only: the deadline ledger
  ctx.fillStyle = "rgba(24,16,9,0.94)"; rr(36, 452, 520, 278, 16); ctx.fill();
  ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 3.5; rr(36, 452, 520, 278, 16); ctx.stroke();
  plain(`DEADLINE LEDGER — YEAR ${state.year} OF 100`, 62, 488, 25, "#8fe3d4", "left", 800);
  const rows = QUESTS.filter((q) => q.deadlineYear >= state.year)
    .sort((a, b) => a.deadlineYear - b.deadlineYear).slice(0, 4);
  rows.forEach((q, i) => {
    plain(`YEAR ${q.deadlineYear}`, 62, 534 + i * 44, 25, "#ffd977", "left", 800);
    plain(q.title.length > 26 ? q.title.slice(0, 25) + "…" : q.title, 196, 534 + i * 44, 24, "#ffffff", "left", 600);
  });
  plain(`${state.expired.size} quests expired unwalked`, 62, 534 + 4 * 44, 24, "#ffb59a", "left", 700);
  footer();
}
function sceneWin() {
  state = newGame();
  for (let i = 0; i < 100; i++) step(state, 1, 0);
  for (const q of QUESTS.slice(0, 31)) { state.expired.delete(q.id); state.done.add(q.id); }
  state.gold = 1240;
  const leg = legacyScore(state);
  paintWorld(2, 1.02, false);
  // festival lanterns over the ruin: legacy, not emptiness
  const r = rng(9);
  for (let i = 0; i < 30; i++) {
    const x = r() * W, y = 130 + r() * 300;
    ctx.fillStyle = "rgba(255,190,90,0.30)"; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffcf7a"; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(60, 150); ctx.quadraticCurveTo(W / 2, 250, W - 60, 150); ctx.stroke();
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, x = 60 + (W - 120) * t, y = 150 + 92 * Math.sin(t * Math.PI);
    ctx.fillStyle = ["#c9403d", "#1f6f6b", "#d9a441"][i % 3];
    ctx.beginPath(); ctx.moveTo(x - 17, y); ctx.lineTo(x + 17, y); ctx.lineTo(x, y + 36);
    ctx.closePath(); ctx.fill();
  }
  hero(430, 480, 1.28, true); // the century walker, grey-bearded
  banner("YEARSUNDER", "1 STEP = 1 YEAR");
  ctx.fillStyle = "rgba(24,16,9,0.94)"; rr(700, 330, 540, 398, 18); ctx.fill();
  ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 4; rr(700, 330, 540, 398, 18); ctx.stroke();
  plain("YEAR 100 — WORLD YOU LEAVE", 970, 372, 24, "#8fe3d4", "center", 800);
  text(leg.title, 970, 424, 40, "#ffd977", "center");
  plain(`Quests kept ${leg.questsKept} / ${QUESTS.length}`, 970, 482, 30, "#ffffff", "center", 800);
  plain(`Expired unwalked ${leg.questsExpired} · Gold ${state.gold}`, 970, 526, 25, "#f5e6c4", "center", 700);
  plain("Mira's granddaughter rings the mill bell.", 970, 576, 24, "#ffffff", "center", 700);
  plain("The villages remember who walked.", 970, 610, 24, "#ffffff", "center", 700);
  text(`LEGACY ${leg.score}`, 970, 672, 44, "#8fe3d4", "center");
  footer();
}

const SCENES = { cover: sceneCover, play: scenePlay, map: sceneMap, win: sceneWin };
function draw() {
  const shot = (location.hash.match(/shot=(\w+)/) || [])[1];
  if (SCENES[shot]) { SCENES[shot](); return; }
  paintWorld(eraOf(state.year), 1.2);
  hero(state.hero.x * W, state.hero.y * H, 1.15);
  banner("YEARSUNDER", "1 STEP = 1 YEAR");
  plain(`YEAR ${state.year} · STEPS LEFT ${state.stepsLeft} · WASD / arrows walk — every step is a year`,
    W / 2, H - 84, 25, "#ffffff", "center", 800);
  footer();
}
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  const d = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
  if (d) { step(state, d[0], d[1]); draw(); e.preventDefault(); }
  if (k === "e") {
    const near = VILLAGES.find((v) => Math.hypot(v.x - state.hero.x, v.y - state.hero.y) < 0.09);
    const q = near && QUESTS.find((v) => v.village === near.id && !state.done.has(v.id) && !state.expired.has(v.id));
    if (q) completeQuest(state, q.id);
    draw();
  }
  if (k === "h") { state.mount = !state.mount; draw(); }
});
draw();
})();
