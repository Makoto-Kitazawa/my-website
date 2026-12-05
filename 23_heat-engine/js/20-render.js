const toPx = (V, p) => ({
  x: plot.x0 + V / AXIS_MAX * plot.size,
  y: plot.y0 - p / AXIS_MAX * plot.size
});

function layoutCanvas() {
  const dpr = window.devicePixelRatio || 1;
  S = wrap.clientWidth;
  canvas.width = S * dpr;
  canvas.height = S * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  updatePlot();
}

// 作図領域。計算表示中は、グラフの下に式を置く余白をとる
const CALC_H = 124;
function updatePlot() {
  const L = 44, B = 44 + (showCalc && state.mode === 'cycle' ? CALC_H : 0), margin = 14;
  plot.size = Math.min(S - L - margin, S - B - margin);
  plot.x0 = L;
  plot.y0 = S - B;
}
function polyline(pts, color, width, dash) {
  ctx.beginPath();
  pts.forEach((q, i) => { const c = toPx(q.V, q.p); i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y); });
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

// 曲線の中ほどに、進行方向を示す開いた「＜」形の矢印（曲線の接線方向に合わせる）
function arrowOnCurve(pts, color) {
  const m = Math.floor(pts.length / 2);
  const a = toPx(pts[m - 1].V, pts[m - 1].p), b = toPx(pts[m + 1].V, pts[m + 1].p), c = toPx(pts[m].V, pts[m].p);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(ang);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(2, 0);
  ctx.lineTo(-8, 8);
  ctx.stroke();
  ctx.restore();
}
const stateName = i => String.fromCharCode(65 + i);   // A, B, C ...

function draw(now) {
  updatePlot();
  ctx.clearRect(0, 0, S, S);
  const P = plot;

  // 碁盤の目（細線）
  ctx.strokeStyle = '#262626';
  ctx.lineWidth = 1;
  for (let v = GRID; v < AXIS_MAX; v += GRID) {
    const c = toPx(v, 0), r = toPx(0, v);
    ctx.beginPath(); ctx.moveTo(c.x, P.y0); ctx.lineTo(c.x, P.y0 - P.size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(P.x0, r.y); ctx.lineTo(P.x0 + P.size, r.y); ctx.stroke();
  }

  // 格子と軸
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#888';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i <= AXIS_MAX; i++) {
    const c = toPx(i, 0), r = toPx(0, i);
    ctx.strokeStyle = i === 0 ? '#aaa' : '#2e2e2e';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(c.x, P.y0); ctx.lineTo(c.x, P.y0 - P.size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(P.x0, r.y); ctx.lineTo(P.x0 + P.size, r.y); ctx.stroke();
    ctx.fillText(i, c.x, P.y0 + 6);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(i, P.x0 - 6, r.y);
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  }
  ctx.strokeStyle = '#aaa';
  ctx.lineWidth = 2;
  ctx.strokeRect(P.x0, P.y0 - P.size, P.size, P.size);
  ctx.fillStyle = '#ccc';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
  ctx.fillText('V', P.x0 + P.size, P.y0 + 38);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('p', P.x0 - 38, P.y0 - P.size - 4);

  // 確定した状態変化
  state.history.forEach(h => {
    const pts = segSamples(h);
    const col = state.mode === 'cycle' ? '#ffffff' : TYPES[h.type].color;   // 周回が確定したら白
    polyline(pts, col, 3.5);
    arrowOnCurve(pts, col);
  });
  // 補助線と目盛り
  if (state.mode === 'choose') {
    const T = TYPES[state.type];
    polyline(guidePoints(state.cur, state.type, state.slope), T.color, 2, [7, 5]);
    const snaps = snapPoints(state.cur, state.type, state.slope);
    snaps.forEach(s => {
      const c = toPx(s.V, s.p);
      const sel = state.sel && Math.abs(state.sel.p - s.p) + Math.abs(state.sel.V - s.V) < 1e-6;
      ctx.fillStyle = sel ? '#fff' : T.color;
      ctx.beginPath(); ctx.arc(c.x, c.y, sel ? 8 : 5, 0, Math.PI * 2); ctx.fill();
      if (sel) {
        ctx.strokeStyle = T.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(c.x, c.y, 12, 0, Math.PI * 2); ctx.stroke();
      }
    });
    if (state.sel) {
      const b = toPx(state.sel.V, state.sel.p);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.moveTo(b.x, P.y0); ctx.lineTo(b.x, b.y); ctx.lineTo(P.x0, b.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  drawCalc(now);

  // 状態の点
  state.history.forEach((h, i) => drawDot(h.from, stateName(i), '#bbb', 5));
  const cur = state.cur;
  const idx = state.history.length;
  const pulse = state.mode === 'idle' ? 1 + 0.25 * Math.sin(now / 300) : 1;
  if (state.mode === 'idle') {
    const c = toPx(cur.V, cur.p);
    ctx.strokeStyle = 'rgba(255,216,60,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, c.y, 14 * pulse, 0, Math.PI * 2); ctx.stroke();
  }
  if (state.mode === 'cycle' && state.cycle) {
    const q = cycleNow().q, c = toPx(q.V, q.p);
    ctx.fillStyle = '#ffd83c';
    ctx.shadowColor = '#ffd83c';
    ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    return;
  }
  const label = idx === 0 ? '(p₀, V₀)' : stateName(idx);
  drawDot(cur, label, '#ffd83c', 7);
}

function drawDot(q, label, color, r) {
  const c = toPx(q.V, q.p);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
  ctx.fillText(label, c.x + 10, c.y - 8);
}