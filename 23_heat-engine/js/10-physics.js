// 倍率kだけ動かしたときの終点（現在の点 P から）
function endPoint(P, type, k, slope) {
  switch (type) {
    case 'isochoric':  return { p: P.p * k, V: P.V };
    case 'isobaric':   return { p: P.p, V: P.V * k };
    case 'isothermal': return { p: P.p / k, V: P.V * k };
    case 'adiabatic':  return { p: P.p * Math.pow(k, -GAMMA), V: P.V * k };
    case 'line':       return { p: P.p * (1 + slope * (k - 1)), V: P.V * k };
  }
}

const inRange = q => q.p > 1e-6 && q.V > 1e-6 && q.p <= AXIS_MAX + 1e-9 && q.V <= AXIS_MAX + 1e-9;

// 補助線（連続な曲線）の点列
function guidePoints(P, type, slope) {
  const pts = [];
  const N = 240;
  if (type === 'isochoric') {
    for (let i = 1; i <= N; i++) pts.push({ p: AXIS_MAX * i / N, V: P.V });
    return pts;
  }
  for (let i = 1; i <= N; i++) {
    const V = AXIS_MAX * i / N;
    const q = endPoint(P, type, V / P.V, slope);
    if (q.p > 1e-6 && q.p <= AXIS_MAX * 1.02) pts.push(q);
  }
  return pts;
}

// 碁盤（格子）の目の値
const GRID_VALUES = Array.from({ length: Math.round(AXIS_MAX / GRID) }, (_, i) => (i + 1) * GRID);

// 選べる点：定積・定圧は碁盤の目、それ以外は補助線が碁盤の線（p一定線・V一定線）と交わる点
function snapPoints(P, type, slope) {
  const out = [];
  const add = q => {
    if (!inRange(q)) return;
    if (Math.abs(q.p - P.p) + Math.abs(q.V - P.V) < 1e-6) return;
    if (out.some(o => Math.abs(o.p - q.p) + Math.abs(o.V - q.V) < 1e-6)) return;
    out.push({ p: q.p, V: q.V });
  };
  if (type === 'isochoric') { GRID_VALUES.forEach(p => add({ p, V: P.V })); return out; }
  if (type === 'isobaric')  { GRID_VALUES.forEach(V => add({ p: P.p, V })); return out; }
  GRID_VALUES.forEach(V => add(endPoint(P, type, V / P.V, slope)));      // V一定線との交点
  GRID_VALUES.forEach(p => {                                              // p一定線との交点
    let V = null;
    if (type === 'isothermal') V = P.p * P.V / p;
    else if (type === 'adiabatic') V = P.V * Math.pow(P.p / p, 1 / GAMMA);
    else if (slope !== 0) { const k = 1 + (p / P.p - 1) / slope; if (k > 0) V = P.V * k; }
    if (V !== null) add({ p, V });
  });
  return out;
}
// 状態の温度比 T/T0（T ∝ pV、始めの点を1とする）
const tempRatio = q => q.p * q.V;