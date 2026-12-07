const svg = document.getElementById('scene');
const rod = document.getElementById('chargedObject');
const finger = document.getElementById('finger');
const nucleiGroup = document.getElementById('nuclei');
const electronsGroup = document.getElementById('electrons');
const handTransfers = document.getElementById('handTransfers');
const leftLeaf = document.getElementById('leftLeaf');
const rightLeaf = document.getElementById('rightLeaf');
const status = document.getElementById('status');
const chargeStatus = document.getElementById('chargeStatus');
const acrylicButton = document.getElementById('acrylic');
const furButton = document.getElementById('fur');
const svgNS = 'http://www.w3.org/2000/svg';

const positions = { rod: { x: 170, y: 140 }, finger: { x: 590, y: 120 } };
const pointers = new Map();
let polarity = -1;
let extraElectrons = 0;
let opening = 0;
let lastTime = 0;
let transferCooldown = 0;
const transfers = [];
let nucleusVisibility = Array(24).fill(0);

function chargeParticle(parent, fill, sign) {
  const element = document.createElementNS(svgNS, 'g');
  const circle = document.createElementNS(svgNS, 'circle');
  circle.setAttribute('r', 6);
  circle.setAttribute('fill', fill);
  const label = document.createElementNS(svgNS, 'text');
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('y', '3.5');
  label.setAttribute('font-size', '10');
  label.setAttribute('font-weight', 'bold');
  label.setAttribute('fill', '#10212b');
  label.textContent = sign;
  element.setAttribute('opacity', 0);
  element.appendChild(circle);
  element.appendChild(label);
  parent.appendChild(element);
  return element;
}

const nuclei = Array.from({ length: 24 }, () => ({
  element: chargeParticle(nucleiGroup, '#efb878', '+'),
  x: 0,
  y: 0
}));
const electrons = Array.from({ length: 36 }, () => ({
  element: chargeParticle(electronsGroup, '#67dfff', '−'),
  x: 400,
  y: 140,
  opacity: 0
}));

function pointFor(zone, index, spread) {
  if (zone === 0) {
    if (index >= 16) return { x: 400, y: 140 };
    const column = index % 4;
    return {
      x: 363 + column * 24 + (index >= 8 ? 12 : 0),
      y: 135 + (Math.floor(index / 4) % 2) * 10
    };
  }
  const side = zone === 1 ? -1 : 1;
  const row = index % 8;
  return {
    x: 400 + side * (4 + spread * (row + 1) / 9) + (index >= 8 ? side * 10 : 0),
    y: 310 + (row + 1) * 11
  };
}

electrons.forEach((electron, i) => {
  if (i >= 24) return;
  const point = pointFor(Math.floor(i / 8), i % 8, 12);
  electron.x = point.x;
  electron.y = point.y;
  electron.opacity = 1;
});

function setPosition(element, point) {
  element.setAttribute('transform', `translate(${point.x} ${point.y})`);
}

function addTransfer(direction, point, zone, particle, nucleus) {
  const group = document.createElementNS(svgNS, 'g');
  const flash = document.createElementNS(svgNS, 'g');
  flash.setAttribute('stroke', '#e3faff');
  flash.setAttribute('stroke-width', '2');
  flash.setAttribute('stroke-linecap', 'round');
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', Math.cos(angle) * 9);
    line.setAttribute('y1', Math.sin(angle) * 9);
    line.setAttribute('x2', Math.cos(angle) * 16);
    line.setAttribute('y2', Math.sin(angle) * 16);
    flash.appendChild(line);
  }
  group.appendChild(flash);
  const electron = chargeParticle(group, '#67dfff', '−');
  handTransfers.appendChild(group);
  transfers.push({ group, flash, electron, direction, point, zone, particle, nucleus, x: point.x, y: point.y, opacity: 1, age: 0, committed: false, inDetector: direction < 0 });
}

function reservedIndex(transfer) {
  if ((transfer.direction < 0 && !transfer.committed) ||
      (transfer.direction > 0 && transfer.committed)) {
    return electrons.indexOf(transfer.particle);
  }
  return -1;
}

function removeTransfer(transfer) {
  const index = reservedIndex(transfer);
  if (index >= 0 && electrons[index]) {
    electrons[index].x = transfer.x;
    electrons[index].y = transfer.y;
  }
  transfer.group.remove();
  transfers.splice(transfers.indexOf(transfer), 1);
}

function clearTransfers() {
  while (transfers.length) removeTransfer(transfers[0]);
  transferCooldown = 0;
}

function interpolate(start, end, amount) {
  return {
    x: start.x + (end.x - start.x) * amount,
    y: start.y + (end.y - start.y) * amount
  };
}

