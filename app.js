(() => {
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const KEY = 'noctyrine.v2.';
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(KEY + k)); return v ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = () => matchMedia('(min-width: 860px)').matches;

  const set = Object.assign({ mode: 'sheet', size: 'm', paper: 'auto', speed: 'mid', music: 'on', volume: 45, sfx: 'on' }, load('set', {}));
  const pos = load('pos', {});
  let bm = load('bm', null);
  const prog = load('prog', {});
  let book = null, chapter = null, current = null, picked = null;
  const resumeAt = id => pos[id] || 0;
  const cache = {};

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
  const pad = n => String(n).padStart(2, '0');
  const byId = id => book.chapters.find(c => c.id === id);
  const idxOf = id => book.chapters.findIndex(c => c.id === id);
  const nameOf = c => c.title || c.label;
  const statusOf = id => { const p = prog[id] || 0; return p >= .98 ? 'closed' : p > 0 ? 'open' : 'new'; };

  const bgm = $('bgm');
  const applySet = () => {
    root.dataset.size = set.size;
    root.dataset.paper = set.paper;
    root.dataset.mode = set.mode;
    document.querySelectorAll('.opts').forEach(g => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(set[g.dataset.key] === b.dataset.v))));
    $('volume').value = set.volume;
    bgm.volume = set.volume / 100;
    document.querySelectorAll('.music-btn').forEach(b => b.setAttribute('aria-pressed', String(set.music === 'on')));
  };

  let ac = null;
  const audio = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch { return null; } };
  const noise = (dur, freq, gain, q) => {
    const a = audio(); if (!a) return;
    const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
    src.connect(f).connect(g).connect(a.destination); src.start();
  };
  const sfx = {
    key: () => set.sfx === 'on' && noise(.035, 2400 + Math.random() * 900, .18, 2.5),
    tick: () => set.sfx === 'on' && noise(.02, 3200, .05, 3),
    paper: () => set.sfx === 'on' && noise(.26, 1100, .2, .5),
    stamp: () => set.sfx === 'on' && noise(.1, 260, .5, .7)
  };

  const playState = () => {
    const on = !bgm.paused;
    root.dataset.playing = String(on);
    document.querySelectorAll('.pl-state').forEach(s => s.textContent = on ? 'Now playing' : 'Paused');
  };
  ['play', 'pause', 'playing', 'ended'].forEach(ev => bgm.addEventListener(ev, playState));
  const syncMusic = () => {
    if (set.music === 'on') { if (bgm.paused) bgm.play().catch(() => {}); } else bgm.pause();
  };
  const firstGesture = e => {
    if (e.target.closest && e.target.closest('.music-btn')) return;
    removeEventListener('pointerdown', firstGesture, true);
    removeEventListener('keydown', firstGesture, true);
    syncMusic();
  };
  addEventListener('pointerdown', firstGesture, true);
  addEventListener('keydown', firstGesture, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) bgm.pause(); else if (ac) syncMusic(); });

  let toastT;
  const toast = msg => {
    const t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1700);
  };

  const views = ['v-cover', 'v-list', 'v-read', 'v-box'];
  const show = id => {
    views.forEach(v => { const el = $(v); el.hidden = v !== id; el.classList.remove('in'); });
    if (!reduced()) { void $(id).offsetWidth; $(id).classList.add('in'); }
    current = id;
  };
  const veil = fn => new Promise(res => {
    if (reduced()) { fn(); return res(); }
    const v = $('veil'); v.classList.add('on');
    setTimeout(() => { fn(); requestAnimationFrame(() => { v.classList.remove('on'); res(); }); }, 200);
  });

  const renderCover = () => {
    $('open-bm').disabled = !(bm && byId(bm.id));
    const tape = 'Crime scene \u2003 Do not cross \u2003 '.repeat(8);
    document.querySelectorAll('.ctape span').forEach(s => s.textContent = tape);
  };

  const renderList = () => {
    $('rows').innerHTML = book.chapters.map((c, i) => {
      const st = statusOf(c.id), marked = bm && bm.id === c.id;
      const sub = c.title ? `<small>${esc(c.label)}</small>` : '';
      return `<li><button class="row ${st === 'closed' ? 'done' : ''}" data-id="${c.id}" id="r-${c.id}"><span class="n">${pad(i + 1)}</span><span class="tt"${c.title ? ' lang="id"' : ''}>${esc(nameOf(c))}${marked ? '<i class="rb" aria-label="Bookmarked"></i>' : ''}${sub}</span><span class="m">${c.min} min</span></button></li>`;
    }).join('');
    document.querySelectorAll('#rows .row').forEach(b => {
      b.addEventListener('click', () => {
        sfx.key();
        if (wide() && picked !== b.dataset.id) pick(b.dataset.id);
        else openChapter(b.dataset.id, resumeAt(b.dataset.id));
      });
    });
    pick(picked && byId(picked) ? picked : bm && byId(bm.id) ? bm.id : book.chapters[0].id);
    const bar = $('sheetbar');
    if (bm && byId(bm.id)) {
      const c = byId(bm.id);
      bar.hidden = false;
      $('sb-title').textContent = c.label + (c.title ? ' · ' + c.title : '');
    } else bar.hidden = true;
  };

  const pick = id => {
    picked = id;
    const c = byId(id), i = idxOf(id), st = statusOf(id);
    document.querySelectorAll('#rows .row').forEach(r => r.classList.toggle('sel', r.dataset.id === id));
    $('id-no').textContent = 'No. ' + pad(i + 1);
    $('id-label').textContent = c.label;
    $('id-title').textContent = nameOf(c);
    $('id-title').lang = c.title ? 'id' : 'en';
    $('id-min').textContent = `about ${c.min} min`;
    $('id-status').textContent = st === 'closed' ? 'Closed' : st === 'open' ? 'In progress' : 'Unread';
    $('id-stamp').textContent = st === 'closed' ? 'Closed' : '';
    $('id-open').textContent = st === 'open' ? 'Resume ›' : 'Open this file ›';
    $('id-mark').hidden = !(bm && bm.id === id);
  };

  const getChapter = id => cache[id] || (cache[id] = fetch('data/' + id + '.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete cache[id]; throw e; }));

  const itemsHTML = c => c.items.map((it, i) => {
    if (it[0] === 'p') return `<p data-i="${i}">${inline(it[1])}</p>`;
    if (it[0] === 'h') return `<h3 data-i="${i}">${inline(it[1])}</h3>`;
    if (it[0] === 'hr') return `<hr data-i="${i}">`;
    return `<blockquote data-i="${i}">${it[1].map(l => `<p>${inline(l)}</p>`).join('')}</blockquote>`;
  }).join('');
  const headHTML = c => `<div class="s-head" lang="en"><span>File ${pad(idxOf(c.id) + 1)}</span><span>About ${c.min} min</span></div>
    <p class="s-lbl" lang="en">${esc(c.label)}</p><h2${c.title ? '' : ' lang="en"'}>${inline(nameOf(c))}</h2>`;
  const endHTML = c => {
    const next = book.chapters[idxOf(c.id) + 1];
    return `<div class="end" lang="en" data-i="${c.items.length}"><div class="stamp">File closed</div><br>
      ${next ? `<button class="open-btn" data-open-ch="${next.id}">Next: ${esc(next.label)} ›</button>` : ''}
      <button class="link-btn" data-go="files">Back to the index</button></div>`;
  };
  const decorate = scope => {
    const p = scope.querySelector('p[data-i]'); if (p) p.classList.add('first');
    scope.querySelectorAll('[data-open-ch]').forEach(b => b.onclick = e => { e.stopPropagation(); sfx.key(); openChapter(b.dataset.openCh, 0); });
  };

  const record = (i, frac) => {
    if (!chapter) return;
    pos[chapter.id] = i;
    save('pos', pos);
    const f = Math.max(prog[chapter.id] || 0, frac);
    if (f !== prog[chapter.id]) { prog[chapter.id] = f; save('prog', prog); }
  };
  let savedT;
  const autosave = (i, frac) => {
    clearTimeout(savedT);
    savedT = setTimeout(() => record(i, frac), 500);
    markUI();
  };

  const hereAnchor = () => {
    if (!chapter) return 0;
    if (set.mode === 'sheet') return anchorOnPage();
    if (set.mode === 'box') return seq[bi] ? seq[bi].i : chapter.items.length;
    let i = 0;
    for (const el of $('sheet').querySelectorAll('[data-i]')) { if (el.getBoundingClientRect().bottom > 70) { i = +el.dataset.i; break; } }
    return i;
  };
  const pageOf = i => {
    if (!cols || !pageW) return -1;
    const el = cols.querySelector(`[data-i="${i}"]`);
    return el ? Math.floor((el.getBoundingClientRect().left - cols.getBoundingClientRect().left + 2) / pageW) : -1;
  };
  const isHere = () => {
    if (!bm || !chapter || bm.id !== chapter.id) return false;
    if (set.mode === 'sheet') return pageOf(bm.i) === page;
    if (set.mode === 'box') return !!seq[bi] && seq[bi].i === bm.i;
    const el = $('sheet').querySelector(`[data-i="${bm.i}"]`);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.bottom > 60 && r.top < innerHeight;
  };
  const markUI = () => {
    const here = isHere();
    document.querySelectorAll('.mark-btn').forEach(b => { b.setAttribute('aria-pressed', String(here)); b.textContent = here ? 'Bookmarked' : 'Bookmark'; });
    $('sheet-ribbon').hidden = !(here && current === 'v-read');
  };
  const toggleMark = () => {
    if (!chapter) return;
    if (isHere()) bm = null;
    else { bm = { id: chapter.id, i: hereAnchor() }; sfx.stamp(); }
    save('bm', bm);
    markUI();
  };

  let page = 0, pages = 1, pageW = 0, cols = null;
  const layoutSheet = anchor => {
    const sheet = $('sheet');
    if (!cols) return;
    const W = sheet.clientWidth, H = sheet.clientHeight;
    const P = Math.round(Math.min(58, Math.max(20, W * .075)));
    pageW = W;
    cols.style.padding = `${Math.round(P * .9)}px ${P}px ${Math.round(P * .7)}px`;
    cols.style.columnWidth = (W - 2 * P) + 'px';
    cols.style.columnGap = (2 * P) + 'px';
    cols.style.height = H + 'px';
    cols.style.transition = 'none';
    cols.style.transform = 'none';
    const base = cols.getBoundingClientRect().left;
    const r = cols.lastElementChild.getBoundingClientRect();
    pages = Math.max(1, Math.floor((r.right - 1 - base) / W) + 1);
    let target = 0;
    if (anchor === 'last') target = pages - 1;
    else if (anchor != null) {
      const el = cols.querySelector(`[data-i="${anchor}"]`);
      if (el) target = Math.floor((el.getBoundingClientRect().left + 2 - base) / W);
    }
    page = Math.min(pages - 1, Math.max(0, target));
    cols.style.transform = `translateX(${-page * W}px)`;
    void cols.offsetWidth;
    cols.style.transition = '';
    updatePager(false);
  };
  const anchorOnPage = () => {
    if (!cols || !pageW) return 0;
    const base = cols.getBoundingClientRect().left;
    let best = 0;
    for (const el of cols.querySelectorAll('[data-i]')) {
      const pg = Math.floor((el.getBoundingClientRect().left - base + 2) / pageW);
      if (pg > page) break;
      best = +el.dataset.i;
      if (pg === page) break;
    }
    return best;
  };
  const updatePager = doSave => {
    const k = idxOf(chapter.id), last = book.chapters.length - 1;
    $('pg-count').textContent = `Sheet ${page + 1} of ${pages}`;
    $('pg-prev').disabled = page === 0 && k === 0;
    $('pg-next').disabled = page === pages - 1 && k === last;
    $('pg-prev').textContent = page === 0 && k > 0 ? '‹ Prev file' : '‹ Back';
    $('pg-next').textContent = page === pages - 1 && k < last ? 'Next file ›' : 'Next ›';
    const frac = pages > 1 ? page / (pages - 1) : 1;
    $('read-progress').style.width = (frac * 100) + '%';
    if (doSave) autosave(anchorOnPage(), frac);
    markUI();
  };
  const turn = d => {
    if (set.mode !== 'sheet' || !chapter || !cols) return;
    const k = idxOf(chapter.id);
    if (page + d < 0) { if (k > 0) openChapter(book.chapters[k - 1].id, 'last'); return; }
    if (page + d >= pages) { if (k < book.chapters.length - 1) { record(chapter.items.length, 1); openChapter(book.chapters[k + 1].id, 0); } return; }
    page += d;
    cols.style.transform = `translateX(${-page * pageW}px)`;
    sfx.paper();
    if (page === pages - 1) setTimeout(sfx.stamp, 300);
    updatePager(true);
  };

  let scrollT;
  addEventListener('scroll', () => {
    if (current !== 'v-read' || set.mode !== 'scroll' || !chapter) return;
    clearTimeout(scrollT);
    scrollT = setTimeout(() => {
      let i = 0;
      for (const el of $('sheet').querySelectorAll('[data-i]')) { if (el.getBoundingClientRect().bottom > 70) { i = +el.dataset.i; break; } }
      const max = document.documentElement.scrollHeight - innerHeight;
      const frac = max > 0 ? Math.min(1, scrollY / max) : 1;
      $('read-progress').style.width = (frac * 100) + '%';
      autosave(i, frac);
    }, 120);
    markUI();
  }, { passive: true });

  const chromeTitle = c => c.label + (c.title ? ' · ' + c.title : '');
  const renderRead = (c, anchor) => {
    const sheet = $('sheet');
    $('read-title').textContent = chromeTitle(c);
    $('file-tab').textContent = 'File ' + pad(idxOf(c.id) + 1);
    if (set.mode === 'sheet') {
      sheet.innerHTML = `<div class="cols" id="cols">${headHTML(c)}${itemsHTML(c)}${endHTML(c)}</div>`;
      cols = $('cols');
      decorate(sheet);
      requestAnimationFrame(() => layoutSheet(anchor));
      if (document.fonts) document.fonts.ready.then(() => { if (chapter === c && set.mode === 'sheet' && cols) layoutSheet(anchorOnPage()); });
    } else {
      cols = null;
      sheet.innerHTML = headHTML(c) + itemsHTML(c) + endHTML(c);
      decorate(sheet);
      requestAnimationFrame(() => {
        const el = anchor && anchor !== 'last' ? sheet.querySelector(`[data-i="${anchor}"]`) : null;
        if (anchor === 'last') scrollTo(0, document.documentElement.scrollHeight);
        else scrollTo(0, el ? el.getBoundingClientRect().top + scrollY - 90 : 0);
      });
    }
  };

  let bi = 0, typing = null, seq = [];
  const lastHeading = (c, i) => { for (let k = i; k >= 0; k--) if (c.items[k][0] === 'h') return c.items[k][1]; return ''; };
  const cps = () => ({ slow: 35, mid: 70, fast: 150, off: 0 })[set.speed];
  const finishTyping = () => { if (typing) { typing(); typing = null; } };
  const typeInto = (el, html) => {
    finishTyping();
    el.innerHTML = html;
    const box = $('box'), speed = cps();
    if (!speed || reduced()) { box.classList.remove('typing'); return; }
    const nodes = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) nodes.push([w.currentNode, w.currentNode.nodeValue]);
    nodes.forEach(n => n[0].nodeValue = '');
    const total = nodes.reduce((a, n) => a + n[1].length, 0);
    const paint = n => { let left = n; for (const [node, full] of nodes) { node.nodeValue = full.slice(0, Math.max(0, Math.min(full.length, left))); left -= full.length; } };
    let start = performance.now(), raf, ticked = 0;
    box.classList.add('typing');
    const step = t => {
      const shown = Math.min(total, Math.floor((t - start) / 1000 * speed));
      paint(shown);
      if (shown - ticked >= 4) { ticked = shown; sfx.tick(); }
      if (shown < total) raf = requestAnimationFrame(step); else { typing = null; box.classList.remove('typing'); }
    };
    typing = () => { cancelAnimationFrame(raf); paint(total); box.classList.remove('typing'); };
    raf = requestAnimationFrame(step);
  };
  const pinnedCard = (c, extra) => `<div class="idcard"><i class="pin"></i><div class="id-top"><span class="id-no">No. ${pad(idxOf(c.id) + 1)}</span><span class="t-small">${esc(c.label)}</span></div>
    <p style="margin:0;font:600 22px/1.2 var(--serif)"${c.title ? ' lang="id"' : ''}>${inline(nameOf(c))}</p>${extra || ''}</div>`;
  const showBox = () => {
    const c = chapter, x = seq[bi];
    if (!x) {
      const next = book.chapters[idxOf(c.id) + 1];
      $('pinned').innerHTML = pinnedCard(c, '<div class="stamp" style="margin-top:14px">File closed</div>');
      $('box-text').innerHTML = next ? `<p lang="en">Next: <strong>${esc(next.label)}</strong>. Tap to continue.</p>` : '<p lang="en">End of the case files.</p>';
      $('box').classList.remove('typing');
      $('box-count').textContent = `${seq.length} of ${seq.length}`;
      $('box-progress').style.width = '100%';
      record(c.items.length, 1);
      sfx.stamp();
      return;
    }
    const h = lastHeading(c, x.i), it = x.it;
    $('pinned').innerHTML = pinnedCard(c, h ? `<p class="t-small" style="margin-top:10px" lang="id">${inline(h)}</p>` : '');
    const html = it[0] === 'p' ? `<p>${inline(it[1])}</p>` : it[0] === 'h' ? `<p class="hd">${inline(it[1])}</p>` : `<blockquote>${it[1].map(l => `<p>${inline(l)}</p>`).join('')}</blockquote>`;
    $('box-text').scrollTop = 0;
    typeInto($('box-text'), html);
    $('box-count').textContent = `${bi + 1} of ${seq.length}`;
    const frac = seq.length > 1 ? bi / (seq.length - 1) : 1;
    $('box-progress').style.width = (frac * 100) + '%';
    autosave(x.i, frac);
  };
  const boxStep = d => {
    if (current !== 'v-box') return;
    if (d > 0 && typing) { finishTyping(); return; }
    const k = idxOf(chapter.id);
    if (d > 0 && bi >= seq.length) { if (k < book.chapters.length - 1) openChapter(book.chapters[k + 1].id, 0); return; }
    if (d < 0 && bi === 0) { if (k > 0) openChapter(book.chapters[k - 1].id, 'last'); return; }
    bi = Math.max(0, Math.min(seq.length, bi + d));
    sfx.key();
    showBox();
  };
  const renderBox = (c, anchor) => {
    $('box-title').textContent = chromeTitle(c);
    seq = c.items.map((it, i) => ({ it, i })).filter(x => x.it[0] !== 'hr');
    if (anchor === 'last') bi = seq.length - 1;
    else { const k = seq.findIndex(x => x.i >= (anchor || 0)); bi = k < 0 ? 0 : k; }
    showBox();
  };

  const openChapter = async (id, anchor) => {
    if (!byId(id)) return nav('files');
    let c;
    try { c = await getChapter(id); } catch { toast('Could not load this file'); return; }
    await veil(() => {
      chapter = c;
      finishTyping();
      if (location.hash.slice(1) !== id) history.pushState(null, '', '#' + id);
      if (set.mode === 'box') { show('v-box'); scrollTo(0, 0); renderBox(c, anchor); }
      else { show('v-read'); renderRead(c, anchor); }
      document.title = `${c.label}${c.title ? ': ' + c.title : ''} · NOCTYRINE`;
    });
    sfx.paper();
    const n = book.chapters[idxOf(id) + 1];
    if (n) setTimeout(() => getChapter(n.id).catch(() => {}), 1500);
  };

  const nav = async to => {
    await veil(() => {
      chapter = null; cols = null; finishTyping();
      $('sheet-ribbon').hidden = true;
      if (to === 'files') {
        if (location.hash !== '#files') history.pushState(null, '', '#files');
        renderList(); show('v-list');
        const r = picked && $('r-' + picked);
        requestAnimationFrame(() => { if (r && !wide()) r.scrollIntoView({ block: 'center' }); else scrollTo(0, 0); });
        document.title = 'Case index · NOCTYRINE';
      } else {
        if (location.hash && location.hash !== '#cover') history.pushState(null, '', '#cover');
        renderCover(); show('v-cover'); scrollTo(0, 0);
        document.title = 'NOCTYRINE';
      }
    });
  };

  const route = () => {
    const h = location.hash.slice(1);
    if (h && byId(h)) { if (!chapter || chapter.id !== h) openChapter(h, resumeAt(h)); }
    else if (h === 'files') { if (current !== 'v-list') nav('files'); }
    else if (current !== 'v-cover') nav('cover');
  };

  const openSettings = () => { $('settings').hidden = false; $('set-close').focus(); };
  const closeSettings = () => { $('settings').hidden = true; };

  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) { sfx.key(); nav(g.dataset.go); return; }
    if (e.target.closest('[data-open=settings]')) { sfx.key(); openSettings(); return; }
    if (e.target.closest('.music-btn')) {
      set.music = bgm.paused ? 'on' : 'off'; save('set', set); applySet(); syncMusic();
      removeEventListener('pointerdown', firstGesture, true);
      removeEventListener('keydown', firstGesture, true);
    }
  });
  document.querySelectorAll('.opts').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const key = g.dataset.key, before = set[key];
    let anchor = null;
    if (chapter) anchor = hereAnchor();
    set[key] = b.dataset.v; save('set', set); applySet(); sfx.key();
    if (key === 'music') syncMusic();
    if (!chapter || before === set[key]) return;
    if (key === 'mode') {
      if (set.mode === 'box') { cols = null; show('v-box'); renderBox(chapter, anchor); }
      else { show('v-read'); renderRead(chapter, anchor); }
    } else if (key === 'size' && set.mode === 'sheet') requestAnimationFrame(() => layoutSheet(anchor));
  }));
  $('volume').addEventListener('input', e => { set.volume = +e.target.value; bgm.volume = set.volume / 100; save('set', set); });
  $('set-close').onclick = () => { sfx.key(); closeSettings(); };
  $('settings').addEventListener('click', e => { if (e.target.id === 'settings') closeSettings(); });

  const dragOn = el => {
    let id = null, sx = 0, sy = 0, bx = 0, by = 0, moved = false;
    const inTray = !!el.closest('.props');
    const begin = (x, y) => {
      sx = x; sy = y; moved = false;
      bx = parseFloat(el.style.getPropertyValue('--dx')) || 0;
      by = parseFloat(el.style.getPropertyValue('--dy')) || 0;
    };
    const lift = () => { moved = true; el.classList.add('held'); sfx.paper(); };
    const moveTo = (x, y) => {
      const dx = bx + x - sx, dy = by + y - sy;
      el.style.setProperty('--dx', dx + 'px'); el.style.setProperty('--dy', dy + 'px');
      const r = el.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      const fx = cx < 10 ? 10 - cx : cx > innerWidth - 10 ? innerWidth - 10 - cx : 0;
      const fy = cy < 10 ? 10 - cy : cy > innerHeight - 10 ? innerHeight - 10 - cy : 0;
      if (fx || fy) { el.style.setProperty('--dx', dx + fx + 'px'); el.style.setProperty('--dy', dy + fy + 'px'); }
    };
    const drop = () => el.classList.remove('held');
    el.addEventListener('pointerdown', e => {
      if (e.button > 0 || e.target.closest('button') || (inTray && e.pointerType === 'touch')) return;
      id = e.pointerId; begin(e.clientX, e.clientY);
      el.setPointerCapture(id);
      e.preventDefault();
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) > 4) lift();
      if (moved) moveTo(e.clientX, e.clientY);
    });
    const end = e => { if (e.pointerId === id) { id = null; drop(); } };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    if (!inTray) return;
    let timer = null, held = false;
    el.addEventListener('touchstart', e => {
      if (e.touches.length > 1) return;
      const t = e.touches[0];
      begin(t.clientX, t.clientY); held = false;
      clearTimeout(timer);
      timer = setTimeout(() => { held = true; lift(); }, 320);
    }, { passive: true });
    el.addEventListener('touchmove', e => {
      const t = e.touches[0];
      if (held) { e.preventDefault(); moveTo(t.clientX, t.clientY); }
      else if (Math.hypot(t.clientX - sx, t.clientY - sy) > 8) clearTimeout(timer);
    }, { passive: false });
    const tEnd = () => { clearTimeout(timer); if (held) { held = false; drop(); } };
    el.addEventListener('touchend', tEnd);
    el.addEventListener('touchcancel', tEnd);
    el.addEventListener('contextmenu', e => e.preventDefault());
  };
  document.querySelectorAll('.drag').forEach(dragOn);

  $('redfolder').addEventListener('click', () => { sfx.paper(); nav('files'); });
  $('open-note').addEventListener('click', () => { sfx.paper(); nav('files'); });
  $('open-bm').addEventListener('click', () => { if (bm && byId(bm.id)) { sfx.paper(); openChapter(bm.id, bm.i); } });
  $('cover-settings').addEventListener('click', () => { sfx.key(); openSettings(); });
  $('id-open').addEventListener('click', () => { sfx.key(); openChapter(picked, resumeAt(picked)); });
  $('id-mark').addEventListener('click', () => { sfx.key(); if (bm) openChapter(bm.id, bm.i); });
  $('sb-open').addEventListener('click', () => { sfx.key(); if (bm) openChapter(bm.id, bm.i); });
  document.querySelectorAll('.mark-btn').forEach(b => b.addEventListener('click', toggleMark));

  $('pg-prev').onclick = () => turn(-1);
  $('pg-next').onclick = () => turn(1);
  const frame = $('frame');
  let sx = 0, sy = 0, st = 0;
  frame.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; st = Date.now(); });
  frame.addEventListener('pointerup', e => {
    if (set.mode !== 'sheet' || e.target.closest('button')) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { turn(dx < 0 ? 1 : -1); return; }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && Date.now() - st < 400 && !String(getSelection())) {
      const r = frame.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x > .72) turn(1); else if (x < .28) turn(-1);
    }
  });
  $('box').addEventListener('click', e => { if (!e.target.closest('button')) boxStep(1); });
  $('box-prev').addEventListener('click', () => boxStep(-1));
  $('box-next').addEventListener('click', () => boxStep(1));

  addEventListener('keydown', e => {
    if (!$('settings').hidden) { if (e.key === 'Escape') closeSettings(); return; }
    if (e.target.closest && e.target.closest('input')) return;
    if (current === 'v-read' && set.mode === 'sheet') {
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); turn(1); }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); turn(-1); }
    }
    if (current === 'v-box' && !e.target.closest('button')) {
      if (['ArrowRight', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); boxStep(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); boxStep(-1); }
    }
    if (current === 'v-list' && wide() && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const k = idxOf(picked) + (e.key === 'ArrowDown' ? 1 : -1);
      if (book.chapters[k]) { e.preventDefault(); pick(book.chapters[k].id); $('r-' + picked).focus(); sfx.tick(); }
    }
    if (e.key === 'Escape' && (current === 'v-read' || current === 'v-box')) nav('files');
  });

  let rz;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { if (current === 'v-read' && set.mode === 'sheet' && cols) layoutSheet(anchorOnPage()); }, 150);
  });
  addEventListener('popstate', route);

  applySet();
  fetch('data/index.json').then(r => r.json()).then(b => {
    book = b;
    renderCover();
    show('v-cover');
    route();
  }).catch(() => { toast('Could not load the case files'); });
})();
