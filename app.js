(() => {
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const KEY = 'noctyrine.v2.';
  // Raise this (and the two ?v= in index.html) after changing files, so browsers fetch the new ones.
  const VER = '20261225e';
  const load = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(KEY + k)) ?? d;
    } catch {
      return d;
    }
  };
  const save = (k, v) => {
    try {
      localStorage.setItem(KEY + k, JSON.stringify(v));
    } catch {}
  };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const inline = s =>
    esc(s)
      .replace(/\*\*(.+?)\*\*/gs, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/gs, '<em>$1</em>')
      .replace(/\n/g, '<br>');
  const wide = () => matchMedia('(min-width: 900px)').matches;

  const base = {
    mode: 'story',
    size: 'm',
    paper: 'sepia',
    speed: 'mid',
    auto: 'mid',
    music: 'on',
    volume: 45,
    ambient: 45,
    sfx: 'on',
    motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on',
  };
  let set = Object.assign({}, base, load('game', {}));
  const keep = {};
  const FRESH = { pos: {}, prog: {}, reach: {}, got: {}, seen: {}, bm: null, last: null };
  const readState = () => {
    for (const k in FRESH) keep[k] = load(k, JSON.parse(JSON.stringify(FRESH[k])));
  };
  const put = k => save(k, keep[k]);
  readState();

  let book, dossier, story, chapters, papers;
  let view = '',
    tab = 'chapters',
    chapter = null;
  const cache = {};
  const byId = id => chapters.find(c => c.id === id);
  const idx = id => chapters.findIndex(c => c.id === id);
  const nameOf = c => c.title || c.label;
  const full = c => (c.title ? `${c.label} - ${c.title}` : c.label);
  const done = id => (keep.prog[id] || 0) >= 0.98;
  const begun = id => id in keep.pos || (keep.prog[id] || 0) > 0;
  const doneCount = () => chapters.filter(c => done(c.id)).length;
  const reached = x => done(x.from) || (keep.reach[x.from] ?? -1) >= x.at;
  const has = e => !!keep.got[e.id];
  const total = () => chapters.reduce((a, c) => a + Math.min(1, keep.prog[c.id] || 0), 0) / chapters.length;
  const bgOf = s => `img/bg/${s}.webp`;
  const sceneAt = (id, i) => {
    let s = dossier.scenes[id];
    for (const [k, v] of story.stages[id] || []) if (k <= i) s = v;
    return s;
  };
  const current = () => (keep.last && byId(keep.last) ? keep.last : (chapters.filter(c => begun(c.id)).pop() || chapters[0]).id);
  const started = () => chapters.some(c => begun(c.id));

  const I = {
    left: '<svg viewBox="0 0 32 32"><path d="M16 3l13 13-13 13L3 16z"/><path d="M18 11l-5 5 5 5"/></svg>',
    right: '<svg viewBox="0 0 32 32"><path d="M16 3l13 13-13 13L3 16z"/><path d="M14 11l5 5-5 5"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    chapters: '<svg viewBox="0 0 24 24"><path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/></svg>',
    map: '<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/></svg>',
    evidence: '<svg viewBox="0 0 24 24"><path d="M12 3l8 9-8 9-8-9zM12 8l3.500 4-3.500 4-3.500-4z"/></svg>',
    cast: '<svg viewBox="0 0 24 24"><path d="M12 2.500l5 5-5 5-5-5z"/><path d="M3.500 21c1.400-3.600 4.400-5.500 8.500-5.500s7.100 1.900 8.500 5.500"/></svg>',
    settings:
      '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><path d="M15 4.500L17.500 7 15 9.500 12.500 7zM9 14.500l2.500 2.500L9 19.500 6.500 17z"/></svg>',
  };
  const maskSVG = () => {
    const p = ['M20 3v10', 'M20 13l-5 7', 'M15 20l3 9', 'M18 29l-6 6', 'M20 13l6 6', 'M26 19l-3 10', 'M23 29l7 5', 'M18 29l2 13'];
    const n = doneCount(),
      k = n ? Math.max(1, Math.round((n / chapters.length) * p.length)) : 0;
    return `<svg class="mk" viewBox="0 0 40 54"><path class="base" d="M20 3C12 3 6 10 6 21c0 15 7 30 14 30s14-15 14-30C34 10 28 3 20 3zM9 22c2-3 6-3 8 0-2 3-6 3-8 0zM23 22c2-3 6-3 8 0-2 3-6 3-8 0z"/>${p.map((d, i) => `<path d="${d}" style="opacity:${i < k ? 1 : 0};stroke:#ff8c88"/>`).join('')}</svg>`;
  };
  const dia = c => `<i class="dia ${c || ''}"></i>`;

  const bgm = $('bgm');
  let ac,
    master,
    musicGain,
    musicFilter,
    amb = {},
    ambKind = '',
    noiseBuf,
    scene = 'title';
  const audioInit = () => {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.connect(ac.destination);
    musicFilter = ac.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 9000;
    musicGain = ac.createGain();
    musicGain.gain.value = set.volume / 100;
    ac.createMediaElementSource(bgm).connect(musicFilter).connect(musicGain).connect(master);
    const n = ac.sampleRate * 4;
    noiseBuf = ac.createBuffer(1, n, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      b = (b + 0.03 * w) / 1.03;
      d[i] = w * 0.35 + b * 3.5;
    }
  };
  const AMB = {
    rain: ['highpass', 1500, 0.5, 0.1, 0.06, 0.13],
    wind: ['bandpass', 420, 1.1, 0.5, 0.28, 0.09],
    sea: ['lowpass', 620, 0.4, 0.42, 0.3, 0.11],
    hall: ['lowpass', 190, 1.4, 0.62, 0.16, 0.05],
    fire: ['bandpass', 950, 0.7, 0.16, 0.1, 1.9],
    air: ['lowpass', 380, 0.3, 0.2, 0.05, 0.07],
  };
  const makeAmb = k => {
    const [type, f, q, g, dep, rate] = AMB[k],
      src = ac.createBufferSource(),
      fl = ac.createBiquadFilter(),
      vol = ac.createGain(),
      out = ac.createGain(),
      lfo = ac.createOscillator(),
      lg = ac.createGain();
    src.buffer = noiseBuf;
    src.loop = true;
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    vol.gain.value = g;
    out.gain.value = 0;
    lfo.frequency.value = rate;
    lg.gain.value = dep * g;
    lfo.connect(lg).connect(vol.gain);
    src.connect(fl).connect(vol).connect(out).connect(master);
    src.start();
    lfo.start();
    return {
      out,
      stop: () => {
        src.stop();
        lfo.stop();
      },
    };
  };
  const mood = () => {
    if (!ac) return;
    const [k, cut] = story.sound[scene] || ['air', 7000],
      t = ac.currentTime;
    musicFilter.frequency.setTargetAtTime(cut, t, 1.2);
    musicGain.gain.setTargetAtTime(set.volume / 100, t, 0.2);
    const lv = document.hidden || set.ambient == 0 ? 0 : set.ambient / 100;
    if (k !== ambKind) {
      const old = amb;
      ambKind = k;
      amb = lv ? makeAmb(k) : {};
      if (old.out) {
        old.out.gain.setTargetAtTime(0, t, 0.7);
        setTimeout(old.stop, 3500);
      }
    } else if (!amb.out && lv) amb = makeAmb(k);
    if (amb.out) amb.out.gain.setTargetAtTime(lv, t, 0.8);
  };
  const syncMusic = () => {
    if (!ac) return;
    if (set.music === 'on' && !document.hidden) bgm.play().catch(() => {});
    else bgm.pause();
    mood();
  };
  const burst = (dur, f, gain, q) => {
    if (!ac || set.sfx !== 'on') return;
    const s = ac.createBufferSource(),
      fl = ac.createBiquadFilter(),
      g = ac.createGain(),
      t = ac.currentTime;
    s.buffer = noiseBuf;
    fl.type = 'bandpass';
    fl.frequency.value = f;
    fl.Q.value = q;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(master);
    s.start(t, Math.random() * 3, dur);
  };
  const tone = (f, dur, gain, wait = 0) => {
    if (!ac || set.sfx !== 'on') return;
    const o = ac.createOscillator(),
      g = ac.createGain(),
      t = ac.currentTime + wait;
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur);
  };
  const fx = {
    tick: () => burst(0.03, 2800 + Math.random() * 900, 0.16, 2),
    move: () => burst(0.05, 1700, 0.2, 2),
    ok: () => {
      burst(0.08, 700, 0.4, 1);
      tone(330, 0.4, 0.05);
    },
    paper: () => burst(0.32, 1300, 0.4, 0.5),
    seal: () => {
      burst(0.13, 320, 1, 0.8);
      burst(0.25, 2300, 0.2, 1);
    },
    find: () => {
      tone(523, 1, 0.08);
      tone(784, 1.2, 0.07, 0.1);
      tone(1047, 1.5, 0.05, 0.2);
    },
    end: () => {
      tone(196, 2, 0.1);
      tone(294, 2, 0.07, 0.12);
      tone(392, 2.4, 0.06, 0.25);
    },
  };
  const wake = () => {
    audioInit();
    syncMusic();
    removeEventListener('pointerup', wake, true);
    removeEventListener('keydown', wake, true);
  };
  addEventListener('pointerup', wake, true);
  addEventListener('keydown', wake, true);
  document.addEventListener('visibilitychange', () => {
    if (ac) syncMusic();
  });

  let layer = 0,
    bgNow = '';
  const setScene = s => {
    scene = s;
    mood();
    if (bgNow === s) return;
    bgNow = s;
    const im = new Image();
    im.onload = () => {
      if (bgNow !== s) return;
      const l = document.querySelectorAll('.bg-l');
      layer = 1 - layer;
      l[layer].style.backgroundImage = `url(${bgOf(s)})`;
      l[layer].classList.add('on');
      l[1 - layer].classList.remove('on');
    };
    im.src = bgOf(s);
  };

  const cv = $('fx'),
    cx = cv.getContext('2d');
  let parts = [],
    fxKind = '',
    raf = 0,
    lastT = 0;
  const RAIN = ['kotalama', 'pemakaman', 'wisma'],
    ASH = ['title', 'delima', 'balairung'];
  const size = () => {
    const d = Math.min(1.5, devicePixelRatio || 1);
    cv.width = innerWidth * d;
    cv.height = innerHeight * d;
    cx.setTransform(d, 0, 0, d, 0, 0);
  };
  const seedFx = () => {
    fxKind = RAIN.includes(scene) ? 'rain' : ASH.includes(scene) ? 'ember' : 'dust';
    const n = Math.round((fxKind === 'rain' ? 70 : 34) * Math.min(1.4, innerWidth / 900 + 0.4));
    parts = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), s: Math.random(), p: Math.random() * 6 }));
  };
  const drawFx = t => {
    raf = requestAnimationFrame(drawFx);
    if (t - lastT < 30) return;
    const dt = Math.min(0.06, (t - lastT) / 1000);
    lastT = t;
    const k = RAIN.includes(scene) ? 'rain' : ASH.includes(scene) ? 'ember' : 'dust';
    if (k !== fxKind) seedFx();
    const W = innerWidth,
      H = innerHeight;
    cx.clearRect(0, 0, W, H);
    if (view === 'play' && set.mode !== 'story') return;
    for (const p of parts) {
      if (k === 'rain') {
        p.y += dt * (1.1 + p.s);
        p.x -= dt * 0.06;
        if (p.y > 1) {
          p.y = -0.05;
          p.x = Math.random() * 1.1;
        }
        cx.strokeStyle = `rgba(190,205,230,${0.06 + p.s * 0.12})`;
        cx.beginPath();
        cx.moveTo(p.x * W, p.y * H);
        cx.lineTo(p.x * W - 2, p.y * H + 14 + p.s * 16);
        cx.stroke();
      } else {
        const e = k === 'ember';
        p.y -= dt * (e ? 0.025 + p.s * 0.05 : 0.006 + p.s * 0.012);
        p.x += Math.sin(t / 1600 + p.p) * dt * 0.012;
        if (p.y < -0.02) {
          p.y = 1.02;
          p.x = Math.random();
        }
        const a = (0.25 + 0.5 * Math.abs(Math.sin(t / 700 + p.p))) * (e ? 1 : 0.5);
        cx.fillStyle = e ? `rgba(255,${(120 + p.s * 90) | 0},90,${a})` : `rgba(236,220,190,${a})`;
        cx.beginPath();
        cx.arc(p.x * W, p.y * H, 0.7 + p.s * 1.5, 0, 7);
        cx.fill();
      }
    }
  };
  const runFx = () => {
    cancelAnimationFrame(raf);
    cx.clearRect(0, 0, innerWidth, innerHeight);
    if (set.motion === 'on') {
      size();
      seedFx();
      raf = requestAnimationFrame(drawFx);
    }
  };

  const toast = (label, text, art, open) => {
    const el = document.createElement(open ? 'button' : 'div');
    el.className = 'toast';
    const ms = open ? 6500 : 3300;
    el.innerHTML = `${art ? `<span class="slot" style="background-image:url(${art})"></span>` : dia('now')}<span><small>${label}</small>${text}${open ? '<em>View</em>' : ''}</span>`;
    if (open)
      el.onclick = () => {
        open();
        el.remove();
      };
    $('toasts').append(el);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    setTimeout(() => el.classList.add('out'), ms);
    setTimeout(() => el.remove(), ms + 500);
  };
  let backTo = null;
  const modal = (html, big) => {
    if ($('modal').hidden) backTo = document.activeElement;
    stopAuto();
    $('modal').innerHTML = `<div class="box frame${big ? ' big' : ''}"><div class="box-in">${html}</div></div>`;
    $('modal').hidden = false;
    const f = $('modal').querySelector('[data-focus]') || $('modal').querySelector('button');
    if (f) f.focus({ preventScroll: true });
  };
  const closeModal = () => {
    $('modal').hidden = true;
    $('modal').innerHTML = '';
    if (backTo && backTo.isConnected) backTo.focus({ preventScroll: true });
  };
  const act = (sel, fn) =>
    $('modal')
      .querySelectorAll(sel)
      .forEach(
        b =>
          (b.onclick = e => {
            e.stopPropagation();
            fn(b);
          }),
      );
  const confirmBox = (title, text, yes, fn) => {
    modal(
      `<h2 id="modal-h">${title}</h2><p>${text}</p><div class="d-act"><button class="btn" data-x data-focus>Cancel</button><button class="btn gold" data-y>${yes}</button></div>`,
    );
    act('[data-x]', closeModal);
    act('[data-y]', () => {
      closeModal();
      fx.ok();
      fn();
    });
  };
  $('modal').addEventListener('click', e => {
    if (e.target === $('modal')) closeModal();
  });

  const show = v => {
    view = v;
    root.dataset.view = v;
    root.dataset.mode = v === 'play' ? set.mode : '';
    for (const k of ['title', 'hub', 'play']) {
      const el = $('v-' + k);
      el.hidden = k !== v;
      el.classList.toggle('in', k === v);
    }
    $('dim').hidden = true;
  };
  const veil = async fn => {
    if (set.motion !== 'on') return fn();
    $('veil').classList.add('on');
    await new Promise(r => setTimeout(r, 260));
    try {
      await fn();
    } finally {
      requestAnimationFrame(() => $('veil').classList.remove('on'));
    }
  };
  const setHash = h => {
    if (location.hash.slice(1) !== h) history.pushState(null, '', h ? '#' + h : location.pathname + location.search);
  };

  const applySet = () => {
    save('game', set);
    root.dataset.size = set.size;
    root.dataset.paper = set.paper;
    root.classList.toggle('motion', set.motion === 'on');
  };

  const castCount = () => {
    const all = cast ? (cast.featured || []).concat(cast.others || []) : [];
    return `${all.filter(c => begun(c.from)).length} of ${all.length} revealed`;
  };

  let menuSel = 0;
  const menuItems = () => {
    const cur = current();
    return [
      ...(started()
        ? [['Continue', full(byId(cur)), () => openChapter(cur, keep.pos[cur] || 0)]]
        : [['Start reading', 'Prologue', () => openChapter(chapters[0].id, 0)]]),
      ['Chapter index', `${doneCount()} of ${chapters.length} read`, () => openHub('chapters')],
      ['Characters', castCount(), () => openHub('cast')],
      ['Map', 'Ardhapura and Nekhara', () => openHub('map')],
      ['Evidence', `${dossier.evidence.filter(has).length} of ${dossier.evidence.length} found`, () => openHub('evidence')],
      ['Settings', 'Reading, sound, display', () => openHub('settings')],
    ];
  };
  const paintMenu = focus =>
    [...$('menu').children].forEach((b, i) => {
      b.classList.toggle('sel', i === menuSel);
      if (focus && i === menuSel) b.focus();
    });
  const openTome = go => {
    const t = $('tome');
    if (t.classList.contains('open')) return;
    if (set.motion !== 'on' || !t.offsetParent) return go();
    t.classList.add('open');
    fx.paper();
    setTimeout(() => {
      if (view === 'title' && t.classList.contains('open')) go();
    }, 1150);
  };
  const openTitle = () =>
    veil(() => {
      leave();
      setHash('');
      document.title = 'NOCTYRINE';
      setScene('delima');
      const items = menuItems();
      menuSel = 0;
      $('menu').innerHTML = items.map(m => `<button class="m-item">${m[0]}<small>${esc(m[1])}</small></button>`).join('');
      [...$('menu').children].forEach((b, i) => {
        b.onclick = () => {
          fx.ok();
          i ? items[i][2]() : openTome(items[0][2]);
        };
        b.onpointerenter = e => {
          if (e.pointerType === 'mouse' && menuSel !== i) {
            menuSel = i;
            paintMenu();
            fx.move();
          }
        };
        b.onfocus = () => {
          menuSel = i;
          paintMenu();
        };
      });
      paintMenu();
      $('tome').classList.remove('open');
      $('tome').setAttribute('aria-label', started() ? 'Continue reading' : 'Start reading');
      $('tome').onclick = () => openTome(items[0][2]);
      show('title');
    });

  const TABS = ['chapters', 'cast', 'map', 'evidence', 'settings'];
  const TABNAME = { cast: 'characters' };
  const TABSHORT = { cast: 'cast' };
  const tabName = t => TABNAME[t] || t;
  const tabLabel = t =>
    TABSHORT[t] ? `<i class="t-wide">${TABNAME[t]}</i><i class="t-slim">${TABSHORT[t]}</i>` : tabName(t);
  const openHub = t =>
    veil(() => {
      leave();
      tab = t;
      setHash(t);
      setScene(t === 'chapters' ? sceneAt(current(), 0) : t === 'settings' ? 'title' : t === 'cast' ? 'potret' : 'aula');
      document.title = tabName(t)[0].toUpperCase() + tabName(t).slice(1) + ' - NOCTYRINE';
      $('tablist').innerHTML = TABS.map(
        k => `<button class="tab" data-t="${k}"${k === t ? ' aria-current="page"' : ''}>${I[k]}${tabLabel(k)}</button>`,
      ).join('');
      $('hub-resume').hidden = !started();
      $('hub').className = 'hub' + (t === 'map' ? ' maphub' : t === 'cast' ? ' casthub' : '');
      $('hub').scrollTop = 0;
      show('hub');
      if (t === 'cast') castView = 'list';
      PAGES[t]();
    });
  // On wide screens the list scrolls, not the page. Let the wheel and the keys work from anywhere on it.
  const canScroll = (el, dy) => {
    const o = getComputedStyle(el).overflowY;
    return (
      (o === 'auto' || o === 'scroll') &&
      (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1)
    );
  };
  const hubScroller = dy => [$('hub'), ...$('hub').querySelectorAll('.list, .d-scroll')].find(el => canScroll(el, dy));
  $('v-hub').addEventListener(
    'wheel',
    e => {
      if (tab === 'map' || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      for (let el = e.target; el && el !== document.body; el = el.parentElement) if (canScroll(el, e.deltaY)) return;
      const el = hubScroller(e.deltaY);
      if (el) el.scrollTop += e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientHeight : 1);
    },
    { passive: true },
  );
  const hubKey = (k, btn) => {
    if (tab === 'map') return false;
    const dy = { ArrowDown: 1, PageDown: 1, End: 1, ArrowUp: -1, PageUp: -1, Home: -1 }[k] || (k === ' ' && !btn ? 1 : 0),
      el = dy && hubScroller(dy);
    if (!el) return false;
    el.scrollTop += dy * (k.startsWith('Arrow') ? 60 : k === 'End' || k === 'Home' ? el.scrollHeight : el.clientHeight * 0.85);
    return true;
  };
  $('tablist').onclick = e => {
    const b = e.target.closest('[data-t]');
    if (b && b.dataset.t !== tab) {
      fx.paper();
      openHub(b.dataset.t);
    }
  };
  $('hub-back').onclick = () => {
    fx.ok();
    openTitle();
  };
  $('hub-resume').onclick = () => {
    fx.ok();
    openChapter(current(), keep.pos[current()] || 0);
  };
  const sheet = on => {
    const d = document.querySelector('.hub .detail');
    if (!d) return;
    d.classList.toggle('open', on);
    $('dim').hidden = !on;
  };
  $('dim').onclick = () => sheet(false);
  const panel = (scn, eyebrow, body, img) =>
    `<div class="d-scroll"><div class="d-art" style="background-image:url(${img || bgOf(scn)})"><span class="eyebrow">${eyebrow}</span></div><div class="d-body">${body}<button class="btn d-close" data-close>Close</button></div></div>`;
  const wirePanel = el => {
    const c = el.querySelector('[data-close]');
    if (c) c.onclick = () => sheet(false);
  };
  const slot = (e, extra = '') =>
    has(e)
      ? `<button class="slot" data-k="${e.kind}" data-e="${e.id}" style="background-image:url(${e.img})" aria-label="${esc(e.name)}"${extra}>${keep.seen[e.id] ? '' : '<i class="new"></i>'}</button>`
      : `<span class="slot off" role="img" aria-label="Not found yet">${I.lock}</span>`;

  let chSel = '';
  const pageChapters = () => {
    if (!chSel) chSel = current();
    const h = $('hub');
    h.innerHTML = `<div class="hub-head"><h1 class="h-title">Chapter index</h1><p>${doneCount()} of ${chapters.length} read</p>${keep.bm && byId(keep.bm.id) ? `<button class="btn" id="go-bm">Bookmark: ${esc(nameOf(byId(keep.bm.id)))}</button>` : ''}</div><div class="cols2"><div class="list" id="chlist"></div><aside class="detail frame" id="chd"></aside></div>`;
    if ($('go-bm'))
      $('go-bm').onclick = () => {
        fx.ok();
        openChapter(keep.bm.id, keep.bm.i);
      };
    const cur = current();
    $('chlist').innerHTML = chapters
      .map(c => {
        const p = Math.round((keep.prog[c.id] || 0) * 100);
        return `<button class="row" data-id="${c.id}" style="--p:${p}%">${done(c.id) ? dia('full') : c.id === cur && begun(c.id) ? dia('now') : begun(c.id) ? dia('half') : dia()}<span><strong${c.title ? ' lang="id"' : ''}>${esc(nameOf(c))}</strong><small>${c.title ? esc(c.label) + ' - ' : ''}${c.min} min</small></span><em>${done(c.id) ? 'Completed' : begun(c.id) ? p + '%' : 'Unread'}</em></button>`;
      })
      .join('');
    $('chlist')
      .querySelectorAll('.row')
      .forEach(b => {
        b.onclick = () => {
          chSel = b.dataset.id;
          fx.move();
          chDetail();
          sheet(true);
        };
        b.ondblclick = () => openChapter(b.dataset.id, keep.pos[b.dataset.id] || 0);
      });
    chDetail();
    const rs = h.querySelector('#chlist .sel'),
      sc = wide() ? $('chlist') : h;
    if (rs) {
      const a = rs.getBoundingClientRect(),
        b = sc.getBoundingClientRect();
      if (a.bottom > b.bottom - 20) sc.scrollTop += a.top - b.top - b.height / 2;
    }
  };
  const chDetail = () => {
    const c = byId(chSel),
      ev = dossier.evidence.filter(e => e.from === c.id),
      pl = dossier.places.filter(p => p.from === c.id),
      scn = sceneAt(c.id, 0);
    document.querySelectorAll('#chlist .row').forEach(r => r.classList.toggle('sel', r.dataset.id === chSel));
    if (wide()) setScene(scn);
    const st = done(c.id) ? 'Completed' : begun(c.id) ? 'In progress' : 'Unread';
    $('chd').innerHTML = panel(
      scn,
      c.title ? esc(c.label) : 'Noctyrine',
      `<h2${c.title ? ' lang="id"' : ''}>${esc(nameOf(c))}</h2>
      <dl class="stats"><div><dt>Status</dt><dd>${st}</dd></div><div><dt>Est. read</dt><dd>${c.min} min</dd></div><div><dt>Progress</dt><dd>${Math.round((keep.prog[c.id] || 0) * 100)}%</dd></div></dl>
      ${ev.length ? `<p class="eyebrow">Evidence here</p><div class="slots mini">${ev.map(e => slot(e)).join('')}</div>` : ''}
      ${pl.length ? `<p class="sub">Locations: ${pl.filter(reached).length} of ${pl.length} discovered</p>` : ''}
      <div class="d-act"><button class="btn gold" data-go>${done(c.id) ? 'Read again' : begun(c.id) ? 'Resume' : 'Start reading'}</button>${begun(c.id) && !done(c.id) ? '<button class="btn" data-re>Start from the beginning</button>' : ''}</div>`,
    );
    const d = $('chd');
    wirePanel(d);
    const g = d.querySelector('[data-go]');
    if (g)
      g.onclick = () => {
        fx.ok();
        openChapter(c.id, done(c.id) ? 0 : keep.pos[c.id] || 0);
      };
    const r = d.querySelector('[data-re]');
    if (r)
      r.onclick = () => {
        fx.ok();
        openChapter(c.id, 0);
      };
    d.querySelectorAll('[data-e]').forEach(b => (b.onclick = () => inspect(b.dataset.e)));
  };

  let evSel = '';
  const pageEvidence = () => {
    const l = dossier.evidence,
      n = l.filter(has).length;
    if (!evSel || !has(l.find(e => e.id === evSel) || {})) evSel = (l.find(has) || {}).id || '';
    $('hub').innerHTML =
      `<div class="hub-head"><h1 class="h-title">Evidence</h1><p>${n} of ${l.length} found</p></div><div class="cols2"><div class="list"><div class="legend"><span><i class="lg"></i>Object</span><span><i class="lg document"></i>Document</span><span><i class="lg envelope"></i>Sealed envelope</span></div><div class="slots">${l.map(e => slot(e)).join('')}</div>${n ? '' : '<p class="empty">Evidence appears here as you find it in the story.</p>'}</div><aside class="detail frame" id="ed"></aside></div>`;
    $('hub')
      .querySelectorAll('[data-e]')
      .forEach(b => {
        b.onclick = () => {
          evSel = b.dataset.e;
          fx.move();
          evDetail();
          sheet(true);
        };
        b.ondblclick = () => inspect(b.dataset.e);
      });
    evDetail();
  };
  const KIND = { object: 'Object', document: 'Document', envelope: 'Sealed envelope' };
  const evDetail = () => {
    const e = dossier.evidence.find(x => x.id === evSel),
      el = $('ed');
    document.querySelectorAll('.slots .slot').forEach(s => s.classList.toggle('sel', s.dataset.e === evSel));
    if (!e) {
      el.innerHTML = panel(
        'aula',
        'Evidence',
        '<h2>Nothing yet</h2><p>Start reading. Evidence is kept here as you come across it.</p>',
      );
      wirePanel(el);
      return;
    }
    const sealed = e.kind === 'envelope' && !keep.seen[e.id];
    el.innerHTML = panel(
      '',
      KIND[e.kind],
      `<h2 lang="id">${sealed ? 'Amplop tersegel' : esc(e.name)}</h2><p class="sub">Found in ${esc(byId(e.from).label)}</p>${sealed ? '<p>The wax has not been broken.</p>' : `<p lang="id">${esc(e.note)}</p>`}<div class="d-act"><button class="btn gold" data-in>${sealed ? 'Break the seal' : 'Inspect'}</button>${sealed ? '' : previewBtn(e)}<button class="btn" data-go>Go to where it was found</button></div>`,
      sealed ? 'img/kraft.jpg' : e.img,
    );
    wirePanel(el);
    el.querySelector('[data-in]').onclick = () => {
      fx.ok();
      inspect(e.id);
    };
    el.querySelector('[data-go]').onclick = () => openChapter(e.from, e.at);
    const pv = el.querySelector('[data-pv]');
    if (pv)
      pv.onclick = () => {
        fx.paper();
        preview(e.id);
      };
  };

  // Letters, documents and clippings: what is written on them lives in data/preview.json.
  // A page opens once the reader has passed the paragraph (from, at) that shows it.
  const pagesOf = id => (papers && papers[id]) || [];
  const previewBtn = e => {
    const all = pagesOf(e.id);
    if (!all.length) return '';
    if (all.some(reached)) return '<button class="btn" data-pv>Preview</button>';
    return `<button class="btn" disabled>Preview</button><p class="sub pv-lock">You can read this once you reach it in ${esc(byId(all[0].from).label)}.</p>`;
  };
  const pvText = s => inline(s).replace(/~~(.+?)~~/g, '<s>$1</s>');
  const pvBar = '<i class="pv-bar" role="img" aria-label="Tidak terbaca"></i>';
  const PV = {
    mast: (a, b) => `<div class="pv-mast"><span>${esc(a)}</span><span>${esc(b)}</span></div>`,
    h: t => `<h3>${pvText(t)}</h3>`,
    cols: l => `<div class="pv-cols">${l.map(t => `<p>${pvText(t)}</p>`).join('')}</div>`,
    row: (a, b) => `<div class="pv-row"><span>${esc(a)}</span><b>${b ? pvText(b) : pvBar}</b></div>`,
    li: (n, t) => `<div class="pv-li"><span>${n}.</span><b>${t ? pvText(t) : pvBar}</b></div>`,
    gap: () => '<div class="pv-gap" aria-hidden="true">&#8942;</div>',
    small: (a, b) => `<div class="pv-small"><b>${esc(a)}</b><br>${pvText(b)}</div>`,
    fig: t => `<figure><div aria-hidden="true">${'<i></i>'.repeat(6)}</div><figcaption>${esc(t)}</figcaption></figure>`,
    name: n =>
      reached(n)
        ? `<div class="pv-name ink">${esc(n.text)}</div>`
        : '<div class="pv-name" role="img" aria-label="Nama dikerik"></div>',
  };
  const preview = (id, shut = closeModal, n = 0) => {
    const e = dossier.evidence.find(x => x.id === id),
      all = pagesOf(id),
      open = all.filter(reached),
      p = open[n],
      left = all.length - open.length;
    if (!p) return;
    modal(
      `<span class="eyebrow">Preview</span><h2 id="modal-h" lang="id">${esc(e.name)}</h2>
      ${open.length > 1 ? `<div class="pv-tabs" lang="id">${open.map((q, i) => `<button data-p="${i}" aria-pressed="${i === n}"${i === n ? ' data-focus' : ''}>${esc(q.tab)}</button>`).join('')}</div>` : ''}
      <article class="pv pv-${p.kind}" lang="id">${p.body.map(([t, ...a]) => (PV[t] ? PV[t](...a) : `<p class="pv-${t}">${pvText(a[0])}</p>`)).join('')}</article>
      <p class="pv-ket" lang="id">${pvText(p.ket)}</p>
      ${left ? `<p class="sub">${left} more ${left > 1 ? 'pages open' : 'page opens'} as you read on.</p>` : ''}
      <button class="btn" data-x>Close</button>`,
      true,
    );
    act('[data-x]', shut);
    act('[data-p]', b => {
      fx.paper();
      preview(id, shut, +b.dataset.p);
    });
  };

  const inspect = id => {
    const e = dossier.evidence.find(x => x.id === id),
      sealed = e.kind === 'envelope';
    modal(
      `<div class="insp"><div class="view-art" id="va"><div class="vobj" id="vo"><div class="vf"><img src="${e.img}" alt="${esc(e.name)}" draggable="false" id="vi"></div><div class="vf back" lang="id"><p>${esc(e.note)}</p></div></div>${sealed ? '<div class="env" id="env"><div class="env-b"><button class="seal" id="seal" aria-label="Break the seal" data-focus>N</button></div></div>' : ''}</div><div style="display:grid;gap:14px"><span class="eyebrow">${KIND[e.kind]}</span><h2 id="modal-h" lang="id">${sealed ? 'Amplop tersegel' : esc(e.name)}</h2><p class="note" id="nt"${sealed ? ' hidden' : ''}>Turn it over to read what is known about it. Drag to move, scroll or pinch to look closer.</p><div class="d-act" id="va-act"${sealed ? ' hidden' : ''}><button class="btn gold" data-f>Turn over</button><button class="btn" data-z="1" aria-label="Zoom in">Zoom +</button><button class="btn" data-z="-1" aria-label="Zoom out">Zoom -</button>${pagesOf(id).some(reached) ? '<button class="btn" data-pv>Preview</button>' : ''}</div><button class="btn" data-x>Close</button></div></div>`,
      true,
    );
    const shut = () => {
      closeModal();
      if (view === 'hub' && tab === 'evidence') {
        const open = !$('dim').hidden;
        pageEvidence();
        if (open) sheet(true);
      } else if (view === 'hub' && tab === 'chapters') {
        const open = !$('dim').hidden;
        chDetail();
        if (open) sheet(true);
      }
    };
    const mark = () => {
      if (!keep.seen[id]) {
        keep.seen[id] = 1;
        put('seen');
      }
    };
    let z = 1,
      x = 0,
      y = 0;
    const im = $('vi'),
      pts = new Map();
    let d0 = 0;
    const paint = () => {
      z = Math.min(4, Math.max(1, z));
      const m = (z - 1) * 200;
      x = Math.min(m, Math.max(-m, x));
      y = Math.min(m, Math.max(-m, y));
      im.style.transform = `translate(${x}px,${y}px) scale(${z})`;
    };
    act('[data-x]', shut);
    act('[data-pv]', () => {
      fx.paper();
      preview(id, shut);
    });
    act('[data-f]', b => {
      const f = $('vo').classList.toggle('flip');
      b.textContent = f ? 'Turn back' : 'Turn over';
      fx.paper();
    });
    act('[data-z]', b => {
      $('vo').classList.remove('flip');
      z += 0.6 * +b.dataset.z;
      paint();
      fx.move();
    });
    const va = $('va');
    va.onwheel = ev => {
      ev.preventDefault();
      z *= ev.deltaY < 0 ? 1.15 : 0.87;
      paint();
    };
    va.onpointerdown = ev => {
      if (ev.target.id === 'seal') return;
      pts.set(ev.pointerId, [ev.clientX, ev.clientY]);
      va.setPointerCapture(ev.pointerId);
      d0 = 0;
    };
    va.onpointermove = ev => {
      const o = pts.get(ev.pointerId);
      if (!o) return;
      if (pts.size === 1) {
        x += ev.clientX - o[0];
        y += ev.clientY - o[1];
      }
      pts.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d0) z *= d / d0;
        d0 = d;
      }
      paint();
    };
    va.onpointerup = va.onpointercancel = ev => {
      pts.delete(ev.pointerId);
      d0 = 0;
    };
    if (sealed)
      $('seal').onclick = () => {
        fx.seal();
        setTimeout(fx.paper, 250);
        $('env').classList.add('open');
        setTimeout(() => {
          if ($('env')) $('env').remove();
        }, 700);
        $('modal-h').textContent = e.name;
        $('nt').hidden = false;
        $('va-act').hidden = false;
        mark();
      };
    else mark();
  };

  let world = 'atas',
    regions = false,
    pinSel = '',
    cam = null;
  const spots = () => [...dossier.places.filter(p => p.world === world), ...(world === 'atas' && regions ? dossier.regions : [])];
  const pageMap = () => {
    const cur = current(),
      at = keep.pos[cur] || 0,
      here = [...dossier.places].filter(p => p.world === world && p.scene === sceneAt(cur, at) && reached(p))[0];
    const list = spots(),
      n = dossier.places.filter(p => p.world === world);
    if (!list.some(p => p.id === pinSel)) pinSel = '';
    const trail = n
      .filter(reached)
      .sort((a, b) => idx(a.from) - idx(b.from) || a.at - b.at)
      .slice(-4);
    const d = trail
      .map((p, i) => {
        const X = p.x * 15,
          Y = p.y * 10;
        if (!i) return `M${X} ${Y}`;
        const q = trail[i - 1],
          mx = (q.x + p.x) * 7.5 + (p.y - q.y) * 1.6,
          my = (q.y + p.y) * 5 - (p.x - q.x) * 1.6;
        return `Q${mx} ${my} ${X} ${Y}`;
      })
      .join('');
    $('hub').innerHTML =
      `<div class="mapview${world === 'atas' ? '' : ' nek'}" id="mv"><div class="world" id="wd"><img src="img/map-${world === 'atas' ? 'ardhapura' : 'nekhara'}.webp" alt="Map of ${world === 'atas' ? 'Ardhapura' : 'Nekhara'}" draggable="false"><canvas id="fog" width="750" height="500"></canvas><svg class="route" viewBox="0 0 1500 1000"><path d="${d}"/></svg>${(
        dossier.labels || []
      )
        .filter(l => l.world === world)
        .map(l => `<span class="mlabel${l.sea ? ' sea' : ''}" style="left:${l.x}%;top:${l.y}%" lang="id">${esc(l.name)}</span>`)
        .join('')}${list
        .map(p => {
          const o = reached(p);
          return `<button class="pin${p.reaper ? ' reg' : ''}${o ? '' : ' off'}${here && here.id === p.id ? ' now' : ''}" style="left:${p.x}%;top:${p.y}%" data-p="${p.id}" aria-label="${o ? esc(p.name) : 'Undiscovered place'}"><i></i><span lang="id">${o ? esc(p.name) : ''}</span></button>`;
        })
        .join('')}</div></div>
      <div class="map-head"><h1 class="h-title">${world === 'atas' ? 'Ardhapura' : 'Nekhara'}</h1><p>${n.filter(reached).length} of ${n.length} places discovered</p><div class="map-tools"><button class="btn" data-w="atas" aria-pressed="${world === 'atas'}">Ardhapura</button><button class="btn" data-w="bawah" aria-pressed="${world === 'bawah'}">Nekhara</button>${world === 'atas' ? `<button class="btn" data-r aria-pressed="${regions}">Reaper regions</button>` : ''}</div></div>
      <div class="compass" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="34"/><circle cx="50" cy="50" r="28"/><path d="M50 6l9 35 35 9-35 9-9 35-9-35-35-9 35-9z" fill="#15110f"/><path d="M50 6v44h44z" fill="currentColor"/><path d="M50 94V50H6z" fill="currentColor"/></svg></div>
      <div class="maplegend frame"><span>${dia('now')}You are here</span><span>${dia('full')}Discovered</span><span>${dia()}Undiscovered</span><span><svg width="24" height="6"><path d="M2 3h22" stroke-dasharray=".1 5" stroke-width="2.500"/></svg>Your journey</span></div>
      <div class="zoom"><button class="btn" data-zm="1.35" aria-label="Zoom in">+</button><button class="btn" data-zm=".74" aria-label="Zoom out">-</button></div><aside class="detail frame" id="md"></aside>`;
    const g = $('fog').getContext('2d');
    g.fillStyle = world === 'atas' ? 'rgba(6,9,14,.66)' : 'rgba(7,4,14,.62)';
    g.fillRect(0, 0, 750, 500);
    g.globalCompositeOperation = 'destination-out';
    for (const p of [...n, ...dossier.regions.filter(() => world === 'atas' && regions)].filter(reached)) {
      const X = p.x * 7.5,
        Y = p.y * 5,
        r = g.createRadialGradient(X, Y, 20, X, Y, 135);
      r.addColorStop(0, 'rgba(0,0,0,.96)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(X - 140, Y - 140, 280, 280);
    }
    $('hub')
      .querySelectorAll('[data-w]')
      .forEach(
        b =>
          (b.onclick = () => {
            world = b.dataset.w;
            pinSel = '';
            cam = null;
            fx.paper();
            pageMap();
          }),
      );
    const rg = $('hub').querySelector('[data-r]');
    if (rg)
      rg.onclick = () => {
        regions = !regions;
        fx.move();
        pageMap();
      };
    mapCam(here);
    mapDetail();
  };
  const mapCam = focus => {
    const mv = $('mv'),
      wd = $('wd'),
      W = () => mv.clientWidth,
      H = () => mv.clientHeight,
      lo = () => Math.max((W() - side()) / 1500, H() / 1000);
    const side = () => (wide() ? 390 : 0);
    const paint = () => {
      cam.z = Math.min(3, Math.max(lo(), cam.z));
      cam.x = Math.min(0, Math.max(W() - side() - 1500 * cam.z, cam.x));
      cam.y = Math.min(wide() ? 40 : 170, Math.max(H() - 1000 * cam.z, cam.y));
      wd.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
      wd.style.setProperty('--inv', 1 / cam.z);
      wd.classList.toggle('near', cam.z > (wide() ? 0.95 : 0.85));
    };
    const zoom = (f, px, py) => {
      const z = Math.min(3, Math.max(lo(), cam.z * f)),
        k = z / cam.z;
      cam.x = px - (px - cam.x) * k;
      cam.y = py - (py - cam.y) * k;
      cam.z = z;
      paint();
    };
    const center = p => {
      cam.x = (W() - side()) / 2 - p.x * 15 * cam.z;
      cam.y = H() / 2 - p.y * 10 * cam.z;
      paint();
    };
    if (!cam) {
      cam = { x: 0, y: 0, z: wide() ? lo() * 1.08 : lo() * 1.15 };
      const o = focus || spots().filter(reached).pop();
      center(o || { x: 50, y: 50 });
    } else paint();
    mv.center = center;
    const pts = new Map();
    let d0 = 0,
      moved = 0,
      down = null,
      tapped = null;
    mv.onpointerdown = e => {
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      d0 = 0;
      if (pts.size === 1) {
        moved = 0;
        down = e.target.closest('.pin');
      }
      mv.setPointerCapture(e.pointerId);
    };
    mv.onpointermove = e => {
      const o = pts.get(e.pointerId);
      if (!o) return;
      const dx = e.clientX - o[0],
        dy = e.clientY - o[1];
      moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 1 && moved > 6) {
        cam.x += dx;
        cam.y += dy;
        paint();
      }
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]),
          r = mv.getBoundingClientRect();
        if (d0) zoom(d / d0, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
        d0 = d;
      }
    };
    mv.onpointerup = e => {
      const one = pts.size === 1;
      pts.delete(e.pointerId);
      d0 = 0;
      tapped = one && moved <= 6 && down ? down.dataset.p : null;
    };
    mv.onpointercancel = e => {
      pts.delete(e.pointerId);
      d0 = 0;
    };
    mv.onclick = e => {
      const p = e.target.closest('.pin'),
        id = tapped || (p && e.detail === 0 ? p.dataset.p : null);
      tapped = null;
      if (id) pick(id);
    };
    mv.onwheel = e => {
      e.preventDefault();
      const r = mv.getBoundingClientRect();
      zoom(e.deltaY < 0 ? 1.13 : 0.885, e.clientX - r.left, e.clientY - r.top);
    };
    $('hub')
      .querySelectorAll('[data-zm]')
      .forEach(
        b =>
          (b.onclick = () => {
            zoom(+b.dataset.zm, (W() - side()) / 2, H() / 2);
            fx.move();
          }),
      );
    mv.paint = paint;
  };
  const pick = id => {
    const p = spots().find(x => x.id === id);
    pinSel = id;
    fx.move();
    mapDetail();
    if (reached(p)) {
      if (wide()) $('mv').center(p);
      sheet(true);
    } else toast('Undiscovered', 'Keep reading to find this place');
  };
  const mapDetail = () => {
    const el = $('md'),
      p = spots().find(x => x.id === pinSel);
    document.querySelectorAll('.pin').forEach(b => b.classList.toggle('sel', b.dataset.p === pinSel));
    if (!p || !reached(p)) {
      el.innerHTML = panel(
        world === 'atas' ? 'pesisir' : 'nekhara',
        'Map',
        `<h2>${p ? 'Undiscovered' : 'Choose a place'}</h2><p>${p ? 'The story has not taken you here yet.' : 'Drag to move, zoom with the wheel or two fingers, and pick a diamond to see what is there.'}</p>`,
      );
      wirePanel(el);
      return;
    }
    const ev = dossier.evidence.filter(e => has(e) && p.scene && sceneAt(e.from, e.at) === p.scene);
    el.innerHTML = panel(
      p.scene || 'nekhara',
      p.reaper ? `Reaper - ${esc(p.reaper)}` : world === 'atas' ? 'Ardhapura' : 'Nekhara',
      `<h2 lang="id">${esc(p.name)}</h2><p class="sub">First seen in ${esc(byId(p.from).label)}</p><p lang="id">${esc(p.note)}</p>${
        ev.length
          ? `<p class="eyebrow">Found around here</p><div class="slots mini">${ev
              .slice(0, 8)
              .map(e => slot(e))
              .join('')}</div>`
          : ''
      }<button class="btn gold" data-go>Read this scene</button>`,
    );
    wirePanel(el);
    el.querySelector('[data-go]').onclick = () => {
      fx.ok();
      openChapter(p.from, p.at);
    };
    el.querySelectorAll('[data-e]').forEach(b => (b.onclick = () => inspect(b.dataset.e)));
  };

  const ROWS = [
    ['Reading'],
    [
      'mode',
      'Reading mode',
      [
        ['story', 'Story'],
        ['book', 'Book'],
        ['scroll', 'Scroll'],
      ],
      'Story shows the novel scene by scene, with text typed out as you go. Book turns real pages. Scroll is one long page.',
    ],
    [
      'size',
      'Text size',
      [
        ['s', 'Small'],
        ['m', 'Medium'],
        ['l', 'Large'],
        ['xl', 'Largest'],
      ],
      'Changes the size of the story text in every mode.',
    ],
    [
      'paper',
      'Page colour',
      [
        ['dark', 'Dark'],
        ['sepia', 'Sepia'],
        ['light', 'Light'],
      ],
      'The paper used in Book and Scroll.',
    ],
    [
      'speed',
      'Typing speed',
      [
        ['slow', 'Slow'],
        ['mid', 'Normal'],
        ['fast', 'Fast'],
        ['off', 'Instant'],
      ],
      'How quickly text appears in Story mode.',
    ],
    [
      'auto',
      'Auto pace',
      [
        ['slow', 'Slow'],
        ['mid', 'Normal'],
        ['fast', 'Fast'],
      ],
      'How long Auto waits before moving on.',
    ],
    ['Sound'],
    ['music', 'Music', 'tog', 'Sound of the Night. Its tone shifts with the place you are in.'],
    ['volume', 'Music volume', 'sld', 'Volume of the music only.'],
    ['ambient', 'Ambient volume', 'sld', 'Rain, wind, sea, candles and empty halls. Set it to 0 for silence.'],
    ['sfx', 'Sound effects', 'tog', 'Typewriter keys, turning pages, seals and found items.'],
    ['Display'],
    ['motion', 'Motion', 'tog', 'Embers, rain, drifting scenes and page turns. Turn it off if movement bothers you.'],
  ];
  let setSel = 'mode';
  const pageSettings = () => {
    $('hub').innerHTML =
      `<div class="hub-head"><h1 class="h-title">Settings</h1></div><div class="cols2"><div class="list">${ROWS.map(r => {
        if (r.length === 1) return `<p class="sec">${r[0]}</p>`;
        const [k, n, t] = r;
        const c = Array.isArray(t)
          ? `<div class="step"><button data-s="-1" aria-label="Previous ${n}">${I.left}</button><div aria-live="polite"><b>${t.find(o => o[0] === set[k])[1]}</b><div class="pips">${t.map(o => `<i class="${o[0] === set[k] ? 'on' : ''}"></i>`).join('')}</div></div><button data-s="1" aria-label="Next ${n}">${I.right}</button></div>`
          : t === 'tog'
            ? `<div class="tog" role="group" aria-label="${n}"><button data-v="off" aria-pressed="${set[k] === 'off'}">Off</button><button data-v="on" aria-pressed="${set[k] === 'on'}">On</button></div>`
            : `<div class="sld"><input type="range" min="0" max="100" step="5" value="${set[k]}" style="--v:${set[k]}%" aria-label="${n}"><output>${set[k]}</output></div>`;
        return `<div class="srow${k === setSel ? ' sel' : ''}" data-k="${k}"><span>${dia()}${n}</span>${c}</div>`;
      }).join(
        '',
      )}<p class="sec">Progress</p><div class="d-act" style="padding:12px 0"><button class="btn" id="wipe">Reset all progress</button></div></div><aside class="detail frame" id="sd"></aside></div>`;
    const focus = k => {
      setSel = k;
      $('hub')
        .querySelectorAll('.srow')
        .forEach(r => r.classList.toggle('sel', r.dataset.k === k));
      setDetail();
    };
    $('hub')
      .querySelectorAll('.srow')
      .forEach(r => {
        const k = r.dataset.k,
          t = ROWS.find(x => x[0] === k)[2];
        r.onpointerenter = e => {
          if (e.pointerType === 'mouse' && setSel !== k) focus(k);
        };
        r.onclick = () => focus(k);
        const change = v => {
          set[k] = v;
          applySet();
          if (k === 'motion') runFx();
          syncMusic();
          fx.move();
        };
        const redo = sel => {
          const y = $('hub').querySelector('.list').scrollTop,
            y2 = $('hub').scrollTop;
          setSel = k;
          pageSettings();
          $('hub').querySelector('.list').scrollTop = y;
          $('hub').scrollTop = y2;
          $('hub').querySelector(`[data-k="${k}"] ${sel}`).focus({ preventScroll: true });
        };
        r.querySelectorAll('[data-s]').forEach(
          b =>
            (b.onclick = e => {
              e.stopPropagation();
              const i = t.findIndex(o => o[0] === set[k]);
              change(t[(i + +b.dataset.s + t.length) % t.length][0]);
              redo(`[data-s="${b.dataset.s}"]`);
            }),
        );
        r.querySelectorAll('[data-v]').forEach(
          b =>
            (b.onclick = e => {
              e.stopPropagation();
              change(b.dataset.v);
              redo(`[data-v="${b.dataset.v}"]`);
            }),
        );
        const s = r.querySelector('input');
        if (s)
          s.oninput = () => {
            set[k] = +s.value;
            s.style.setProperty('--v', s.value + '%');
            r.querySelector('output').textContent = s.value;
            applySet();
            mood();
          };
      });
    $('wipe').onclick = () =>
      confirmBox(
        'Reset everything?',
        'Your reading progress, bookmark and evidence on this device will be erased. This cannot be undone.',
        'Reset',
        () => {
          for (const k of [...Object.keys(FRESH), 'set'])
            try {
              localStorage.removeItem(KEY + k);
            } catch {}
          readState();
          save('mig', 1);
          chSel = evSel = pinSel = '';
          cam = null;
          openTitle();
          toast('Progress reset', 'The story begins again');
        },
      );
    setDetail();
  };
  const setDetail = () => {
    const r = ROWS.find(x => x[0] === setSel),
      t = r[2],
      art = {
        mode: 'nekhara',
        size: 'aula',
        paper: 'potret',
        speed: 'kampus',
        auto: 'kaca',
        music: 'hotel',
        volume: 'hotel',
        ambient: 'pinus',
        sfx: 'delima',
        motion: 'pesisir',
      };
    $('sd').innerHTML = panel(
      art[setSel],
      ROWS.slice(0, ROWS.indexOf(r))
        .filter(x => x.length === 1)
        .pop()[0],
      `<h2>${r[1]}</h2><p>${r[3]}</p><dl class="stats"><div><dt>Current</dt><dd>${Array.isArray(t) ? t.find(o => o[0] === set[setSel])[1] : t === 'tog' ? (set[setSel] === 'on' ? 'On' : 'Off') : set[setSel]}</dd></div><div><dt>Default</dt><dd>${Array.isArray(t) ? t.find(o => o[0] === base[setSel])[1] : t === 'tog' ? (base[setSel] === 'on' ? 'On' : 'Off') : base[setSel]}</dd></div></dl>`,
    );
    wirePanel($('sd'));
  };
  let cast = null,
    castSel = '',
    castForm = '',
    castView = 'list';
  const castAll = () => (cast ? (cast.featured || []).concat(cast.others || []) : []);
  const castFind = id => castAll().find(c => c.id === id);
  const mono = n => esc((n.replace(/[^A-Za-z]/g, '')[0] || '?').toUpperCase());
  // People shown on the page: one card per person, with their other forms behind buttons
  const castPeople = () => {
    const all = castAll().filter(c => begun(c.from));
    return all
      .filter(c => !c.of || !begun(castFind(c.of) ? castFind(c.of).from : ''))
      .map(c => ({ c, forms: [c].concat(all.filter(f => f.of === c.id)) }));
  };
  // Same head size and the same crown line for every portrait; objects (a throne, a mirror) are framed whole.
  // lx: optional centre line used only in the small framed pictures, where the crop is tighter.
  const castFig = (c, head, crown, objS, objTop, list) => {
    const obj = c.obj || !c.hd,
      sc = (obj ? objS : head / c.hd) * (c.z || 1),
      top = obj ? objTop : crown - c.c * sc;
    return `--s:${sc.toFixed(3)};--top:${top.toFixed(3)};--hx:${((list ? c.lx ?? c.hx ?? 0.5 : c.hx ?? 0.5) * 100).toFixed(1)}%`;
  };
  const castThumb = ({ c, forms }) =>
    `<button class="ct${c.img ? '' : ' noart'}" data-c="${c.id}" aria-label="${esc(c.name)}"><span class="ct-art" aria-hidden="true">${
      c.img ? `<img src="${c.lit || c.img}" alt="" draggable="false" style="${castFig(c, 0.4, 0.1, 0.96, 0.02, true)}">` : `<i>${mono(c.name)}</i>`
    }</span><span class="ct-nm" lang="id">${esc(c.name)}</span></button>`;
  // The list: one card per main character, opening the stage
  const castCard = ({ c }) =>
    `<button class="cl-card" data-c="${c.id}"><span class="ct-art" aria-hidden="true"><img src="${c.lit || c.img}" alt="" draggable="false" style="${castFig(c, 0.3, 0.12, 0.9, 0.05, true)}"></span><span class="cl-k" lang="id">${esc(c.kicker || '')}</span><span class="cl-nm" lang="id">${esc(c.name)}</span></button>`;
  // The minor people: read in place, no stage
  const castDocket = ({ c }) => {
    const meta = c.meta ? c.meta.split(' · ') : [],
      body = (Array.isArray(c.body) ? c.body : [c.body]).map(t => `<p>${esc(t)}</p>`).join('');
    return `<details class="cl-dk" lang="id"><summary><i aria-hidden="true">${mono(c.name)}</i><span><b>${esc(c.name)}</b><small>${esc(c.kicker || '')}</small></span></summary>${
      meta.length ? `<ul class="cs-meta">${meta.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''
    }<div class="cs-body">${body}</div></details>`;
  };
  const pageCast = () => {
    const ppl = castPeople(),
      big = ppl.filter(p => p.c.img),
      small = ppl.filter(p => !p.c.img),
      all = castAll(),
      n = all.filter(c => begun(c.from)).length;
    if (!big.some(p => p.c.id === castSel)) {
      castSel = '';
      castForm = '';
      castView = 'list';
    }
    const head = `<div class="hub-head"><h1 class="h-title">Characters</h1><p>${n} of ${all.length} revealed</p></div>`;
    if (castView === 'stage' && castSel) {
      $('hub').innerHTML = `${head}<button class="cl-back" data-list><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>All characters</button><div class="cast-wrap"><section class="cs" id="cs" aria-live="polite"></section><div class="ct-rail main" role="list">${big.map(castThumb).join('')}</div></div>`;
      $('hub').querySelector('[data-list]').onclick = () => {
        castView = 'list';
        fx.move();
        pageCast();
        $('hub').scrollTop = 0;
      };
      $('hub')
        .querySelectorAll('.ct[data-c]')
        .forEach(b => {
          b.onclick = () => {
            castSel = b.dataset.c;
            castForm = '';
            fx.move();
            castStage(true);
          };
        });
      castStage(false);
      const t = $('hub').querySelector(`.ct[data-c="${castSel}"]`);
      if (t) t.parentNode.scrollLeft = t.offsetLeft - t.parentNode.clientWidth / 2 + t.offsetWidth / 2;
      return;
    }
    $('hub').innerHTML = `${head}${
      ppl.length
        ? `<div class="cl-grid" role="list">${big.map(castCard).join('')}</div>${
            small.length ? `<p class="sec">Also on the docket</p><div class="cl-docket">${small.map(castDocket).join('')}</div>` : ''
          }`
        : '<p class="empty">People appear here as you read the chapters they step into.</p>'
    }`;
    $('hub')
      .querySelectorAll('.cl-card[data-c]')
      .forEach(b => {
        b.onclick = () => {
          castSel = b.dataset.c;
          castForm = '';
          castView = 'stage';
          fx.move();
          pageCast();
          $('hub').scrollTop = 0;
        };
      });
  };
  // Sigils drawn behind a portrait. nephtys: a circle cut by one line, seven dots around it (Bab 17).
  // Sigils drawn behind each portrait (viewBox -100..100). Only Nephtys's is described in the story (Bab 17).
  // Sigils drawn behind each portrait (viewBox -100..100). Only Nephtys's is described in the story (Bab 17).
  // Sigils drawn behind each portrait (viewBox -100..100). Only Nephtys's is described in the story (Bab 17).
  // Sigils drawn behind each portrait (viewBox -100..100). Only Nephtys's is described in the story (Bab 17).
  // Sigils drawn behind each portrait (viewBox -100..100). Only Nephtys's is described in the story (Bab 17).
  const SIGIL = {
    nephtys: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"56.5\" stroke-width=\".4\" opacity=\".7\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path d=\"M50 -84 L-50 84\" stroke-width=\"1\"/><g class=\"sg-dots\"><g fill=\"url(#sgg)\" stroke=\"none\"><circle cx=\"0\" cy=\"-80\" r=\"2.6\"/><circle cx=\"62.5\" cy=\"-49.9\" r=\"2.6\"/><circle cx=\"78\" cy=\"17.8\" r=\"2.6\"/><circle cx=\"34.7\" cy=\"72.1\" r=\"2.6\"/><circle cx=\"-34.7\" cy=\"72.1\" r=\"2.6\"/><circle cx=\"-78\" cy=\"17.8\" r=\"2.6\"/><circle cx=\"-62.5\" cy=\"-49.9\" r=\"2.6\"/></g></g>",
    scales: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path d=\"M-80 -64 H80 M0 -64 V-86\" stroke-width=\"1\"/><circle cy=\"-89\" r=\"3\"/><path d=\"M-80 -64 L-94 -22 M-80 -64 L-66 -22 M-98 -22 Q-80 -8 -62 -22\" stroke-width=\".8\"/><path d=\"M80 -64 L66 -22 M80 -64 L94 -22 M62 -22 Q80 -8 98 -22\" stroke-width=\".8\"/>",
    scythe: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path d=\"M-40 -92 H40 M-40 92 H40 M-32 -92 Q-32 -30 0 0 Q32 -30 32 -92 M-32 92 Q-32 30 0 0 Q32 30 32 92\" stroke-width=\"1\"/><path d=\"M-14 92 Q0 70 14 92\" stroke-width=\".7\"/><g fill=\"url(#sgg)\" stroke=\"none\"><circle cx=\"-71\" cy=\"-41\" r=\"2.4\"/><circle cx=\"71\" cy=\"-41\" r=\"2.4\"/><circle cx=\"71\" cy=\"41\" r=\"2.4\"/><circle cx=\"-71\" cy=\"41\" r=\"2.4\"/></g>",
    rain: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path d=\"M-72 -80 l-4 9\" stroke-width=\".7\"/><path d=\"M-81 -67 l-4 9\" stroke-width=\".7\"/><path d=\"M-90 -54 l-4 9\" stroke-width=\".7\"/><path d=\"M-72 -41 l-4 9\" stroke-width=\".7\"/><path d=\"M-81 -28 l-4 9\" stroke-width=\".7\"/><path d=\"M-90 -15 l-4 9\" stroke-width=\".7\"/><path d=\"M-72 -2 l-4 9\" stroke-width=\".7\"/><path d=\"M-81 11 l-4 9\" stroke-width=\".7\"/><path d=\"M-90 24 l-4 9\" stroke-width=\".7\"/><path d=\"M-72 37 l-4 9\" stroke-width=\".7\"/><path d=\"M72 -80 l-4 9\" stroke-width=\".7\"/><path d=\"M81 -67 l-4 9\" stroke-width=\".7\"/><path d=\"M90 -54 l-4 9\" stroke-width=\".7\"/><path d=\"M72 -41 l-4 9\" stroke-width=\".7\"/><path d=\"M81 -28 l-4 9\" stroke-width=\".7\"/><path d=\"M90 -15 l-4 9\" stroke-width=\".7\"/><path d=\"M72 -2 l-4 9\" stroke-width=\".7\"/><path d=\"M81 11 l-4 9\" stroke-width=\".7\"/><path d=\"M90 24 l-4 9\" stroke-width=\".7\"/><path d=\"M72 37 l-4 9\" stroke-width=\".7\"/><path d=\"M-98 82 H-80 V70 H-68 V58 H-58 M98 82 H80 V70 H68 V58 H58\" stroke-width=\".9\"/>",
    dusk: "<circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path d=\"M-98 18 H98 M-50 18 A50 50 0 0 1 50 18\" stroke-width=\"1\"/><path d=\"M-58 0 L-80 0\" stroke-width=\"0.8\"/><path d=\"M-54.5 -19.8 L-65.8 -23.9\" stroke-width=\"0.8\"/><path d=\"M-44.4 -37.3 L-61.3 -51.4\" stroke-width=\"0.8\"/><path d=\"M-29 -50.2 L-35 -60.6\" stroke-width=\"0.8\"/><path d=\"M-10.1 -57.1 L-13.9 -78.8\" stroke-width=\"0.8\"/><path d=\"M10.1 -57.1 L12.2 -68.9\" stroke-width=\"0.8\"/><path d=\"M29 -50.2 L40 -69.3\" stroke-width=\"0.8\"/><path d=\"M44.4 -37.3 L53.6 -45\" stroke-width=\"0.8\"/><path d=\"M54.5 -19.8 L75.2 -27.4\" stroke-width=\"0.8\"/><path d=\"M58 -0 L70 -0\" stroke-width=\"0.8\"/>",
    dawn: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path d=\"M74 0 L92 0\" stroke-width=\"0.7\"/><path d=\"M71.5 19.2 L79.2 21.2\" stroke-width=\"0.7\"/><path d=\"M64.1 37 L79.7 46\" stroke-width=\"0.7\"/><path d=\"M52.3 52.3 L58 58\" stroke-width=\"0.7\"/><path d=\"M37 64.1 L46 79.7\" stroke-width=\"0.7\"/><path d=\"M19.2 71.5 L21.2 79.2\" stroke-width=\"0.7\"/><path d=\"M0 74 L0 92\" stroke-width=\"0.7\"/><path d=\"M-19.2 71.5 L-21.2 79.2\" stroke-width=\"0.7\"/><path d=\"M-37 64.1 L-46 79.7\" stroke-width=\"0.7\"/><path d=\"M-52.3 52.3 L-58 58\" stroke-width=\"0.7\"/><path d=\"M-64.1 37 L-79.7 46\" stroke-width=\"0.7\"/><path d=\"M-71.5 19.2 L-79.2 21.2\" stroke-width=\"0.7\"/><path d=\"M-74 0 L-92 0\" stroke-width=\"0.7\"/><path d=\"M-71.5 -19.2 L-79.2 -21.2\" stroke-width=\"0.7\"/><path d=\"M-64.1 -37 L-79.7 -46\" stroke-width=\"0.7\"/><path d=\"M-52.3 -52.3 L-58 -58\" stroke-width=\"0.7\"/><path d=\"M-37 -64.1 L-46 -79.7\" stroke-width=\"0.7\"/><path d=\"M-19.2 -71.5 L-21.2 -79.2\" stroke-width=\"0.7\"/><path d=\"M-0 -74 L-0 -92\" stroke-width=\"0.7\"/><path d=\"M19.2 -71.5 L21.2 -79.2\" stroke-width=\"0.7\"/><path d=\"M37 -64.1 L46 -79.7\" stroke-width=\"0.7\"/><path d=\"M52.3 -52.3 L58 -58\" stroke-width=\"0.7\"/><path d=\"M64.1 -37 L79.7 -46\" stroke-width=\"0.7\"/><path d=\"M71.5 -19.2 L79.2 -21.2\" stroke-width=\"0.7\"/>",
    crown: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path d=\"M-46 -60 L-46 -86 L-23 -68 L0 -96 L23 -68 L46 -86 L46 -60\" stroke-width=\"1\"/><g fill=\"url(#sgg)\" stroke=\"none\"><circle cx=\"-46\" cy=\"-89\" r=\"3\"/><circle cx=\"0\" cy=\"-99\" r=\"3\"/><circle cx=\"46\" cy=\"-89\" r=\"3\"/></g>",
    scroll: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path d=\"M-86 -74 V74\" stroke-width=\"1.1\"/><circle cx=\"-86\" cy=\"-78\" r=\"4\"/><circle cx=\"-86\" cy=\"78\" r=\"4\"/><path d=\"M86 -74 V74\" stroke-width=\"1.1\"/><circle cx=\"86\" cy=\"-78\" r=\"4\"/><circle cx=\"86\" cy=\"78\" r=\"4\"/><path d=\"M-80 -56 H-66\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M66 -56 H80\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M-80 -42 H-66\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M66 -42 H80\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M-80 -28 H-66\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M66 -28 H80\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M-80 -14 H-66\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M66 -14 H80\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M-80 0 H-66\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M66 0 H80\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M-80 14 H-66\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M66 14 H80\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M-80 28 H-66\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M66 28 H80\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M-80 42 H-66\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M66 42 H80\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M-80 56 H-66\" stroke-width=\".5\" opacity=\".8\"/><path d=\"M66 56 H80\" stroke-width=\".5\" opacity=\".8\"/>",
    glyph: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path transform=\"translate(0 -82) rotate(0)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(41 -71) rotate(30)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(71 -41) rotate(60)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(82 0) rotate(90)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(71 41) rotate(120)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(41 71) rotate(150)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(0 82) rotate(180)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(-41 71) rotate(210)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(-71 41) rotate(240)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(-82 0) rotate(270)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(-71 -41) rotate(300)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path transform=\"translate(-41 -71) rotate(330)\" d=\"M-3 -5 L3 5 M3 -5 L0 0 M-4 2 H1\" stroke-width=\".8\"/><path d=\"M62 -66 l3 -9 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 z\" fill=\"url(#sgg)\" stroke=\"none\"/>",
    arch: "<circle r=\"62\" stroke-width=\".5\" opacity=\".7\"/><path d=\"M-91 84 V-10 Q-91 -68 0 -84 Q91 -68 91 -10 V84 M-82 84 V-6 Q-82 -59 0 -73 Q82 -59 82 -6 V84 M-95 84 H-78 M78 84 H95\" stroke-width=\"1\"/><g fill=\"url(#sgg)\" stroke=\"none\"><circle cx=\"-91\" cy=\"-10\" r=\"3\"/><circle cx=\"91\" cy=\"-10\" r=\"3\"/><circle cy=\"-90\" r=\"3\"/></g>",
    mirror: "<ellipse rx=\"62\" ry=\"84\" pathLength=\"9\" stroke-dasharray=\".88 .12\" stroke-width=\"1.1\"/><path d=\"M0 -74 A52 74 0 0 0 0 74\" stroke-width=\".5\"/><path d=\"M0 -74 A52 74 0 0 1 0 74\" stroke-width=\".5\" stroke-dasharray=\"1 4\" opacity=\".6\"/>",
    locket: "<circle r=\"58\" stroke-width=\"1.1\"/><circle r=\"51\" stroke-width=\".4\"/><circle cy=\"-66\" r=\"6\" stroke-width=\".9\"/><path d=\"M-5 -71 Q-42 -94 -96 -98 M5 -71 Q42 -94 96 -98\" stroke-width=\".9\" stroke-dasharray=\"1.6 1.6\"/><g fill=\"url(#sgg)\" stroke=\"none\"><circle cx=\"54.5\" cy=\"0\" r=\"1.8\"/><circle cx=\"0\" cy=\"54.5\" r=\"1.8\"/><circle cx=\"-54.5\" cy=\"0\" r=\"1.8\"/><circle cx=\"-0\" cy=\"-54.5\" r=\"1.8\"/></g>",
    banyan: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><path d=\"M-46 -76 Q-24 -100 0 -86 Q24 -100 46 -76 M-62 -58 Q-80 -70 -76 -88 M62 -58 Q80 -70 76 -88\" stroke-width=\"1\"/><path d=\"M-20 56 Q-44 74 -90 78 M-10 60 Q-30 86 -72 97 M20 56 Q44 74 90 78 M10 60 Q30 86 72 97\" stroke-width=\".9\"/><path d=\"M-78 -54 V-6 M-88 -38 V20 M78 -54 V-6 M88 -38 V20\" stroke-width=\".45\" opacity=\".85\"/>",
    pearls: "<g fill=\"url(#sgg)\" stroke=\"none\"><circle cx=\"-65.3\" cy=\"30.4\" r=\"2.1\"/><circle cx=\"-70.2\" cy=\"16.2\" r=\"2.1\"/><circle cx=\"-72\" cy=\"1.3\" r=\"2.1\"/><circle cx=\"-70.7\" cy=\"-13.7\" r=\"2.1\"/><circle cx=\"-66.3\" cy=\"-28.1\" r=\"2.1\"/><circle cx=\"-59\" cy=\"-41.3\" r=\"2.1\"/><circle cx=\"-49.1\" cy=\"-52.7\" r=\"2.1\"/><circle cx=\"-37.1\" cy=\"-61.7\" r=\"2.1\"/><circle cx=\"-23.4\" cy=\"-68.1\" r=\"2.1\"/><circle cx=\"-8.8\" cy=\"-71.5\" r=\"2.1\"/><circle cx=\"6.3\" cy=\"-71.7\" r=\"2.1\"/><circle cx=\"21.1\" cy=\"-68.9\" r=\"2.1\"/><circle cx=\"34.9\" cy=\"-63\" r=\"2.1\"/><circle cx=\"47.2\" cy=\"-54.3\" r=\"2.1\"/><circle cx=\"57.5\" cy=\"-43.3\" r=\"2.1\"/><circle cx=\"65.3\" cy=\"-30.4\" r=\"2.1\"/><circle cx=\"70.2\" cy=\"-16.2\" r=\"2.1\"/><circle cx=\"72\" cy=\"-1.3\" r=\"2.1\"/><circle cx=\"70.7\" cy=\"13.7\" r=\"2.1\"/><circle cx=\"66.3\" cy=\"28.1\" r=\"2.1\"/></g><g fill=\"url(#sgg)\" stroke=\"none\"><circle cx=\"-76.1\" cy=\"35.5\" r=\"2.6\"/><circle cx=\"-81.1\" cy=\"21.7\" r=\"2.6\"/><circle cx=\"-83.7\" cy=\"7.3\" r=\"2.6\"/><circle cx=\"-83.7\" cy=\"-7.3\" r=\"2.6\"/><circle cx=\"-81.1\" cy=\"-21.7\" r=\"2.6\"/><circle cx=\"-76.1\" cy=\"-35.5\" r=\"2.6\"/><circle cx=\"-68.8\" cy=\"-48.2\" r=\"2.6\"/><circle cx=\"-59.4\" cy=\"-59.4\" r=\"2.6\"/><circle cx=\"-48.2\" cy=\"-68.8\" r=\"2.6\"/><circle cx=\"-35.5\" cy=\"-76.1\" r=\"2.6\"/><circle cx=\"-21.7\" cy=\"-81.1\" r=\"2.6\"/><circle cx=\"-7.3\" cy=\"-83.7\" r=\"2.6\"/><circle cx=\"7.3\" cy=\"-83.7\" r=\"2.6\"/><circle cx=\"21.7\" cy=\"-81.1\" r=\"2.6\"/><circle cx=\"35.5\" cy=\"-76.1\" r=\"2.6\"/><circle cx=\"48.2\" cy=\"-68.8\" r=\"2.6\"/><circle cx=\"59.4\" cy=\"-59.4\" r=\"2.6\"/><circle cx=\"68.8\" cy=\"-48.2\" r=\"2.6\"/><circle cx=\"76.1\" cy=\"-35.5\" r=\"2.6\"/><circle cx=\"81.1\" cy=\"-21.7\" r=\"2.6\"/><circle cx=\"83.7\" cy=\"-7.3\" r=\"2.6\"/><circle cx=\"83.7\" cy=\"7.3\" r=\"2.6\"/><circle cx=\"81.1\" cy=\"21.7\" r=\"2.6\"/><circle cx=\"76.1\" cy=\"35.5\" r=\"2.6\"/></g><circle cy=\"-96\" r=\"4.5\" stroke-width=\".9\"/>",
    syringe: "<circle r=\"62\" stroke-width=\".9\"/><circle r=\"70\" stroke-width=\".35\" stroke-dasharray=\".6 2.6\" opacity=\".8\"/><g transform=\"rotate(32)\"><rect x=\"-7\" y=\"-92\" width=\"14\" height=\"96\" stroke-width=\"1\"/><path d=\"M-12 -92 H12 M0 -92 V-104 M-8 -104 H8 M0 4 V96\" stroke-width=\"1\"/><path d=\"M-7 -82 H-2\" stroke-width=\".5\"/><path d=\"M-7 -72 H-2\" stroke-width=\".5\"/><path d=\"M-7 -62 H-2\" stroke-width=\".5\"/><path d=\"M-7 -52 H-2\" stroke-width=\".5\"/><path d=\"M-7 -42 H-2\" stroke-width=\".5\"/><path d=\"M-7 -32 H-2\" stroke-width=\".5\"/><path d=\"M-7 -22 H-2\" stroke-width=\".5\"/><path d=\"M-7 -12 H-2\" stroke-width=\".5\"/><path d=\"M-7 -2 H-2\" stroke-width=\".5\"/></g>",
  };
  const sigilHTML = key =>
    SIGIL[key]
      ? `<svg class="cs-sym" viewBox="-100 -100 200 200" aria-hidden="true"><defs><linearGradient id="sgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dfae"/><stop offset=".55" stop-color="#c9a466"/><stop offset="1" stop-color="#8a6a3c"/></linearGradient><filter id="sgf" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g fill="none" stroke="url(#sgg)" filter="url(#sgf)">${SIGIL[key]}</g></svg>`
      : '';
  const castStage = scroll => {
    const el = $('cs');
    if (!el) return;
    const ppl = castPeople().filter(p => p.c.img),
      k = ppl.findIndex(p => p.c.id === castSel),
      pp = ppl[k];
    if (!pp) return;
    const f = pp.forms.find(x => x.id === castForm) || pp.forms[0];
    castForm = f.id;
    document.querySelectorAll('.ct').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === castSel));
    const meta = f.meta ? f.meta.split(' · ') : [],
      body = (Array.isArray(f.body) ? f.body : [f.body]).map(t => `<p>${esc(t)}</p>`).join(''),
      ch = byId(f.from);
    const NAV =
      ppl.length > 1
        ? `<button class="cs-nav cs-prev" data-d="-1" aria-label="Previous character"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button><button class="cs-nav cs-next" data-d="1" aria-label="Next character"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>`
        : '';
    el.innerHTML = `<div class="cs-art${f.img ? '' : ' noart'}${f.sym ? ' has-sym' : ''}">${f.sym ? sigilHTML(f.sym) : ''}${
      f.img
        ? `<div class="cs-fig"><img src="${f.lit || f.img}" alt="${esc(f.name)}" style="${castFig(f, 0.18, 0.08, 0.88, 0.06)}" draggable="false"></div>`
        : `<i class="cs-mono" aria-hidden="true">${mono(f.name)}</i>`
    }${NAV}</div><div class="cs-text" lang="id"><span class="eyebrow">${esc(f.kicker || '')}</span><h2 class="cs-name">${esc(f.name)}</h2>${
      pp.forms.length > 1
        ? `<div class="cs-forms" role="group" aria-label="Wujud">${pp.forms
            .map(
              x =>
                `<button class="cs-form" data-f="${x.id}" aria-pressed="${x.id === f.id}"><b>${esc(x.tag || x.name)}</b>${
                  x.sub ? `<small>${esc(x.sub)}</small>` : ''
                }</button>`,
            )
            .join('')}</div>`
        : ''
    }${meta.length ? `<ul class="cs-meta">${meta.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}<div class="cs-body">${body}</div>${
      ch ? `<p class="cs-first" lang="en">First seen in <button data-go>${esc(ch.label)}${ch.title ? `, <span lang="id">${esc(ch.title)}</span>` : ''}</button></p>` : ''
    }</div>`;
    el.querySelectorAll('[data-f]').forEach(b => {
      b.onclick = () => {
        castForm = b.dataset.f;
        fx.move();
        castStage(false);
      };
    });
    el.querySelectorAll('[data-d]').forEach(b => {
      b.onclick = () => {
        const q = ppl[(k + +b.dataset.d + ppl.length) % ppl.length];
        castSel = q.c.id;
        castForm = '';
        fx.move();
        castStage(false);
        const t = document.querySelector(`.ct[data-c="${castSel}"]`);
        if (t) t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: set.motion === 'on' ? 'smooth' : 'auto' });
      };
    });
    const go = el.querySelector('[data-go]');
    if (go) go.onclick = () => openChapter(f.from, keep.pos[f.from] || 0);
    if (set.motion === 'on') {
      el.classList.remove('in');
      void el.offsetWidth;
      el.classList.add('in');
    }
    if (scroll && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: set.motion === 'on' ? 'smooth' : 'auto' });
  };
  const PAGES = { chapters: pageChapters, cast: pageCast, map: pageMap, evidence: pageEvidence, settings: pageSettings };

  // Notes and phone messages are marked directly in data/bab-*.json:
  //   ["note", body, "hand" | "type" | "print", lead]
  //   ["msg", body, who, "me" | "", lead, app]
  // A line written as **Name:** *text* is still read as a message for new chapters.
  const decorate = c => {
    if (c.deco) return c;
    c.deco = 1;
    c.items = c.items.map(it => {
      if (it[0] !== 'p') return it;
      const m = String(it[1])
        .trim()
        .match(/^\*\*([^*:]{1,40}):\*\*\s*\*([\s\S]+)\*$/);
      return m ? ['msg', m[2].trim(), m[1].trim(), /isabelle/i.test(m[1]) ? 'me' : '', '', m[1].trim()] : it;
    });
    return c;
  };
  const leadHTML = l => (l ? `<p class="lead">${inline(l)}</p>` : '');
  const lines = body =>
    String(body)
      .split('\n')
      .map(l => `<p>${inline(l)}</p>`)
      .join('');
  const noteHTML = (bodies, kind, ids = []) =>
    `<div class="pnote ${kind === 'type' || kind === 'print' ? kind : 'hand'}">${
      kind === 'print' ? '' : '<i class="tape t1" aria-hidden="true"></i><i class="tape t2" aria-hidden="true"></i>'
    }${[]
      .concat(bodies)
      .map((x, k) => `<div class="pn-l${ids[k] === 'old' ? ' old' : ''}"${ids[k] && ids[k] !== 'old' ? ` data-i="${ids[k]}"` : ''}>${lines(x)}</div>`)
      .join('')}</div>`;
  const PHAPP = { Catatan: 'notes', 'Kolom komentar': 'feed' };
  const phoneHTML = (msgs, app, old = 0) => {
    const mode = PHAPP[app] || 'chat',
      ini = esc((String(app || '?').replace(/[^A-Za-z]/g, '')[0] || '?').toUpperCase());
    return `<div class="phone ph-${mode}" role="group" aria-label="${esc(app || 'Pesan')}"><div class="ph-top"><i class="ph-pill" aria-hidden="true"></i>${
      mode === 'chat' ? `<span class="ph-av" aria-hidden="true">${ini}</span>` : ''
    }<b>${esc(app || 'Pesan')}</b></div><div class="ph-body">${msgs
      .map((m, k) => {
        const cls = (k < old ? ' old' : '') + (m.me ? ' me' : ''),
          di = m.i !== undefined && k ? ` data-i="${m.i}"` : '';
        if (mode === 'notes') return `<div class="ph-line${cls}"${di}>${lines(m.x)}</div>`;
        if (mode === 'feed')
          return `<div class="ph-cmt${cls}"${di}><span class="ph-av" aria-hidden="true"></span><div><b>Anonim</b>${lines(m.x)}</div></div>`;
        return `<div class="chat${cls}"${di}><div class="bub">${m.who ? `<b>${esc(m.who)}</b>` : ''}<span>${inline(m.x)}</span></div></div>`;
      })
      .join('')}</div></div>`;
  };

  const getChapter = id =>
    cache[id] ||
    (cache[id] = fetch('data/' + id + '.json?v=' + VER)
      .then(r => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(decorate)
      .catch(e => {
        delete cache[id];
        throw e;
      }));

  const reach = i => {
    const id = chapter.id,
      was = keep.reach[id] ?? -1;
    if (i <= was) return;
    const news = dossier.places.filter(p => p.from === id && !done(id) && p.at > was && p.at <= i);
    keep.reach[id] = i;
    put('reach');
    news.forEach(p => toast('Location discovered', esc(p.name), bgOf(p.scene)));
  };
  const collect = (e, quiet) => {
    if (has(e)) return false;
    keep.got[e.id] = 1;
    put('got');
    if (!quiet) {
      fx.find();
      toast(
        'Evidence found',
        e.kind === 'envelope' ? 'Amplop tersegel' : esc(e.name),
        e.kind === 'envelope' ? 'img/kraft.jpg' : e.img,
        () => inspect(e.id),
      );
    }
    return true;
  };
  const record = (i, frac) => {
    const id = chapter.id;
    keep.pos[id] = i;
    keep.last = id;
    put('pos');
    put('last');
    if (frac > (keep.prog[id] || 0)) {
      keep.prog[id] = Math.min(frac, 0.97);
      put('prog');
    }
    reach(i);
    $('hud-bar').style.width = frac * 100 + '%';
    hudSave();
  };
  const finish = () => {
    const id = chapter.id,
      first = !done(id);
    reach(chapter.items.length);
    dossier.evidence.filter(e => e.from === id).forEach(e => collect(e, true));
    keep.prog[id] = 1;
    keep.pos[id] = 0;
    put('prog');
    put('pos');
    const n = chapters[idx(id) + 1];
    if (n) {
      keep.last = n.id;
      if (!(n.id in keep.pos)) {
        keep.pos[n.id] = 0;
        put('pos');
      }
    }
    put('last');
    $('hud-bar').style.width = '100%';
    hud();
    if (first) {
      fx.end();
    }
    return first;
  };
  const marked = i => !!keep.bm && !!chapter && keep.bm.id === chapter.id && keep.bm.i === i;
  const hudSave = () => {
    const on = marked(here());
    $('hud-save').setAttribute('aria-pressed', String(on));
    $('hud-save').setAttribute('aria-label', on ? 'Remove bookmark' : 'Bookmark this page');
  };
  const hud = () => {
    if (view !== 'play') return;
    $('hud-rank').innerHTML = `${maskSVG()}<span>${doneCount()} of ${chapters.length}<small>chapters read</small></span>`;
    $('hud-rank').setAttribute('aria-label', `${doneCount()} of ${chapters.length} chapters read`);
    hudSave();
  };
  const saveHere = () => {
    if (!chapter) return;
    const i = here();
    if (marked(i)) {
      keep.bm = null;
      toast('Bookmark removed', esc(nameOf(byId(chapter.id))));
    } else {
      keep.bm = { id: chapter.id, i };
      fx.seal();
      toast('Bookmarked', esc(nameOf(byId(chapter.id))));
    }
    put('bm');
    hudSave();
  };
  const here = () => {
    if (set.mode === 'story') return beats[bi] ? beats[bi].i : 0;
    if (set.mode === 'book') return pageAnchor();
    return topAnchor();
  };

  const LIMIT = () => (innerWidth < 600 ? 190 : 300) * { s: 1.15, m: 1, l: 0.8, xl: 0.62 }[set.size];
  const odd = (s, re) => (s.match(re) || []).length % 2 === 1;
  const split = t => {
    const parts = t.match(/[^.!?…]+(?:[.!?…]+["”'*)\]]*\s*|$)|[.!?…]+["”'*)\]]*\s*/g) || [t],
      out = [];
    let cur = '';
    if (parts.join('') !== t) return [t];
    for (const s of parts) {
      const open = odd(cur.replace(/\*\*/g, ''), /\*/g) || odd(cur, /\*\*/g) || (odd(cur, /"/g) && cur.length < LIMIT() * 1.5);
      if (cur && !open && cur.length + s.length > LIMIT()) {
        out.push(cur);
        cur = s;
      } else cur += s;
    }
    if (cur) out.push(cur);
    return out;
  };
  const SAY =
    /["”]\s*(?:kata|tanya|jawab|ulang|bisik|lanjut|panggil|sapa|ucap|gumam|desis|potong|seru|teriak|koreksi|sahut|balas|sambung|tambah|bentak|sela|pinta|tegur|protes|pikir)(?:nya)?\s+((?:(?:Dr|Prof)\.\s+)?[A-Z][\p{L}'’]+(?:\s+[A-Z][\p{L}'’]+){0,2})/u;
  const speaker = t => {
    const m = t.match(SAY);
    return m ? m[1] : '';
  };
  let beats = [],
    bi = 0,
    typing = null,
    autoOn = false,
    autoT = 0;
  const buildBeats = c => {
    const out = [],
      ev = dossier.evidence.filter(e => e.from === c.id);
    out.push({ t: 'title', i: 0 });
    c.items.forEach((it, i) => {
      if (it[0] === 'hr') {
        out.push({ t: 'hr', i });
        return;
      }
      if (it[0] === 'h') out.push({ t: 'h', i, x: it[1] });
      else if (it[0] === 'q') out.push({ t: 'q', i, x: it[1] });
      else if (it[0] === 'note') {
        const prev = [];
        for (let j = i - 1; j >= 0 && c.items[j][0] === 'note' && c.items[j][2] === it[2]; j--) prev.unshift(c.items[j][1]);
        out.push({ t: 'note', i, x: it[1], k: it[2], lead: prev.length ? '' : it[3], prev });
      } else if (it[0] === 'msg') {
        const prev = [];
        for (let j = i - 1; j >= 0 && c.items[j][0] !== 'hr' && prev.length < 5; j--) {
          const o = c.items[j];
          if (o[0] === 'msg' && (o[5] || '') === (it[5] || '')) prev.unshift({ x: o[1], who: o[5] ? '' : o[2], me: o[3] });
        }
        out.push({ t: 'msg', i, x: it[1], who: it[5] ? '' : it[2], me: it[3], lead: it[4], app: it[5] || it[2] || '', prev });
      }
      else {
        const who = speaker(it[1]);
        split(it[1]).forEach(x => out.push({ t: 'p', i, x, who }));
      }
      ev.filter(e => e.at === i).forEach(e => {
        out[out.length - 1].e = e;
      });
    });
    const f = out.filter(b => b.t !== 'hr');
    let cut = false;
    out.forEach(b => {
      if (b.t === 'hr') cut = true;
      else {
        b.cut = cut;
        cut = false;
      }
    });
    f.push({ t: 'end', i: c.items.length });
    return f;
  };
  const stopAuto = () => {
    autoOn = false;
    clearTimeout(autoT);
    const b = document.querySelector('[data-c=auto]');
    if (b) b.setAttribute('aria-pressed', 'false');
  };
  const queueAuto = () => {
    clearTimeout(autoT);
    if (!autoOn || typing) return;
    const b = beats[bi];
    if (!b || !['p', 'q', 'h', 'title', 'note', 'msg'].includes(b.t)) return stopAuto();
    const n = b.x ? String(b.x).length : 40;
    autoT = setTimeout(() => step(1), { slow: 1.5, mid: 1, fast: 0.65 }[set.auto] * (1100 + n * 38));
  };
  const type = (el, html, after) => {
    if (typing) typing();
    el.innerHTML = html;
    el.scrollTop = 0;
    $('dlg').classList.remove('ready');
    const cps = { slow: 32, mid: 62, fast: 130, off: 0 }[set.speed];
    const end = () => {
      typing = null;
      $('dlg').classList.add('ready');
      after();
      queueAuto();
    };
    if (!cps || set.motion !== 'on') return end();
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
      ns = [];
    while (w.nextNode()) if (!w.currentNode.parentElement.closest('.old')) ns.push(w.currentNode);
    const rows = ns.map(n => {
        const h = document.createElement('span'),
          s = n.nodeValue;
        h.className = 'hid';
        h.textContent = s;
        n.nodeValue = '';
        n.after(h);
        return [n, h, s];
      }),
      all = rows.reduce((a, r) => a + r[2].length, 0);
    let t0 = performance.now(),
      id,
      tick = 0;
    const paint = k => {
      for (const [n, h, s] of rows) {
        const m = Math.max(0, Math.min(s.length, k));
        if (n.nodeValue.length !== m) {
          n.nodeValue = s.slice(0, m);
          h.textContent = s.slice(m);
        }
        k -= s.length;
      }
    };
    const run = t => {
      const k = Math.floor(((t - t0) / 1000) * cps);
      paint(k);
      if (k - tick > 3) {
        tick = k;
        fx.tick();
        const h = rows.find(r => r[1].textContent);
        if (h && el.scrollHeight > el.clientHeight) el.scrollTop = Math.max(0, h[1].offsetTop - el.clientHeight + 40);
      }
      if (k < all) id = requestAnimationFrame(run);
      else end();
    };
    typing = () => {
      cancelAnimationFrame(id);
      paint(all);
      end();
    };
    id = requestAnimationFrame(run);
  };
  const cardTitle = html => {
    $('card-title').innerHTML = html;
    $('card-title').classList.remove('on');
    void $('card-title').offsetWidth;
    $('card-title').classList.add('on');
    $('stage').classList.add('solo');
  };
  const beat = () => {
    const b = beats[bi],
      st = $('stage');
    if (!b) return;
    clearTimeout(autoT);
    if (typing) typing();
    typing = null;
    st.classList.remove('solo', 'bare');
    $('card-title').classList.remove('on');
    setScene(sceneAt(chapter.id, b.i));
    if (b.t !== 'end') record(b.i, b.i / chapter.items.length);
    if (b.t === 'title') {
      const c = byId(chapter.id);
      cardTitle(
        `<span class="eyebrow" lang="en">${c.title ? esc(c.label) : 'Noctyrine'}</span><strong>${esc(nameOf(c))}</strong><div class="rule"><b></b></div><span lang="en">Tap to read</span>`,
      );
    } else if (b.t === 'h') cardTitle(`<strong>${inline(b.x)}</strong><div class="rule"><b></b></div>`);
    else if (b.t === 'end') {
      stopAuto();
      finish();
      const ev = dossier.evidence.filter(e => e.from === chapter.id),
        n = chapters[idx(chapter.id) + 1];
      cardTitle(
        `<span class="eyebrow" lang="en">${n ? 'Chapter complete' : 'The end'}</span><strong>${esc(nameOf(byId(chapter.id)))}</strong><div class="rule"><b></b></div>${ev.length ? `<div class="loot">${ev.map(e => slot(e)).join('')}<small lang="en">Evidence from this chapter</small></div>` : ''}<div class="d-row" lang="en">${n ? '<button class="btn red" data-n>Next chapter</button>' : ''}<button class="btn" data-h>Chapter index</button></div>`,
      );
      const t = $('card-title');
      t.querySelectorAll('[data-e]').forEach(
        x =>
          (x.onclick = e => {
            e.stopPropagation();
            inspect(x.dataset.e);
          }),
      );
      const nb = t.querySelector('[data-n]');
      if (nb)
        nb.onclick = e => {
          e.stopPropagation();
          fx.ok();
          openChapter(n.id, 0);
        };
      t.querySelector('[data-h]').onclick = e => {
        e.stopPropagation();
        chSel = n ? n.id : chapter.id;
        openHub('chapters');
      };
    } else if (b.t === 'note' || b.t === 'msg') {
      $('plate').textContent = '';
      type(
        $('dlg-text'),
        leadHTML(b.lead) +
          (b.t === 'note'
            ? noteHTML(b.prev.concat(b.x), b.k, b.prev.map(() => 'old'))
            : phoneHTML(b.prev.concat({ x: b.x, who: b.who, me: b.me }), b.app, b.prev.length)),
        () => {
          if (b.e) collect(b.e);
        },
      );
      if (b.prev.length) $('dlg-text').scrollTop = $('dlg-text').scrollHeight;
    } else {
      $('plate').textContent = b.who || '';
      type($('dlg-text'), b.t === 'q' ? b.x.map(l => `<p class="q">${inline(l)}</p>`).join('') : inline(b.x), () => {
        if (b.e) collect(b.e);
      });
    }
    queueAuto();
  };
  const step = d => {
    if (view !== 'play' || $('stage').hidden || !$('modal').hidden) return;
    const b = beats[bi];
    if ($('stage').classList.contains('bare')) {
      $('stage').classList.remove('bare');
      return;
    }
    if (d > 0) {
      if (typing) {
        typing();
        return;
      }
      if (b.t === 'end') return;
      const n = beats[bi + 1];
      bi++;
      if (n.cut && set.motion === 'on') {
        fx.paper();
        veil(beat);
        return;
      }
    } else {
      if (bi === 0) return;
      bi--;
    }
    beat();
  };
  let cols,
    page = 0,
    pages = 1,
    pw = 0,
    figs = [],
    scT;
  const paperHTML = c => {
    const m = byId(c.id),
      st = story.stages[c.id] || [];
    let first = true;
    const n = chapters[idx(c.id) + 1];
    return `<p class="lab" lang="en" data-i="0">${m.title ? esc(m.label) : 'Noctyrine'}</p><h2>${esc(nameOf(m))}</h2><figure><div style="background-image:url(${bgOf(sceneAt(c.id, 0))})"></div></figure>${c.items
      .map((it, i) => {
        const pre =
          i && st.some(s => s[0] === i)
            ? `<figure data-i="${i}"><div style="background-image:url(${bgOf(sceneAt(c.id, i))})"></div></figure>`
            : '';
        if (it[0] === 'hr') return pre + `<hr data-i="${i}">`;
        if (it[0] === 'note') {
          const pv = c.items[i - 1];
          if (pv && pv[0] === 'note' && pv[2] === it[2]) return '';
          const run = [i];
          while (c.items[run[run.length - 1] + 1] && c.items[run[run.length - 1] + 1][0] === 'note' && c.items[run[run.length - 1] + 1][2] === it[2])
            run.push(run[run.length - 1] + 1);
          return (
            pre +
            `<div class="piece" data-i="${i}">${leadHTML(it[3])}${noteHTML(
              run.map(k => c.items[k][1]),
              it[2],
              run.map((k, n) => (n ? k : '')),
            )}</div>`
          );
        }
        if (it[0] === 'msg') {
          const app = it[5] || it[2] || '',
            same = o => o && o[0] === 'msg' && (o[5] || o[2] || '') === app && !o[4];
          if (same(c.items[i - 1]) && !it[4]) return '';
          const run = [i];
          while (same(c.items[run[run.length - 1] + 1])) run.push(run[run.length - 1] + 1);
          return (
            pre +
            `<div class="piece" data-i="${i}">${leadHTML(it[4])}${phoneHTML(
              run.map(k => ({ x: c.items[k][1], who: c.items[k][5] ? '' : c.items[k][2], me: c.items[k][3], i: k })),
              app,
            )}</div>`
          );
        }
        if (it[0] === 'h') return pre + `<h3 data-i="${i}">${inline(it[1])}</h3>`;
        if (it[0] === 'q')
          return pre + `<blockquote class="q" data-i="${i}">${it[1].map(l => `<p>${inline(l)}</p>`).join('')}</blockquote>`;
        const f = first ? ' class="first"' : '';
        first = false;
        return pre + `<p${f} data-i="${i}">${inline(it[1])}</p>`;
      })
      .join(
        '',
      )}<div class="fin" lang="en" data-i="${c.items.length}" data-end><div class="rule"><b></b></div><em>${n ? 'End of the chapter' : 'The end'}</em>${n ? `<span class="fin-next"><small>${n.title ? esc(n.label) : 'Up next'}</small><strong${n.title ? ' lang="id"' : ''}>${esc(nameOf(n))}</strong></span><button class="btn red" data-n>Next chapter</button>` : ''}<button class="btn" data-h>Chapter index</button></div>`;
  };
  const wirePaper = () => {
    const p = $('paper');
    const n = p.querySelector('[data-n]');
    if (n)
      n.onclick = () => {
        finish();
        openChapter(chapters[idx(chapter.id) + 1].id, 0);
      };
    p.querySelector('[data-h]').onclick = () => {
      chSel = chapter.id;
      openHub('chapters');
    };
  };
  const pageOf = el => Math.floor((el.offsetLeft + 4) / pw);
  let hold = null;
  const holdPage = () => {
    const a = pageAnchor(),
      el = cols.querySelector(`[data-i="${a}"]`);
    hold = [a, el && pageOf(el) < page && pages > 1 ? page / (pages - 1) : null];
  };
  const relayout = () => {
    if (!hold) holdPage();
    layout(hold[0], hold[1]);
  };
  const layout = (i, f = null) => {
    const p = $('paper'),
      W = p.clientWidth,
      H = p.clientHeight,
      two = W > 860,
      P = Math.round(Math.min(66, Math.max(22, W * (two ? 0.05 : 0.065))));
    if (!W || !H) return;
    pw = W;
    cols.style.transform = '';
    cols.style.cssText = `position:relative;box-sizing:border-box;height:${H}px;padding:${Math.round(P * 0.8)}px ${P}px;column-gap:${2 * P}px;column-width:${two ? Math.floor((W - 4 * P) / 2) : W - 2 * P}px`;
    pages = Math.max(1, Math.ceil((cols.scrollWidth - P) / W - 0.02));
    const el = cols.querySelector(`[data-i="${i}"]`);
    page = el ? Math.min(pages - 1, pageOf(el)) : 0;
    if (!i) page = 0;
    if (f !== null) page = Math.round(f * (pages - 1));
    flip(0);
  };
  const pageAnchor = () => {
    let b = 0;
    for (const el of cols.querySelectorAll('[data-i]')) {
      const k = pageOf(el);
      if (k > page) break;
      b = +el.dataset.i;
      if (k === page) break;
    }
    return b;
  };
  const paperSeen = i => {
    record(Math.min(i, chapter.items.length - 1), Math.min(1, i / chapter.items.length));
    dossier.evidence.filter(e => e.from === chapter.id && e.at <= i).forEach(e => collect(e));
    setScene(sceneAt(chapter.id, i));
  };
  const flip = d => {
    page += d;
    if (d) hold = null;
    cols.style.transform = `translateX(${-page * pw}px)`;
    $('pg-count').textContent = `${page + 1} / ${pages}`;
    $('pg-prev').disabled = page === 0;
    $('pg-next').classList.toggle('red', page === pages - 1);
    $('pg-next').textContent = page === pages - 1 ? (chapters[idx(chapter.id) + 1] ? 'Next chapter' : 'Finish') : 'Next';
    let last = 0;
    for (const el of cols.querySelectorAll('[data-i]')) {
      if (pageOf(el) > page) break;
      last = +el.dataset.i;
    }
    if (d) holdPage();
    const a = pageAnchor();
    keep.pos[chapter.id] = a;
    paperSeen(last);
    keep.pos[chapter.id] = a;
    put('pos');
    $('hud-bar').style.width = ((page + 1) / pages) * 100 + '%';
    if (page === pages - 1 && last >= chapter.items.length) finish();
  };
  let turning = false;
  const turn = d => {
    if (turning || !cols) return;
    if (page + d < 0) return;
    if (page + d >= pages) {
      const n = chapters[idx(chapter.id) + 1];
      finish();
      n ? openChapter(n.id, 0) : openHub('chapters');
      return;
    }
    fx.paper();
    if (set.motion !== 'on') return flip(d);
    turning = true;
    const t = document.createElement('div');
    t.className = 'turn' + (d < 0 ? ' rev' : '');
    if (!wide()) {
      t.style.left = '0';
      t.style.width = '100%';
    }
    $('paper').append(t);
    setTimeout(() => flip(d), 230);
    setTimeout(() => {
      t.remove();
      turning = false;
    }, 620);
  };
  const topAnchor = () => {
    const p = $('paper'),
      y = p.getBoundingClientRect().top;
    for (const el of p.querySelectorAll('[data-i]'))
      if (el.getBoundingClientRect().bottom > y + 30) return Math.min(+el.dataset.i, chapter.items.length);
    return 0;
  };
  $('paper').addEventListener(
    'scroll',
    () => {
      if (set.mode !== 'scroll' || !chapter) return;
      clearTimeout(scT);
      scT = setTimeout(() => {
        if (view !== 'play' || !chapter) return;
        const p = $('paper'),
          y = p.getBoundingClientRect().bottom;
        let last = 0;
        for (const el of p.querySelectorAll('[data-i]')) {
          if (el.getBoundingClientRect().top > y) break;
          last = +el.dataset.i;
        }
        const a = topAnchor();
        paperSeen(last);
        keep.pos[chapter.id] = a;
        put('pos');
        hudSave();
        if (last >= chapter.items.length && !done(chapter.id)) {
          finish();
          toast('Chapter complete', esc(nameOf(byId(chapter.id))));
        }
      }, 140);
    },
    { passive: true },
  );
  $('pg-prev').onclick = () => turn(-1);
  $('pg-next').onclick = () => turn(1);

  const leave = () => {
    endIntro(false);
    introShown = null;
    stopAuto();
    if (typing) typing();
    clearTimeout(autoT);
    clearTimeout(scT);
    chapter = null;
    cols = null;
    $('paper').innerHTML = '';
    $('stage').className = 'stage';
  };
  let introOn = false,
    introT = [],
    introAfter = null,
    introShown = null;
  const endIntro = run => {
    introT.forEach(clearTimeout);
    introT = [];
    introOn = false;
    const e = $('chopen');
    e.classList.remove('on', 'out');
    e.hidden = true;
    const f = introAfter;
    introAfter = null;
    if (run && f) f();
  };
  const skipIntro = () => {
    if (introOn) endIntro(true);
  };
  const chapterIntro = (m, sc, after) => {
    endIntro(false);
    const e = $('chopen'),
      pl = dossier.places.find(p => p.scene === sc),
      mo = set.motion === 'on';
    $('chopen-art').style.backgroundImage = `url(${bgOf(sc)})`;
    $('chopen-lab').textContent = m.title ? m.label : 'Noctyrine';
    const nm = $('chopen-name');
    nm.textContent = nameOf(m);
    nm.lang = m.title ? 'id' : 'en';
    $('chopen-sub').textContent = [pl && pl.name, m.min ? `about ${m.min} minutes` : '']
      .filter(Boolean)
      .join(' \u00b7 ');
    introAfter = after;
    introOn = true;
    e.hidden = false;
    void e.offsetWidth;
    e.classList.add('on');
    fx.paper();
    if (mo) {
      introT.push(setTimeout(() => e.classList.add('out'), 2050));
      introT.push(setTimeout(() => endIntro(true), 2700));
    } else introT.push(setTimeout(() => endIntro(true), 1400));
  };
  $('chopen').onpointerdown = skipIntro;

  const openChapter = async (id, i = 0) => {
    let c;
    try {
      c = await getChapter(id);
    } catch {
      toast('Could not load', 'Check your connection and try again');
      if (!view) openTitle();
      return;
    }
    await veil(() => {
      leave();
      chapter = c;
      const m = byId(id);
      setHash(id);
      show('play');
      document.title = `${full(m)} - NOCTYRINE`;
      $('hud-label').textContent = m.title ? m.label : 'Noctyrine';
      $('hud-name').textContent = nameOf(m);
      $('hud-name').lang = m.title ? 'id' : 'en';
      const st = set.mode === 'story';
      $('stage').hidden = !st;
      $('paperwrap').hidden = st;
      if (st) {
        beats = buildBeats(c);
        bi = i
          ? Math.max(
              0,
              beats.findIndex(b => b.i >= i && b.t !== 'title'),
            )
          : 0;
        beat();
      } else {
        const p = $('paper');
        p.scrollTop = 0;
        p.innerHTML = set.mode === 'book' ? `<div class="cols">${paperHTML(c)}</div>` : paperHTML(c);
        wirePaper();
        if (set.mode === 'book') {
          cols = p.firstChild;
          hold = null;
          layout(i);
          holdPage();
        } else {
          const el = i && p.querySelector(`[data-i="${i}"]`);
          if (el) p.scrollTop = el.offsetTop - 20;
          paperSeen(i);
        }
      }
      hud();
    });
    if (introShown !== id) {
      introShown = id;
      chapterIntro(byId(id), sceneAt(id, i || 0), () => {
        if (view === 'play' && set.mode === 'story' && beats[bi] && beats[bi].t === 'title') step(1);
      });
    }
    const n = chapters[idx(id) + 1];
    if (n) setTimeout(() => getChapter(n.id).catch(() => {}), 1500);
    for (const s of new Set((story.stages[id] || []).map(x => x[1]))) new Image().src = bgOf(s);
  };

  const pause = () => {
    if (!$('modal').hidden) return;
    const nm = full(byId(chapter.id));
    modal(
      `<h2 id="modal-h">Menu</h2><p lang="id">${esc(nm)}</p><div class="d-act" style="grid-template-columns:1fr"><button class="btn gold" data-x data-focus>Resume</button><button class="btn" data-md>Reading mode: ${{ story: 'Story', book: 'Book', scroll: 'Scroll' }[set.mode]}</button><button class="btn" data-g="chapters">Chapter index</button><button class="btn" data-g="cast">Characters</button><button class="btn" data-g="map">Map</button><button class="btn" data-g="evidence">Evidence</button><button class="btn" data-g="settings">Settings</button><button class="btn" data-t>Title screen</button></div>`,
    );
    act('[data-x]', closeModal);
    act('[data-g]', b => {
      closeModal();
      openHub(b.dataset.g);
    });
    act('[data-t]', () => {
      closeModal();
      openTitle();
    });
    act('[data-md]', () => {
      const i = here(),
        id = chapter.id,
        l = ['story', 'book', 'scroll'];
      set.mode = l[(l.indexOf(set.mode) + 1) % 3];
      applySet();
      closeModal();
      openChapter(id, Math.min(i, chapter.items.length - 1)).then(pause);
    });
  };
  const logBox = () => {
    const l = beats.slice(Math.max(0, bi - 60), bi + 1).filter(b => b.t === 'p' || b.t === 'q');
    modal(
      `<h2 id="modal-h">Log</h2><div class="log" lang="id">${l.map(b => `<p>${b.who ? `<b>${esc(b.who)}</b>` : ''}${b.t === 'q' ? b.x.map(inline).join('<br>') : inline(b.x)}</p>`).join('') || '<p>Nothing yet.</p>'}</div><button class="btn" data-x>Close</button>`,
    );
    act('[data-x]', closeModal);
    const s = $('modal').querySelector('.box-in');
    s.scrollTop = s.scrollHeight;
  };
  const control = c => {
    if (c === 'back') step(-1);
    else if (c === 'next') step(1);
    else if (c === 'log') logBox();
    else if (c === 'hide') $('stage').classList.toggle('bare');
    else {
      autoOn = !autoOn;
      document.querySelector('[data-c=auto]').setAttribute('aria-pressed', String(autoOn));
      autoOn ? queueAuto() : clearTimeout(autoT);
    }
  };
  $('ctl').onclick = e => {
    e.stopPropagation();
    const b = e.target.closest('[data-c]');
    if (b) control(b.dataset.c);
  };
  $('stage').onclick = () => step(1);
  $('hud-menu').onclick = () => {
    fx.ok();
    pause();
  };
  $('hud-save').onclick = saveHere;

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target.type === 'range' && e.key !== 'Escape')) return;
    if (introOn) {
      e.preventDefault();
      skipIntro();
      return;
    }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key,
      btn = e.target.closest && e.target.closest('button');
    if (!$('modal').hidden) {
      if (k === 'Escape') {
        const x = $('modal').querySelector('[data-x]');
        x ? x.click() : closeModal();
      }
      if (k === 'Tab') {
        const f = [...$('modal').querySelectorAll('button,input')].filter(b => b.offsetParent),
          i = f.indexOf(document.activeElement);
        if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1)) {
          e.preventDefault();
          f[e.shiftKey ? f.length - 1 : 0].focus();
        }
      }
      return;
    }
    if (view === 'title') {
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        const n = $('menu').children.length;
        menuSel = (menuSel + (k === 'ArrowDown' ? 1 : -1) + n) % n;
        paintMenu(true);
        fx.move();
      } else if (k === 'Enter' && !btn) $('menu').children[menuSel].click();
    } else if (view === 'hub') {
      if (k === 'q' || k === 'e') {
        fx.paper();
        openHub(TABS[(TABS.indexOf(tab) + (k === 'e' ? 1 : TABS.length - 1)) % TABS.length]);
      } else if (k === 'Escape') {
        if (!$('dim').hidden) sheet(false);
        else openTitle();
      } else if ((k === 'ArrowDown' || k === 'ArrowUp') && btn && btn.classList.contains('row')) {
        e.preventDefault();
        const l = [...document.querySelectorAll('.hub .row')],
          n = l[l.indexOf(btn) + (k === 'ArrowDown' ? 1 : -1)];
        if (n) {
          const key = n.dataset.id || n.dataset.q;
          if (wide()) n.click();
          const again = [...document.querySelectorAll('.hub .row')].find(x => (x.dataset.id || x.dataset.q) === key);
          (again || n).focus();
        }
      } else if (hubKey(k, btn)) e.preventDefault();
    } else if (view === 'play') {
      if (k === 'Escape') return pause();
      if (k === 's') return saveHere();
      if (k === 'm') return openHub('map');
      if (k === 'i') return openHub('evidence');
      if (!$('stage').hidden) {
        if (((k === ' ' || k === 'Enter') && !(btn && btn.offsetParent && !btn.closest('.ctl'))) || k === 'ArrowRight') {
          e.preventDefault();
          step(1);
        } else if (k === 'ArrowLeft') step(-1);
        else if (k === 'a') control('auto');
        else if (k === 'l') control('log');
        else if (k === 'h') control('hide');
      } else if (set.mode === 'book') {
        if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !btn)) {
          e.preventDefault();
          turn(1);
        } else if (k === 'ArrowLeft' || k === 'PageUp') {
          e.preventDefault();
          turn(-1);
        }
      }
    }
  });
  let sx = null;
  $('paper').addEventListener(
    'touchstart',
    e => {
      sx = set.mode === 'book' && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null;
    },
    { passive: true },
  );
  $('paper').addEventListener(
    'touchend',
    e => {
      if (!sx) return;
      const dx = e.changedTouches[0].clientX - sx[0],
        dy = e.changedTouches[0].clientY - sx[1];
      sx = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) turn(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );

  let rz,
    rw = innerWidth,
    rh = innerHeight;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (innerWidth === rw && innerHeight === rh) return;
      rw = innerWidth;
      rh = innerHeight;
      if (set.motion === 'on') {
        size();
      }
      if (cols && chapter) relayout();
      if (view === 'hub' && tab === 'map' && $('mv')) $('mv').paint();
    }, 160);
  });

  const route = () => {
    const h = decodeURIComponent(location.hash.slice(1)),
      alias = { files: 'chapters', cover: '' },
      t = h in alias ? alias[h] : h;
    if (!$('modal').hidden) closeModal();
    if (byId(t)) {
      if (!chapter || chapter.id !== t) openChapter(t, keep.pos[t] || 0);
    } else if (TABS.includes(t)) {
      if (view !== 'hub' || tab !== t) openHub(t);
    } else if (view !== 'title') openTitle();
  };
  document.fonts.addEventListener('loadingdone', () => {
    if (cols && chapter) relayout();
  });
  addEventListener('popstate', route);

  const migrate = () => {
    if (load('mig', 0)) return;
    const old = load('set', null),
      bm = load('bm', null);
    if (old) {
      if (['s', 'm', 'l', 'xl'].includes(old.size)) set.size = old.size;
      if (old.paper === 'night') set.paper = 'dark';
      if (old.speed in { slow: 1, mid: 1, fast: 1, off: 1 }) set.speed = old.speed;
      if (old.music) set.music = old.music;
      if (old.sfx) set.sfx = old.sfx;
      if (typeof old.volume === 'number') set.volume = old.volume;
    }
    for (const c of chapters)
      if (begun(c.id)) {
        if (done(c.id)) keep.prog[c.id] = 1;
        if (!(c.id in keep.reach)) keep.reach[c.id] = 1e6;
        dossier.evidence
          .filter(e => e.from === c.id)
          .forEach(e => {
            keep.got[e.id] = 1;
          });
      }
    if (bm && byId(bm.id) && begun(bm.id)) keep.last = bm.id;
    ['prog', 'reach', 'got', 'last'].forEach(put);
    save('mig', 1);
  };

  Promise.all(
    ['index', 'dossier', 'story']
      .map(f => fetch(`data/${f}.json?v=${VER}`).then(r => r.json()))
      .concat(
        fetch('data/cast.json?v=' + VER)
          .then(r => r.json())
          .catch(() => null),
        fetch('data/preview.json?v=' + VER)
          .then(r => r.json())
          .catch(() => null),
      ),
  )
    .then(([b, d, s, ca, pv]) => {
      book = b;
      dossier = d;
      story = s;
      cast = ca;
      papers = pv;
      chapters = b.chapters;
      migrate();
      applySet();
      runFx();
      root.classList.toggle('motion', set.motion === 'on');
      route();
    })
    .catch(() => {
      document.body.insertAdjacentHTML(
        'beforeend',
        '<p style="position:fixed;inset:40% 20px auto;text-align:center">The story could not be loaded. Open this site through GitHub Pages or a local server, not by double-clicking the file.</p>',
      );
    });
})();
