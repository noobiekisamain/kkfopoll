(function () {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = ['#f5b700', '#ffd65a', '#14163a', '#ff5468', '#2fd682', '#c9ced9', '#8f8cff'];
  const GOLD = ['#f5b700', '#ffd65a', '#fff1b8', '#ffb020'];
  const TEXT = { da: 'Godt nytår 2027', en: 'Happy New Year 2027', de: 'Frohes neues Jahr 2027' };

  const layer = document.createElement('div');
  layer.className = 'ny-confetti';
  layer.setAttribute('aria-hidden', 'true');
  if (!reduce) {
    for (let i = 0; i < 38; i++) {
      const p = document.createElement('i');
      const s = 6 + Math.random() * 7;
      const round = i % 5 === 0;
      p.style.left = (Math.random() * 100).toFixed(2) + '%';
      p.style.width = s.toFixed(1) + 'px';
      p.style.height = (round ? s : s * 0.42).toFixed(1) + 'px';
      p.style.background = COLORS[i % COLORS.length];
      p.style.borderRadius = round ? '50%' : '2px';
      p.style.animationDuration = (10 + Math.random() * 10).toFixed(2) + 's';
      p.style.animationDelay = (-Math.random() * 20).toFixed(2) + 's';
      p.style.setProperty('--sway', (Math.random() * 90 - 45).toFixed(0) + 'px');
      p.style.setProperty('--spin', (Math.random() * 900 - 450).toFixed(0) + 'deg');
      layer.appendChild(p);
    }
  }
  document.body.insertBefore(layer, document.body.firstChild);

  const tag = document.getElementById('nyTag');
  function setTag() {
    const l = document.documentElement.lang;
    if (tag) tag.querySelector('span').textContent = TEXT[l] || TEXT.en;
  }
  setTag();
  new MutationObserver(setTag).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  function burst(x, y, opts) {
    if (reduce) return;
    const o = Object.assign({ count: 46, colors: COLORS, spread: 260, size: 8, life: 1300, z: 55, gravity: 160 }, opts || {});
    for (let i = 0; i < o.count; i++) {
      const el = document.createElement('i');
      el.className = 'ny-bit';
      const s = o.size * (0.6 + Math.random() * 0.8);
      const round = Math.random() < 0.35;
      el.style.width = s.toFixed(1) + 'px';
      el.style.height = (round ? s : s * 0.45).toFixed(1) + 'px';
      el.style.borderRadius = round ? '50%' : '2px';
      el.style.background = o.colors[i % o.colors.length];
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.zIndex = o.z;
      document.body.appendChild(el);
      const a = (i / o.count) * Math.PI * 2 + Math.random() * 0.35;
      const v = o.spread * (0.45 + Math.random() * 0.55);
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v;
      const rot = Math.random() * 720 - 360;
      const anim = el.animate([
        { transform: 'translate(-50%, -50%) translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
        { transform: 'translate(-50%, -50%) translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) rotate(' + (rot / 2).toFixed(0) + 'deg) scale(1)', opacity: 1, offset: 0.45 },
        { transform: 'translate(-50%, -50%) translate(' + (dx * 1.15).toFixed(1) + 'px, ' + (dy * 1.15 + o.gravity).toFixed(1) + 'px) rotate(' + rot.toFixed(0) + 'deg) scale(.6)', opacity: 0 }
      ], { duration: o.life * (0.8 + Math.random() * 0.4), easing: 'cubic-bezier(.12,.75,.3,1)', fill: 'forwards' });
      anim.onfinish = () => el.remove();
    }
  }
  window.kkfoBurst = burst;

  const thanks = document.getElementById('scrThanks');
  if (thanks) {
    let was = false;
    new MutationObserver(() => {
      const on = thanks.classList.contains('on');
      if (on && !was) {
        setTimeout(() => {
          const f = document.getElementById('thanksFace');
          const r = f.getBoundingClientRect();
          burst(r.left + r.width / 2, r.top + r.height / 2, { count: 70, spread: 340, size: 10, life: 1600 });
        }, 280);
      }
      was = on;
    }).observe(thanks, { attributes: true, attributeFilter: ['class'] });
  }

  const loader = document.getElementById('loader');
  if (loader) {
    let fired = false;
    new MutationObserver(() => {
      if (!loader.classList.contains('play') || fired) return;
      fired = true;
      const w = window.innerWidth, h = window.innerHeight;
      const spots = [[0.22, 0.28, 1750], [0.78, 0.26, 1950], [0.5, 0.78, 2200]];
      spots.forEach(([fx, fy, t]) => setTimeout(() => burst(w * fx, h * fy, { count: 40, colors: GOLD.concat(['#ff5468', '#2fd682']), spread: 150, size: 6, life: 1100, z: 45, gravity: 60 }), t));
    }).observe(loader, { attributes: true, attributeFilter: ['class'] });
  }
})();