function chargeTargets(influence, spread, charge = extraElectrons) {
  const total = 24 + charge;
  const plateCount = Math.max(0, Math.min(total, Math.round(8 + charge / 3 + polarity * 6 * influence)));
  const remaining = total - plateCount;
  const counts = [plateCount, Math.ceil(remaining / 2), Math.floor(remaining / 2)];
  return counts.flatMap((count, zone) =>
    Array.from({ length: count }, (_, index) => ({ ...pointFor(zone, index, spread), zone }))
  );
}

function distanceFromHand(point, zone) {
  const tip = positions.finger;
  if (zone === 0) return Math.hypot(point.x - tip.x, point.y - tip.y);
  return Math.hypot(tip.x - 400, tip.y - 154) + 156 + Math.hypot(point.x - 400, point.y - 310);
}

function nearestTransferSite(direction, influence, spread) {
  if (direction < 0) {
    const reserved = new Set(transfers.map(transfer => transfer.particle));
    const targets = chargeTargets(influence, spread);
    const candidates = targets.map((point, index) => ({ point, particle: electrons[index] }))
      .filter(candidate => !reserved.has(candidate.particle));
    candidates.sort((a, b) => distanceFromHand(a.point, a.point.zone) - distanceFromHand(b.point, b.point.zone));
    const candidate = candidates[0];
    if (!candidate || Math.hypot(candidate.particle.x - candidate.point.x, candidate.particle.y - candidate.point.y) >= 12) return null;
    return { point: { x: candidate.particle.x, y: candidate.particle.y }, zone: candidate.point.zone, particle: candidate.particle };
  }
  const reserved = new Set(transfers.map(transfer => transfer.nucleus));
  const candidates = nuclei.map((nucleus, index) => ({ nucleus, index, zone: Math.floor(index / 8) }))
    .filter(candidate => !reserved.has(candidate.nucleus));
  const visible = candidates.filter(candidate => nucleusVisibility[candidate.index] > 0.5);
  const available = visible.length ? visible : candidates;
  available.sort((a, b) => distanceFromHand(a.nucleus, a.zone) - distanceFromHand(b.nucleus, b.zone));
  const candidate = available[0];
  return candidate && { point: { x: candidate.nucleus.x, y: candidate.nucleus.y }, zone: candidate.zone, nucleus: candidate.nucleus };
}

function updateTransfers(dt, grounded, influence, spread) {
  if (!grounded) {
    clearTransfers();
    return;
  }

  transferCooldown = Math.max(0, transferCooldown - dt);
  const pending = transfers.filter(transfer => !transfer.committed).reduce((sum, transfer) => sum + transfer.direction, 0);
  const difference = polarity * 9 * influence - extraElectrons - pending;
  const direction = Math.sign(difference);
  if (Math.abs(difference) >= 0.5 && transferCooldown === 0 &&
      transfers.every(transfer => transfer.direction === direction)) {
    const site = nearestTransferSite(direction, influence, spread);
    if (site) {
      addTransfer(direction, site.point, site.zone, site.particle, site.nucleus);
      transferCooldown = 0.2;
    }
  }

  const flashDuration = 0.2;
  const foilDuration = 0.4;
  const stemDuration = 0.5;
  const handDuration = 0.45;
  for (let i = transfers.length - 1; i >= 0; i--) {
    const transfer = transfers[i];
    transfer.age += dt;
    const incoming = transfer.direction > 0;
    const contactDuration = transfer.zone === 0 ? 0.35 : 0.2;
    const detectorDuration = transfer.zone === 0 ? contactDuration : foilDuration + stemDuration + contactDuration;
    const totalDuration = flashDuration + detectorDuration + handDuration;
    const travelTime = detectorDuration + handDuration;
    const flashTime = incoming ? transfer.age : transfer.age - travelTime;
    const flashOpacity = flashTime >= 0 && flashTime < flashDuration ? 1 - flashTime / flashDuration : 0;
    transfer.flash.setAttribute('opacity', flashOpacity);
    const tip = { x: positions.finger.x, y: positions.finger.y };
    const palm = { x: tip.x + 78, y: tip.y + 46 };
    const plate = { x: 400, y: 154 };
    const stem = { x: 400, y: 310 };
    setPosition(transfer.flash, palm);
    let progress = incoming ? Math.max(0, transfer.age - flashDuration) : transfer.age;
    const detectorSegments = transfer.zone === 0
      ? [[transfer.point, tip, contactDuration]]
      : [[transfer.point, stem, foilDuration], [stem, plate, stemDuration], [plate, tip, contactDuration]];
    const segments = incoming
      ? [[palm, tip, handDuration], ...detectorSegments.slice().reverse().map(([start, end, duration]) => [end, start, duration])]
      : [...detectorSegments, [tip, palm, handDuration]];
    let point = segments[0][0];
    for (const [start, end, duration] of segments) {
      point = interpolate(start, end, Math.min(1, progress / duration));
      if (progress < duration) break;
      progress -= duration;
    }
    transfer.x = point.x;
    transfer.y = point.y;
    const crossingTime = incoming ? flashDuration + handDuration : detectorDuration;
    if (!transfer.committed && transfer.age >= crossingTime) {
      if (incoming) {
        const index = 24 + extraElectrons;
        const particle = electrons.splice(index, 1)[0];
        const targets = chargeTargets(influence, spread, extraElectrons + 1);
        const destination = targets.reduce((best, point, targetIndex) =>
          Math.hypot(point.x - transfer.point.x, point.y - transfer.point.y) <
          Math.hypot(targets[best].x - transfer.point.x, targets[best].y - transfer.point.y) ? targetIndex : best, 0);
        electrons.splice(destination, 0, particle);
        transfer.particle = particle;
      } else {
        const index = reservedIndex(transfer);
        const particle = electrons.splice(index, 1)[0];
        particle.opacity = 0;
        electrons.push(particle);
      }
      transfer.committed = true;
      extraElectrons += transfer.direction;
    }
    transfer.inDetector = incoming ? transfer.committed : !transfer.committed;
    transfer.opacity = incoming ? Math.min(1, transfer.age / 0.06) : 1 - Math.max(0, flashTime) / flashDuration;
    setPosition(transfer.electron, transfer);
    if (transfer.age >= totalDuration) removeTransfer(transfer);
  }
}

