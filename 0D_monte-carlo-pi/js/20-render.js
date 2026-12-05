function draw() {
  ctx.clearRect(0, 0, W, H);

  // 正方形と円
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(sqX, sqY, sqS, sqS);
  ctx.strokeStyle = '#666';
  ctx.lineWidth = 2;
  ctx.strokeRect(sqX, sqY, sqS, sqS);
  ctx.beginPath();
  ctx.arc(toX(0), toY(0), sqS / 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(74,144,226,0.10)';
  ctx.fill();
  ctx.strokeStyle = '#4a90e2';
  ctx.stroke();

  drawFormula();
  if (showDist) drawDistributions();

  const r = Math.max(1.2, Math.min(2.4, sqS / 220));
  // 着弾済み
  for (const b of balls) {
    if (!b.done) continue;
    ctx.globalAlpha = b.in ? 1 : 0.55;
    if (paintMode) { drawSplat(b, Math.max(2, sqS / 300)); continue; }
    ctx.fillStyle = `hsl(${b.hue}, 85%, 55%)`;
    ctx.beginPath();
    ctx.arc(toX(b.x), toY(b.y), r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 飛行中：手前（視聴者側）から放物線を描いて奥のターゲットへ。遠ざかるほど小さくなる
  ctx.globalAlpha = 1;
  const big = Math.max(8, sqS / 55);
  const sx = W / 2, sy = Math.min(H - 8, sqY + sqS + 70);
  for (const b of balls) {
    if (b.done) continue;
    const f = b.t / FALL_TIME;
    const tx = toX(b.x), ty = toY(b.y);
    const arc = 0.35 * Math.hypot(tx - sx, ty - sy) + 30;
    const x = sx + (tx - sx) * f;
    const y = sy + (ty - sy) * f - arc * 4 * f * (1 - f);
    const rad = r + (big - r) * (1 - f) * (1 - f);
    ctx.fillStyle = `hsl(${b.hue}, 85%, 55%)`;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }  ctx.globalAlpha = 1;
  drawGuide();
}
// 理論式（分数表記）。トークン：文字列 または {n, d}（分子・分母）
function drawFormula() {
  const fs = Math.max(13, Math.min(30, sqS / 20));
  const font = `${fs}px sans-serif`;
  ctx.font = font;
  const tokens = [
    'P = ', { n: '円の面積', d: '正方形の面積' }, ' = ',
    { n: 'π × 1²', d: '2 × 2' }, ' = ', { n: 'π', d: '4' }
  ];
  const wid = tk => typeof tk === 'string'
    ? ctx.measureText(tk).width
    : Math.max(ctx.measureText(tk.n).width, ctx.measureText(tk.d).width) + fs * 0.5;
  const total = tokens.reduce((s, tk) => s + wid(tk), 0);
  const cx = toX(0), cy = toY(0);
  const boxW = Math.max(total, sqS * 0.5) + fs * 1.5, boxH = fs * 5.4;

  ctx.save();
  
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.font = `${fs * 0.75}px sans-serif`;
  ctx.fillText('半径 1 の円に、弾が当たる確率は', cx, cy - boxH / 2 + fs * 0.9);

  ctx.font = font;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.5;
  let x = cx - total / 2;
  const my = cy + fs * 0.9;
  for (const tk of tokens) {
    const w = wid(tk);
    if (typeof tk === 'string') {
      ctx.textAlign = 'left';
      ctx.fillText(tk, x, my);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(tk.n, x + w / 2, my - fs * 0.62);
      ctx.fillText(tk.d, x + w / 2, my + fs * 0.62);
      ctx.beginPath();
      ctx.moveTo(x + 2, my);
      ctx.lineTo(x + w - 2, my);
      ctx.stroke();
    }
    x += w;
  }
  ctx.restore();
}
// 数値積分（中点法）
function integrate(f, a, b, steps = 40) {
  let s = 0;
  const h = (b - a) / steps;
  for (let k = 0; k < steps; k++) s += f(a + (k + 0.5) * h) * h;
  return s;
}

// 分布グラフ欄：x, y, r, θ（灰＝円の内側、赤＝円の外側を上に積む）
function drawDistributions() {
  const B = HIST_BINS, RMAX = 1.5;
  const mk = () => ({ in: new Array(B).fill(0), out: new Array(B).fill(0) });
  const X = mk(), Y = mk(), R = mk(), T = mk();
  let n = 0;
  const idx = (v, lo, hi) => Math.max(0, Math.min(B - 1, Math.floor((v - lo) / (hi - lo) * B)));
  for (const b of balls) {
    if (!b.done) continue;
    n++;
    const k = b.in ? 'in' : 'out';
    X[k][idx(b.x, -1, 1)]++;
    Y[k][idx(b.y, -1, 1)]++;
    R[k][idx(Math.hypot(b.x, b.y), 0, RMAX)]++;
    T[k][idx(Math.atan2(b.y, b.x), -Math.PI, Math.PI)]++;
  }
  // 正方形[-1,1]²に一様な点の理論値
  const uni = new Array(B).fill(n / B);
  // r：半径rの円周のうち正方形内にある角度 ×r/4 が密度
  const fr = r => r > Math.SQRT2 ? 0 : r * (r <= 1 ? 2 * Math.PI : 2 * Math.PI - 8 * Math.acos(1 / r)) / 4;
  const rExp = Array.from({ length: B }, (_, i) => n * integrate(fr, i * RMAX / B, (i + 1) * RMAX / B));
  // θ：向きθの半直線が正方形内で伸びる長さR(θ)から密度 R²/2/4（対角線方向が多い）
  const ft = t => { const m = Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))); return 1 / (m * m) / 8; };
  const tExp = Array.from({ length: B }, (_, i) => n * integrate(ft, -Math.PI + i * 2 * Math.PI / B, -Math.PI + (i + 1) * 2 * Math.PI / B));
  const panels = [
    { title: 'x の分布', d: X, e: uni, lo: '-1', hi: '+1' },
    { title: 'y の分布', d: Y, e: uni, lo: '-1', hi: '+1' },
    { title: 'r の分布', d: R, e: rExp, lo: '0', hi: '1.5' },
    { title: 'θ の分布', d: T, e: tExp, lo: '-π', hi: '+π' }
  ];
  // 2×2配置
  const gap = 18;
  const w = (colW - 24 - gap) / 2, bw = w / B;
  const ph = Math.min(panelH / 2 - 10, w * 1.3 + 44);
  const gridTop = panelTop + (panelH - 2 * ph) / 2;

  ctx.save();
  panels.forEach((p, k) => {
    const x0 = colX + 4 + (k % 2) * (w + gap);
    const top = gridTop + Math.floor(k / 2) * ph, base = top + ph - 20, len = ph - 44;
    // 期待値の1.5倍を最低の目盛にして、ばらつきが強調されすぎないようにする
    const max = Math.max(Math.max(...p.d.in.map((v, i) => v + p.d.out[i])) * 1.1, Math.max(...p.e) * 1.5, 1);
    ctx.fillStyle = '#ccc';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(p.title, x0, top + 2);
    for (let i = 0; i < B; i++) {
      const hi = p.d.in[i] / max * len, ho = p.d.out[i] / max * len;
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(x0 + i * bw + 1, base - hi, bw - 2, hi);
      ctx.fillStyle = 'rgba(255,90,80,0.8)';
      ctx.fillRect(x0 + i * bw + 1, base - hi - ho, bw - 2, ho);
    }
    ctx.strokeStyle = '#ffd83c';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    p.e.forEach((v, i) => {
      const y = base - v / max * len;
      if (i === 0) ctx.moveTo(x0, y); else ctx.lineTo(x0 + i * bw, y);
      ctx.lineTo(x0 + (i + 1) * bw, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#666';
    ctx.beginPath(); ctx.moveTo(x0, base); ctx.lineTo(x0 + w, base); ctx.stroke();
    ctx.fillStyle = '#888';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left'; ctx.fillText(p.lo, x0, base + 3);
    ctx.textAlign = 'right'; ctx.fillText(p.hi, x0 + w, base + 3);
  });
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#ffd83c';
  const lx = colX + 4 + 2 * w + gap, ly = gridTop + 2 * ph + 4;
  ctx.fillText('点線＝ランダムなら期待される理論値', lx, ly + 14);
  ctx.fillStyle = '#ff8a80';
  ctx.fillText('赤＝円の外側の点（灰＝内側）', lx, ly + 30);
  ctx.restore();
}