function reset() {
  balls = [];
  bins = new Array(BINS).fill(0);
  binHue = Array.from({ length: BINS }, () => []);
  spawned = 0;
  landed = 0;
  spawnAcc = 0;
  running = false;
  startBtn.textContent = 'スタート';
  lastTime = null;
  hideAnalysis();
  layout();
  updateStatus();
}

function updateStatus() {
  statusEl.textContent = `${landed} / ${TOTAL}`;
}

function spawn() {
  // 14回、50:50で左右に振り分け
  const path = [];
  let rights = 0;
  for (let r = 0; r < ROWS; r++) {
    const right = Math.random() < 0.5;
    path.push(right);
    if (right) rights++;
  }
  const pending = balls.filter(b => b.bin === rights && !b.done).length;
  const bounce = path.map(() => 0.12 + Math.random() * 0.4);      // ピンで跳ね上がる高さ（段間隔比）
  const wobble = path.map(() => (Math.random() - 0.5) * 0.5);     // 横方向のぶれ（箱幅比）
  const hue = (spawned / (TOTAL - 1)) * 270;                      // 赤→紫
  balls.push({ path, bounce, wobble, hue, bin: rights, slot: bins[rights] + pending, t: 0, done: false });
  spawned++;
}

// 経過時間tでのボール位置
function ballPos(b) {
  const pts = [{ x: binCenterX(ROWS / 2), y: pinTop - rowH * 0.3 }];
  let rights = 0;
  for (let r = 0; r < ROWS; r++) {
    pts.push({ x: pinX(r, rights), y: pinY(r) - ballD / 2 - 2 });
    if (b.path[r]) rights++;
  }
  const target = slotPos(b.bin, b.slot);
  const segs = pts.length;                 // 最後の1区間は箱への落下
  const idx = Math.min(Math.floor(b.t / SEG_TIME), segs - 1);
  const p0 = pts[idx];
  const f = Math.min((b.t - idx * SEG_TIME) / SEG_TIME, 1);
  if (idx + 1 < segs) {
    const p1 = pts[idx + 1];
    // ピンで弾かれて跳ね上がり、放物線を描いて次のピンへ
    const r = idx - 1;
    const bh = r >= 0 ? b.bounce[r] * rowH : 0.2 * rowH;
    const wb = r >= 0 ? b.wobble[r] * binW : 0;
    const s = f * f * (3 - 2 * f);
    return {
      x: p0.x + (p1.x - p0.x) * s + wb * Math.sin(Math.PI * f),
      y: p0.y + (p1.y - p0.y) * f * f - bh * 4 * f * (1 - f) * (1 - f)
    };
  }
  return { x: p0.x + (target.x - p0.x) * f, y: p0.y + (target.y - p0.y) * f * f };
}

function step(dt) {
  if (spawned < TOTAL) {
    spawnAcc += dt * SPAWN_RATE;
    while (spawnAcc >= 1 && spawned < TOTAL) { spawn(); spawnAcc -= 1; }
  }
  for (const b of balls) {
    if (b.done) continue;
    b.t += dt;
    if (b.t >= SEG_TIME * (ROWS + 1)) {
      b.done = true;
      binHue[b.bin][b.slot] = b.hue;
      bins[b.bin]++;
      landed++;
    }
  }
  updateStatus();
  if (landed >= TOTAL) {
    running = false;
    startBtn.textContent = 'スタート';
    showAnalysis();
  }
}