function distanceToPlate(point) {
  const dx = Math.max(350 - point.x, 0, point.x - 450);
  const dy = Math.max(128 - point.y, 0, point.y - 152);
  return Math.hypot(dx, dy);
}

function updateChargeVisibility() {
  const reserved = new Set(transfers.map(reservedIndex).filter(index => index >= 0));
  const visibleElectrons = electrons.filter((electron, i) => !reserved.has(i));
  transfers.filter(transfer => transfer.inDetector).forEach(transfer => {
    visibleElectrons.push({ element: transfer.electron, x: transfer.x, y: transfer.y, opacity: transfer.opacity });
  });
  const pairs = [];
  nuclei.forEach((nucleus, nucleusIndex) => {
    visibleElectrons.forEach((electron, electronIndex) => {
      if (electron.opacity <= 0.001) return;
      const distance = Math.hypot(nucleus.x - electron.x, nucleus.y - electron.y);
      if (distance < 12) pairs.push({ nucleusIndex, electronIndex, distance });
    });
  });
  pairs.sort((a, b) => a.distance - b.distance);
  const nucleusOpacity = nuclei.map(() => 1);
  const electronOpacity = visibleElectrons.map(electron => electron.opacity);
  const pairedNuclei = new Set();
  const pairedElectrons = new Set();
  for (const pair of pairs) {
    if (pairedNuclei.has(pair.nucleusIndex) || pairedElectrons.has(pair.electronIndex)) continue;
    pairedNuclei.add(pair.nucleusIndex);
    pairedElectrons.add(pair.electronIndex);
    const overlap = 1 - pair.distance / 12;
    nucleusOpacity[pair.nucleusIndex] = 1 - overlap * visibleElectrons[pair.electronIndex].opacity;
    electronOpacity[pair.electronIndex] *= 1 - overlap;
  }
  nucleusVisibility = nucleusOpacity;
  nuclei.forEach((nucleus, i) => nucleus.element.setAttribute('opacity', nucleusOpacity[i]));
  electrons.forEach((electron, i) => {
    if (reserved.has(i)) electron.element.setAttribute('opacity', 0);
  });
  visibleElectrons.forEach((electron, i) => electron.element.setAttribute('opacity', electronOpacity[i]));
  transfers.filter(transfer => !transfer.inDetector).forEach(transfer => transfer.electron.setAttribute('opacity', transfer.opacity));
}

