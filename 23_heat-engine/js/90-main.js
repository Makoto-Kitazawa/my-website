document.getElementById('calcToggle').addEventListener('change', e => { showCalc = e.target.checked; if (state.cycle) state.cycle.holdUntil = 0; });

pauseBtn.addEventListener('click', () => {
  state.paused = !state.paused;
  pauseBtn.textContent = state.paused ? '再開' : '一時停止';
});

function frame(now) {
  cycleTick(now);
  draw(now);
  drawCylinder(now);
  requestAnimationFrame(frame);
}
new ResizeObserver(() => {
  layoutCanvas();
  layoutCyl();
  if (state.mode === 'menu') openMenu();
  placeActionBar();
}).observe(wrap);
new ResizeObserver(layoutCyl).observe(cylCanvas);
layoutCanvas();
layoutCyl();
updateUI();
requestAnimationFrame(frame);