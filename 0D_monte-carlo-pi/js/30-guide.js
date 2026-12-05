// スタート前の説明（正方形の上部に、アニメーション付きで表示）

function wrapLines(text, maxW) {
  const lines = [];
  let cur = '';
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines;
}

// 擬似乱数（アニメーション用に毎回同じ点列を作る）
function hash01(i, s) { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }

function drawGuide() {
  if (spawned > 0 || sqS < 260) return;
  const fs = Math.max(12, Math.min(17, sqS / 42));
  const pad = 12;
  const m = Math.min(sqS * 0.3, 170);
  const gx = sqX + 8, gy = sqY + 8, gw = sqS - 16;
  const textW = gw - m - pad * 3;
  const tt = performance.now() / 1000;

  ctx.save();
  ctx.font = `${fs}px sans-serif`;
  const paras = [
    'ランダムな点を、正方形の中にたくさん落とします。',
    '円の中に入った点の割合は、面積の比 π/4 に近づきます。',
    'だから、割合を4倍すると円周率 π になります。'
  ];
  const lines = paras.flatMap(p => [...wrapLines(p, textW), '']).slice(0, -1);
  const textH = lines.length * fs * 1.45;
  const gh = pad * 2 + fs * 1.8 + Math.max(m + fs * 1.6, textH);

  ctx.fillStyle = 'rgba(30,30,30,0.92)';
  ctx.strokeStyle = '#444';
  ctx.beginPath();
  ctx.roundRect(gx, gy, gw, gh, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `bold ${fs * 1.15}px sans-serif`;
  ctx.fillStyle = '#4a90e2';
  ctx.fillText('モンテカルロ法とは？', gx + pad, gy + pad);
  const cy0 = gy + pad + fs * 1.8;

  // ミニ版：点が増えて π の推定値に近づく
  const mx = gx + pad, my = cy0;
  const cycle = 8, ph = (tt % cycle) / cycle;
  const n = Math.max(1, Math.floor(Math.min(ph / 0.8, 1) * 300));
  const seed = Math.floor(tt / cycle);
  ctx.strokeStyle = '#666';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mx, my, m, m);
  ctx.beginPath();
  ctx.arc(mx + m / 2, my + m / 2, m / 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(74,144,226,0.12)';
  ctx.fill();
  ctx.strokeStyle = '#4a90e2';
  ctx.stroke();
  let ins = 0;
  for (let i = 0; i < n; i++) {
    const x = hash01(i, seed) * 2 - 1, y = hash01(i, seed + 99) * 2 - 1;
    const inn = x * x + y * y <= 1;
    if (inn) ins++;
    ctx.fillStyle = `hsl(${i / 299 * 270}, 85%, 55%)`;
    ctx.globalAlpha = inn ? 1 : 0.5;
    ctx.beginPath();
    ctx.arc(mx + (x + 1) / 2 * m, my + (1 - y) / 2 * m, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = `${fs}px sans-serif`;
  ctx.fillStyle = '#ffd83c';
  ctx.textAlign = 'center';
  ctx.fillText(`点 ${n} 個：π ≈ ${(4 * ins / n).toFixed(2)}`, mx + m / 2, my + m + fs * 0.4);

  // 説明文
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ddd';
  lines.forEach((l, i) => ctx.fillText(l, gx + pad * 2 + m, cy0 + i * fs * 1.45));
  ctx.restore();
}