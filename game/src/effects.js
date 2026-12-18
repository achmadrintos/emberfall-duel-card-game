// Table dressing: drifting embers on the backdrop canvas, floating damage
// numbers, hit flashes and the little shake when a hero takes a blow.

export function startEmberField(canvas, rng) {
  const ctx = canvas.getContext('2d');
  const motes = Array.from({ length: 90 }, () => ({
    x: rng.next() * 1280, y: rng.next() * 720,
    r: 0.8 + rng.next() * 2.4, speed: 0.12 + rng.next() * 0.5,
    drift: (rng.next() - 0.5) * 0.3, phase: rng.next() * Math.PI * 2,
  }));
  let frame = 0;
  function tick() {
    frame++;
    ctx.clearRect(0, 0, 1280, 720);
    for (const mote of motes) {
      mote.y -= mote.speed;
      mote.x += mote.drift + Math.sin(frame / 40 + mote.phase) * 0.15;
      if (mote.y < -6) { mote.y = 726; mote.x = rng.next() * 1280; }
      const glow = 0.35 + 0.3 * Math.sin(frame / 18 + mote.phase);
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, ${150 + Math.floor(glow * 60)}, 70, ${glow})`;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }
  tick();
}

export function floatText(layer, x, y, text, className = '') {
  const el = document.createElement('div');
  el.className = `float-text ${className}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

export function burst(layer, x, y, colour = '#ffb35c', count = 14) {
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'spark';
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 34 + Math.random() * 58;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.background = colour;
    el.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    el.style.setProperty('--dy', `${Math.sin(angle) * dist - 18}px`);
    layer.appendChild(el);
    setTimeout(() => el.remove(), 720);
  }
}

export function shake(stage, strength = 1) {
  stage.classList.remove('shake');
  void stage.offsetWidth;
  stage.style.setProperty('--shake', `${5 * strength}px`);
  stage.classList.add('shake');
  setTimeout(() => stage.classList.remove('shake'), 420);
}

export function elementCentre(stage, el) {
  const stageBox = stage.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  const scale = stageBox.width / 1280;
  return {
    x: (box.left + box.width / 2 - stageBox.left) / scale,
    y: (box.top + box.height / 2 - stageBox.top) / scale,
  };
}
