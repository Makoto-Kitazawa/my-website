const menuEl = document.getElementById('processMenu');
const barEl = document.getElementById('chooseBar');
const pauseBtn = document.getElementById('pauseBtn');
const okBtn = document.getElementById('okBtn');
const actionEl = document.getElementById('actionBar');
const slopeRow = document.getElementById('slopeRow');
const slopeRange = document.getElementById('slopeRange');
const infoEl = document.getElementById('selectionInfo');

const fmt = v => v.toFixed(2);

function setMode(mode) {
  state.mode = mode;
  menuEl.hidden = mode !== 'menu';
  barEl.hidden = mode !== 'choose';
  if (mode !== 'cycle') state.cycle = null;
  state.paused = false;
  pauseBtn.hidden = mode !== 'cycle';
  pauseBtn.textContent = '一時停止';
  if (mode !== 'choose') state.sel = null;
  updateUI();
}

function openMenu() {
  const c = toPx(state.cur.V, state.cur.p);
  menuEl.hidden = false;
  const w = menuEl.offsetWidth, h = menuEl.offsetHeight;
  let x = c.x + 16, y = c.y - h / 2;
  if (x + w > S - 4) x = c.x - w - 16;
  y = Math.max(4, Math.min(S - h - 4, y));
  menuEl.style.left = `${Math.max(4, x)}px`;
  menuEl.style.top = `${y}px`;
}

function updateUI() {
  // 状態表
  const tb = document.querySelector('#stateTable tbody');
  const rows = [];
  const pts = [state.history.length ? state.history[0].from : state.cur, ...state.history.map(h => h.to)];
  pts.forEach((q, i) => {
    const cur = i === pts.length - 1;
    const closed = state.mode === 'cycle' && i === pts.length - 1;
    const name = closed ? stateName(0) : i === 0 && pts.length === 1 ? '(p₀, V₀)' : stateName(i);
    rows.push(`<tr class="${cur ? 'current' : ''}"><td>${name}${cur ? ' ＜' : ''}</td><td>${fmt(q.p)}</td><td>${fmt(q.V)}</td><td>${fmt(tempRatio(q))}</td></tr>`);
  });
  tb.innerHTML = rows.join('');
  document.getElementById('undoBtn').disabled = state.history.length === 0;
  placeActionBar();

  // 選択中の説明
  if (state.mode === 'choose') {
    const T = TYPES[state.type];
    document.getElementById('chooseTitle').innerHTML = `<span style="color:${T.color}">●</span> ${T.name}`;
    if (!state.sel) {
      infoEl.innerHTML = `<b>${T.name}</b>：補助線上の点を選んでください`;
    } else {
      const q = state.sel;
      infoEl.innerHTML = `<b>${T.name}</b>：→ p = <span class="em">${fmt(q.p)}</span>, V = <span class="em">${fmt(q.V)}</span>, T/T₀ = ${fmt(tempRatio(q))}`;
    }  } else if (state.mode === 'cycle') {
    infoEl.innerHTML = cycleSummaryHTML();
  } else {
    infoEl.textContent = state.history.length === 0 && state.mode === 'idle'
      ? '黄色い点をタップしてください' : '点をタップして次の変化へ（点は何度でもつなげられます）';
  }
}

// 決定・キャンセルは、選択した点（未選択なら現在の点）の直下に出す
function placeActionBar() {
  actionEl.hidden = state.mode !== 'choose';
  if (state.mode !== 'choose') return;
  okBtn.hidden = !state.sel;
  const q = state.sel || state.cur;
  const c = toPx(q.V, q.p);
  const w = actionEl.offsetWidth, h = actionEl.offsetHeight;
  let x = Math.max(4, Math.min(S - w - 4, c.x - w / 2));
  let y = c.y + 18;
  if (y + h > S - 4) y = c.y - 18 - h;
  actionEl.style.left = `${x}px`;
  actionEl.style.top = `${y}px`;
}

function pointerPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * S / r.width, y: (e.clientY - r.top) * S / r.height };
}

// ポインタに最も近い目盛りを選ぶ
function pickNearestTick(pos) {
  let best = null, bd = Infinity;
  for (const s of snapPoints(state.cur, state.type, state.slope)) {
    const c = toPx(s.V, s.p);
    const d = Math.hypot(c.x - pos.x, c.y - pos.y);
    if (d < bd) { bd = d; best = s; }
  }
  if (best) { state.sel = best; updateUI(); }
}

canvas.addEventListener('pointerdown', e => {
  if (state.mode === 'cycle') return;
  const pos = pointerPos(e);
  const c = toPx(state.cur.V, state.cur.p);
  const onPoint = Math.hypot(c.x - pos.x, c.y - pos.y) < 22;
  if (state.mode === 'choose') {
    state.dragging = true;
    canvas.setPointerCapture(e.pointerId);
    pickNearestTick(pos);
  } else if (onPoint) {
    setMode('menu');
    openMenu();
  } else {
    setMode('idle');
  }
});
canvas.addEventListener('pointermove', e => { if (state.dragging) pickNearestTick(pointerPos(e)); });
canvas.addEventListener('pointerup', () => { state.dragging = false; });
canvas.addEventListener('pointercancel', () => { state.dragging = false; });

menuEl.querySelectorAll('button').forEach(btn => {
  btn.style.setProperty('--c', TYPES[btn.dataset.type].color);
  btn.addEventListener('click', () => {
    state.type = btn.dataset.type;
    slopeRow.hidden = state.type !== 'line';
    setMode('choose');
  });
});

slopeRange.addEventListener('input', () => {
  let s = parseFloat(slopeRange.value);
  state.slope = s;
  document.getElementById('slopeValue').textContent = (s > 0 ? '+' : '') + s.toFixed(1);
  // 傾きを変えたら候補の点が変わるので、選択を外す
  state.sel = null;
  updateUI();
});

okBtn.addEventListener('click', () => {
  if (!state.sel) return;
  const to = { ...state.sel };
  state.history.push({ from: { ...state.cur }, to, type: state.type, slope: state.slope });
  state.cur = to;
  const start = state.history[0].from;
  if (state.history.length >= 2 && Math.abs(to.p - start.p) + Math.abs(to.V - start.V) < 1e-6) startCycle();
  else setMode('idle');
});
document.getElementById('cancelBtn').addEventListener('click', () => setMode('idle'));
document.getElementById('undoBtn').addEventListener('click', () => {
  const h = state.history.pop();
  if (h) state.cur = h.from;
  setMode('idle');
});
document.getElementById('resetBtn').addEventListener('click', () => {
  state.history = [];
  state.cur = { p: 1, V: 1 };
  setMode('idle');
});