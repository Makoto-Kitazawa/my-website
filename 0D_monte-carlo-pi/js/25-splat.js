// ペイントボール：着弾の飛沫を10種類のバリエーションで描く

const SPLAT_VARIANTS = 10;
let paintMode = false;
const splatCache = new Map();

function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 半径Rの飛沫スプライトを作る（variantごとに形、hueごとに色）
function makeSplat(variant, hue, R) {
  const rnd = seededRandom(variant * 7919 + 13);
  const S = Math.ceil(R * 4);
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d');
  c.translate(S / 2, S / 2);
  c.fillStyle = `hsl(${hue}, 85%, 55%)`;
  c.strokeStyle = c.fillStyle;
  c.lineJoin = 'round';

  const spikes = 5 + Math.floor(rnd() * 12);      // 飛び出し数
  const spikeLen = 0.4 + rnd() * 1.1;             // 飛び出しの長さ
  const stretch = 1 + rnd() * 0.7;                // 縦横の伸び（流れた形）
  const ang0 = rnd() * Math.PI * 2;
  const N = 56;
  c.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2;
    const spike = Math.max(0, Math.cos((a - ang0) * spikes)) ** 6 * spikeLen;
    const wob = 1 + 0.12 * Math.sin(a * 3 + variant) + 0.06 * Math.sin(a * 7 + variant * 2);
    const rr = R * 0.75 * wob * (1 + spike);
    const x = Math.cos(a) * rr * stretch, y = Math.sin(a) * rr / Math.sqrt(stretch);
    i ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  c.closePath();
  c.fill();

  // 周囲の小さな飛沫
  const drops = 3 + Math.floor(rnd() * 7);
  for (let i = 0; i < drops; i++) {
    const a = rnd() * Math.PI * 2, d = R * (1.0 + rnd() * 0.9), s = R * (0.08 + rnd() * 0.2);
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, s, 0, Math.PI * 2);
    c.fill();
  }
  // つや
  c.fillStyle = 'rgba(255,255,255,0.28)';
  c.beginPath();
  c.arc(-R * 0.2, -R * 0.22, R * 0.2, 0, Math.PI * 2);
  c.fill();
  return cv;
}

function splatFor(variant, hue, R) {
  const bucket = Math.round(hue / 10);
  const key = `${variant}:${bucket}:${Math.round(R)}`;
  let cv = splatCache.get(key);
  if (!cv) { cv = makeSplat(variant, bucket * 10, R); splatCache.set(key, cv); }
  return cv;
}

function drawSplat(b, R) {
  const cv = splatFor(b.shape, b.hue, R);
  ctx.save();
  ctx.translate(toX(b.x), toY(b.y));
  ctx.rotate(b.rot);
  ctx.drawImage(cv, -cv.width / 2, -cv.height / 2);
  ctx.restore();
}