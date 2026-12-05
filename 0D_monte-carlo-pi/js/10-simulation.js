function layout() {
  const dpr = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  splatCache.clear();
  const top = 80, bottom = H - 170;
  colW = showDist ? W * 0.46 : 0;
  sqS = Math.max(120, Math.min(W - 40 - colW, bottom - top));
  sqX = (W - sqS - colW) / 2;
  sqY = top + Math.max(0, (bottom - top - sqS) / 2);
  colX = sqX + sqS + 16;
  panelTop = top;
  panelH = bottom - top;
}

// 数学座標(-1〜1) → 画面座標
const toX = x => sqX + (x + 1) / 2 * sqS;
const toY = y => sqY + (1 - y) / 2 * sqS;

function reset() {
  balls = [];
  inside = 0;
  landed = 0;
  spawned = 0;
  spawnAcc = 0;
  running = false;
  lastTime = null;
  startBtn.textContent = 'スタート';
  layout();
  updateInfo();
}

function spawn() {
  // 正方形の中に一様ランダム（上下左右とも）
  const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1;
  balls.push({
    x, y, t: 0, done: false,
    in: x * x + y * y <= 1,
    shape: Math.floor(Math.random() * SPLAT_VARIANTS),
    rot: Math.random() * Math.PI * 2,
    hue: spawned / (TOTAL - 1) * 270   // 赤→紫
  });
  spawned++;
}

function step(dt) {
  spawnAcc += dt * SPAWN_RATE;
  while (spawnAcc >= 1 && spawned < TOTAL) { spawn(); spawnAcc -= 1; }
  for (const b of balls) {
    if (b.done) continue;
    b.t += dt;
    if (b.t >= FALL_TIME) { b.done = true; landed++; if (b.in) inside++; }
  }
  if (landed >= TOTAL) { running = false; startBtn.textContent = 'スタート'; }
  updateInfo();
}

function updateInfo() {
  statusEl.textContent = `${landed} / ${TOTAL}`;
  if (landed === 0) {
    resultEl.innerHTML = `<div class="sub">点が円の中に入った割合 × 4 が円周率の推定値になります（円の面積 π：正方形の面積 4）</div><div class="row"><span>真の円周率 π</span><span>${Math.PI.toFixed(6)}</span></div>`;
    return;
  }
  const p = inside / landed;
  const est = 4 * p;
  const err = est - Math.PI;
  const se = 4 * Math.sqrt(p * (1 - p) / landed);
  resultEl.innerHTML =
    `<div class="row"><span>円の中 ${inside} / ${landed}</span><span class="big">π ≈ ${est.toFixed(5)}</span></div>` +
    `<div class="row"><span>真の円周率 π</span><span>${Math.PI.toFixed(6)}</span></div>` +
    `<div class="row"><span>測定誤差</span><span class="err">${err >= 0 ? '+' : '−'}${Math.abs(err).toFixed(5)}（${(Math.abs(err) / Math.PI * 100).toFixed(2)}%）</span></div>` +
    `<div class="sub">標準誤差の目安 ±${se.toFixed(4)}</div>`;
}