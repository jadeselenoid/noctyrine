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

  const views = ['v-cover', 'v-list', 'v-read', 'v-box', 'v-map', 'v-evid', 'v-cast'];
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
      $('sb-title').textContent = c.label + (c.title ? ' - ' + c.title : '');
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
  const headHTML = c => `${sceneHTML(c)}<div class="s-head" lang="en"><span>File ${pad(idxOf(c.id) + 1)}</span><span>About ${c.min} min</span></div>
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
    if (f !== prog[chapter.id]) { prog[chapter.id] = f; save('prog', prog); maskUI(); }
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

  const chromeTitle = c => c.label + (c.title ? ' - ' + c.title : '');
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
      if (to === 'map' || to === 'evid' || to === 'cast') {
        const h = to === 'map' ? '#map' : to === 'evid' ? '#evidence' : '#characters';
        if (location.hash !== h) history.pushState(null, '', h);
        if (to === 'map') { renderMap(); show('v-map'); }
        else if (to === 'evid') { renderEvid(); show('v-evid'); }
        else { renderCast(); show('v-cast'); }
        scrollTo(0, 0);
        document.title = (to === 'map' ? 'Map of the case' : to === 'evid' ? 'Evidence' : 'Characters') + ' · NOCTYRINE';
      } else if (to === 'files') {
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
    if (!book) return;
    const h = location.hash.slice(1);
    if (h && byId(h)) { if (!chapter || chapter.id !== h) openChapter(h, resumeAt(h)); }
    else if (h === 'map') { if (current !== 'v-map') nav('map'); }
    else if (h === 'evidence') { if (current !== 'v-evid') nav('evid'); }
    else if (h === 'characters') { if (current !== 'v-cast') nav('cast'); }
    else if (h === 'files') { if (current !== 'v-list') nav('files'); }
    else if (current !== 'v-cover') nav('cover');
  };

  let dossier = null, mapWorld = 'atas', mapExtras = false, mapPick = null;
  let cast = null;

  const renderCast = () => {
    if (!cast) { toast('Could not load the characters'); return; }
    const big = (cast.featured || []).filter(c => opened(c.from));
    const mini = (cast.others || []).filter(c => opened(c.from));
    const total = (cast.featured || []).length + (cast.others || []).length;
    $('castgrid').innerHTML = big.map((c, i) => `<article class="ch${i % 2 ? ' flip' : ''}">
      <div class="ch-art"><img src="${esc(c.img)}" alt="${esc(c.name)}" loading="lazy" decoding="async" width="760" height="980"></div>
      <div class="ch-txt">
        <p class="ch-kick">${esc(c.kicker)}</p>
        <h3 class="ch-name" lang="id">${esc(c.name)}</h3>
        <p class="ch-meta">${esc(c.meta)}</p>
        ${c.body.map(t => `<p lang="id">${esc(t)}</p>`).join('')}
      </div>
    </article>`).join('');
    $('castmini').innerHTML = mini.map(c => `<article class="chm">
      <span class="chm-mono" aria-hidden="true">${esc(c.name.replace(/[^A-Za-z]/g, '').charAt(0) || '\u00b7')}</span>
      <p class="ch-kick">${esc(c.kicker)}</p>
      <h4 class="chm-name" lang="id">${esc(c.name)}</h4>
      <p lang="id">${esc(c.body)}</p>
    </article>`).join('');
    $('castmore').hidden = !mini.length;
    $('cast-empty').hidden = !!(big.length || mini.length);
    $('cast-count').textContent = `${big.length + mini.length} of ${total}`;
  };

  const opened = id => id in pos || (prog[id] || 0) > 0;
  const sceneHTML = c => {
    const sc = dossier && dossier.scenes && dossier.scenes[c.id];
    return sc ? `<div class="scene" style="--scene:url(img/scenes/${sc}.svg)" aria-hidden="true"></div>` : '';
  };

  const maskSVG = `<svg viewBox="0 0 40 54" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g class="mk-half mk-l"><path d="M20 3C12 3 6 10 6 21c0 15 7 30 14 30"/><path d="M9 22c2-3 6-3 8 0-2 3-6 3-8 0z"/></g><g class="mk-half mk-r"><path d="M20 3c8 0 14 7 14 18 0 15-7 30-14 30"/><path d="M23 22c2-3 6-3 8 0-2 3-6 3-8 0z"/></g><g class="mk-cracks" stroke-width="1.1"><path d="M20 3v10"/><path d="M20 13l-5 7"/><path d="M15 20l3 9"/><path d="M18 29l-6 6"/><path d="M20 13l6 6"/><path d="M26 19l-3 10"/><path d="M23 29l7 5"/><path d="M18 29l2 13"/></g></svg>`;
  const maskUI = () => {
    if (!book) return;
    const total = book.chapters.length;
    const done = book.chapters.filter(c => (prog[c.id] || 0) >= .98).length;
    const k = done ? Math.max(1, Math.round(done / total * 8)) : 0;
    document.querySelectorAll('.maskmeter').forEach(m => {
      if (!m.firstChild) m.innerHTML = maskSVG;
      m.dataset.cracks = String(k);
      m.classList.toggle('broken', done === total && total > 0);
      m.title = `${done} of ${total} files closed`;
      m.setAttribute('aria-label', m.title);
    });
  };

  const ASSET = { mask: 'mask', notebook: 'notebook', knife: 'knife', ring: 'ring', candle: 'candle', bowl: 'bowl', cloth: 'cloth' };
  const ICON = {
    stain: '<path d="M30 52c-6-16 4-30 18-30s26 12 22 28-12 22-22 22-14-8-18-20z"/><path d="M58 76c6 2 8 8 4 12s-12 2-12-4 4-8 8-8z"/>',
    paper: '<path d="M24 14h40l14 14v58H24z"/><path d="M64 14v14h14"/><path d="M34 44h34M34 56h34M34 68h22"/>',
    salt: '<path d="M18 74c12-8 26-12 32-12s20 4 32 12"/><path d="M26 80c8-5 18-8 24-8s16 3 24 8"/><path d="M50 62V30"/><path d="M42 30h16l-4-12h-8z"/><path d="M34 48l6 6M66 48l-6 6"/>',
    wheel: '<circle cx="50" cy="52" r="28"/><circle cx="50" cy="52" r="9"/><path d="M50 24v12M50 68v12M22 52h12M66 52h12M30 32l9 9M70 32l-9 9M30 72l9-9M70 72l-9-9"/>',
    mirror: '<rect x="26" y="14" width="48" height="60" rx="4"/><rect x="33" y="21" width="34" height="46"/><path d="M38 64l22-38M50 64l16-28"/><path d="M34 82h32"/>',
    sigil: '<circle cx="50" cy="50" r="30"/><path d="M50 20l26 45H24z"/><path d="M50 50l20-12M50 50l-22 8M50 50v24"/><circle cx="78" cy="30" r="3"/>',
    silver: '<ellipse cx="50" cy="56" rx="32" ry="14"/><path d="M18 56c0 10 14 18 32 18s32-8 32-18"/><path d="M34 50c8-4 24-4 32 0"/><path d="M44 30c4-6 10-6 14 0s-2 10 2 14"/>',
    locket: '<circle cx="50" cy="60" r="20"/><path d="M50 40V30M38 26c4-8 20-8 24 0"/><path d="M42 54l8 8 10-12"/>',
    kettle: '<path d="M28 78c-4-18 2-32 22-32s26 14 22 32z"/><path d="M72 58c8 0 12 6 10 12s-8 8-12 6"/><path d="M40 46l-4-10h28l-4 10"/><path d="M46 36V26h8v10"/><path d="M24 82h52"/>',
    folder: '<path d="M18 30h26l8 10h30v46H18z"/><path d="M18 46h74"/><path d="M34 62h28M34 72h20"/>',
    thread: '<path d="M26 18c0 18 14 22 14 36S26 70 26 86"/><path d="M50 18c0 18 14 22 14 36s-14 16-14 32"/><path d="M74 18c0 18 8 22 8 36"/>',
    plate: '<ellipse cx="50" cy="66" rx="34" ry="12"/><path d="M16 66c0 8 16 14 34 14s34-6 34-14"/><path d="M22 60c0-16 12-28 28-28s28 12 28 28"/><path d="M50 32v-8"/>',
    box: '<path d="M20 36h60v48H20z"/><path d="M20 36l12-14h36l12 14"/><path d="M50 22v62"/><path d="M34 56h10M60 56h10"/>'
  };
  const ENV = ['paper', 'folder'];
  const artHTML = a => ASSET[a]
    ? `<span class="art" style="--art:url(img/${ASSET[a]}.svg)"></span>`
    : `<span class="art"><svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICON[a] || ICON.paper}</svg></span>`;

  const spotOf = id => dossier && (dossier.places.find(x => x.id === id) || (dossier.regions || []).find(x => x.id === id));
  const fromLine = id => { const c = byId(id); return c ? esc(c.label) + (c.title ? ' - ' + esc(c.title) : '') : ''; };

  const mapPinHTML = sp => {
    const on = opened(sp.from), reg = !!sp.reaper || sp.id.indexOf('w-') === 0;
    return `<button class="pin${reg ? ' reg' : ''}${on ? '' : ' off'}${mapPick === sp.id ? ' sel' : ''}" style="left:${sp.x}%;top:${sp.y}%" data-pin="${sp.id}" aria-label="${on ? esc(sp.name) : 'Locked'}"><i></i><span lang="id">${on ? esc(sp.name) : '?'}</span></button>`;
  };
  const renderMapNote = () => {
    const el = $('map-note'), sp = mapPick && spotOf(mapPick);
    if (!sp || !opened(sp.from)) {
      el.innerHTML = '<p class="t-small">Pick a mark on the map.</p>';
      return;
    }
    el.innerHTML = `<h3 lang="id">${esc(sp.name)}</h3>
      ${sp.reaper ? `<p class="t-small">Reaper: ${esc(sp.reaper)}</p>` : ''}
      <p class="d-from">${fromLine(sp.from)}</p>
      <p lang="id">${esc(sp.note)}</p>
      <button class="open-btn" data-ch="${sp.from}">Open this file ›</button>`;
    const b = el.querySelector('[data-ch]');
    if (b) b.onclick = () => { sfx.key(); openChapter(b.dataset.ch, resumeAt(b.dataset.ch)); };
  };
  const renderMap = () => {
    if (!dossier) { toast('Could not load the map'); return; }
    const places = dossier.places.filter(x => x.world === mapWorld);
    const regions = mapWorld === 'atas' && mapExtras ? (dossier.regions || []) : [];
    const sheet = $('mapsheet');
    sheet.dataset.world = mapWorld;
    sheet.innerHTML = regions.map(mapPinHTML).join('') + places.map(mapPinHTML).join('');
    $('map-count').textContent = `${places.filter(x => opened(x.from)).length} of ${places.length}`;
    $('map-world-name').textContent = mapWorld === 'atas' ? 'Ardhapura' : 'Nekhara';
    document.querySelectorAll('#map-world button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === mapWorld)));
    $('map-extras').setAttribute('aria-pressed', String(mapExtras));
    $('map-extras').hidden = mapWorld !== 'atas';
    if (mapPick && !spotOf(mapPick)) mapPick = null;
    renderMapNote();
  };

  const evCard = (it, i) => {
    const on = opened(it.from), no = `No. ${pad(i + 1)}`;
    if (!on) return `<div class="ev"><div class="card locked"><span class="bag"><span class="ev-no">${no}</span><span class="redact"></span><span class="qm">?</span><span class="ev-from">Not logged</span></span></div></div>`;
    const body = `<span class="ev-no">${no}</span><span class="ev-name" lang="id">${esc(it.name)}</span><span class="ev-from">${fromLine(it.from)}</span>`;
    const back = `<span class="hand" lang="id">${esc(it.note)}</span><span class="ev-open" data-ch="${it.from}">Open this file ›</span>`;
    if (ENV.indexOf(it.art) >= 0) {
      return `<div class="ev flat"><div class="card env" data-ev="${it.id}"><span class="letter">${back}</span><span class="pocket">${body}</span><i class="flap"></i><i class="seal"></i><button class="hit" aria-expanded="false"><span class="sr">${esc(it.name)}</span></button></div></div>`;
    }
    return `<div class="ev"><button class="card flip" data-ev="${it.id}" aria-pressed="false"><span class="face front">${artHTML(it.art)}${body}</span><span class="face back">${back}</span></button></div>`;
  };
  const renderEvid = () => {
    if (!dossier) { toast('Could not load the evidence'); return; }
    const list = dossier.evidence;
    $('evgrid').innerHTML = list.map(evCard).join('');
    $('evid-count').textContent = `${list.filter(it => opened(it.from)).length} of ${list.length}`;
  };

  $('mapsheet').addEventListener('click', e => {
    const b = e.target.closest('[data-pin]');
    if (!b) return;
    const sp = spotOf(b.dataset.pin);
    if (!sp) return;
    if (!opened(sp.from)) { sfx.tick(); toast('Not open yet'); return; }
    sfx.key();
    mapPick = sp.id;
    renderMap();
    if (!wide()) $('map-note').scrollIntoView({ block: 'nearest' });
  });
  $('map-world').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    sfx.key();
    mapWorld = b.dataset.v;
    mapPick = null;
    renderMap();
  });
  $('map-extras').addEventListener('click', () => { sfx.key(); mapExtras = !mapExtras; renderMap(); });
  $('evgrid').addEventListener('click', e => {
    const o = e.target.closest('.ev-open');
    if (o) { e.stopPropagation(); sfx.key(); openChapter(o.dataset.ch, resumeAt(o.dataset.ch)); return; }
    const b = e.target.closest('[data-ev]');
    if (!b) return;
    const card = b.closest('.card'), env = card.classList.contains('env');
    const flag = env ? card.querySelector('.hit') : b, key = env ? 'aria-expanded' : 'aria-pressed';
    const next = flag.getAttribute(key) !== 'true';
    flag.setAttribute(key, String(next));
    card.classList.toggle('on', next);
    sfx.paper();
  });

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
  Promise.all([
    fetch('data/index.json').then(r => r.json()),
    fetch('data/dossier.json').then(r => r.json()).catch(() => null),
    fetch('data/cast.json').then(r => r.json()).catch(() => null)
  ]).then(([b, d, ca]) => {
    book = b;
    dossier = d;
    cast = ca;
    renderCover();
    maskUI();
    show('v-cover');
    route();
  }).catch(() => { toast('Could not load the case files'); });
})();
