// サイクルの自動運転：p-Vグラフ上の点・シリンダー図・熱の出入り

const SEG_SECONDS = 2.5;   // 1つの変化にかける時間
const SEG_SAMPLES = 80;    // 1つの変化の分割数
const cylCanvas = document.getElementById('cylCanvas');
const cctx = cylCanvas.getContext('2d');
let CW = 400, CH = 200;

const energyU = q => 1.5 * q.p * q.V;   // 単原子分子理想気体の内部エネルギー（p0V0 を単位とする）

// 1つの変化を点列にする
function segSamples(h) {
  const pts = [];
  for (let i = 0; i <= SEG_SAMPLES; i++) {
    const f = i / SEG_SAMPLES;
    if (h.type === 'isochoric') pts.push({ p: h.from.p + (h.to.p - h.from.p) * f, V: h.from.V });
    else {
      const V = h.from.V + (h.to.V - h.from.V) * f;
      pts.push({ p: endPoint(h.from, h.type, V / h.from.V, h.slope).p, V });
    }
  }
  // 数値誤差で終点がずれないようにそろえる
  pts[pts.length - 1] = { ...h.to };
  return pts;
}

// 各ステップの dU, W, Q を求め、サイクル全体の統計を作る
function buildCycle() {
  const segs = state.history.map(h => {
    const pts = segSamples(h);
    const steps = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dU = energyU(b) - energyU(a);
      const W = (a.p + b.p) / 2 * (b.V - a.V);
      steps.push({ dV: b.V - a.V, W, Q: dU + W });
    }
    return { type: h.type, pts, steps };
  });
  let Qin = 0, Qout = 0, W = 0, Umax = 0, Umin = Infinity, Vmax = 0;
  segs.forEach(s => {
    s.steps.forEach(st => { W += st.W; if (st.Q > 0) Qin += st.Q; else Qout -= st.Q; });
    s.pts.forEach(q => { Umax = Math.max(Umax, energyU(q)); Umin = Math.min(Umin, energyU(q)); Vmax = Math.max(Vmax, q.V); });
  });
  state.cycle = { segs, Qin, Qout, W, Umax, Umin, Vmax, t: 0 };
}

function startCycle() {
  buildCycle();
  setMode('cycle');
}

// 現在のアニメーション状態
function cycleNow() {
  const c = state.cycle;
  const n = c.segs.length;
  const pos = (c.t / SEG_SECONDS) % n;
  const si = Math.floor(pos);
  const f = (pos - si) * SEG_SAMPLES;
  const i = Math.min(SEG_SAMPLES - 1, Math.floor(f));
  const seg = c.segs[si];
  const a = seg.pts[i], b = seg.pts[i + 1];
  const g = f - i;
  const q = { p: a.p + (b.p - a.p) * g, V: a.V + (b.V - a.V) * g };
  // なめらかな熱・体積変化の向き：前後数ステップの平均
  let Q = 0, dV = 0, cnt = 0;
  for (let k = Math.max(0, i - 2); k <= Math.min(SEG_SAMPLES - 1, i + 2); k++) { Q += seg.steps[k].Q; dV += seg.steps[k].dV; cnt++; }
  return { q, seg, si, Q: Q / cnt * SEG_SAMPLES, dV: dV / cnt * SEG_SAMPLES };
}

let lastCycleTime = null;
const HOLD_MS = 5000;   // 計算表示中、1つの過程が終わるごとに待つ時間
function cycleTick(now) {
  const c = state.cycle;
  if (state.mode !== 'cycle' || !c) { lastCycleTime = null; return; }
  const dt = lastCycleTime === null ? 0 : Math.min((now - lastCycleTime) / 1000, 0.05);
  lastCycleTime = now;
  if (state.paused) { if (c.holdUntil > now) c.holdUntil += dt * 1000; return; }
  if (now < (c.holdUntil || 0)) return;
  const before = Math.floor(c.t / SEG_SECONDS);
  let nt = c.t + dt;
  const after = Math.floor(nt / SEG_SECONDS);
  if (showCalc && after > before) {
    nt = after * SEG_SECONDS;
    c.holdUntil = now + HOLD_MS;
    c.heldSeg = (after - 1) % c.segs.length;
  }
  c.t = nt;
}

