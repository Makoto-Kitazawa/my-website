function layout() {
  const dpr = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const marginX = Math.min(20, W * 0.03);
  binW = (W - marginX * 2) / BINS;
  boardLeft = marginX;
  const top = 90, bottom = H - 42;
  const total = bottom - top;
  boxTop = top + total * PIN_AREA;
  binH = bottom - boxTop;
  pinTop = top;
  rowH = (boxTop - top) / (ROWS + 1);

  // 中央の箱（期待値約21%）が余裕を持って収まる最大の玉サイズを選ぶ
  const maxCount = 280;
  for (cols = 1; cols < 100; cols++) {
    ballD = binW / cols;
    if (Math.ceil(maxCount / cols) * ballD <= binH * 0.95) break;
  }
  ballD = binW / cols;
}

function binCenterX(i) { return boardLeft + (i + 0.5) * binW; }
function pinX(r, j) { return binCenterX(ROWS / 2) + (j - r / 2) * binW; }
function pinY(r) { return pinTop + (r + 1) * rowH; }
function slotPos(bin, n) {
  const col = n % cols, row = Math.floor(n / cols);
  return {
    x: boardLeft + bin * binW + (col + 0.5) * ballD,
    y: boxTop + binH - (row + 0.5) * ballD
  };
}
