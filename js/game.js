/* =====================================================================
   GAME.JS: engine and game flow.
   All player-facing words come from content.js.
   Test hooks (for checks only):  ?fast&pick=best|worst|random
                                  ?demo=floor | scene:<name> | choose:<qid> | recap:<sid> | final | credits
   ===================================================================== */
(function () {
  'use strict';
  const C = window.CONTENT, A = window.ART, UI = C.ui;
  const $ = s => document.querySelector(s);
  const cv = $('#stage'), ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  const PICK = params.get('pick') || 'best';
  const DEMO = params.get('demo');

  const box = $('#box'), boxText = $('#box-text'), boxTag = $('#box-tag'), boxMenu = $('#box-menu');
  const overlay = $('#overlay'), panel = $('#panel');

  /* ---------------- back navigation ----------------
     Pressing a back button rejects every wait the game flow is parked on,
     so the flow unwinds to main(), which then reopens the title or the office. */
  function makeAbort() { let rej; const p = new Promise((_, r) => (rej = r)); p.catch(() => {}); return { p, rej }; }
  let abort = makeAbort();
  const guard = pr => Promise.race([pr, abort.p]);
  let backTo = null; // where the back button goes right now: 'title' | 'office' | null

  /* ---------------- helpers ---------------- */
  const sleep = ms => guard(new Promise(r => setTimeout(r, FAST ? 0 : ms)));
  const isTodo = t => typeof t === 'string' && t.trim().startsWith('[YOUR TEXT');
  const has = t => typeof t === 'string' && t.trim() !== '';
  function el(tag, text, cls) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) { e.textContent = text; if (isTodo(text)) e.classList.add('todo'); }
    return e;
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Split long text into pages at sentence ends (never inside "e.g." etc.)
  function paginate(text, max = 230) {
    if (text.length <= max) return [text];
    const sentences = [];
    let start = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if ('.!?…'.includes(ch)) {
        let j = i + 1;
        while (j < text.length && '"”’)'.includes(text[j])) j++;
        if (j < text.length && text[j] === ' ' && /[A-Z“"(0-9]/.test(text[j + 1] || '')) {
          sentences.push(text.slice(start, j)); start = j + 1; i = j;
        }
      }
    }
    sentences.push(text.slice(start));
    const pages = [];
    let cur = '';
    for (const s of sentences) {
      if (cur && (cur + ' ' + s).length > max) { pages.push(cur); cur = s; }
      else cur = cur ? cur + ' ' + s : s;
    }
    if (cur) pages.push(cur);
    return pages;
  }

  /* ---------------- scoring ---------------- */
  const allQuestions = () => C.scenarios.flatMap(s => s.questions);
  const qMax = q => Math.max(...q.options.map(o => o.points));
  const MAX = allQuestions().reduce((a, q) => a + qMax(q), 0);
  const optionById = (q, id) => q.options.find(o => o.id === id);
  function score(answers = state.answers) {
    return allQuestions().reduce((a, q) => { const o = optionById(q, answers[q.id]); return a + (o ? o.points : 0); }, 0);
  }
  // score per scenario (bars on the results screen)
  function scenarioScores() {
    return C.scenarios.map((sc, i) => {
      let got = 0, max = 0;
      sc.questions.forEach(q => { const o = optionById(q, state.answers[q.id]); max += qMax(q); got += o ? o.points : 0; });
      return { i, sc, name: sc.title, got, max, pct: max ? got / max : 1 };
    });
  }
  // the 2 lowest-scoring scenarios by percentage (perfect ones never count)
  const weakScenarios = () => scenarioScores().filter(r => r.pct < 1).sort((a, b) => a.pct - b.pct || a.i - b.i).slice(0, 2);
  function rankFor(total) {
    return [...C.ending.rankings].sort((a, b) => b.min - a.min).find(r => total >= r.min) || C.ending.rankings[0];
  }

  /* ---------------- save ---------------- */
  const SAVE_KEY = 'influence-game-v1';
  const fresh = () => ({ step: 0, answers: {} });
  let state = fresh();
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {} }
  function loadSave() {
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && typeof s.step === 'number' && s.answers) return s; } catch (e) {}
    return null;
  }

  /* ---------------- ?debug: on-screen sound diagnostics (players never see it) ---------------- */
  const DEBUG = params.has('debug');
  const dbgLines = [];
  function dbg(msg) {
    if (!DEBUG) return;
    let box = document.getElementById('dbg');
    if (!box) {
      box = document.createElement('pre'); box.id = 'dbg';
      box.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:99;margin:0;padding:6px 8px;max-width:92vw;background:#1f2025;color:#f3c893;font:12px/1.3 monospace;white-space:pre-wrap;pointer-events:none;opacity:.92';
      document.body.append(box);
    }
    dbgLines.push(msg); if (dbgLines.length > 8) dbgLines.shift();
    box.textContent = 'sound debug\n' + dbgLines.join('\n');
  }
  if (DEBUG) {
    dbg(navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120));
    setInterval(() => { const a = sfx && sfx.ctx; dbg('tick: ' + (a ? a.state + ' t=' + a.currentTime.toFixed(1) : 'no context yet') + ' muted=' + sfx.muted); }, 3000);
  }

  /* ---------------- music ----------------
     Original chiptune loops, written as notes here and played live with Web Audio.
     Each track: bpm, one chord per bar (two if separated by a space), and a melody
     in eighth notes per bar ("-" holds the previous note, "." is a rest). */
  const music = (() => {
    const TRACKS = {
      // title: slow and grand but hopeful, D major, held string-like chords under a long melody
      title: { bpm: 72, arp: 'pad', hats: false, bass: 'long',
        chords: ['D', 'A', 'G', 'D', 'Bm', 'G', 'G A', 'D'],
        melody: ['F#4 - - - A4 - D5 -', 'E5 - - - C#5 - A4 -', 'B4 - - - D5 - G5 -', 'F#5 - - - - - . .',
                 'F#5 - - - D5 - B4 -', 'D5 - - - G5 - B5 -', 'A5 - - - G5 - E5 -', 'D5 - - - - - . .'] },
      // office and scenarios share this slower, calmer theme (A minor)
      work: { bpm: 88, arp: 'slow', hats: false, quiet: true,
        chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm E', 'Am'],
        melody: ['A4 - C5 - E5 - - -', 'F5 - E5 - C5 - - -', 'E5 - G5 - C5 - D5 -', 'B4 - - - G4 - - -',
                 'A4 - C5 - E5 - A5 -', 'G5 - F5 - E5 - C5 -', 'D5 - F5 - E5 - G#4 -', 'A4 - - - . . . .'] },
      // scenarios 2-4: same calm feel as "work", but each in its own key, rhythm and sound
      // scenario 2: F major, rolling up-and-down arpeggios, soft flute-like lead
      work2: { bpm: 96, arp: 'updown', hats: false, quiet: true, lead: 'triangle',
        chords: ['F', 'Dm', 'A#', 'C', 'F', 'Am', 'A# C', 'F'],
        melody: ['C6 - A5 - F5 - A5 C6', 'D6 - - - A5 - - -', 'A#5 - D6 - F6 - D6 -', 'C6 - - - G5 - - -',
                 'A5 - C6 - F6 - E6 D6', 'C6 - - - E5 - A5 -', 'A#5 - A5 - G5 - E5 -', 'F5 - - - . . . .'] },
      // scenario 3: D major waltz (3/4), music-box lead over "oom-pah-pah" chords
      work3: { bpm: 108, bar: 12, arp: 'waltz', bass: 'waltz', hats: false, quiet: true, lead: 'sine',
        chords: ['D', 'A', 'Bm', 'G', 'D', 'G', 'Em A', 'D'],
        melody: ['F#5 - - - A5 -', 'E5 - - - C#5 -', 'D5 - F#5 - B5 -', 'A5 - - - G5 -',
                 'F#5 - A5 - D6 -', 'B5 - - - G5 -', 'E5 - G5 - C#5 -', 'D5 - - - - -'] },
      // scenario 4: E major, slow held chords with a high, gentle melody
      work4: { bpm: 80, arp: 'pad', bass: 'long', hats: false, quiet: true, lead: 'triangle',
        chords: ['E', 'C#m', 'A', 'B', 'E', 'G#m', 'A B', 'E'],
        melody: ['G#5 - - - B5 - E6 -', 'E6 - - - C#6 - - -', 'C#6 - - - A5 - E5 -', 'F#5 - - - - - . .',
                 'G#5 - B5 - E6 - F#6 -', 'G#6 - - - D#6 - B5 -', 'C#6 - B5 - A5 - F#5 -', 'E5 - - - - - . .'] },
      ending: { bpm: 100, arp: 'fast', hats: true,
        chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'],
        melody: ['A5 - - - G5 - F5 -', 'G5 - - - D5 - - -', 'E5 - G5 - B5 - - -', 'A5 - - - - - . .',
                 'A5 - C6 - B5 - A5 -', 'G5 - - - B5 - D6 -', 'C6 - - - G5 - E5 -', 'C6 - E6 - G6 - - -'] },
    };
    const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
    const midi = n => { const m = /^([A-G]#?)(\d)$/.exec(n); return 12 * (+m[2] + 1) + NOTE[m[1]]; };
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const chord = c => { const m = /^([A-G]#?)(m?)$/.exec(c); return { root: NOTE[m[1]], ivs: m[2] ? [0, 3, 7] : [0, 4, 7] }; };

    // turn a track into 16th-note steps: { lead:[midi,len], bass, arp, hat }
    function compile(t) {
      const steps = [], BAR = t.bar || 16; // 16 steps = a 4/4 bar of 16th notes; 12 = 3/4
      t.chords.forEach((cs, bar) => {
        const parts = cs.split(' ').map(chord);
        const partLen = BAR / parts.length;
        for (let i = 0; i < BAR; i++) {
          const ch = parts[Math.min(parts.length - 1, Math.floor(i / partLen))];
          const st = {}, partStart = i % partLen === 0;
          if (t.bass === 'long') { if (partStart) st.bass = [36 + ch.root, partLen]; }
          else if (t.bass === 'waltz') { if (i % 12 === 0 || (partStart && i)) st.bass = [36 + ch.root, 4]; }
          else if (t.bass === 'run') { if (i % 2 === 0) st.bass = [(i % 4 ? 48 : 36) + ch.root, 2]; }
          else if (i % 8 === 0) st.bass = [36 + ch.root, 7];
          else if (i % 8 === 4) st.bass = [48 + ch.root, 3];
          const pool = ch.ivs.concat(12).map(v => 60 + ch.root + v);
          if (t.arp === 'pad') { if (partStart) st.pad = [ch.ivs.map(v => 57 + ((ch.root + v - 9 + 12) % 12)), partLen]; }
          else if (t.arp === 'waltz') { if (i % 4 === 0 && i % 12) st.stab = ch.ivs.map(v => 60 + ch.root + v); }
          else if (t.arp === 'updown') { if (i % 2 === 0) st.arp = pool[[0, 1, 2, 3, 2, 1][(i / 2) % 6]]; }
          else if (t.arp === 'fast' || i % 2 === 0) st.arp = pool[(t.arp === 'fast' ? i : i / 2) % pool.length];
          if (t.hats && i % 4 === 2) st.hat = true;
          steps.push(st);
        }
        const toks = t.melody[bar].split(/\s+/);
        toks.forEach((tok, k) => {
          if (tok === '-' || tok === '.') return;
          let len = 1; while (toks[k + len] === '-') len++;
          steps[bar * BAR + k * 2].lead = [midi(tok), len * 2];
        });
      });
      return steps;
    }
    const compiled = {};
    Object.keys(TRACKS).forEach(k => (compiled[k] = compile(TRACKS[k])));

    let ac = null, bus = null, noise = null, timer = null, want = null, cur = null, muted = false;
    try { muted = localStorage.getItem('influence-muted') === '1'; } catch (e) {}
    const LEVEL = 0.55;

    function note(type, f, t0, dur, vol, dest, attack = 0.008, hold = 0.55) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + attack);
      g.gain.setTargetAtTime(vol * hold, t0 + attack + 0.01, 0.08);
      g.gain.setTargetAtTime(0.0001, t0 + dur * 0.9, 0.03);
      o.connect(g).connect(dest);
      o.start(t0); o.stop(t0 + dur + 0.2);
    }
    function hat(t0, dest) {
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = noise; g.gain.setValueAtTime(0.012, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);
      src.connect(g).connect(dest); src.start(t0); src.stop(t0 + 0.05);
    }
    function tick() {
      if (!cur || !ac) return;
      const t = TRACKS[cur.name], steps = compiled[cur.name], sd = 60 / t.bpm / 4, q = t.quiet ? 0.7 : 1;
      if (cur.next < ac.currentTime - 0.1) cur.next = ac.currentTime + 0.05;
      while (cur.next < ac.currentTime + 0.2) {
        const st = steps[cur.step % steps.length], t0 = cur.next, dest = cur.gain;
        if (st.lead) {
          const type = t.lead || 'square', v = (type === 'square' ? 0.028 : 0.07) * q; // soft waveforms need more level
          if (t.arp === 'pad') note(type, hz(st.lead[0]), t0, st.lead[1] * sd, type === 'square' ? 0.026 : v, dest, 0.06, 0.8); // swelling, held
          else if (type === 'sine') note(type, hz(st.lead[0]), t0, st.lead[1] * sd, v, dest, 0.004, 0.35); // music-box pluck
          else note(type, hz(st.lead[0]), t0, st.lead[1] * sd, v, dest);
        }
        if (st.stab) st.stab.forEach(m => note('square', hz(m), t0, sd * 1.5, 0.007 * q, dest));
        if (st.bass) note('triangle', hz(st.bass[0]), t0, st.bass[1] * sd, 0.11 * q, dest);
        if (st.pad) st.pad[0].forEach(m => note('triangle', hz(m), t0, st.pad[1] * sd, 0.035, dest, 0.35, 0.8));
        if (st.arp) note('square', hz(st.arp), t0, sd * (t.arp === 'fast' ? 0.9 : 1.8), 0.008 * q, dest);
        if (st.hat) hat(t0, dest);
        cur.step++; cur.next += sd;
      }
    }
    function start(name) {
      const now = ac.currentTime;
      if (cur) { const old = cur.gain; old.gain.setTargetAtTime(0.0001, now, 0.15); setTimeout(() => old.disconnect(), 1500); }
      cur = null;
      if (!name) return;
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.setTargetAtTime(1, now + 0.05, 0.2); g.connect(bus);
      cur = { name, step: 0, next: now + 0.1, gain: g };
    }
    return {
      // called on the first click/key, once the browser allows sound
      wake(ctx) {
        if (ac || FAST) return;
        ac = ctx;
        const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
        bus = ac.createGain(); bus.gain.value = muted ? 0 : LEVEL;
        bus.connect(lp).connect(ac.destination);
        noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.05), ac.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        timer = setInterval(tick, 40);
        if (want) start(want);
      },
      play(name) {
        if (FAST || want === name) return;
        want = name;
        if (ac) start(name);
      },
      // set the level directly: chained gain fades are unreliable in iPhone Safari
      setMuted(m) {
        muted = m;
        if (!bus) return;
        bus.gain.cancelScheduledValues(0);
        bus.gain.setValueAtTime(m ? 0 : LEVEL, ac.currentTime);
        if (!m && cur) cur.next = Math.max(cur.next, ac.currentTime + 0.05);
        dbg('music ' + (m ? 'muted' : 'unmuted') + ', ctx ' + ac.state);
      },
      pauseForHidden(hidden) { if (!ac) return; if (hidden) ac.suspend(); else { ac.resume(); if (cur) cur.next = Math.max(cur.next, ac.currentTime + 0.05); } },
    };
  })();
  document.addEventListener('visibilitychange', () => music.pauseForHidden(document.hidden));
  // browsers only allow sound after the player clicks, taps or presses a key:
  // listen in the capture phase so every click counts, even on menu buttons
  let audioReady = false;
  ['pointerdown', 'pointerup', 'touchend', 'mousedown', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, () => { audioReady = true; sfx.ensure(ev); }, true));

  /* ---------------- sound ---------------- */
  const sfx = (() => {
    let ac = null, muted = false, unlocked = false;
    try { muted = localStorage.getItem('influence-muted') === '1'; } catch (e) {}
    // call from inside a tap/click/key handler: phones only allow sound from those
    function ensure(ev) {
      if (!ac) {
        try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { dbg('no audio: ' + e.message); return; }
        ac.onstatechange = () => dbg('state ' + ac.state);
      }
      // wake from any stopped state ("suspended", or "interrupted" on iPhones)
      if (ac.state !== 'running' && !document.hidden) ac.resume().then(() => dbg('resumed on ' + ev), e => dbg('resume failed on ' + ev + ': ' + e.message));
      // iPhones also want a sound started during a real tap (finger lift) or click
      if (!unlocked && ev !== 'pointerdown' && ev !== 'touchstart') {
        unlocked = true;
        try { const src = ac.createBufferSource(); src.buffer = ac.createBuffer(1, 1, 22050); src.connect(ac.destination); src.start(0); dbg('unlock on ' + ev); } catch (e) {}
      }
      music.wake(ac);
    }
    function tone(f, d, o = {}) {
      if (muted || !ac || FAST) return;
      const t0 = ac.currentTime + (o.at || 0);
      const osc = ac.createOscillator(), g = ac.createGain();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(o.vol || 0.04, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      osc.connect(g).connect(ac.destination);
      osc.start(t0); osc.stop(t0 + d + 0.02);
    }
    const seq = (notes, step, o) => notes.forEach((f, i) => tone(f, step * 1.4, { ...o, at: i * step }));
    return {
      ensure,
      get muted() { return muted; },
      get ctx() { return ac; },
      toggle() {
        muted = !muted;
        try { localStorage.setItem('influence-muted', muted ? '1' : '0'); } catch (e) {}
        if (!muted) ensure('unmute');
        music.setMuted(muted);
      },
      blip: () => tone(1250, 0.025, { vol: 0.012 }),
      move: () => tone(700, 0.04, { vol: 0.025 }),
      pick: () => seq([880, 1320], 0.05, { vol: 0.03 }),
      bump: () => tone(110, 0.08, { type: 'triangle', vol: 0.08 }),
      great: () => seq([523, 659, 784, 1047], 0.09, { vol: 0.04 }),
      ok: () => seq([523, 659], 0.1, { vol: 0.04 }),
      meh: () => seq([392, 330, 262], 0.13, { type: 'triangle', vol: 0.08 }),
      fanfare: () => seq([392, 523, 659, 784, 659, 784], 0.08, { vol: 0.035 }),
    };
  })();
  function renderMute() {
    const b = $('#mute');
    b.textContent = `${UI.mute}: ${sfx.muted ? 'OFF' : 'ON'}`;
    b.setAttribute('aria-pressed', String(!sfx.muted));
  }
  $('#mute').addEventListener('click', e => { e.stopPropagation(); sfx.toggle(); renderMute(); });

  /* ---------------- layout ---------------- */
  function layout() {
    // Fill the window: the scene scales up as far as the height allows (leaving room
    // for the status bar and text box), and the text zooms in step with it (--u).
    const W = window.innerWidth, H = window.innerHeight;
    let s = Math.min((W - 24) / 240, (H - 36) / 222);
    s = Math.max(1, Math.min(s, 1680 / 240));
    const sw = Math.round(240 * s);
    const u = Math.max(1, Math.min(1.75, sw / 760));
    document.documentElement.style.setProperty('--stage-w', sw + 'px');
    document.documentElement.style.setProperty('--u', u.toFixed(3));
  }
  window.addEventListener('resize', layout);

  /* =====================================================================
     RENDERING
     ===================================================================== */
  const view = { bg: null, fg: null, actors: [], fx: [], fade: 0, mode: 'scene', t: 0, markers: [] };
  function renderStatic(fn) { const c = A.canvas(A.W, A.H), x = c.getContext('2d'); x.imageSmoothingEnabled = false; fn(x); return c; }
  const sceneCache = {};
  function setScene(name) {
    if (!sceneCache[name]) sceneCache[name] = {
      bg: renderStatic(A.SCENES[name]),
      fg: A.SCENES[name + 'Front'] ? renderStatic(A.SCENES[name + 'Front']) : null,
    };
    view.bg = sceneCache[name].bg; view.fg = sceneCache[name].fg;
    view.actors = []; view.fx = []; view.markers = []; view.mode = 'scene'; view.cursor = null;
  }
  const lookOf = k => (k === 'player' ? A.LOOKS[state.look || 'player'] : k.startsWith('crowd') ? A.CROWD[+k.slice(5)] : A.LOOKS[k]);
  function addActor(id, look, x, y, pose = 'down', layer = 1) {
    const a = { id, look: typeof look === 'string' ? lookOf(look) : look, x, y, pose, frame: 0, hop: 0, layer };
    view.actors.push(a); return a;
  }
  const actor = id => view.actors.find(a => a.id === id);

  function fxIcon(name, x, y, o = {}) {
    view.fx.push({ img: A.ICONS[name], x, y, vx: o.vx || 0, vy: o.vy ?? -0.4, life: o.life || 70, max: o.life || 70, scale: o.scale || 1, delay: o.delay || 0, blink: o.blink });
  }
  function fxNum(str, x, y, col) { view.fx.push({ num: str, col, x, y, vx: 0, vy: -0.35, life: 110, max: 110, delay: 0 }); }

  function draw() {
    view.t++;
    if (!view.bg) return;
    ctx.drawImage(view.bg, 0, 0);
    const sorted = view.actors.slice().sort((a, b) => a.y - b.y);
    const drawActor = a => {
      const off = a.hop > 0 ? -Math.round(Math.abs(Math.sin((a.hop / 12) * Math.PI)) * 5) : 0;
      const img = A.person(a.look, a.pose, a.frame), k = a.scale || 1;
      if (a.dim) ctx.globalAlpha = 0.45;
      ctx.drawImage(img, Math.round(a.x - (img.width * (k - 1)) / 2), Math.round(a.y + off * k - img.height * (k - 1)), img.width * k, img.height * k);
      ctx.globalAlpha = 1;
    };
    sorted.filter(a => a.layer === 0).forEach(drawActor);
    if (view.fg) ctx.drawImage(view.fg, 0, 0);
    sorted.filter(a => a.layer !== 0).forEach(drawActor);
    // "!" markers
    view.markers.forEach(([x, y]) => {
      const bob = Math.round(Math.sin(view.t / 9) * 2);
      const img = A.ICONS.bang;
      ctx.drawImage(img, x - img.width, y + bob, img.width * 2, img.height * 2);
    });
    // character select cursor: a bobbing down-arrow
    if (view.cursor) {
      const [x, y] = view.cursor, b = Math.round(Math.sin(view.t / 8) * 2);
      for (let r = 0; r < 6; r++) { ctx.fillStyle = A.P.ink; ctx.fillRect(x - 7 + r, y + b + r, 14 - r * 2, 1); }
      for (let r = 0; r < 4; r++) { ctx.fillStyle = A.P.coral; ctx.fillRect(x - 5 + r, y + b + r, 10 - r * 2, 1); }
    }
    // effects
    view.fx.forEach(f => {
      if (f.delay > 0) return;
      ctx.globalAlpha = Math.min(1, f.life / 25);
      if (f.blink && Math.floor(f.life / 6) % 2) { ctx.globalAlpha = 0; }
      if (f.num) A.drawNum(ctx, f.num, f.x, f.y, f.col, 2);
      else ctx.drawImage(f.img, Math.round(f.x), Math.round(f.y), f.img.width * f.scale, f.img.height * f.scale);
      ctx.globalAlpha = 1;
    });
    if (view.fade > 0) { ctx.globalAlpha = view.fade; ctx.fillStyle = A.P.ink; ctx.fillRect(0, 0, A.W, A.H); ctx.globalAlpha = 1; }
  }
  function update() {
    view.actors.forEach(a => { if (a.hop > 0) a.hop--; });
    view.fx.forEach(f => { if (f.delay > 0) { f.delay--; return; } f.x += f.vx; f.y += f.vy; f.life--; });
    view.fx = view.fx.filter(f => f.life > 0);
    if (view.mode === 'walk') walkUpdate();
  }
  // ?tick: timer-driven frames for headless tests, where animation frames don't fire
  function loop() { update(); draw(); if (FAST) setTimeout(loop, 4); else if (params.has('tick')) setTimeout(loop, 16); else requestAnimationFrame(loop); }

  async function fadeTo(fn) {
    if (FAST) { fn(); return; }
    for (let i = 1; i <= 8; i++) { view.fade = i / 8; await sleep(25); }
    fn();
    for (let i = 7; i >= 0; i--) { view.fade = i / 8; await sleep(25); }
  }

  /* =====================================================================
     DIALOGUE BOX + MENUS
     ===================================================================== */
  let advanceResolver = null, typing = false, skipTyping = false, finishTyping = null;
  function waitAdvance() {
    if (FAST) return Promise.resolve();
    return guard(new Promise(r => (advanceResolver = r)));
  }
  function onAdvanceInput() {
    if (typing) { skipTyping = true; if (finishTyping) finishTyping(); return; }
    if (advanceResolver) { const r = advanceResolver; advanceResolver = null; sfx.move(); r(); }
  }
  function setTag(tag) { if (has(tag)) { boxTag.hidden = false; boxTag.textContent = tag; } else boxTag.hidden = true; }
  function typeInto(text) {
    boxText.textContent = '';
    boxText.classList.toggle('todo', isTodo(text));
    if (FAST) { boxText.textContent = text; return Promise.resolve(); }
    typing = true; skipTyping = false;
    return guard(new Promise(res => {
      let i = 0, timer = null;
      const mine = abort; // a back press retires this typewriter
      const done = () => { clearTimeout(timer); boxText.textContent = text; typing = false; finishTyping = null; res(); };
      finishTyping = done;
      const step = () => {
        if (!typing || abort !== mine) return;
        i = skipTyping ? text.length : Math.min(text.length, i + 2);
        boxText.textContent = text.slice(0, i);
        if (i % 6 < 2) sfx.blip();
        if (i >= text.length) done(); else timer = setTimeout(step, 20);
      };
      step();
    }));
  }
  async function say(text, opts = {}) {
    const pages = (Array.isArray(text) ? text : [text]).filter(has).flatMap(p => paginate(p));
    clearMenu();
    for (let i = 0; i < pages.length; i++) {
      const tag = typeof opts.tag === 'function' ? opts.tag(i, pages.length) : opts.tag;
      setTag(tag);
      await typeInto(pages[i]);
      box.classList.add('waiting');
      await waitAdvance();
      box.classList.remove('waiting');
    }
  }

  // Generic pointer menu. items: [{id, text, num, check}] -> Promise<id>
  let activeMenu = null;
  function clearMenu() { boxMenu.innerHTML = ''; activeMenu = null; }
  function runMenu(container, items, opt = {}) {
    container.innerHTML = '';
    return guard(new Promise(resolve => {
      const els = items.map((it, i) => {
        const b = el('button', null, 'menu-item');
        b.type = 'button';
        if (it.num != null) b.append(el('span', String(it.num), 'num'));
        if (it.check != null) b.append(el('span', it.check ? '[x]' : '[ ]', 'check'));
        b.append(el('span', it.text));
        b.addEventListener('click', e => { e.stopPropagation(); pick(i); });
        b.addEventListener('mouseenter', () => select(i, false));
        container.append(b);
        return b;
      });
      const m = { els, sel: opt.start || 0, arrows: opt.arrows !== false, numbers: items.some(it => it.num != null), container };
      function select(i, sound = true) {
        m.sel = (i + els.length) % els.length;
        els.forEach((e, k) => e.classList.toggle('sel', k === m.sel));
        if (sound) sfx.move();
        if (opt.scroll !== false && sound) els[m.sel].scrollIntoView({ block: 'nearest' });
      }
      function pick(i) {
        if (activeMenu !== m) return;
        sfx.pick();
        activeMenu = null;
        resolve(items[i].id);
      }
      m.select = select; m.pick = pick;
      select(m.sel, false);
      activeMenu = m;
      if (FAST && opt.auto) setTimeout(() => pick(Math.max(0, items.findIndex(it => it.id === opt.auto))), 0);
    }));
  }
  function handleMenuKey(e) {
    const m = activeMenu; if (!m) return false;
    const k = e.key;
    if (m.arrows && (k === 'ArrowDown' || k === 's' || k === 'S')) { m.select(m.sel + 1); return true; }
    if (m.arrows && (k === 'ArrowUp' || k === 'w' || k === 'W')) { m.select(m.sel - 1); return true; }
    if (m.arrows && m.container.classList.contains('row') && (k === 'ArrowRight' || k === 'ArrowLeft')) { m.select(m.sel + (k === 'ArrowRight' ? 1 : -1)); return true; }
    if (k === 'Enter' || k === ' ' || k === 'z' || k === 'Z') { m.pick(m.sel); return true; }
    if (m.numbers && /^[1-9]$/.test(k) && +k <= m.els.length) { m.select(+k - 1, false); m.pick(+k - 1); return true; }
    return false;
  }
  function openPanel(title) {
    clearMenu();
    panel.innerHTML = '';
    overlay.hidden = false;
    overlay.scrollTop = 0;
    if (title != null) panel.append(el('h2', title));
    return panel;
  }
  function closePanel() { overlay.hidden = true; panel.innerHTML = ''; activeMenu = null; }
  async function panelMenu(items, opt) {
    const menu = el('div', null, 'menu row');
    panel.append(menu);
    return runMenu(menu, items, { scroll: false, ...opt });
  }

  /* =====================================================================
     HUD
     ===================================================================== */
  let hudScore = 0;
  function setBack(where) {
    backTo = where;
    const b = $('#back');
    b.hidden = !where;
    if (where) { b.textContent = where === 'title' ? UI.backToTitle : UI.backToOffice; b.classList.toggle('todo', isTodo(b.textContent)); }
    syncHudHeight();
  }
  // panels open below the status bar, so the back button stays clickable
  function syncHudHeight() {
    const h = $('#hud');
    const y = h.hidden ? 0 : Math.ceil(h.getBoundingClientRect().bottom);
    document.documentElement.style.setProperty('--hud-h', y + 'px');
  }
  function goBack() {
    if (!backTo) return;
    const where = backTo;
    sfx.pick();
    // stop everything that is running, then unwind the flow
    typing = false; finishTyping = null; advanceResolver = null;
    walkTarget = null; picker = null; walker.path = []; held.length = 0; clearTimeout(lockedTimer);
    clearMenu(); closePanel();
    view.markers = []; view.fx = []; view.fade = 0; view.mode = 'scene';
    $('#banner').hidden = true; box.classList.remove('waiting');
    setTag(null); boxText.textContent = '';
    setBack(null);
    const a = abort; abort = makeAbort();
    a.rej({ back: where });
  }
  function updateHud(week) {
    $('#hud').hidden = false;
    if (week != null) $('#hud-week').textContent = `${UI.week} ${week}/${C.scenarios.length}`;
    $('#hud-pts').textContent = `${UI.points} ${hudScore}/${MAX}`;
  }

  /* =====================================================================
     INPUT
     ===================================================================== */
  const held = [];
  const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
  document.addEventListener('keydown', e => {
    sfx.ensure();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (view.mode === 'walk' && DIRS[e.key]) {
      e.preventDefault();
      const d = DIRS[e.key]; if (!held.includes(d)) held.push(d);
      walker.path = [];
      return;
    }
    if (e.key === 'Escape' || e.key === 'Backspace') { if (backTo) { e.preventDefault(); goBack(); } return; }
    if (picker) {
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); picker.select(0); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); picker.select(1); }
      else if (k === 'Enter' || k === ' ' || k === 'z' || k === 'Z') { e.preventDefault(); picker.confirm(); }
      return;
    }
    if (handleMenuKey(e)) { e.preventDefault(); return; }
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'z' || e.key === 'Z') { e.preventDefault(); onAdvanceInput(); return; }
    if (e.key === 'm' || e.key === 'M') { sfx.toggle(); renderMute(); }
  });
  document.addEventListener('keyup', e => { const d = DIRS[e.key]; const i = held.indexOf(d); if (i >= 0) held.splice(i, 1); });
  window.addEventListener('blur', () => (held.length = 0));
  box.addEventListener('click', e => { sfx.ensure(); if (!e.target.closest('.menu')) onAdvanceInput(); });
  cv.addEventListener('pointerdown', e => {
    sfx.ensure();
    if (picker) { // tap a character to pick them; tap them again to confirm
      const r = cv.getBoundingClientRect(), i = (e.clientX - r.left) / r.width < 0.5 ? 0 : 1;
      if (i === picker.i) picker.confirm(); else picker.select(i);
      return;
    }
    if (view.mode === 'walk') {
      const r = cv.getBoundingClientRect();
      tapWalk(Math.floor(((e.clientX - r.left) / r.width) * 15), Math.floor(((e.clientY - r.top) / r.height) * 10));
    } else onAdvanceInput();
  });

  /* =====================================================================
     OVERWORLD (the office floor)
     ===================================================================== */
  const MAP = A.MAP;
  const walker = { tx: MAP.start.x, ty: MAP.start.y, moving: false, fx: 0, fy: 0, dir: 'up', path: [], dist: 0, steps: 0 };
  let walkTarget = null; // { week, resolve }
  let lockedTimer = null;
  const pass = (x, y) => x >= 0 && y >= 1 && x < MAP.w && y < MAP.h && !MAP.solids.has(x + ',' + y);
  const tilePx = (tx, ty) => ({ x: tx * 16 - 1, y: ty * 16 - 5 });

  function bfs(targets) {
    const key = (x, y) => x + ',' + y;
    const goal = new Set(targets.map(([x, y]) => key(x, y)));
    const start = key(walker.tx, walker.ty);
    if (goal.has(start)) return [];
    const prev = { [start]: null }, q = [[walker.tx, walker.ty]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (k in prev || !pass(nx, ny)) continue;
        prev[k] = key(x, y);
        if (goal.has(k)) {
          const path = []; let cur = k;
          while (cur !== start) { path.unshift(cur.split(',').map(Number)); cur = prev[cur]; }
          return path;
        }
        q.push([nx, ny]);
      }
    }
    return null;
  }
  function tapWalk(tx, ty) {
    const spotIdx = MAP.spots.findIndex(s => s.taps.concat(s.triggers).some(([x, y]) => x === tx && y === ty));
    const targets = spotIdx >= 0 ? MAP.spots[spotIdx].triggers : pass(tx, ty) ? [[tx, ty]] : null;
    if (!targets) { sfx.bump(); return; }
    const path = bfs(targets);
    if (path === null) { sfx.bump(); return; }
    walker.path = path;
    if (!path.length) arrived();
  }
  function tryStep(dir) {
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    walker.dir = dir;
    const nx = walker.tx + d[0], ny = walker.ty + d[1];
    if (!pass(nx, ny)) { if (!walker.bumped) sfx.bump(); walker.bumped = true; return false; }
    walker.bumped = false;
    walker.fx = walker.tx; walker.fy = walker.ty; walker.tx = nx; walker.ty = ny;
    walker.moving = true; walker.dist = 0;
    return true;
  }
  function walkUpdate() {
    const p = actor('player'); if (!p) return;
    if (walker.moving) {
      walker.dist += FAST ? 16 : 2;
      const k = Math.min(1, walker.dist / 16);
      const a = tilePx(walker.fx, walker.fy), b = tilePx(walker.tx, walker.ty);
      p.x = a.x + (b.x - a.x) * k; p.y = a.y + (b.y - a.y) * k;
      if (k >= 1) { walker.moving = false; walker.steps++; arrived(); }
    }
    if (!walker.moving && view.mode === 'walk') {
      if (walker.path.length) {
        const [nx, ny] = walker.path.shift();
        const dir = nx > walker.tx ? 'right' : nx < walker.tx ? 'left' : ny > walker.ty ? 'down' : 'up';
        if (!tryStep(dir)) walker.path = [];
      } else if (held.length) tryStep(held[held.length - 1]);
      else walker.bumped = false;
    }
    p.pose = walker.dir;
    p.frame = walker.moving ? (walker.steps % 2 ? 2 : 1) * (walker.dist < 8 ? 1 : 0) : 0;
  }
  function arrived() {
    if (!walkTarget) return;
    const at = (s) => s.triggers.some(([x, y]) => x === walker.tx && y === walker.ty);
    const idx = MAP.spots.findIndex(at);
    if (idx < 0) return;
    if (idx === walkTarget.week) {
      const r = walkTarget.resolve; walkTarget = null; view.mode = 'scene'; walker.path = []; held.length = 0; r();
    } else if (idx > walkTarget.week && !walker.path.length) {
      sfx.bump(); // not this week's spot
    }
  }
  function setupFloor() {
    setScene('floor');
    music.play('work');
    MAP.npcs.forEach((n, i) => { const p = tilePx(n.x, n.y); addActor('npc' + i, n.look, p.x, p.y, n.pose); });
    const p = tilePx(walker.tx, walker.ty);
    addActor('player', 'player', p.x, p.y, walker.dir);
  }
  async function overworldWeek(week) {
    await fadeTo(() => setupFloor());
    updateHud(week + 1);
    setBack('title');
    view.markers = [MAP.spots[week].marker];
    view.mode = 'walk';
    setTag(null);
    boxText.textContent = UI.walkHint; boxText.classList.toggle('todo', isTodo(UI.walkHint));
    const reached = guard(new Promise(resolve => (walkTarget = { week, resolve })));
    runMenu(boxMenu, [{ id: 'skip', text: UI.skipWalk }], { arrows: false, auto: 'skip' }).then(() => {
      if (!walkTarget) return;
      const path = bfs(MAP.spots[week].triggers);
      walker.path = path || [];
      if (path && !path.length) arrived();
    });
    if (FAST) { walker.path = bfs(MAP.spots[week].triggers) || []; }
    await reached;
    clearMenu(); clearTimeout(lockedTimer);
    view.markers = [];
    setBack(null);
    sfx.pick();
    await sleep(250);
  }

  /* =====================================================================
     SCENARIOS
     ===================================================================== */
  const SCENE_ACTORS = {
    ballroom: [
      ['player', 'player', 108, 88, 'down'],
      ['a0', 'crowd0', 4, 104, 'right'], ['a1', 'crowd1', 68, 104, 'left'], ['a2', 'crowd2', 37, 92, 'down'],
      ['a3', 'crowd3', 37, 122, 'up'], ['a4', 'crowd4', 152, 104, 'right'], ['a5', 'crowd5', 216, 104, 'left'],
      ['a6', 'crowd6', 185, 92, 'down'], ['a7', 'crowd7', 134, 84, 'left'],
    ],
    desks: [['player', 'player', 106, 112, 'right'], ['newhire', 'newhire', 166, 88, 'down', 0]],
    office: [['player', 'player', 84, 112, 'right'], ['manager', 'manager', 176, 90, 'down', 0]],
    lounge: [
      ['player', 'player', 108, 100, 'right'],
      ['t0', 'crowd4', 140, 92, 'left'], ['t1', 'partner', 164, 98, 'left'], ['t2', 'crowd3', 188, 92, 'left'],
    ],
    rooftop: [['player', 'player', 112, 102, 'down']],
  };
  function stageScene(name) {
    setScene(name);
    (SCENE_ACTORS[name] || []).forEach(([id, look, x, y, pose, layer]) => addActor(id, look, x, y, pose, layer ?? 1));
  }

  async function banner(week, title) {
    $('#banner-week').textContent = `${UI.week} ${week}`;
    const t = $('#banner-title'); t.textContent = title; t.classList.toggle('todo', isTodo(title));
    const b = $('#banner');
    b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    sfx.fanfare();
    boxText.textContent = ''; setTag(null); clearMenu();
    box.classList.add('waiting');
    await Promise.race([sleep(2600), waitAdvance()]);
    advanceResolver = null;
    box.classList.remove('waiting');
    b.hidden = true;
  }

  async function choose(sc, q) {
    if (FAST) {
      const sorted = q.options.slice().sort((a, b) => a.points - b.points);
      return PICK === 'worst' ? sorted[0] : PICK === 'random' ? shuffle(q.options.slice())[0] : sorted[sorted.length - 1];
    }
    openPanel(sc.title);
    panel.append(el('p', q.prompt, 'prompt'));
    const menu = el('div', null, 'menu');
    panel.append(menu);
    const opts = shuffle(q.options.slice());
    const id = await runMenu(menu, opts.map((o, i) => ({ id: o.id, text: o.text, num: i + 1 })));
    closePanel();
    return optionById(q, id);
  }

  async function react(q, opt) {
    const max = qMax(q), r = max ? opt.points / max : 0;
    const p = actor('player'), others = view.actors.filter(a => a.id !== 'player');
    const cx = p.x + 9, top = p.y - 2;
    const col = r >= 1 ? 'gold' : r >= 0.4 ? 'lav' : 'rose';
    fxNum('+' + opt.points, r < 0.4 && opt.points === 0 ? cx - 10 : cx, top - 12, col);
    if (r >= 1) {
      sfx.great();
      others.forEach((a, i) => { setTimeout(() => (a.hop = 24), i * 90); fxIcon('heart', a.x + 5, a.y - 6, { delay: 10 + i * 6, life: 60 }); });
      p.hop = 24;
      for (let i = 0; i < 6; i++) fxIcon('spark', cx - 3 + Math.cos(i) * 16, top + 8 + Math.sin(i * 2) * 8, { vy: -0.2, delay: i * 5, life: 40, blink: true });
    } else if (r >= 0.4) {
      sfx.ok();
      const a = others[0];
      if (a) { a.hop = 12; fxIcon('heart', a.x + 5, a.y - 6, { delay: 8, life: 55 }); }
      fxIcon('spark', cx + 8, top + 2, { vy: -0.2, life: 40, blink: true });
    } else {
      sfx.meh();
      fxIcon('drop', p.x + 14, p.y + 2, { vy: 0.15, life: 60 });
      if (opt.points === 0) {
        fxIcon('dots', cx + 4, top - 12, { vy: 0, life: 120 });
      }
      others.forEach(a => fxIcon('zzz', a.x + 12, a.y - 4, { vy: -0.25, life: 70, delay: 20 }));
    }
    hudScore += opt.points;
    updateHud();
  }

  function recapPanel(sc, picks) {
    openPanel(C.recapHeader);
    let got = 0, max = 0;
    sc.questions.forEach(q => {
      const o = picks[q.id], m = qMax(q);
      got += o.points; max += m;
      const row = el('div', null, 'recap-row');
      row.append(el('div', q.label, 'recap-label'));
      row.append(el('div', o.text));
      const pts = el('div', null, 'recap-pts');
      pts.append(el('span', '+' + o.points, 'got'), document.createTextNode(` ${UI.ofMax} ${m}`));
      row.append(pts);
      panel.append(row);
    });
    panel.append(el('div', `${got} / ${max} ${UI.points}`, 'recap-total'));
    return panelMenu([{ id: 'next', text: UI.next }], { auto: 'next' });
  }

  async function runScenario(i) {
    const sc = C.scenarios[i];
    music.play(['work', 'work2', 'work3', 'work4'][i] || 'work'); // office theme continues into scenario 1
    await fadeTo(() => stageScene(sc.scene));
    setBack('office');
    await banner(i + 1, sc.title);
    await say(sc.setup);
    const picks = {};
    for (const q of sc.questions) picks[q.id] = await choose(sc, q);
    await say(C.playedOutHeader);
    for (const q of sc.questions) {
      const o = picks[q.id];
      react(q, o);
      await say(o.outcome, { tag: `${q.label} · +${o.points} ${UI.ofMax} ${qMax(q)}` });
      await sleep(150);
    }
    await recapPanel(sc, picks);
    closePanel();
    if (has(sc.endingMessage)) { actor('player').hop = 24; await say(sc.endingMessage); }
    await say(sc.tips, { tag: (k, n) => `${UI.lessonHeader} ${k + 1}/${n}` });
    setBack(null);
    sc.questions.forEach(q => (state.answers[q.id] = picks[q.id].id));
  }

  /* =====================================================================
     ENDING
     ===================================================================== */
  function meters(container) {
    const weak = weakScenarios().map(w => w.i);
    scenarioScores().forEach(r => {
      const row = el('div', null, 'meter' + (weak.includes(r.i) ? ' weak' : ''));
      row.append(el('div', r.name, 'meter-name'));
      const bar = el('div', null, 'meter-bar');
      const on = Math.round(r.pct * 10);
      for (let k = 0; k < 10; k++) bar.append(el('i', null, k < on ? 'on' : ''));
      row.append(bar, el('div', `${r.got}/${r.max}`, 'meter-val'));
      container.append(row);
    });
  }
  function confetti(n) {
    for (let i = 0; i < n; i++) {
      fxIcon(i % 3 ? 'spark' : 'heart', Math.random() * 230, -10 - Math.random() * 60,
        { vy: 0.5 + Math.random() * 0.5, vx: (Math.random() - 0.5) * 0.3, life: 200 + Math.random() * 100, delay: Math.floor(Math.random() * 120), blink: i % 3 === 1 });
    }
  }
  function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function icsFold(line) {
    const out = []; let cur = '';
    for (const ch of line) {
      if (new TextEncoder().encode(cur + ch).length > 73) { out.push(cur); cur = ' ' + ch; } else cur += ch;
    }
    out.push(cur); return out.join('\r\n');
  }
  function downloadIcs() {
    const pad = n => String(n).padStart(2, '0');
    const f = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() + 2, Math.min(now.getDate(), 28), 9, 0, 0);
    const end = new Date(start.getTime() + 30 * 60000);
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const desc = weakScenarios().map(w => [w.sc.title, ...w.sc.tips.map(t => '- ' + t)].join('\n')).join('\n\n');
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//influence-game//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', `UID:${now.getTime()}-${Math.random().toString(36).slice(2)}@influence-game`, `DTSTAMP:${stamp}`,
      `DTSTART:${f(start)}`, `DTEND:${f(end)}`, 'RRULE:FREQ=MONTHLY;INTERVAL=2;COUNT=6',
      `SUMMARY:${icsEscape(C.ending.calendarEventTitle)}`, `DESCRIPTION:${icsEscape(desc)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(C.ending.calendarEventTitle)}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR',
    ].map(icsFold).join('\r\n') + '\r\n';
    window.__lastIcs = lines;
    if (FAST) return;
    const url = URL.createObjectURL(new Blob([lines], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'influence-reminders.ics';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function creditsPanel() {
    openPanel(UI.credits);
    panel.append(el('p', C.credits.aiDisclosure, 'keep-lines'));
    if (has(C.credits.designNotes)) { panel.append(el('hr', null, 'sep')); panel.append(el('p', C.credits.designNotes)); }
    panel.append(el('hr', null, 'sep'));
    // credits line: any web address in it becomes a link
    const assets = el('p', null, 'small-note');
    C.credits.assets.split(/(https?:\/\/[^\s)]+)/).forEach((part, k) => {
      if (k % 2) { const a = el('a', part); a.href = part; a.target = '_blank'; a.rel = 'noopener'; assets.append(a); }
      else assets.append(document.createTextNode(part));
    });
    panel.append(assets);
    await panelMenu([{ id: 'back', text: UI.back }], { auto: 'back' });
    closePanel();
  }

  async function finale() {
    music.play('ending');
    await fadeTo(() => stageScene('rooftop'));
    $('#hud-week').textContent = '';
    hudScore = score(); updateHud();
    const total = score(), rank = rankFor(total);
    confetti(Math.round(8 + (total / MAX) * 40));
    sfx.fanfare();
    actor('player').hop = 24;

    openPanel(C.ending.scoreHeader);
    const big = el('div', null, 'score-big');
    big.append(document.createTextNode(String(total)), el('small', ` / ${MAX}`));
    panel.append(big);
    panel.append(el('div', rank.title, 'rank-title'));
    panel.append(el('p', rank.message));
    panel.append(el('h3', C.ending.inventoryHeader));
    meters(panel);
    await panelMenu([{ id: 'next', text: UI.next }], { auto: 'next' });
    closePanel();

    await say(C.ending.reminders, { tag: (k, n) => `${C.ending.remindersHeader} ${k + 1}/${n}` });
    boxText.textContent = ''; boxText.classList.remove('todo'); setTag(null);

    // personalized tips from the 2 weakest scenarios (skipped on a perfect score)
    const weak = weakScenarios();
    const ending = [{ id: 'credits', text: UI.credits }, { id: 'again', text: UI.playAgain }];
    if (weak.length) {
      while (true) {
        openPanel(C.ending.personalizedHeader);
        weak.forEach(w => {
          panel.append(el('h3', w.sc.title));
          const ul = el('ul', null, 'list');
          w.sc.tips.forEach(t => ul.append(el('li', t)));
          panel.append(ul);
        });
        const id = await panelMenu([{ id: 'ics', text: UI.downloadCalendar }, ...ending], { auto: 'again' });
        if (id === 'ics') downloadIcs();
        else if (id === 'credits') await creditsPanel();
        else break;
      }
    } else {
      while (true) {
        const id = await runMenu(boxMenu, ending, { auto: 'again' });
        clearMenu();
        if (id === 'credits') await creditsPanel(); else break;
      }
    }
    closePanel();
    if (FAST) { downloadIcs(); window.__result = { total, max: MAX, rank: rank.title, scenarios: scenarioScores().map(r => ({ name: r.name, got: r.got, max: r.max })), weak: weak.map(w => w.sc.id), icsBytes: window.__lastIcs.length, ics: window.__lastIcs }; document.title = 'DONE ' + total; const pre = el('pre', JSON.stringify(window.__result)); pre.id = 'result'; document.body.append(pre); return 'stop'; }
    state = fresh(); save();
    return 'again';
  }

  /* =====================================================================
     CHARACTER SELECT (after "New game")
     ===================================================================== */
  const CHARACTERS = ['player', 'player2'];
  let picker = null; // { i, select(i), confirm() } while the select screen is open
  async function chooseCharacter(start = 0) {
    if (FAST) return CHARACTERS[0];
    await fadeTo(() => {
      setScene('select');
      CHARACTERS.forEach((k, i) => addActor('c' + i, A.LOOKS[k], (i ? 160 : 80) - 9, 99, 'down'));
    });
    $('#hud').hidden = false; $('#hud-week').textContent = ''; $('#hud-pts').textContent = '';
    setBack('title');
    setTag(null); clearMenu();
    boxText.textContent = UI.chooseCharacter || ''; boxText.classList.toggle('todo', isTodo(UI.chooseCharacter));
    const ok = el('button', '▶', 'start-btn confirm'); ok.type = 'button'; ok.setAttribute('aria-label', 'Confirm');
    boxMenu.append(ok);
    const anim = setInterval(() => { // idle animation for the highlighted character
      if (!picker) return;
      const a = actor('c' + picker.i); if (a) a.frame = Math.floor(view.t / 14) % 2 ? 1 : 0;
    }, 60);
    try {
      return await guard(new Promise(resolve => {
        picker = {
          i: start,
          select(i) {
            if (i !== this.i) sfx.move();
            this.i = i;
            CHARACTERS.forEach((k, j) => { const a = actor('c' + j); a.scale = j === i ? 2 : 1.6; a.dim = j !== i; a.frame = 0; if (j === i) a.hop = 12; });
            view.cursor = [i ? 160 : 80, 62];
          },
          confirm() {
            sfx.pick(); actor('c' + this.i).hop = 24;
            const k = CHARACTERS[this.i]; picker = null; resolve(k);
          },
        };
        picker.select(start);
        ok.addEventListener('click', e => { e.stopPropagation(); if (picker) picker.confirm(); });
      }));
    } finally {
      clearInterval(anim); picker = null; view.cursor = null; clearMenu(); boxText.textContent = '';
    }
  }

  /* =====================================================================
     TITLE + MAIN
     ===================================================================== */
  async function titleScreen() {
    closePanel();
    $('#hud').hidden = true;
    setBack(null);
    setScene('title');
    music.play('title');
    const logo = $('#logo');
    logo.innerHTML = '';
    // break a "Main: Sub" title onto two lines after the colon
    C.title.split(/(?<=:)\s+/).forEach((part, i) => {
      if (i) logo.append(document.createElement('br'));
      logo.append(document.createTextNode(part));
    });
    if (has(C.subtitle)) logo.append(el('small', C.subtitle));
    logo.hidden = false;
    setTag(null); boxText.textContent = ''; boxText.classList.remove('todo');
    // first visit: a "press start" button, so the title music can begin
    if (!audioReady && !FAST && !sfx.muted) {
      clearMenu();
      const b = el('button', '▶', 'start-btn'); b.type = 'button'; b.setAttribute('aria-label', 'Start');
      boxMenu.append(b);
      await guard(new Promise(r => {
        // continue on the finger lift / click, the same tap that phones accept for sound
        const evs = ['pointerup', 'keydown'];
        const go = () => { evs.forEach(ev => document.removeEventListener(ev, go, true)); setTimeout(r, 0); };
        evs.forEach(ev => document.addEventListener(ev, go, true));
      }));
      clearMenu();
      sfx.pick();
    }
    const saved = loadSave();
    const items = [{ id: 'new', text: UI.newGame }];
    if (saved && (saved.step > 0 || saved.started)) items.push({ id: 'continue', text: UI.continueGame });
    items.push({ id: 'credits', text: UI.credits });
    const id = await runMenu(boxMenu, items, { auto: 'new' });
    clearMenu();
    logo.hidden = true;
    return id;
  }

  async function main() {
    let resume = null; // set when a back button unwinds the flow
    while (true) {
      try {
        if (resume === 'office') {
          // back from a scenario: drop that scenario's unsaved picks, return to the floor
          state = loadSave() || fresh();
          hudScore = score();
        } else {
          const choice = await titleScreen();
          if (choice === 'credits') { await creditsPanel(); continue; }
          if (choice === 'new') {
            const look = await chooseCharacter();
            await sleep(350);
            state = fresh(); state.look = look; save();
            Object.assign(walker, { tx: MAP.start.x, ty: MAP.start.y, dir: 'up', path: [], moving: false });
            hudScore = 0;
            await fadeTo(() => setupFloor());
            updateHud(1);
            setBack('title');
            await say(C.backstory);
            state.started = true; save();
          } else {
            state = loadSave() || fresh();
            hudScore = score();
          }
        }
        resume = null;
        while (state.step < C.scenarios.length) {
          await overworldWeek(state.step);
          await runScenario(state.step);
          state.step++; save();
        }
        const r = await finale();
        if (r === 'stop') return;
      } catch (err) {
        if (!err || !err.back) throw err;
        resume = err.back;
      }
    }
  }

  /* =====================================================================
     DEMO HOOKS (used for screenshots during development)
     ===================================================================== */
  async function demo(d) {
    $('#hud').hidden = false; hudScore = 12; updateHud(2);
    const [kind, arg] = d.split(':');
    const fillAnswers = () => allQuestions().forEach((q, i) => {
      const s = q.options.slice().sort((a, b) => a.points - b.points);
      state.answers[q.id] = (PICK === 'worst' ? s[0] : PICK === 'mixed' ? s[i % s.length] : s[s.length - 1]).id;
    });
    if (kind === 'floor') { setupFloor(); view.markers = [MAP.spots[1].marker]; view.mode = 'walk'; boxText.textContent = UI.walkHint; runMenu(boxMenu, [{ id: 's', text: UI.skipWalk }], { arrows: false }); }
    if (kind === 'scene') { stageScene(arg); const sc = C.scenarios.find(s => s.scene === arg); say(sc ? sc.setup : 'x'); }
    if (kind === 'react') { stageScene(arg.split('-')[0]); const sc = C.scenarios.find(s => s.scene === arg.split('-')[0]); const q = sc.questions[0]; const s = q.options.slice().sort((a, b) => a.points - b.points); react(q, arg.endsWith('great') ? s[s.length - 1] : s[0]); say(s[0].outcome, { tag: q.label + ' · +5 of 5' }); }
    if (kind === 'choose') { const sc = C.scenarios.find(s => s.questions.some(q => q.id === arg)); stageScene(sc.scene); choose(sc, sc.questions.find(q => q.id === arg)); }
    if (kind === 'recap') { const sc = C.scenarios.find(s => s.id === arg); stageScene(sc.scene); const picks = {}; sc.questions.forEach((q, i) => (picks[q.id] = q.options[i % q.options.length])); recapPanel(sc, picks); }
    if (kind === 'banner') { stageScene('ballroom'); banner(1, C.scenarios[0].title); }
    if (kind === 'final') { fillAnswers(); state.step = 4; finale(); }
    if (kind === 'credits') { setScene('title'); creditsPanel(); }
    if (kind === 'title') { titleScreen(); }
    if (kind === 'select') { chooseCharacter(+(arg || 0)); }
  }

  document.title = C.title;
  layout();
  renderMute();
  $('#back').addEventListener('click', e => { e.stopPropagation(); sfx.ensure(); goBack(); });
  window.addEventListener('resize', syncHudHeight);
  loop();
  if (DEMO) demo(DEMO);
  else main().catch(err => { console.error(err); const pre = el('pre', 'ERROR ' + String(err && err.stack || err)); pre.id = 'result'; document.body.append(pre); });
  // test hook: ?keys=Enter,Enter,ArrowUp,... sent one every ?every=ms (default 1500)
  (params.get('keys') || '').split(',').filter(Boolean).forEach((k, i) => setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: k })), (+params.get('every') || 1500) * (i + 1)));
  window.__game = { state: () => state, score, MAX, scenarioScores, paginate, music };
})();
