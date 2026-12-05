// 解析ツール：二項分布 B(14, 1/2) の理論曲線

function binomialPmf(k, n) {
  if (k < 0 || k > n) return 0;
  let c = 1;
  for (let i = 1; i <= k; i++) c = c * (n - k + i) / i;
  return c / Math.pow(2, n);
}

// 箱kの中心での曲線の高さ[px]。
// 面積 = 到達数 × ballD² （1辺が玉の直径の正方形を1個分とする）
// 箱幅binWで割ると、階段状の積み上げ高さ（count × ballD² / binW）と一致する。
function theoryHeightAtBin(k, count) {
  return count * binomialPmf(k, ROWS) * ballD * ballD / binW;
}

// Catmull-Romで中心点の間をなめらかに補間（両端の外側は高さ0）
function theoryCurvePoints(count) {
  const ys = [];
  for (let k = -2; k <= BINS + 1; k++) ys.push(theoryHeightAtBin(k, count));
  const pts = [];
  const STEPS = 12;
  for (let i = 1; i < ys.length - 2; i++) {
    const [p0, p1, p2, p3] = [ys[i - 1], ys[i], ys[i + 1], ys[i + 2]];
    for (let s = 0; s < STEPS; s++) {
      const t = s / STEPS;
      const h = 0.5 * (2 * p1 + (p2 - p0) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
        (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      pts.push({ x: binCenterX(i - 2) + t * binW, y: Math.max(0, h) });
    }
  }
  return pts;
}

// 曲線を箱エリアにクリップして描く（ptsのyは底からの高さ[px]）
function strokeCurve(pts, style, width, dash) {
  const base = boxTop + binH;
  ctx.save();
  ctx.beginPath();
  ctx.rect(boardLeft, boxTop - 2, BINS * binW, binH + 4);
  ctx.clip();
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, base - p.y) : ctx.moveTo(p.x, base - p.y)));
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.restore();
}

function drawTheoryCurve() {
  if (!showTheory || landed === 0) return;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 3;
  strokeCurve(theoryCurvePoints(landed), '#ffffff', 2.5, []);
  ctx.restore();
}

// ガウス分布 N(np, np(1-p))。面積は二項分布曲線と同じ（count × ballD²）
function gaussCurvePoints(count) {
  const mu = ROWS / 2, sigma = Math.sqrt(ROWS * 0.25);
  const pts = [];
  const x0 = boardLeft, x1 = boardLeft + BINS * binW;
  for (let x = x0; x <= x1; x += 3) {
    const u = (x - binCenterX(mu)) / binW;
    const pdf = Math.exp(-u * u / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI));
    pts.push({ x, y: count * ballD * ballD / binW * pdf });
  }
  return pts;
}

function drawGaussCurve() {
  if (!showTheory || !analysisResult) return;
  strokeCurve(gaussCurvePoints(landed), 'rgba(255, 220, 60, 0.7)', 2.5, [6, 5]);
}

// 箱番号：中央の箱を0、右を正、左を負とする
function signedLabel(v, digits = 0) {
  const s = (v - ROWS / 2).toFixed(digits);
  return Number(s) > 0 ? `+${s}` : s;
}

// 平均値の線と、68%・95%区間の箱を透過で塗る
function drawIntervals() {
  if (!analysisResult) return;
  const r = analysisResult;
  // 箱番号の連続値 → x座標（箱kの中心が値k）。区間を箱の内部まで正確に塗る
  const fill = (ci, color) => {
    const x0 = Math.max(binCenterX(ci.from), boardLeft);
    const x1 = Math.min(binCenterX(ci.to), boardLeft + BINS * binW);
    ctx.fillStyle = color;
    ctx.fillRect(x0, boxTop, x1 - x0, binH);
  };
  fill(r.ci95, 'rgba(74, 144, 226, 0.18)');
  fill(r.ci68, 'rgba(255, 90, 90, 0.22)');

  const x = binCenterX(r.mean);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x, boxTop);
  ctx.lineTo(x, boxTop + binH);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff';
  ctx.font = `${Math.max(10, Math.min(13, binW * 0.4))}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`平均 ${signedLabel(r.mean, 2)}（箱番号）`, x + 4, boxTop + 4);
  // 区間ラベルを領域内に表示
  const label = (cx, l1, y, color) => {
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(l1, cx, y);
  };
  const mid = (a, b) => (binCenterX(a) + binCenterX(b)) / 2;
  label(x, '68%（±1σ）', boxTop + 24, '#ff9a9a');
  const t95 = '95%（±1.96σ）';
  label(mid(r.ci95.from, r.ci68.from), t95, boxTop + 24, '#8fbcf2');
  label(mid(r.ci68.to, r.ci95.to), t95, boxTop + 24, '#8fbcf2');
  ctx.restore();
}

// 最尤法による解析：二項分布 B(14, p) の p を観測度数から推定
function analyzeResults() {
  const N = bins.reduce((s, v) => s + v, 0);
  const pHat = bins.reduce((s, v, k) => s + k * v, 0) / (ROWS * N);   // 最尤推定量
  const logL = p => bins.reduce((s, v, k) => {
    if (!v) return s;
    return s + v * Math.log(binomialPmf(k, ROWS) * Math.pow(p / 0.5, k) * Math.pow((1 - p) / 0.5, ROWS - k));
  }, 0);
  const pmfAt = (k, p) => binomialPmf(k, ROWS) * Math.pow(2 * p, k) * Math.pow(2 * (1 - p), ROWS - k);
  // 一致率：観測の相対度数と最尤推定した二項分布の重なり（1 - 全変動距離）
  let overlap = 0;
  for (let k = 0; k < BINS; k++) overlap += Math.min(bins[k] / N, pmfAt(k, pHat));
  // 平均・標準偏差と、平均±1σ（約68%）・±1.96σ（95%）に中心が入る箱
  const mean = bins.reduce((s, v, k) => s + k * v, 0) / N;
  const sd = Math.sqrt(bins.reduce((s, v, k) => s + v * (k - mean) ** 2, 0) / N);
  const interval = z => {
    const lo = Math.ceil(mean - z * sd - 1e-9), hi = Math.floor(mean + z * sd + 1e-9);
    let n = 0;
    for (let k = Math.max(lo, 0); k <= Math.min(hi, BINS - 1); k++) n += bins[k];
    return { z, from: mean - z * sd, to: mean + z * sd, ratio: n / N };
  };
  return {
    N, pHat, logLHat: logL(pHat), logLHalf: logL(0.5), overlap,
    mean, sd, ci68: interval(1), ci95: interval(1.96)
  };
}

function showAnalysis() {
  analysisResult = analyzeResults();
  const r = analysisResult;
  const el = document.getElementById('result');
  el.innerHTML =
    `<div class="result-title">最尤法による解析</div>` +
    `<div>玉の数 N = ${r.N}</div>` +
    `<div>最尤推定 p̂ = ${r.pHat.toFixed(4)}（理論値 0.5）</div>` +
    `<div>対数尤度 ${r.logLHat.toFixed(2)}（p=0.5: ${r.logLHalf.toFixed(2)}）</div>` +
    `<div class="result-match">一致率 ${(r.overlap * 100).toFixed(1)}%</div>`;
  el.hidden = false;
}

function hideAnalysis() {
  analysisResult = null;
  document.getElementById('result').hidden = true;
}
