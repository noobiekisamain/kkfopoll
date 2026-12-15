(function () {
  const CFG = window.KKFO_CONFIG;
  const I18N = window.KKFO_I18N;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const params = new URLSearchParams(location.search);
  const MOCK = params.has('mock');

  const state = {
    lang: 'da',
    grade: CFG.defaultGrade,
    screen: 'scrGrade',
    introDone: false,
    busy: false,
    admin: null,
    stats: null,
    tab: 'green',
    refreshTimer: 0,
    thanksTimer: 0
  };

  try {
    const saved = localStorage.getItem('kkfo.lang');
    if (saved && I18N[saved]) state.lang = saved;
  } catch (e) {}

  const db = !MOCK && window.supabase && CFG.supabaseUrl ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

  function t(key) {
    const pack = I18N[state.lang] || I18N.en;
    return pack[key] != null ? pack[key] : I18N.en[key] != null ? I18N.en[key] : key;
  }

  function fill(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
  }

  function gradeName(g) {
    const names = t('gradeNames');
    return names[g] || String(g);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  let toastTimer = 0;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), 2800);
  }

  function applyLang() {
    document.documentElement.lang = state.lang;
    $$('[data-t]').forEach(el => {
      const v = t(el.dataset.t);
      if (typeof v === 'string') el.textContent = v;
    });
    $('#otherText').placeholder = t('otherPlaceholder');
    $$('.lang').forEach(b => b.classList.toggle('on', b.dataset.lang === state.lang));
    if (wheel) wheel.setLabels(CFG.grades.map(gradeName));
    $('#gradeChip').textContent = gradeName(state.grade);
    updateGate();
    if (state.stats) renderAdmin();
  }

  function setLang(l) {
    if (!I18N[l]) return;
    state.lang = l;
    try { localStorage.setItem('kkfo.lang', l); } catch (e) {}
    applyLang();
  }

  function show(id) {
    const prev = $('#' + state.screen);
    const next = $('#' + id);
    if (prev === next) {
      next.classList.add('on');
      return;
    }
    state.screen = id;
    if (prev) {
      prev.classList.remove('on');
      prev.classList.add('leave');
      setTimeout(() => prev.classList.remove('leave'), 450);
    }
    next.classList.add('on');
    if (id === 'scrGrade' && wheel) requestAnimationFrame(() => wheel.refresh());
  }

  let wheel = null;
  function buildWheel() {
    const start = Math.max(0, CFG.grades.indexOf(state.grade));
    wheel = window.createWheel($('#wheel'), CFG.grades.map(gradeName), start, i => {
      state.grade = CFG.grades[i];
    });
  }

  const fsApi = {
    el() { return document.fullscreenElement || document.webkitFullscreenElement || null; },
    can() { return !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen); },
    go() {
      const d = document.documentElement;
      const req = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen ? d.webkitRequestFullscreen() : null;
      return req && req.then ? req : Promise.resolve();
    }
  };
  let bypassFs = false;

  function isAppMode() {
    return !!(window.navigator.standalone || (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches)));
  }

  function isFull() { return bypassFs || isAppMode() || !!fsApi.el(); }

  function updateGate() {
    const noApi = !fsApi.can();
    $('#gateLabel').textContent = noApi ? t('gateNoApiBtn') : t('gateBtn');
    $('#gateText').textContent = noApi ? t('gateNoApi') : t('gateText');
  }

  function syncGate() {
    const full = isFull();
    $('#gate').classList.toggle('hidden', full);
    document.body.classList.toggle('locked', !full);
    if (full && !state.introDone) playIntro();
  }

  function playIntro() {
    state.introDone = true;
    const L = $('#loader');
    L.classList.remove('hidden', 'out');
    L.classList.add('play');
    setTimeout(() => L.classList.add('out'), 2700);
    setTimeout(() => {
      L.classList.add('hidden');
      L.classList.remove('play', 'out');
      document.body.classList.add('ready');
      show('scrGrade');
    }, 3450);
  }

  async function rpc(name, args) {
    if (MOCK) return mockRpc(name, args);
    if (!db) throw new Error('offline');
    const { data, error } = await db.rpc(name, args);
    if (error) throw error;
    return data;
  }

  async function sendVote(mood, reason) {
    if (state.busy) return;
    state.busy = true;
    $('#voteErr').textContent = '';
    $('#otherErr').textContent = '';
    document.body.classList.add('busy');
    try {
      const res = await rpc('kkfo_vote', { p_grade: state.grade, p_mood: mood, p_reason: reason || null, p_lang: state.lang });
      if (!res || !res.ok) throw new Error(res && res.error ? res.error : 'failed');
      thanks(mood);
    } catch (e) {
      const msg = e && e.message === 'reason' ? t('errorReason') : t('errorSend');
      if (state.screen === 'scrOther') $('#otherErr').textContent = msg;
      else $('#voteErr').textContent = msg;
    } finally {
      state.busy = false;
      document.body.classList.remove('busy');
    }
  }

  function thanks(mood) {
    const face = document.querySelector('.face.' + (mood === 'other' ? 'green' : mood) + ' svg');
    $('#thanksFace').innerHTML = face ? face.outerHTML : '';
    $('#thanksFace').className = 'thanks-face ' + (mood === 'other' ? 'other' : mood);
    show('scrThanks');
    const bar = $('#thanksBar');
    bar.style.transition = 'none';
    bar.style.transform = 'scaleX(0)';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bar.style.transition = 'transform ' + CFG.thanksSeconds + 's linear';
      bar.style.transform = 'scaleX(1)';
    }));
    clearTimeout(state.thanksTimer);
    state.thanksTimer = setTimeout(() => {
      $('#otherText').value = '';
      $('#otherCount').textContent = '0';
      show('scrGrade');
    }, CFG.thanksSeconds * 1000);
  }

  function openSignIn() {
    $('#signIn').classList.remove('hidden');
    $('#signInErr').textContent = '';
    $('#inPass').value = '';
    setTimeout(() => $('#inUser').focus(), 60);
  }

  function closeSignIn() {
    $('#signIn').classList.add('hidden');
  }

  function loginError(code) {
    if (code === 'locked') return t('locked');
    if (code === 'denied') return t('wrongLogin');
    return t('offline');
  }

  async function signIn(e) {
    e.preventDefault();
    const user = $('#inUser').value.trim();
    const pass = $('#inPass').value;
    if (!/^[A-Za-z0-9]+$/.test(pass)) {
      $('#signInErr').textContent = pass ? t('passwordSymbols') : t('wrongLogin');
      return;
    }
    $('#signInGo').disabled = true;
    try {
      const res = await rpc('kkfo_admin_stats', { p_user: user, p_pass: pass });
      if (!res || !res.ok) {
        $('#signInErr').textContent = loginError(res && res.error);
        return;
      }
      state.admin = { user, pass };
      state.stats = res;
      closeSignIn();
      openAdmin();
    } catch (err) {
      $('#signInErr').textContent = t('offline');
    } finally {
      $('#signInGo').disabled = false;
    }
  }

  function openAdmin() {
    $('#admin').classList.remove('hidden');
    renderAdmin();
    clearInterval(state.refreshTimer);
    state.refreshTimer = setInterval(refreshAdmin, CFG.adminRefreshSeconds * 1000);
  }

  function signOut() {
    state.admin = null;
    state.stats = null;
    clearInterval(state.refreshTimer);
    $('#admin').classList.add('hidden');
  }

  async function refreshAdmin(manual) {
    if (!state.admin) return;
    try {
      const res = await rpc('kkfo_admin_stats', { p_user: state.admin.user, p_pass: state.admin.pass });
      if (!res || !res.ok) {
        if (manual) toast(loginError(res && res.error));
        return;
      }
      state.stats = res;
      renderAdmin();
    } catch (e) {
      if (manual) toast(t('offline'));
    }
  }

  function pct(n, total) {
    if (!total) return '0%';
    const v = (n / total) * 100;
    return (v >= 10 || v === 0 ? Math.round(v) : Math.round(v * 10) / 10) + (state.lang === 'de' ? ' %' : '%');
  }

  function faceSvg(mood) {
    const src = document.querySelector('.face.' + mood + ' svg');
    return src ? src.outerHTML : '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>';
  }

  function renderAdmin() {
    const s = state.stats;
    if (!s) return;
    const total = s.total || 0;
    const moods = s.moods || {};
    $('#adminTime').textContent = new Date().toLocaleTimeString(state.lang === 'en' ? 'en-GB' : state.lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const top = ['green', 'yellow', 'red', 'other'].reduce((a, b) => ((moods[b] || 0) > (moods[a] || 0) ? b : a), 'green');
    $('#moodCards').innerHTML = ['green', 'yellow', 'red', 'other'].map(m => {
      const n = moods[m] || 0;
      const share = total ? n / total : 0;
      return '<button class="mood-card ' + m + (state.tab === m ? ' on' : '') + '" data-m="' + m + '">' +
        '<div class="mc-face">' + (m === 'other' ? '<svg viewBox="0 0 24 24" class="bubble"><path d="M4 5h16v11H9l-5 4z"/></svg>' : faceSvg(m)) + '</div>' +
        '<div class="mc-text"><span class="mc-label">' + esc(t(m)) + (total && m === top && n ? '<em>' + esc(t('most')) + '</em>' : '') + '</span>' +
        '<b>' + n + '</b><small>' + pct(n, total) + ' ' + esc(t('ofAll')) + '</small></div>' +
        '<i class="mc-bar" style="transform:scaleX(' + share.toFixed(4) + ')"></i></button>';
    }).join('');
    $$('#moodCards .mood-card').forEach(b => b.onclick = () => { state.tab = b.dataset.m; renderAdmin(); });
    $$('#moodTabs button').forEach(b => b.classList.toggle('on', b.dataset.m === state.tab));

    const grades = (s.grades || []).slice();
    const box = $('#gradeRows');
    if (!total) {
      box.innerHTML = '<p class="empty">' + esc(t('noVotes')) + '</p>';
    } else {
      const m = state.tab;
      grades.sort((a, b) => (b[m] / b.total) - (a[m] / a.total) || b.total - a.total);
      const best = grades.length && grades[0][m] ? grades[0] : null;
      const key = { green: 'sentenceGreen', yellow: 'sentenceYellow', red: 'sentenceRed', other: 'sentenceOther' }[m];
      box.innerHTML = grades.map(g => {
        const segs = ['green', 'yellow', 'red', 'other'].map(k => g[k] ? '<i class="seg ' + k + (k === m ? ' hl' : '') + '" style="flex:' + g[k] + '"></i>' : '').join('');
        return '<div class="g-row' + (g === best ? ' best' : '') + '">' +
          '<div class="g-name"><b>' + esc(gradeName(g.grade)) + '</b><small>' + g.total + ' ' + esc(g.total === 1 ? t('vote') : t('votes')) + '</small></div>' +
          '<div class="g-bar">' + segs + '</div>' +
          '<div class="g-pct ' + m + '"><b>' + pct(g[m], g.total) + '</b><small>' + esc(fill(t(key), { p: pct(g[m], g.total), g: gradeName(g.grade) })) + '</small></div>' +
          (g === best ? '<span class="g-badge">' + esc(t('most')) + '</span>' : '<span></span>') +
          '</div>';
      }).join('');
    }

    const reasons = s.reasons || [];
    $('#reasonList').innerHTML = reasons.length ? reasons.map(r => {
      const d = new Date(r.at);
      const when = d.toLocaleString(state.lang === 'en' ? 'en-GB' : state.lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      return '<div class="reason"><span class="r-grade">' + esc(gradeName(r.grade)) + '</span><p>' + esc(r.reason) + '</p><time>' + esc(when) + '</time></div>';
    }).join('') : '<p class="empty">' + esc(t('noReasons')) + '</p>';
  }

  async function clearAll() {
    if (!state.admin) return;
    if (!window.confirm(t('clearConfirm'))) return;
    try {
      const res = await rpc('kkfo_admin_clear', { p_user: state.admin.user, p_pass: state.admin.pass });
      if (!res || !res.ok) return toast(loginError(res && res.error));
      toast(t('cleared'));
      refreshAdmin(true);
    } catch (e) {
      toast(t('offline'));
    }
  }

  const mockVotes = [];
  function mockSeed() {
    const plan = [[4, 6, 3, 9, 1], [5, 3, 5, 6, 0], [6, 2, 4, 18, 2], [7, 4, 7, 8, 1], [9, 6, 3, 5, 1]];
    const why = ['The music was too loud', 'More food next time please', 'Best day of the year', 'The games were too short'];
    let k = 0;
    plan.forEach(([g, r, y, gr, o]) => {
      for (let i = 0; i < r; i++) mockVotes.push({ grade: g, mood: 'red' });
      for (let i = 0; i < y; i++) mockVotes.push({ grade: g, mood: 'yellow' });
      for (let i = 0; i < gr; i++) mockVotes.push({ grade: g, mood: 'green' });
      for (let i = 0; i < o; i++) mockVotes.push({ grade: g, mood: 'other', reason: why[k++ % why.length], at: new Date(Date.now() - k * 600000).toISOString() });
    });
  }

  function mockRpc(name, a) {
    return new Promise(res => setTimeout(() => {
      if (name === 'kkfo_vote') {
        if (a.p_grade < 0 || a.p_grade > 10) return res({ ok: false, error: 'grade' });
        if (a.p_mood === 'other' && !(a.p_reason || '').trim()) return res({ ok: false, error: 'reason' });
        mockVotes.push({ grade: a.p_grade, mood: a.p_mood, reason: a.p_reason, at: new Date().toISOString() });
        return res({ ok: true });
      }
      if (a.p_user !== 'Admin' || a.p_pass !== 'demo1234') return res({ ok: false, error: 'denied' });
      if (name === 'kkfo_admin_clear') { mockVotes.length = 0; return res({ ok: true }); }
      const moods = { red: 0, yellow: 0, green: 0, other: 0 };
      const by = {};
      mockVotes.forEach(v => {
        moods[v.mood]++;
        const g = by[v.grade] || (by[v.grade] = { grade: v.grade, total: 0, red: 0, yellow: 0, green: 0, other: 0 });
        g.total++;
        g[v.mood]++;
      });
      res({ ok: true, total: mockVotes.length, moods, grades: Object.values(by), reasons: mockVotes.filter(v => v.mood === 'other').map(v => ({ grade: v.grade, reason: v.reason, at: v.at })).reverse() });
    }, 250));
  }

  function bind() {
    $$('.lang').forEach(b => b.onclick = () => setLang(b.dataset.lang));
    $('#gateBtn').onclick = () => {
      if (!fsApi.can()) {
        bypassFs = true;
        syncGate();
        return;
      }
      fsApi.go().catch(() => { if (MOCK) { bypassFs = true; syncGate(); } });
    };
    document.addEventListener('fullscreenchange', syncGate);
    document.addEventListener('webkitfullscreenchange', syncGate);
    $('#gradeNext').onclick = () => {
      $('#gradeChip').textContent = gradeName(state.grade);
      $('#voteErr').textContent = '';
      show('scrVote');
    };
    $('#voteBack').onclick = () => show('scrGrade');
    $$('.face').forEach(b => b.onclick = () => {
      b.classList.remove('pop');
      void b.offsetWidth;
      b.classList.add('pop');
      sendVote(b.dataset.mood);
    });
    $('#otherOpen').onclick = () => {
      $('#otherErr').textContent = '';
      show('scrOther');
      setTimeout(() => $('#otherText').focus(), 350);
    };
    $('#otherBack').onclick = () => show('scrVote');
    $('#otherText').addEventListener('input', e => { $('#otherCount').textContent = e.target.value.length; });
    $('#otherSend').onclick = () => {
      const r = $('#otherText').value.trim();
      if (!r) { $('#otherErr').textContent = t('errorReason'); return; }
      sendVote('other', r);
    };
    $('#signInOpen').onclick = () => (state.admin ? openAdmin() : openSignIn());
    $('#signInCancel').onclick = closeSignIn;
    $('#signInForm').addEventListener('submit', signIn);
    $('#inPass').addEventListener('input', e => {
      const clean = e.target.value.replace(/[^A-Za-z0-9]/g, '');
      if (clean !== e.target.value) {
        e.target.value = clean;
        $('#signInErr').textContent = t('passwordSymbols');
      }
    });
    $('#signIn').addEventListener('mousedown', e => { if (e.target.id === 'signIn') closeSignIn(); });
    $$('#moodTabs button').forEach(b => b.onclick = () => { state.tab = b.dataset.m; renderAdmin(); });
    $('#adminRefresh').onclick = () => refreshAdmin(true);
    $('#adminOut').onclick = signOut;
    $('#adminClear').onclick = clearAll;
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (!$('#signIn').classList.contains('hidden')) closeSignIn();
    });
  }

  if (MOCK) mockSeed();
  $('#watermark').textContent = CFG.watermark;
  buildWheel();
  bind();
  applyLang();
  $('#' + state.screen).classList.add('on');
  syncGate();
})();
