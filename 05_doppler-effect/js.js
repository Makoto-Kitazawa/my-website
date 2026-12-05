const stage = document.getElementById('stage');
const speedSlider = document.getElementById('speed');
const speedValue = document.getElementById('speedValue');
const dotsContainer = document.getElementById('dots');
const toggleDots = document.getElementById('toggleDots');
const observerMode = document.getElementById('observerMode');
const observerSpeedSlider = document.getElementById('observerSpeed');
const observerSpeedValue = document.getElementById('observerSpeedValue');
const autoWaveMode = document.getElementById('autoWaveMode');
const frequencySlider = document.getElementById('frequency');
const frequencyValue = document.getElementById('frequencyValue');
const autoDopplerMode = document.getElementById('autoDopplerMode');
const sourceSpeedSlider = document.getElementById('sourceSpeed');
const sourceSpeedValue = document.getElementById('sourceSpeedValue');
const pauseBtn = document.getElementById('pauseBtn');

let currentSpeed = parseInt(speedSlider.value, 10);
let currentFrequency = 1.0;
let currentSourceSpeed = parseInt(sourceSpeedSlider.value, 10);
let currentObserverSpeed = parseInt(observerSpeedSlider.value, 10);
let isInteractingWithUI = false;
let observerCircle = null;
let observerBubble = null;
let observerAnimationId = null;
let autoWaveIntervalId = null;
let dopplerSourceEl = null;
let dopplerAnimationId = null;

// 一時停止中は止まる時計（波面・音源・観測者すべてこの時計で動かす）
let pausedTotal = 0;
let pauseStart = null;

function simNow() {
    return (pauseStart === null ? performance.now() : pauseStart) - pausedTotal;
}

function isPaused() {
    return pauseStart !== null;
}

// 21個の円を生成（中央だけ赤）
for (let i = 0; i < 21; i++) {
    const dot = document.createElement('div');
    dot.className = 'dot';
    if (i === 0) dot.classList.add('red');
    if (i === 10) dot.classList.add('red');
    if (i === 20) dot.classList.add('red');
    dotsContainer.appendChild(dot);
}

function dotCenters() {
    return Array.from(dotsContainer.querySelectorAll('.dot')).map((d) => {
        const r = d.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
}

// 波面は1枚のcanvasにまとめて描く（波面ごとにDOM要素を作ると、大きな描画レイヤーが増えて重くなるため）
const rippleCanvas = document.createElement('canvas');
rippleCanvas.className = 'ripple-canvas';
stage.insertBefore(rippleCanvas, stage.firstChild);
const rippleCtx = rippleCanvas.getContext('2d');
let ripples = [];
let rippleFrameId = null;

function resizeRippleCanvas() {
    rippleCanvas.width = stage.clientWidth;
    rippleCanvas.height = stage.clientHeight;
}
window.addEventListener('resize', resizeRippleCanvas);
resizeRippleCanvas();

function computeRippleRadius(cx, cy) {
    const w = rippleCanvas.width;
    const h = rippleCanvas.height;
    return Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy)) * 1.05;
}

// 波面の進み具合 s（0〜1）と、描いている輪の中心半径
function rippleProgress(r, now) {
    return Math.min(1, (((now - r.t0) / 1000) * r.speed) / r.maxRadius);
}

function ringRadius(r, now) {
    const s = rippleProgress(r, now);
    return s * r.maxRadius + 15 * s;
}

function drawRipples() {
    const now = simNow();
    rippleCtx.clearRect(0, 0, rippleCanvas.width, rippleCanvas.height);
    ripples = ripples.filter((r) => {
        const s = rippleProgress(r, now);
        if (s >= 1) return false;
        // 波面は広がるほど太く（最大30px）、薄くなる
        rippleCtx.strokeStyle = `rgba(255, 255, 255, ${0.6 * (1 - s)})`;
        rippleCtx.lineWidth = 30 * s;
        rippleCtx.beginPath();
        rippleCtx.arc(r.x, r.y, s * r.maxRadius + 15 * s, 0, Math.PI * 2);
        rippleCtx.stroke();
        return true;
    });

    // 一時停止中は最後の絵のまま止め、再開時に描画を再開する
    if (ripples.length > 0 && !isPaused()) {
        rippleFrameId = requestAnimationFrame(drawRipples);
    } else {
        rippleFrameId = null;
    }
}

