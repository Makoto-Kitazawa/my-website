function loop(ts) {
  if (running) {
    if (lastTime !== null) {
      const dt = Math.min((ts - lastTime) / 1000, 0.05) * parseFloat(speedSelect.value);
      step(dt);
    }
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
document.getElementById('theoryToggle').addEventListener('change', e => { showTheory = e.target.checked; });
window.addEventListener('resize', layout);

reset();
requestAnimationFrame(loop);