// ---------- 計算の表示（内部エネルギー・仕事） ----------
const trim = v => String(parseFloat(v.toFixed(3)));
const factor = (x, sym) => Math.abs(x - 1) < 1e-9 ? sym : `${trim(x)}${sym}`;

// U = 3/2 · p · V を分数で描く（フォント24px）。above=true なら点の上、false なら下
function drawUFormula(q, P, above, rightSide, name) {
  const fs = 22;
  const parts = [['U', null, name], [' = ', null], ['3', '2'], [` · ${factor(q.p, 'p₀')} · ${factor(q.V, 'V₀')}`, null]];
  ctx.font = `${fs}px serif`;
  const wid = ([t, d, sub]) => d ? ctx.measureText('3').width + 8 : ctx.measureText(t).width + (sub ? fs * 0.7 : 0);
  const total = parts.reduce((s, p) => s + wid(p), 0);
  const x0 = Math.max(4, Math.min(S - total - 4, rightSide ? P.x - 6 : P.x - total + 6));
  const my = above ? P.y - 30 : P.y + 30;
  ctx.fillStyle = 'rgba(26,26,26,0.85)';
  ctx.fillRect(x0 - 4, my - fs * 0.95, total + 8, fs * 1.9);
  ctx.fillStyle = '#ff9a8a';
  ctx.strokeStyle = '#ff9a8a';
  ctx.lineWidth = 1.5;
  ctx.textBaseline = 'middle';
  let x = x0;
  parts.forEach(p => {
    const w = wid(p);
    if (p[1]) {
      ctx.textAlign = 'center';
      ctx.font = `${fs * 0.8}px serif`;
      ctx.fillText(p[0], x + w / 2, my - fs * 0.38);
      ctx.fillText(p[1], x + w / 2, my + fs * 0.4);
      ctx.beginPath(); ctx.moveTo(x + 1, my); ctx.lineTo(x + w - 1, my); ctx.stroke();
      ctx.font = `${fs}px serif`;
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(p[0], x, my);
      if (p[2]) {
        ctx.font = `${fs * 0.65}px serif`;
        ctx.fillText(p[2], x + ctx.measureText('U').width * 1.4, my + fs * 0.25);
        ctx.font = `${fs}px serif`;
      }
    }
    x += w;
  });
}

// ΔU = U終 − U始 の計算（グラフ上部）。過程が終わると結果の数値も出す
function drawDeltaU(seg, holding) {
  const c = state.cycle, n = c.segs.length;
  const i = c.segs.indexOf(seg);
  const a = stateName(i), b = stateName((i + 1) % n);
  const q0 = seg.pts[0], q1 = seg.pts[seg.pts.length - 1];
  const f = q => `3/2·${factor(q.p, 'p₀')}·${factor(q.V, 'V₀')}`;
  const dU = energyU(q1) - energyU(q0);
  const sign = dU > 1e-9 ? '+' : dU < -1e-9 ? '−' : '';
  const lines = [
    `ΔU = U${sub(b)} − U${sub(a)}（${a}→${b}）`,
    `   = ${f(q1)} − ${f(q0)}`,
    holding ? `   = ${sign}${Math.abs(dU).toFixed(2)} p₀V₀` : '   = …'
  ];
  ctx.save();
  ctx.font = 'bold 15px sans-serif';
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 16;
  const x = plot.x0 + 10, y = plot.y0 - plot.size + 10;
  ctx.fillStyle = 'rgba(26,26,26,0.9)';
  ctx.fillRect(x, y, w, lines.length * 22 + 10);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#ff9a8a';
  lines.forEach((l, k) => ctx.fillText(l, x + 8, y + 7 + k * 22));
  ctx.restore();
}
const sub = name => name;