function spawnRipple(x, y, force = false) {
    if (isPaused()) return;
    if (isInteractingWithUI && !force) return;

    const rect = stage.getBoundingClientRect();
    const cx = x - rect.left;
    const cy = y - rect.top;
    ripples.push({ x: cx, y: cy, t0: simNow(), speed: currentSpeed, maxRadius: computeRippleRadius(cx, cy), obsId: 0 });
    if (rippleFrameId === null) rippleFrameId = requestAnimationFrame(drawRipples);
}

stage.addEventListener('pointerdown', (e) => {
    spawnRipple(e.clientX, e.clientY);
});

stage.addEventListener('pointerdown', () => {
    const hint = document.querySelector('.hint');
    if (hint) hint.remove();
}, { once: true });

pauseBtn.addEventListener('click', () => {
    if (isPaused()) {
        pausedTotal += performance.now() - pauseStart;
        pauseStart = null;
        pauseBtn.textContent = '一時停止';
        if (ripples.length > 0 && rippleFrameId === null) rippleFrameId = requestAnimationFrame(drawRipples);
    } else {
        pauseStart = performance.now();
        pauseBtn.textContent = '再開';
    }
});

speedSlider.addEventListener('input', () => {
    currentSpeed = parseInt(speedSlider.value, 10);
    speedValue.textContent = `${currentSpeed} px/s`;
});

frequencySlider.addEventListener('input', () => {
    currentFrequency = 1.0 + (parseInt(frequencySlider.value, 10) * 0.5);
    frequencyValue.textContent = `${currentFrequency.toFixed(1)} Hz`;
});

sourceSpeedSlider.addEventListener('input', () => {
    currentSourceSpeed = parseInt(sourceSpeedSlider.value, 10);
    sourceSpeedValue.textContent = `${currentSourceSpeed} px/s`;
});

observerSpeedSlider.addEventListener('input', () => {
    currentObserverSpeed = parseInt(observerSpeedSlider.value, 10);
    observerSpeedValue.textContent = `${currentObserverSpeed} px/s`;
});

// UI操作中は、画面タップで波面を出さない
const controlsElement = document.querySelector('.controls');
controlsElement.addEventListener('pointerdown', () => {
    isInteractingWithUI = true;
});
window.addEventListener('pointerup', () => {
    isInteractingWithUI = false;
});

toggleDots.addEventListener('change', () => {
    dotsContainer.style.display = toggleDots.checked ? 'none' : 'flex';
});

autoWaveMode.addEventListener('change', () => {
    if (autoWaveMode.checked) {
        stopDopplerMode();
        startAutoWaveMode();
    } else {
        stopAutoWaveMode();
    }
});

autoDopplerMode.addEventListener('change', () => {
    if (autoDopplerMode.checked) {
        stopAutoWaveMode();
        startDopplerMode();
    } else {
        stopDopplerMode();
    }
});

observerMode.addEventListener('change', () => {
    if (observerMode.checked) {
        startObserverMode();
    } else {
        stopObserverMode();
    }
});

// 最左の点から右へ移動する音源。画面上の点（円）に到達するたびに、その点を中心とする波面を出す
function startDopplerMode() {
    stopDopplerMode();
    autoDopplerMode.checked = true;

    dopplerSourceEl = document.createElement('div');
    dopplerSourceEl.className = 'doppler-source';
    document.body.appendChild(dopplerSourceEl);

    let pos = dotCenters()[0].x;
    let nextIdx = 0;
    let last = simNow();

    function animate() {
        const now = simNow();
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        pos += currentSourceSpeed * dt;

        const pts = dotCenters();
        while (nextIdx < pts.length && pos >= pts[nextIdx].x) {
            spawnRipple(pts[nextIdx].x, pts[nextIdx].y, true);
            nextIdx++;
        }

        if (nextIdx >= pts.length) {
            stopDopplerMode();
            return;
        }
        dopplerSourceEl.style.left = `${pos}px`;
        dopplerSourceEl.style.top = `${pts[0].y}px`;
        dopplerAnimationId = requestAnimationFrame(animate);
    }

    dopplerAnimationId = requestAnimationFrame(animate);
}

function stopDopplerMode() {
    if (dopplerAnimationId !== null) {
        cancelAnimationFrame(dopplerAnimationId);
        dopplerAnimationId = null;
    }
    if (dopplerSourceEl !== null) {
        dopplerSourceEl.remove();
        dopplerSourceEl = null;
    }
    autoDopplerMode.checked = false;
}

function startAutoWaveMode() {
    // 中央の赤丸の位置を計算
    const stageRect = stage.getBoundingClientRect();
    const centerX = stageRect.left + stageRect.width / 2;
    const centerY = stageRect.top + stageRect.height * 0.6;

    // 周波数に応じた間隔で波面を生成
    const interval = (1 / currentFrequency) * 1000;
    autoWaveIntervalId = setInterval(() => {
        spawnRipple(centerX, centerY);
    }, interval);
}

