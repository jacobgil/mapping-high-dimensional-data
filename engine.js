// Timeline: scenes made of beats. Auto mode plays through; step mode waits for a click after each beat.
(function () {
  const F = (window.F = window.F || {});
  const $ = (id) => document.getElementById(id);
  const film = (F.film = { scenes: [], si: 0, bi: 0, bt: 0, u: 0, playing: false, started: false, waiting: false, mode: 'auto', st: null });
  // A chapter with a year opens with a jump through time: an intro beat is put in front of its own beats.
  film.add = (s) => { if (s.year) s.beats.unshift({ dur: 2.3, intro: true }); film.scenes.push(s); };

  const S = (F.stage = { W: 1, H: 1, dpr: 1, time: 0 });
  // World point -> overlay pixel (through the camera). The third value is negative when the point is behind it.
  S.px = (p) => {
    const T = window.THREE; if (!T || !S.world.ok) return [0, 0, -1];
    const v = new T.Vector3(p[0], p[1], p[2]).project(S.world.cam);
    return [(v.x * 0.5 + 0.5) * S.W, (0.5 - v.y * 0.5) * S.H, v.z < 1 ? 1 : -1];
  };
  S.line = (a, b, color, width = 1.5, alpha = 1, dash) => {
    const c = S.ov, A = S.px(a), B = S.px(b); if (A[2] < 0 || B[2] < 0) return;
    c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = width * S.dpr; c.lineCap = 'round'; c.setLineDash(dash ? dash.map((d) => d * S.dpr) : []);
    c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); c.globalAlpha = 1; c.setLineDash([]);
  };
  S.path = (pts, color, width = 1.5, alpha = 1) => {
    const c = S.ov; c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = width * S.dpr; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
    pts.forEach((p, i) => { const A = S.px(p); i ? c.lineTo(A[0], A[1]) : c.moveTo(A[0], A[1]); }); c.stroke(); c.globalAlpha = 1;
  };
  S.label = (text, p, color, o = {}) => {
    const c = S.ov, A = S.px(p); if (A[2] < 0) return;
    c.globalAlpha = o.alpha ?? 1; c.fillStyle = color; const font = (z) => `${o.weight || 500} ${z}px ${o.mono ? "'IBM Plex Mono', monospace" : "'Jost', sans-serif"}`, z0 = (o.size || 13) * S.dpr; c.font = font(z0);
    c.textAlign = o.align || 'left'; c.textBaseline = 'middle';
    // keep the whole label on the screen
    let w = c.measureText(text).width; const al = c.textAlign, m = 10 * S.dpr; if (w > S.W - 2 * m) { c.font = font(z0 * (S.W - 2 * m) / w); w = c.measureText(text).width; }   // a label wider than the screen is set smaller
    let x = A[0] + (o.dx || 0) * S.dpr; const y = A[1] + (o.dy || 0) * S.dpr;
    const left = al === 'left' ? x : al === 'right' ? x - w : x - w / 2; x += Math.max(0, m - left) - Math.max(0, left + w - (S.W - m));
    if (o.halo) { c.lineWidth = 3 * S.dpr; c.strokeStyle = 'rgba(1,4,10,0.85)'; c.strokeText(text, x, y); }
    c.fillText(text, x, y); c.globalAlpha = 1;
  };
  S.dot = (p, color, r = 4, alpha = 1, ring) => {
    const c = S.ov, A = S.px(p); if (A[2] < 0) return; c.globalAlpha = alpha; c.beginPath(); c.arc(A[0], A[1], r * S.dpr, 0, 7);
    if (ring) { c.strokeStyle = color; c.lineWidth = 2 * S.dpr; c.stroke(); } else { c.fillStyle = color; c.fill(); } c.globalAlpha = 1;
  };
  // Camera: scenes name where it should be; it glides there. k = 1 jumps.
  S.view = { pos: [0, 4.6, 0.01], at: [0, 0, 0], up: [0, 0, -1] };
  S.aim = (pos, at, up, k = 1) => {
    const v = S.view, m = (a, b) => a.map((x, i) => x + (b[i] - x) * k);
    k = k >= 1 ? 1 : Math.min(1, k * 2.4);
    v.pos = m(v.pos, pos); v.at = m(v.at, at); v.up = F.v3.norm(m(v.up, up || [0, 1, 0]));
    S.world.look(v.pos, v.at, v.up);
  };
  // Scene helpers: objects made by a scene are removed when the next scene starts.
  // The pointer, for scenes that let the viewer pick a point: hot while it has moved in the last three seconds.
  S.ptr = [0, 0]; S.ptrT = 0; S.hot = () => performance.now() - S.ptrT < 3000;
  S.own = []; S.make = (o) => { S.own.push(o); return o; };
  S.clearOwn = () => { for (const o of S.own) o.dispose && o.dispose(); S.own = []; };

  function resize() {
    const st = $('stage'), dpr = (S.dpr = Math.min(2, window.devicePixelRatio || 1));
    S.W = Math.round(st.clientWidth * dpr); S.H = Math.round(st.clientHeight * dpr);
    $('ov').width = S.W; $('ov').height = S.H; if (S.world) S.world.resize(S.W, S.H, dpr);
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function setText(b) {
    const box = $('text');
    box.classList.remove('in'); void box.offsetWidth;
    $('cap').textContent = b.cap || ''; $('sub').textContent = b.sub || '';
    $('math').textContent = b.math || ''; $('cite').textContent = b.cite || '';
    for (const id of ['cap', 'sub', 'math', 'cite']) $(id).hidden = !$(id).textContent;
    box.classList.toggle('big', !!b.big);
    box.classList.add('in');
    const cards = $('cards');
    cards.innerHTML = (b.cards || []).map((c) => `<figure class="card"><div class="mono" aria-hidden="true">${esc(c.mono)}</div><figcaption><b>${esc(c.name)}</b><span>${esc(c.years)}</span><span>${esc(c.role)}</span></figcaption></figure>`).join('');
    cards.hidden = !(b.cards || []).length;
  }
  const MARK = { yes: '\u2713', no: '\u2717', part: '~', '': '\u00b7' };
  function setVerdict(v) {
    for (const k of ['near', 'far']) {
      const el = $('v-' + k), val = (v && v[k]) || '';
      el.dataset.v = val; el.querySelector('i').textContent = MARK[val];
      el.setAttribute('aria-label', el.dataset.name + ': ' + ({ yes: 'yes', no: 'no', part: 'partly', '': 'not judged yet' }[val]));
    }
  }
  function chrome() {
    const sc = film.scenes[film.si];
    document.documentElement.style.setProperty('--era', sc.color);
    $('era-year').textContent = sc.year || ''; $('era-name').textContent = sc.label;
    $('hud').hidden = !film.started;
    document.querySelectorAll('#chapters button').forEach((b, i) => b.setAttribute('aria-current', i === film.si ? 'true' : 'false'));
    $('play').textContent = film.playing ? 'Pause' : 'Play'; $('play').setAttribute('aria-pressed', film.playing);
    $('mode').textContent = film.mode === 'auto' ? 'Plays by itself' : 'Step by step';
    $('hint').hidden = !(film.started && film.waiting);
    $('poster').hidden = film.started;
    $('bar').classList.toggle('idle', !film.started);
  }

  function enter(si, bi, replay) {
    const sc = film.scenes[si];
    if (replay || si !== film.si || !film.st) {
      S.clearOwn(); film.st = sc.init(S); film.verdict = null;
      for (let k = 0; k < bi; k++) { const b = sc.beats[k]; b.on && b.on(film.st, S, true); b.tick && b.tick(film.st, 1, S, 0); if (b.verdict) film.verdict = b.verdict; }
      F.audio.setMood(sc.mood);
    }
    film.si = si; film.bi = bi; film.bt = 0; film.u = 0; film.waiting = false;
    const b = sc.beats[bi];
    if (b.verdict) film.verdict = b.verdict;
    b.on && b.on(film.st, S, false);
    setText(b); setVerdict(film.verdict); chrome();
    const intro = $('intro'); intro.hidden = !b.intro;
    if (b.intro) {
      const prev = film.scenes[si - 1]; film.from = Number((prev && prev.year) || 1850); film.to = Number(sc.year);
      $('intro-name').textContent = sc.label; $('intro-year').textContent = film.from;
      if (film.playing) { F.sfx.riser(0.7); setTimeout(() => F.sfx.braam(), 620); }
    }
  }
  film.goto = (si, bi = 0) => enter(Math.max(0, Math.min(film.scenes.length - 1, si)), bi, true);
  film.next = () => {
    const sc = film.scenes[film.si];
    if (film.bi + 1 < sc.beats.length) enter(film.si, film.bi + 1, false);
    else if (film.si + 1 < film.scenes.length) enter(film.si + 1, 0, true);
    else { film.playing = false; film.waiting = false; $('end').hidden = false; chrome(); }
  };
  film.prev = () => {
    if (film.bi > (film.si === 0 ? 1 : 0)) enter(film.si, film.bi - 1, true);
    else if (film.si > 0) { const p = film.scenes[film.si - 1]; enter(film.si - 1, p.beats.length - 1, true); }
  };
  film.play = () => {
    if (!film.started) { film.started = true; F.audio.start(); F.sfx.braam(); enter(0, 1, true); }
    $('end').hidden = true;
    if (film.waiting) { film.next(); }
    film.playing = true; F.audio.resume(); chrome();
  };
  film.pause = () => { film.playing = false; F.audio.pause(); chrome(); };
  film.advance = () => { if (!film.started) return film.play(); if (film.waiting || film.mode === 'step') { film.playing = true; F.audio.resume(); film.next(); } };

  // The jump between eras: the view stretches, light streaks past, and the year counts up to the new one.
  const STREAK = Array.from({ length: 140 }, (_, i) => { const r = F.rng(i + 1); return [r() * 6.2832, 0.08 + r() * 0.9, 0.3 + r() * 0.7]; });
  function warp(u) {
    const c = S.ov, p = Math.min(1, u / 0.3), out = F.seg(u, 0.3, 1), power = (1 - out) ** 2;
    S.world.fov(38 + 46 * power * F.ease(p));
    c.lineCap = 'round';
    for (const [a, r0, w] of STREAK) {
      const r1 = r0 + (0.1 + 1.3 * F.ease(p)) * power * w, R = Math.hypot(S.W, S.H) / 2;
      c.strokeStyle = `rgba(160,235,255,${0.55 * power * w})`; c.lineWidth = (0.6 + 1.6 * w) * S.dpr;
      c.beginPath(); c.moveTo(S.W / 2 + Math.cos(a) * r0 * R, S.H / 2 + Math.sin(a) * r0 * R); c.lineTo(S.W / 2 + Math.cos(a) * r1 * R, S.H / 2 + Math.sin(a) * r1 * R); c.stroke();
    }
    const fl = Math.max(0, 1 - Math.abs(u - 0.3) / 0.07); if (fl > 0) { c.fillStyle = `rgba(200,240,255,${0.5 * fl})`; c.fillRect(0, 0, S.W, S.H); }
    $('intro-year').textContent = Math.round(film.from + (film.to - film.from) * F.easeOut(Math.min(1, u / 0.3)));
    $('intro').style.opacity = String(1 - F.ease(F.seg(u, 0.78, 1)));
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    const sc = film.scenes[film.si], b = sc.beats[film.bi];
    if (film.playing && !film.waiting) {
      film.bt += dt; S.time += dt; film.u = Math.min(1, film.bt / b.dur);
      b.tick && b.tick(film.st, film.u, S, dt);
      if (film.u >= 1) { if (film.mode === 'step') { film.waiting = true; chrome(); } else film.next(); }
    } else if (!film.started) S.time += dt;       // the poster breathes
    S.ov.clearRect(0, 0, S.W, S.H); S.ov.fillStyle = 'rgba(0,0,0,0.01)'; S.ov.fillRect(0, 0, 1, 1);   // always one mark, so an emptied overlay is still repainted
    film.scenes[film.si].render(film.st, S, film.u, dt);
    if (b.intro) warp(film.u); else S.world.fov(38);
    S.world.render();
    requestAnimationFrame(frame);
  }

  F.boot = function () {
    S.world = new F.World($('gl')); S.ov = $('ov').getContext('2d');
    const point = (ev) => { const r = $('ov').getBoundingClientRect(); S.ptr = [(ev.clientX - r.left) * S.dpr, (ev.clientY - r.top) * S.dpr]; S.ptrT = performance.now(); };
    $('ov').addEventListener('pointermove', point); $('ov').addEventListener('pointerdown', point); $('ov').addEventListener('pointerleave', () => { S.ptrT = 0; });
    if (!S.world.ok) $('nogl').hidden = false;
    resize(); addEventListener('resize', resize);
    $('chapters').innerHTML = film.scenes.map((s, i) => `<button type="button" data-i="${i}" style="--c:${s.color}"><span>${esc(s.year || '')}</span>${esc(s.short || s.label)}</button>`).join('');
    $('chapters').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const i = Number(b.dataset.i); if (!film.started) { film.started = true; F.audio.start(); } $('end').hidden = true; film.goto(i, i === 0 ? 1 : 0); film.playing = true; F.audio.resume(); chrome(); });
    $('start').addEventListener('click', film.play); $('again').addEventListener('click', () => { $('end').hidden = true; film.goto(0, 1); film.playing = true; F.audio.resume(); chrome(); });
    $('play').addEventListener('click', () => (film.playing && !film.waiting ? film.pause() : film.play()));
    $('next').addEventListener('click', () => { if (!film.started) return film.play(); film.playing = true; F.audio.resume(); film.next(); });
    $('prev').addEventListener('click', () => { if (film.started) film.prev(); });
    $('mode').addEventListener('click', () => { film.mode = film.mode === 'auto' ? 'step' : 'auto'; if (film.mode === 'auto' && film.waiting) film.next(); chrome(); });
    const credit = () => { document.querySelectorAll('.credit').forEach((e) => (e.textContent = F.audio.credit())); $('music').textContent = '\u266a ' + F.audio.tracks[F.audio.ti].title; }; credit();
    $('music').addEventListener('click', () => { F.audio.setTrack(F.audio.ti + 1); credit(); }); F.audio.onTrack = credit;
    $('sound').addEventListener('click', () => { const m = !F.audio.muted; F.audio.setMuted(m); $('sound').textContent = m ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', !m); });
    $('ov').addEventListener('click', film.advance);
    addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('button') && e.key === ' ') return;
      if (e.key === ' ') { e.preventDefault(); film.playing && !film.waiting ? film.pause() : film.play(); }
      else if (e.key === 'ArrowRight') { if (!film.started) film.play(); else { film.playing = true; F.audio.resume(); film.next(); } }
      else if (e.key === 'ArrowLeft') film.prev();
    });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) film.mode = 'step';
    document.addEventListener('visibilitychange', () => { if (document.hidden && film.playing) film.pause(); });
    film.st = film.scenes[0].init(S); film.si = 0; film.bi = 0;
    setText({}); setVerdict(null); chrome();
    requestAnimationFrame(frame);
  };
})();