function updateObject() {
  const isFur = polarity === 1;
  rod.querySelector('.rod').classList.toggle('fur', isFur);
  document.getElementById('objectLabel').textContent = isFur ? '毛皮（＋）' : 'アクリル棒（−）';
  document.getElementById('chargeMarks').textContent = '';
  for (let i = 0; i < 5; i++) {
    const mark = document.createElementNS(svgNS, 'text');
    mark.setAttribute('x', -130 + i * 27);
    mark.setAttribute('y', 7);
    mark.setAttribute('fill', '#fff');
    mark.setAttribute('font-size', '20');
    mark.setAttribute('text-anchor', 'middle');
    mark.textContent = isFur ? '+' : '−';
    document.getElementById('chargeMarks').appendChild(mark);
  }
  acrylicButton.classList.toggle('selected', !isFur);
  furButton.classList.toggle('selected', isFur);
  acrylicButton.setAttribute('aria-pressed', String(!isFur));
  furButton.setAttribute('aria-pressed', String(isFur));
}

function move(name, x, y) {
  const limits = name === 'rod'
    ? { minX: 160, maxX: 760, minY: 45, maxY: 455 }
    : { minX: 30, maxX: 670, minY: 30, maxY: 400 };
  positions[name].x = Math.max(limits.minX, Math.min(limits.maxX, x));
  positions[name].y = Math.max(limits.minY, Math.min(limits.maxY, y));
  setPosition(name === 'rod' ? rod : finger, positions[name]);
}

function svgPoint(event) {
  const point = svg.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  return point.matrixTransform(svg.getScreenCTM().inverse());
}

for (const [name, element] of [['rod', rod], ['finger', finger]]) {
  element.addEventListener('pointerdown', event => {
    const point = svgPoint(event);
    pointers.set(event.pointerId, { name, dx: positions[name].x - point.x, dy: positions[name].y - point.y });
    element.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  element.addEventListener('pointermove', event => {
    const drag = pointers.get(event.pointerId);
    if (!drag) return;
    const point = svgPoint(event);
    move(drag.name, point.x + drag.dx, point.y + drag.dy);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(type, event => pointers.delete(event.pointerId));
  }
  element.addEventListener('keydown', event => {
    const delta = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[event.key];
    if (!delta) return;
    event.preventDefault();
    move(name, positions[name].x + delta[0], positions[name].y + delta[1]);
  });
}

acrylicButton.addEventListener('click', () => { polarity = -1; updateObject(); });
furButton.addEventListener('click', () => { polarity = 1; updateObject(); });
document.getElementById('reset').addEventListener('click', () => {
  clearTransfers();
  extraElectrons = 0;
  polarity = -1;
  move('rod', 170, 140);
  move('finger', 590, 120);
  updateObject();
});

function animate(time) {
  const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0;
  lastTime = time;
  const distance = distanceToPlate(positions.rod);
  const influence = Math.max(0, Math.min(1, (180 - distance) / 150));
  const grounded = distanceToPlate(positions.finger) <= 5;

  const leafExcess = extraElectrons / 3 - polarity * 3 * influence;
  const desiredOpening = Math.min(1, Math.abs(leafExcess) / 3);
  opening += (desiredOpening - opening) * (1 - Math.exp(-6 * dt));
  const spread = 12 + opening * 55;
  updateTransfers(dt, grounded, influence, spread);
  leftLeaf.setAttribute('d', `M400 310 Q${400 - spread * 0.25} 360 ${400 - spread} 410`);
  rightLeaf.setAttribute('d', `M400 310 Q${400 + spread * 0.25} 360 ${400 + spread} 410`);

  const targets = chargeTargets(influence, spread);
  for (let zone = 0; zone < 3; zone++) {
    for (let i = 0; i < 8; i++) {
      const point = pointFor(zone, i, spread);
      const nucleus = nuclei[zone * 8 + i];
      nucleus.x = point.x;
      nucleus.y = point.y;
      setPosition(nucleus.element, nucleus);
    }
  }
  electrons.forEach((electron, i) => {
    const target = targets[i];
    const factor = 1 - Math.exp(-5 * dt);
    if (target) {
      electron.x += (target.x - electron.x) * factor;
      electron.y += (target.y - electron.y) * factor;
    }
    electron.opacity += ((target ? 1 : 0) - electron.opacity) * factor;
    setPosition(electron.element, electron);
  });
  updateChargeVisibility();

  status.textContent = grounded ? '指が触れています（接地中）' : influence > 0.08 ? '帯電体による静電誘導' : '帯電体は離れています';
  chargeStatus.textContent = Math.abs(extraElectrons) < 0.5
    ? '検電器全体：ほぼ中性'
    : `検電器全体：${extraElectrons > 0 ? '電子が過剰（負）' : '電子が不足（正）'}`;
  requestAnimationFrame(animate);
}

move('rod', positions.rod.x, positions.rod.y);
move('finger', positions.finger.x, positions.finger.y);
updateObject();
requestAnimationFrame(animate);
