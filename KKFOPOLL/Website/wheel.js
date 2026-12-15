window.createWheel = function (root, labels, startIndex, onChange) {
  const ROW = 56;
  const VISIBLE = 5;
  const PAD = ROW * Math.floor(VISIBLE / 2);
  root.innerHTML = '';
  root.style.setProperty('--row', ROW + 'px');
  root.style.setProperty('--wheel-h', ROW * VISIBLE + 'px');
  const band = document.createElement('div');
  band.className = 'wheel-band';
  const scroller = document.createElement('div');
  scroller.className = 'wheel-scroll';
  const track = document.createElement('div');
  track.className = 'wheel-track';
  track.style.paddingTop = PAD + 'px';
  track.style.paddingBottom = PAD + 'px';
  const items = labels.map((text, i) => {
    const el = document.createElement('div');
    el.className = 'wheel-item';
    el.setAttribute('role', 'option');
    el.textContent = text;
    el.addEventListener('click', () => { if (!moved) setIndex(i, true); });
    track.appendChild(el);
    return el;
  });
  scroller.appendChild(track);
  root.appendChild(scroller);
  root.appendChild(band);

  let index = -1;
  let raf = 0;
  let moved = false;

  function paint() {
    raf = 0;
    const top = scroller.scrollTop;
    for (let i = 0; i < items.length; i++) {
      const d = (i * ROW - top) / ROW;
      const ad = Math.abs(d);
      const angle = Math.max(-72, Math.min(72, d * 19));
      const el = items[i];
      el.style.transform = 'rotateX(' + (-angle).toFixed(2) + 'deg) scale(' + (1 - Math.min(ad, 3) * 0.06).toFixed(3) + ')';
      el.style.opacity = Math.max(0.12, 1 - ad * 0.32).toFixed(3);
      el.classList.toggle('on', ad < 0.5);
    }
    const ni = Math.max(0, Math.min(items.length - 1, Math.round(top / ROW)));
    if (ni !== index) {
      const first = index === -1;
      index = ni;
      items.forEach((el, i) => el.setAttribute('aria-selected', i === ni ? 'true' : 'false'));
      if (!first && navigator.vibrate) { try { navigator.vibrate(4); } catch (e) {} }
      if (onChange) onChange(index);
    }
  }

  function schedule() { if (!raf) raf = requestAnimationFrame(paint); }

  function setIndex(i, smooth) {
    i = Math.max(0, Math.min(items.length - 1, i));
    scroller.scrollTo({ top: i * ROW, behavior: smooth ? 'smooth' : 'auto' });
    schedule();
  }

  scroller.addEventListener('scroll', schedule, { passive: true });

  let dragY = 0, dragTop = 0, dragging = false, lastY = 0, lastT = 0, vel = 0, momentum = 0;
  scroller.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragging = true;
    moved = false;
    dragY = lastY = e.clientY;
    lastT = performance.now();
    vel = 0;
    dragTop = scroller.scrollTop;
    cancelAnimationFrame(momentum);
    scroller.classList.add('drag');
    scroller.setPointerCapture(e.pointerId);
  });
  scroller.addEventListener('pointermove', e => {
    if (!dragging) return;
    if (Math.abs(e.clientY - dragY) > 4) moved = true;
    scroller.scrollTop = dragTop - (e.clientY - dragY);
    const now = performance.now();
    const dt = Math.max(1, now - lastT);
    vel = 0.8 * ((lastY - e.clientY) / dt) + 0.2 * vel;
    lastY = e.clientY;
    lastT = now;
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    const target = Math.round((scroller.scrollTop + vel * 220) / ROW);
    scroller.classList.remove('drag');
    setIndex(target, true);
    setTimeout(() => { moved = false; }, 0);
  };
  scroller.addEventListener('pointerup', endDrag);
  scroller.addEventListener('pointercancel', endDrag);

  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(index + 1, true); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(index - 1, true); }
  });

  requestAnimationFrame(() => setIndex(startIndex, false));

  return {
    get index() { return index; },
    setIndex,
    setLabels(next) { next.forEach((t, i) => { if (items[i]) items[i].textContent = t; }); },
    refresh() { setIndex(index < 0 ? startIndex : index, false); }
  };
};
