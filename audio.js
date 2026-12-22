// The score is a suite of recorded tracks by Scott Buckley (CC-BY 4.0), played from music/. If a track cannot be played, the
// generated score below takes over. Generated score: slow and orchestral in character: a wide string pad that swells with each
// chord, a soft low pulse, a felt piano playing a few notes into a long hall, and a deep drum at the turn of a phrase.
// Effects are quiet and physical: air, weight, glass.
(function () {
  const F = (window.F = window.F || {});
  const NOTE = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  const hz = (name) => { const m = /^([A-G][b#]?)(\d)$/.exec(name); return 440 * Math.pow(2, (NOTE[m[1]] - 9 + (Number(m[2]) - 4) * 12) / 12); };
  const A = (F.audio = { ctx: null, on: false, muted: false, mood: 'open', timer: null, step: 0, next: 0, track: null, el: null });   // track: true = the recording plays, false = generated score
  const TRACK_VOL = 0.38, FX = 0.3;
  // The recordings to choose from (all by Scott Buckley, CC-BY 4.0). `skip`: seconds of near-silent opening left out on the first play.
  const BUCKLEY = (t) => `Music: \u2018${t}\u2019 by Scott Buckley, released under CC-BY 4.0. www.scottbuckley.com.au`;
  // A suite: when one piece ends the next begins, so the film never restarts a track in the middle of a chapter.
  const TRACKS = (A.tracks = [
    { title: 'Aurora', file: 'music/aurora.mp3', skip: 0 }, { title: 'Borealis', file: 'music/borealis.mp3', skip: 0 }, { title: 'Petrichor', file: 'music/petrichor.mp3', skip: 0 }]);
  A.ti = 0; try { const k = Number(localStorage.getItem('film-track-4')); if (k >= 0 && k < TRACKS.length) A.ti = k; } catch (e) { /* no storage */ }
  A.credit = () => 'Music: \u2018Aurora\u2019, \u2018Borealis\u2019 and \u2018Petrichor\u2019 by Scott Buckley, released under CC-BY 4.0. www.scottbuckley.com.au';
  // Switch to another recording (from the Music button). Before the film has started this only records the choice.
  A.setTrack = function (i) {
    A.ti = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length; try { localStorage.setItem('film-track-4', String(A.ti)); } catch (e) { /* no storage */ }
    if (A.el) { const was = !A.el.paused; A.cued = false; A.el.src = TRACKS[A.ti].file; if (was || A.ctx.state === 'running') { const pr = A.el.play(); if (pr && pr.catch) pr.catch(() => {}); } }
    return TRACKS[A.ti];
  };                // effects sit under the recording
  const LEVEL = 2.6, CHORD = 6.4, BEAT = CHORD / 8;

  // One progression in D minor; the mood sets how much of the orchestra plays.
  const PROG = [
    { pad: ['D3', 'A3', 'F4', 'A4'], bass: 'D2', air: 'E5', tune: ['A4', 'F5', 'E5'] },
    { pad: ['Bb2', 'F3', 'D4', 'A4'], bass: 'Bb1', air: 'D5', tune: ['D5', 'F5', 'A4'] },
    { pad: ['F3', 'C4', 'F4', 'A4'], bass: 'F2', air: 'C5', tune: ['C5', 'A4', 'F5'] },
    { pad: ['C3', 'G3', 'E4', 'G4'], bass: 'C2', air: 'E5', tune: ['G4', 'E5', 'D5'] },
  ];
  const MOODS = {
    open: { pulse: 0, piano: 1, air: 0.6, drum: 0, bright: 900 },
    pca: { pulse: 0.6, piano: 1, air: 0.8, drum: 1, bright: 1100 },
    mds: { pulse: 0.8, piano: 0.8, air: 1, drum: 1, bright: 1300 },
    tension: { pulse: 1, piano: 0.5, air: 1, drum: 1, bright: 1500 },
  };

  A.start = function () {
    if (A.ctx) { A.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = (A.ctx = new C());
    A.master = ctx.createGain(); A.master.gain.value = A.muted ? 0 : LEVEL;
    const tone = ctx.createBiquadFilter(); tone.type = 'highshelf'; tone.frequency.value = 5000; tone.gain.value = -4;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = 0.01; comp.release.value = 0.3;
    A.master.connect(tone); tone.connect(comp); comp.connect(ctx.destination);
    // A hall: 5 seconds of decaying noise, darker towards the end, different in each ear.
    const len = Math.floor(ctx.sampleRate * 5), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { const x = i / len, k = 0.5 * Math.pow(1 - x, 1.5) + 0.04; lp += k * ((Math.random() * 2 - 1) - lp); d[i] = lp * Math.pow(1 - x, 3.2) * (i < 300 ? i / 300 : 1); }
    }
    A.rev = ctx.createGain();
    const pre = ctx.createDelay(0.1); pre.delayTime.value = 0.028; const conv = ctx.createConvolver(); conv.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 1.6; A.rev.connect(pre); pre.connect(conv); conv.connect(wet); wet.connect(A.master);
    A.dry = ctx.createGain(); A.dry.gain.value = 0.8; A.dry.connect(A.master);
    A.on = true; A.next = ctx.currentTime + 0.15;
    const fallback = () => { if (A.track !== false) { A.track = false; A.next = ctx.currentTime + 0.15; level(); } };
    try {
      const el = (A.el = new Audio(TRACKS[A.ti].file)); el.loop = false; el.addEventListener('ended', () => { A.setTrack(A.ti + 1); const pr = el.play(); if (pr && pr.catch) pr.catch(() => {}); if (A.onTrack) A.onTrack(); }); el.preload = 'auto'; el.volume = TRACK_VOL; el.muted = A.muted;
      el.volume = 0; el.addEventListener('loadedmetadata', () => { if (!A.cued) { A.cued = true; try { if (TRACKS[A.ti].skip) el.currentTime = TRACKS[A.ti].skip; } catch (e) { /* starts from the top */ } } });   // the first play skips the near-silent opening bars
      el.addEventListener('playing', () => { A.track = true; level(); if (!A.faded) { A.faded = true; const t0 = performance.now(), id = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 1800); el.volume = TRACK_VOL * (A.duck || 1) * k; if (k >= 1) clearInterval(id); }, 50); } }); el.addEventListener('error', fallback);
      const pr = el.play(); if (pr && pr.catch) pr.catch(fallback);
    } catch (e) { fallback(); }
    A.timer = setInterval(() => { if (A.track === false && A.ctx.state === 'running') while (A.next < A.ctx.currentTime + 1.2) { chord(A.next); A.next += CHORD; } }, 200);
  };
  const level = () => { if (A.master) A.master.gain.setTargetAtTime(A.muted ? 0 : LEVEL * (A.track === true ? FX : 1), A.ctx.currentTime, 0.05); };
  A.setMuted = function (m) { A.muted = m; if (A.el) A.el.muted = m; level(); };
  // The benchmark chapter keeps the music well down ('quiet'); the change is a slow fade.
  A.setMood = function (name) { if (MOODS[name]) A.mood = name; const k = name === 'quiet' ? 0.4 : 1; if (k !== A.duck) { A.duck = k; clearInterval(A.duckId); A.duckId = setInterval(() => { if (!A.el || !A.faded) return; const to = TRACK_VOL * A.duck, d = to - A.el.volume; if (Math.abs(d) < 0.004) { A.el.volume = to; clearInterval(A.duckId); } else A.el.volume = Math.max(0, Math.min(1, A.el.volume + d * 0.08)); }, 60); } };
  A.pause = function () { if (A.ctx) A.ctx.suspend(); if (A.el) A.el.pause(); };
  A.resume = function () { if (A.ctx) A.ctx.resume(); if (A.el && A.track !== false && A.el.paused) { const pr = A.el.play(); if (pr && pr.catch) pr.catch(() => {}); } };

  const pan = (v) => { const p = A.ctx.createStereoPanner ? A.ctx.createStereoPanner() : A.ctx.createGain(); if (p.pan) p.pan.value = v; return p; };
  function out(node, wet = 0.5, dry = 0.5, where = 0) { const p = pan(where); node.connect(p); const w = A.ctx.createGain(), d = A.ctx.createGain(); w.gain.value = wet; d.gain.value = dry; p.connect(w); p.connect(d); w.connect(A.rev); d.connect(A.dry); }
  function osc(type, f, t0, t1, dest, det = 0) { const o = A.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(dest); o.start(t0); o.stop(t1); return o; }

  // Strings: for every note a few detuned saws, heavily filtered, swelling in and out over the chord.
  function strings(notes, t, dur, bright, gain) {
    const ctx = A.ctx;
    notes.forEach((n, i) => {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), fr = hz(n); f.type = 'lowpass'; f.Q.value = 0.4;
      f.frequency.setValueAtTime(bright * 0.45, t); f.frequency.linearRampToValueAtTime(bright, t + dur * 0.55); f.frequency.linearRampToValueAtTime(bright * 0.5, t + dur + 2);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.45); g.gain.linearRampToValueAtTime(gain * 0.7, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 2.6);
      for (const det of [-11, -4, 5, 12]) { const o = osc('sawtooth', fr, t, t + dur + 2.8, f, det); const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 4.6 + i * 0.4 + det * 0.02; lg.gain.value = 3.5; l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(t + dur + 2.8); }
      f.connect(g); out(g, 0.6, 0.45, notes.length > 1 ? (i / (notes.length - 1)) * 1.2 - 0.6 : 0);
    });
  }
  // Felt piano: a few decaying partials with a soft hammer.
  function piano(note, t, gain, where = 0) {
    const ctx = A.ctx, fr = hz(note), g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(700, t + 2.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(gain * 0.3, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    [[1, 1], [2.001, 0.42], [3.003, 0.16], [4.01, 0.07], [5.02, 0.03]].forEach(([m, a]) => { const pg = ctx.createGain(); pg.gain.value = a; osc('sine', fr * m, t, t + 4.6, pg, (m - 1) * 1.5); pg.connect(f); });
    f.connect(g); out(g, 0.8, 0.5, where);
  }
  // Low strings playing short notes: the pulse under the faster chapters.
  function pulse(note, t, gain) {
    const ctx = A.ctx, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(520, t); f.frequency.exponentialRampToValueAtTime(170, t + 0.3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    for (const det of [-7, 6]) osc('sawtooth', hz(note), t, t + 0.5, f, det); osc('sine', hz(note) / 2, t, t + 0.5, f);
    f.connect(g); out(g, 0.25, 0.7);
  }
  // A large, soft drum.
  function drum(t, gain) {
    const ctx = A.ctx, g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    const o = osc('sine', 82, t, t + 1.9, g); o.frequency.exponentialRampToValueAtTime(36, t + 0.35); out(g, 0.5, 0.9);
    air(t, 0.25, 'lowpass', 260, 260, gain * 0.7, 0.4, 0.6);
  }
  // Shaped noise: the raw material of every whoosh, breath and impact.
  function air(t, dur, type, f0, f1, gain, wet = 0.4, dry = 0.6, sweep = 0, q = 0.8) {
    const ctx = A.ctx, n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); s.connect(f); f.connect(g); s.start(t);
    const p = pan(-sweep); if (p.pan) p.pan.linearRampToValueAtTime(sweep, t + dur); g.connect(p);
    const w = ctx.createGain(), dr = ctx.createGain(); w.gain.value = wet; dr.gain.value = dry; p.connect(w); p.connect(dr); w.connect(A.rev); dr.connect(A.dry);
    return g.gain;
  }

  function chord(t) {
    const m = MOODS[A.mood] || MOODS.open, c = PROG[A.step % PROG.length], phrase = A.step % PROG.length === 0;
    strings(c.pad, t, CHORD, m.bright, 0.02);
    strings([c.bass], t, CHORD, 260, 0.055);
    { const g = A.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 1.5); g.gain.linearRampToValueAtTime(0, t + CHORD + 1.5); osc('sine', hz(c.bass) / 2, t, t + CHORD + 1.6, g); out(g, 0.1, 0.9); }
    if (m.air) strings([c.air], t + BEAT * 2, CHORD - BEAT * 2, 2400, 0.009 * m.air);
    if (m.piano) { const at = [0, 3, 5.5]; c.tune.forEach((n, i) => { if (i < 2 || A.step % 2) piano(n, t + at[i] * BEAT, (i ? 0.075 : 0.1) * m.piano, i ? 0.3 : -0.2); }); if (phrase) piano(c.bass.replace(/\d/, '3'), t, 0.09, 0); }
    if (m.pulse) for (let i = 0; i < 16; i++) pulse(i % 8 === 6 ? c.pad[1].replace(/\d/, '2') : c.bass, t + i * BEAT / 2, [0.2, 0.09, 0.13, 0.09][i % 4] * m.pulse);
    if (m.drum && phrase) drum(t, 0.55);
    A.step++;
  }

  // Effects. Each is safe to call when sound is off.
  const fx = (fn) => (...a) => { if (A.on && A.ctx.state === 'running') fn(A.ctx.currentTime + 0.01, ...a); };
  const tuned = (fn) => fx((...a) => { if (A.track !== true) fn(...a); });   // pitched effects would clash with the recording's key
  const glass = (t, f, gain, dur) => { const g = A.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); osc('sine', f, t, t + dur + 0.05, g); osc('sine', f * 2.76, t, t + dur * 0.4, g).detune.value = 6; out(g, 0.9, 0.3, Math.random() - 0.5); };
  F.sfx = {
    // The hit that opens a chapter: low brass and a drum, with air behind it.
    braam: fx((t) => {
      if (A.track === true) { drum(t, 0.8); air(t, 2.2, 'lowpass', 2400, 200, 0.001, 0.8, 0.4).setValueAtTime(0.16, t); return; }
      const ctx = A.ctx, g = ctx.createGain(), f = ctx.createBiquadFilter(), sh = ctx.createWaveShaper(), cu = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) cu[i] = Math.tanh(((i / 512) - 1) * 2.2); sh.curve = cu;
      f.type = 'lowpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(110, t); f.frequency.exponentialRampToValueAtTime(1300, t + 0.5); f.frequency.exponentialRampToValueAtTime(180, t + 3.2);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.12); g.gain.linearRampToValueAtTime(0.12, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
      const mix = ctx.createGain(); mix.gain.value = 0.25;
      for (const [n, d] of [['D1', -8], ['D1', 7], ['D2', -5], ['D2', 4], ['A2', -3], ['A2', 6], ['D3', 0]]) osc('sawtooth', hz(n), t, t + 3.8, mix, d);
      mix.connect(sh); sh.connect(f); f.connect(g); out(g, 0.7, 0.7);
      drum(t, 0.8); air(t, 2.2, 'lowpass', 2400, 200, 0.001, 0.8, 0.4).setValueAtTime(0.16, t);
    }),
    // Air rushing in before a hit.
    riser: fx((t, dur = 1.6) => { const g = air(t, dur + 0.05, 'bandpass', 250, 5200, 0, 0.6, 0.5, 0.6, 1.4); g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(0.3, t + dur); g.linearRampToValueAtTime(0, t + dur + 0.04); }),
    tick: fx(() => {}),
    blip: tuned((t) => glass(t, 1760, 0.025, 0.5)),
    // Something settling into place: a soft low knock and two high glass notes.
    lock: fx((t) => { const g = A.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); osc('sine', 110, t, t + 0.6, g).frequency.exponentialRampToValueAtTime(52, t + 0.15); out(g, 0.3, 0.9); glass(t + 0.02, hz('A5'), 0.035, 2.2); glass(t + 0.09, hz('E6'), 0.025, 2.4); }),
    whoosh: fx((t, dur = 2) => { const g = air(t, dur, 'bandpass', 300, 1800, 0, 0.6, 0.5, 0.8, 0.9); g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(0.14, t + dur * 0.55); g.exponentialRampToValueAtTime(0.0001, t + dur); }),
    thud: fx((t) => drum(t, 0.7)),
    bell: tuned((t, note = 'A5', gain = 0.1) => { piano(note, t, gain * 0.9, 0.2); glass(t, hz(note) * 2, gain * 0.25, 2.5); }),
    spring: tuned((t, up) => glass(t, hz(up ? 'A5' : 'E5') * (1 + Math.random() * 0.01), 0.012, 0.6)),
    // Something is wrong: a low cluster that sags.
    sour: tuned((t) => {
      const ctx = A.ctx, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 420;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      for (const n of ['D2', 'Eb2', 'Ab2']) for (const d of [-6, 6]) osc('sawtooth', hz(n), t, t + 2.7, f, d).frequency.exponentialRampToValueAtTime(hz(n) * 0.94, t + 2.6);
      f.connect(g); out(g, 0.7, 0.6);
    }),
  };
  F.hz = hz;
  // Sound design brief (owner, 22 December 2026): no booms, stings or victory cues, and the same neutral cues for every method.
  // The impact and the riser become a short quiet sweep; the 'sour' cue becomes the ordinary settle sound.
  { const x = F.sfx, sweep = x.whoosh; x.braam = () => sweep(0.9); x.riser = () => sweep(0.7); x.lock = x.sour = x.thud = x.bell = x.blip = x.spring = () => {}; }   // owner: the knock with glass notes and the bell are removed; only the quiet air sweep is left
})();