function drawCalc(now) {
  const c = state.cycle;
  if (!showCalc || state.mode !== 'cycle' || !c) return;
  ctx.save();
  ctx.font = '12px sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  // 各点の内部エネルギー（計算前の式、分数表記）。サイクルの外側に向けて配置
  const cenV = c.segs.reduce((s, g) => s + g.pts[0].V, 0) / c.segs.length;
  const cenP = c.segs.reduce((s, g) => s + g.pts[0].p, 0) / c.segs.length;
  c.segs.forEach((s, i) => {
    const q = s.pts[0], P = toPx(q.V, q.p);
    drawUFormula(q, P, q.p >= cenP, q.V >= cenV, stateName(i));
  });
  // 仕事：その過程のp-Vグラフの下の面積（定積分）
  const holding = now < (c.holdUntil || 0);
  let seg, pts;
  if (holding) { seg = c.segs[c.heldSeg]; pts = seg.pts; }
  else {
    const info = cycleNow();
    seg = info.seg;
    const i = Math.min(SEG_SAMPLES - 1, Math.floor(((c.t / SEG_SECONDS) % c.segs.length - info.si) * SEG_SAMPLES));
    pts = [...seg.pts.slice(0, i + 1), info.q];
  }
  const Wseg = seg.steps.reduce((s, st) => s + st.W, 0);
  if (pts.length >= 2) {
    ctx.beginPath();
    pts.forEach((q, k) => { const p = toPx(q.V, q.p); k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
    const last = pts[pts.length - 1], first = pts[0];
    ctx.lineTo(toPx(last.V, 0).x, toPx(last.V, 0).y);
    ctx.lineTo(toPx(first.V, 0).x, toPx(first.V, 0).y);
    ctx.closePath();
    ctx.fillStyle = Wseg >= 0 ? 'rgba(126,231,135,0.35)' : 'rgba(255,143,163,0.35)';
    ctx.fill();
  }
  drawDeltaU(seg, holding);
  if (holding) {
    const first = seg.pts[0], last = seg.pts[seg.pts.length - 1];
    const mx = (first.V + last.V) / 2;
    const my = Math.abs(last.V - first.V) < 1e-9 ? first.p : Math.min(first.p, last.p) / 2;
    const P = toPx(mx, my);
    const txt = Math.abs(Wseg) < 1e-9 ? '仕事 W = 0（体積が変わらない）' : `仕事 W = ${Wseg > 0 ? '+' : '−'}${Math.abs(Wseg).toFixed(2)} p₀V₀（塗った面積）`;
    ctx.font = 'bold 15px sans-serif';
    const w = ctx.measureText(txt).width;
    const x = Math.max(4, Math.min(S - w - 14, P.x - w / 2)), y = P.y - 11;
    ctx.fillStyle = 'rgba(20,20,20,0.9)';
    ctx.fillRect(x - 6, y - 4, w + 12, 26);
    ctx.fillStyle = Wseg >= 0 ? '#7ee787' : '#ff8fa3';
    ctx.fillText(txt, x, y);
  }
  ctx.restore();
}
function cycleSummaryHTML() {
  const c = state.cycle;
  const eff = c.Qin > 0 ? c.W / c.Qin * 100 : 0;
  return `<b>サイクル完成！</b>（動いています）<br>` +
    `吸収した熱 Q<sub>in</sub> = ${fmt(c.Qin)}, 放出した熱 Q<sub>out</sub> = ${fmt(c.Qout)}<br>` +
    `外にした仕事 W = <span class="em">${fmt(c.W)}</span>` +
    (c.W < 0 ? '（負：外から仕事をされるサイクル）' : '') +
    `<br>熱効率 e = ${c.W > 0 ? `<span class="em">${eff.toFixed(1)}%</span>` : '―'}`;
}

// ---------- シリンダー図 ----------
function layoutCyl() {
  const dpr = window.devicePixelRatio || 1;
  CW = cylCanvas.clientWidth;
  CH = cylCanvas.clientHeight;
  cylCanvas.width = CW * dpr;
  cylCanvas.height = CH * dpr;
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function wavyArrow(x, y0, y1, color, now) {
  // 縦向きの波線矢印（y0 → y1）
  const dir = Math.sign(y1 - y0), len = Math.abs(y1 - y0);
  cctx.strokeStyle = color;
  cctx.fillStyle = color;
  cctx.lineWidth = 3;
  cctx.beginPath();
  const body = len - 10;
  for (let s = 0; s <= body; s += 2) {
    const wx = x + Math.sin(s / 6 - now / 150 * dir) * 5;
    const wy = y0 + dir * s;
    s ? cctx.lineTo(wx, wy) : cctx.moveTo(wx, wy);
  }
  cctx.stroke();
  // 矢じりは塗りつぶしの三角ではなく、開いた「＜」の形
  cctx.beginPath();
  cctx.moveTo(x - 9, y1 - dir * 11);
  cctx.lineTo(x, y1);
  cctx.lineTo(x + 9, y1 - dir * 11);
  cctx.stroke();
}
// 気体の中心から上下左右（と斜め）の壁へ向かう矢印：気体が壁を押している様子
// 8本とも同じ長さ（圧力に比例）。向きを outward=true なら外向き（膨張）、false なら内向き（圧縮）
function pushArrows(cx, cy, length, color, outward) {
  cctx.strokeStyle = color;
  cctx.lineWidth = 3;
  cctx.lineCap = 'round';
  for (let k = 0; k < 8; k++) {
    const ang = k * Math.PI / 4;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const r1 = 8, r2 = r1 + length;
    const [s, e] = outward ? [r1, r2] : [r2, r1];
    const x0 = cx + dx * s, y0 = cy + dy * s, x1 = cx + dx * e, y1 = cy + dy * e;
    cctx.beginPath(); cctx.moveTo(x0, y0); cctx.lineTo(x1, y1); cctx.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0);
    cctx.beginPath();
    cctx.moveTo(x1 - Math.cos(a - 0.5) * 10, y1 - Math.sin(a - 0.5) * 10);
    cctx.lineTo(x1, y1);
    cctx.lineTo(x1 - Math.cos(a + 0.5) * 10, y1 - Math.sin(a + 0.5) * 10);
    cctx.stroke();
  }
  cctx.lineCap = 'butt';
}
function drawCylinder(now) {
  cctx.clearRect(0, 0, CW, CH);
  const running = state.mode === 'cycle' && state.cycle;
  const c = state.cycle;
  const info = running ? cycleNow() : null;
  const q = info ? info.q : state.cur;
  const Vmax = running ? Math.max(c.Vmax * 1.1, 1.5) : AXIS_MAX;

  const margin = 16, top = 54, bot = CH - 54;
  const wallX = margin + 6, maxLen = CW - margin * 2 - 70;
  const gasLen = q.V / Vmax * maxLen;
  const pistonX = wallX + gasLen;
  const h = bot - top;

  // 内部エネルギー → 赤の濃さ
  const U = energyU(q);
  const Umax = running ? c.Umax : 1.5 * 4, Umin = running ? c.Umin : 0;
  const t = running && Umax > Umin ? (U - Umin) / (Umax - Umin) : Math.min(1, U / (1.5 * 2));
  const alpha = 0.12 + 0.8 * Math.max(0, Math.min(1, t));

  cctx.fillStyle = `rgba(255, 40, 30, ${alpha})`;
  cctx.fillRect(wallX, top, gasLen, h);
  // ピストンとロッド
  cctx.fillStyle = '#bbb';
  cctx.fillRect(pistonX, top - 4, 10, h + 8);
  cctx.fillRect(pistonX + 10, top + h / 2 - 4, 40, 8);
  cctx.fillRect(pistonX + 48, top + h / 2 - 14, 8, 28);
  // シリンダー壁
  cctx.strokeStyle = '#ddd';
  cctx.lineWidth = 5;
  cctx.lineCap = 'round';
  cctx.beginPath();
  cctx.moveTo(wallX + maxLen + 20, top); cctx.lineTo(wallX, top); cctx.lineTo(wallX, bot); cctx.lineTo(wallX + maxLen + 20, bot);
  cctx.stroke();
  cctx.lineCap = 'butt';

  if (!running) {
    cctx.fillStyle = '#777';
    cctx.font = '13px sans-serif';
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.fillText('サイクルが完成すると、ここで動きます', CW / 2, CH - 20);
    return;
  }

  // 気体が壁を押す矢印（長さ＝圧力）。向きは常に壁向き。色だけで 膨張（黄）・圧縮（青）・体積一定（白）を区別
  {
    const pMax = Math.max(...c.segs.flatMap(s => s.pts.map(x => x.p)));
    // 長さは圧力に厳密に比例。比例係数はサイクル全体で共通。どの状態でも気体の壁（縦・横）に届かない大きさにする
    const k = Math.min(...c.segs.flatMap(s => s.pts.map(x => (Math.min(h / 2, x.V / Vmax * maxLen / 2) - 8 - 12) / x.p)));
    const length = Math.max(4, k * q.p);
    const expand = info.dV > 0.02, compress = info.dV < -0.02;
    pushArrows(wallX + gasLen / 2, top + h / 2, length,
      expand ? '#ffe08a' : compress ? '#8fd0ff' : 'rgba(255,255,255,0.7)', true);
  }
  // 熱の出入り：波の矢印（下から入る＝加熱、下へ出る＝放熱）
  const qx = wallX + Math.min(gasLen / 2, maxLen / 2);
  if (info.Q > 0.05) {
    [-26, 0, 26].forEach(dx => wavyArrow(qx + dx, bot + 44, bot + 6, '#ff9248', now));
  } else if (info.Q < -0.05) {
    [-26, 0, 26].forEach(dx => wavyArrow(qx + dx, bot + 6, bot + 44, '#58b4ff', now));
  }

  cctx.font = 'bold 12px sans-serif';
  cctx.textBaseline = 'middle';
  cctx.textAlign = 'left';
  const heat = info.Q > 0.05 ? '加熱（吸熱）' : info.Q < -0.05 ? '放熱' : '断熱（熱の出入りなし）';
  cctx.fillStyle = info.Q > 0.05 ? '#ff9248' : info.Q < -0.05 ? '#58b4ff' : '#999';
  cctx.fillText(heat, CW - 130, bot + 26);
  cctx.fillStyle = '#ccc';
  const mv = info.dV > 0.02 ? '膨張' : info.dV < -0.02 ? '圧縮' : '体積一定';
  cctx.fillText(`${TYPES[info.seg.type].name}：${mv}`, margin, 18);
  const wtxt = info.dV > 0.02 ? 'W > 0：正の仕事（気体が外へ仕事をする）' : info.dV < -0.02 ? 'W < 0：負の仕事（気体が外から仕事をされる）' : 'W = 0：仕事なし';
  cctx.fillStyle = info.dV > 0.02 ? '#7ee787' : info.dV < -0.02 ? '#ff8fa3' : '#999';
  cctx.fillText(wtxt, margin, 36);
  cctx.fillStyle = '#ff7a70';
  cctx.textAlign = 'right';
  cctx.font = '11px sans-serif';
  cctx.fillText('赤が濃いほど内部エネルギー大', CW - margin, 18);
}