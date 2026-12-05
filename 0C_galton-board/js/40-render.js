function draw() {
  ctx.clearRect(0, 0, W, H);

  // 箱
  ctx.strokeStyle = '#666';
  ctx.lineWidth = 2;
  for (let i = 0; i <= BINS; i++) {
    const x = boardLeft + i * binW;
    ctx.beginPath();
    ctx.moveTo(x, boxTop);
    ctx.lineTo(x, boxTop + binH);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(boardLeft, boxTop + binH);
  ctx.lineTo(boardLeft + BINS * binW, boxTop + binH);
  ctx.stroke();

  drawIntervals();

  // 箱番号（右に振れた回数）
  ctx.fillStyle = '#aaa';
  ctx.font = `${Math.max(9, Math.min(13, binW * 0.4))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i < BINS; i++) ctx.fillText(signedLabel(i), binCenterX(i), boxTop + binH + 5);

  // ピン
  ctx.fillStyle = '#bbb';
  const pr = Math.max(2, Math.min(binW * 0.08, 4));
  for (let r = 0; r < ROWS; r++) {
    for (let j = 0; j <= r; j++) {
      ctx.beginPath();
      ctx.arc(pinX(r, j), pinY(r), pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 箱に溜まった玉
  const rad = Math.max(ballD / 2 - 0.3, 0.6);
  for (let i = 0; i < BINS; i++) {
    for (let n = 0; n < bins[i]; n++) {
      ctx.fillStyle = `hsl(${binHue[i][n]}, 85%, 55%)`;
      const p = slotPos(i, n);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTheoryCurve();
  drawGaussCurve();

  // 各箱の個数（薄め）
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = `${Math.max(8, Math.min(14, binW * 0.4))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  for (let i = 0; i < BINS; i++) ctx.fillText(bins[i], binCenterX(i), boxTop - 4);

  // 落下中の玉
  const fr = Math.max(ballD / 2, 2.5);
  for (const b of balls) {
    if (b.done) continue;
    const p = ballPos(b);
    ctx.fillStyle = `hsl(${b.hue}, 85%, 55%)`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, fr, 0, Math.PI * 2);
    ctx.fill();
  }
  drawGuide();
}
