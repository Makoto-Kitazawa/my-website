// スタート前のガイド（左上の余白にアニメーション付きで表示）

function wrapText(text, maxW) {
  const lines = [];
  let cur = '';
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawGuide() {
  if (spawned > 0) return;
  const x = boardLeft;
  const y = pinTop - 4;
  const w = binCenterX(ROWS / 2) - 2.4 * binW - boardLeft;
  if (w < 110) return;
  const fs = Math.max(11, Math.min(17, w / 15));
  const pad = 10, inner = w - pad * 2;
  const H = Math.min(boxTop - y - 8, 540);
  const tt = performance.now() / 1000;

  ctx.save();
  ctx.fillStyle = 'rgba(30,30,30,0.92)';
  ctx.strokeStyle = '#444';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, H, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `bold ${fs}px sans-serif`;
  ctx.fillStyle = '#4a90e2';
  ctx.fillText('ガルトンボードの見かた', x + pad, y + pad);
  let cy = y + pad + fs + H * 0.03;

  // ① ピンで50%ずつ左右に分かれる
  const aH = H * 0.26, cx = x + w / 2;
  const cycle = 2.4, ph = (tt % cycle) / cycle, n = Math.floor(tt / cycle);
  const dir = (Math.sin(n * 12.9898) > 0) ? 1 : -1;
  const pinY = cy + aH * 0.4;
  ctx.fillStyle = '#bbb';
  ctx.beginPath(); ctx.arc(cx, pinY, 5, 0, Math.PI * 2); ctx.fill();
  let bx, by;
  if (ph < 0.4) { const f = ph / 0.4; bx = cx; by = cy + (pinY - 8 - cy) * f * f; }
  else { const f = (ph - 0.4) / 0.6; bx = cx + dir * f * inner * 0.36; by = pinY - 8 + (aH - 0.4 * aH + 8) * f * f - Math.sin(Math.PI * Math.min(f * 2, 1)) * 8 * (f < 0.5 ? 1 : 0); }
  ctx.fillStyle = `hsl(${(n * 47) % 270}, 85%, 55%)`;
  ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
  ctx.font = `bold ${fs}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = ph > 0.4 ? (dir < 0 ? '#ffd83c' : 'rgba(255,255,255,0.35)') : 'rgba(255,255,255,0.6)';
  ctx.fillText('50%', cx - inner * 0.3, cy + aH - fs);
  ctx.fillStyle = ph > 0.4 ? (dir > 0 ? '#ffd83c' : 'rgba(255,255,255,0.35)') : 'rgba(255,255,255,0.6)';
  ctx.fillText('50%', cx + inner * 0.3, cy + aH - fs);
  cy += aH + H * 0.02;

  ctx.textAlign = 'left';
  ctx.font = `${fs}px sans-serif`;
  ctx.fillStyle = '#ddd';
  for (const l of wrapText('ピンに当たった玉は、50%ずつの確率で左右に分かれます。', inner)) { ctx.fillText(l, x + pad, cy); cy += fs * 1.4; }
  cy += 6;

  // ② 二項分布の山が育つ
  const bars = 9, bw = inner / bars, bh = H * 0.2;
  const grow = Math.min(1, ((tt % 4) / 3));
  for (let i = 0; i < bars; i++) {
    const h = bh * binomialPmf(i, bars - 1) / binomialPmf(Math.floor((bars - 1) / 2), bars - 1) * grow;
    ctx.fillStyle = `hsl(${i / (bars - 1) * 270}, 80%, 55%)`;
    ctx.fillRect(x + pad + i * bw + 1, cy + bh - h, bw - 2, h);
  }
  cy += bh + H * 0.03;
  ctx.fillStyle = '#ddd';
  for (const l of wrapText('これを14回くり返すと、落ちる場所は二項分布に従い、中央が多い山になります。', inner)) { ctx.fillText(l, x + pad, cy); cy += fs * 1.4; }
  ctx.restore();
}