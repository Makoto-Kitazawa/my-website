function loop(ts) {
  if (running) {
    if (lastTime !== null) step(Math.min((ts - lastTime) / 1000, 0.05) * parseFloat(speedSelect.value));
    lastTime = ts;
  } else {
    lastTime = null;
  }
  draw();
  requestAnimationFrame(loop);
}

startBtn.addEventListener('click', () => {
  if (landed >= TOTAL) reset();
  running = !running;
  startBtn.textContent = running ? '一時停止' : '再開';
});
document.getElementById('resetBtn').addEventListener('click', reset);
document.getElementById('orientationDismiss').addEventListener('click', () => {
  document.getElementById('orientationNotice').classList.add('dismissed');
});
document.getElementById('distToggle').addEventListener('change', e => { showDist = e.target.checked; layout(); });
document.getElementById('paintToggle').addEventListener('change', e => { paintMode = e.target.checked; });
window.addEventListener('resize', layout);

reset();
requestAnimationFrame(loop);