function stopAutoWaveMode() {
    if (autoWaveIntervalId !== null) {
        clearInterval(autoWaveIntervalId);
        autoWaveIntervalId = null;
    }
    autoWaveMode.checked = false;
}

// 観測者：右へ一定の速さで動き、波面が通過するたびに、前の通過からの時間間隔を吹き出しに残す
const BUBBLE_MAX_LINES = 6;
let observerSession = 0;

function renderBubble(passes) {
    const shown = passes.slice(-BUBBLE_MAX_LINES);
    const offset = passes.length - shown.length;
    const rows = shown.map((p, i) => {
        const n = offset + i + 1;
        const text = p.interval === null ? `${n}回目` : `${n}回目　${p.interval.toFixed(2)} 秒　${(1 / p.interval).toFixed(2)} Hz`;
        return `<div>${text}</div>`;
    });
    observerBubble.innerHTML = `<div class="obs-bubble-title">波面の通過間隔</div>${rows.join('')}`;
}

function startObserverMode() {
    stopObserverMode();
    observerMode.checked = true;
    observerSession++;

    const rect = stage.getBoundingClientRect();
    const y = rect.top + rect.height * 0.6;
    const startX = rect.left + 20;
    const endX = rect.left + rect.width - 20;

    observerCircle = document.createElement('div');
    observerCircle.className = 'observer-pentagon';
    observerCircle.style.left = `${startX}px`;
    observerCircle.style.top = `${y}px`;
    document.body.appendChild(observerCircle);

    observerBubble = document.createElement('div');
    observerBubble.className = 'obs-bubble';
    observerBubble.hidden = true;
    document.body.appendChild(observerBubble);

    // すでに観測者を通り過ぎた波面は数えない
    const t0 = simNow();
    ripples.forEach((r) => {
        const d = Math.hypot(startX - rect.left - r.x, y - rect.top - r.y);
        if (ringRadius(r, t0) >= d) r.obsId = observerSession;
    });

    const passes = [];
    let pos = startX;
    let last = t0;

    // 直線（円の列）に沿って、観測者をドラッグで動かせる
    let dragOffset = null;
    observerCircle.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        dragOffset = pos - e.clientX;
        observerCircle.setPointerCapture(e.pointerId);
    });
    observerCircle.addEventListener('pointermove', (e) => {
        if (dragOffset === null) return;
        pos = Math.min(endX, Math.max(startX, e.clientX + dragOffset));
    });
    const endDrag = () => { dragOffset = null; };
    observerCircle.addEventListener('pointerup', endDrag);
    observerCircle.addEventListener('pointercancel', endDrag);

    function animate() {
        const now = simNow();
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        if (dragOffset === null && pos < endX) pos = Math.min(endX, pos + currentObserverSpeed * dt);

        const ox = pos - rect.left;
        const oy = y - rect.top;
        ripples.forEach((r) => {
            if (r.obsId === observerSession) return;
            if (ringRadius(r, now) >= Math.hypot(ox - r.x, oy - r.y)) {
                r.obsId = observerSession;
                const prev = passes[passes.length - 1];
                passes.push({ time: now / 1000, interval: prev ? now / 1000 - prev.time : null });
                renderBubble(passes);
                observerBubble.hidden = false;
            }
        });

        observerCircle.style.left = `${pos}px`;
        // 画面端でも吹き出しが切れないよう、横位置をずらしてしっぽだけ観測者に向ける
        const bw = observerBubble.offsetWidth;
        const center = Math.min(Math.max(pos, bw / 2 + 8), window.innerWidth - bw / 2 - 8);
        observerBubble.style.left = `${center}px`;
        observerBubble.style.setProperty('--tail', `${pos - center + bw / 2}px`);
        observerBubble.style.top = `${y - 30}px`;
        observerAnimationId = requestAnimationFrame(animate);
    }

    observerAnimationId = requestAnimationFrame(animate);
}

function stopObserverMode() {
    if (observerAnimationId !== null) {
        cancelAnimationFrame(observerAnimationId);
        observerAnimationId = null;
    }
    if (observerCircle !== null) {
        observerCircle.remove();
        observerCircle = null;
    }
    if (observerBubble !== null) {
        observerBubble.remove();
        observerBubble = null;
    }
    observerMode.checked = false;
}

// 初期化
speedSlider.dispatchEvent(new Event('input'));
sourceSpeedSlider.dispatchEvent(new Event('input'));
observerSpeedSlider.dispatchEvent(new Event('input'));
