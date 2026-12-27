/* ==========================================================================
   Naruto ACG Archive · experience layer
   Runs after all legacy inline scripts. Purely progressive enhancement:
   - keeps data, sync keys, detail page and filters untouched
   - adds poster-wall view, hot sort, gacha reveal, load feedback, petals
   ========================================================================== */
(function () {
  'use strict';
  if (window.__acgEnhanceLoaded) return;
  window.__acgEnhanceLoaded = true;

  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ---------------------------------------------------------------------
     0. Respect the user's custom background, let our theme show otherwise
     --------------------------------------------------------------------- */
  var BG_KEY = 'naruto_bg';
  function syncBodyBg() {
    var hasCustom = false;
    try { hasCustom = !!localStorage.getItem(BG_KEY); } catch (e) {}
    if (!hasCustom) {
      document.body.classList.remove('has-custom-bg');
      if (document.body.style.backgroundImage || document.body.style.backgroundColor) {
        document.body.style.backgroundImage = '';
        document.body.style.backgroundColor = '';
      }
    } else {
      document.body.classList.add('has-custom-bg');
    }
  }
  syncBodyBg();
  if (window.MutationObserver) {
    new MutationObserver(function () {
      var urlish = document.body.style.backgroundImage && document.body.style.backgroundImage !== 'none';
      if (!urlish) syncBodyBg();
    }).observe(document.body, { attributes: true, attributeFilter: ['style'] });
  }

  /* ---------------------------------------------------------------------
     1. Sakura petals + reading progress + loading bars
     --------------------------------------------------------------------- */
  if (!reduceMotion) {
    var petals = document.createElement('div');
    petals.id = 'acgPetals';
    petals.setAttribute('aria-hidden', 'true');
    var count = window.innerWidth < 700 ? 7 : 14;
    for (var p = 0; p < count; p++) {
      var petal = document.createElement('span');
      petal.className = 'petal';
      var s = (6 + Math.random() * 9).toFixed(1) + 'px';
      petal.style.setProperty('--x', (Math.random() * 100).toFixed(2) + 'vw');
      petal.style.setProperty('--s', s);
      petal.style.setProperty('--d', (15 + Math.random() * 16).toFixed(1) + 's');
      petal.style.setProperty('--delay', '-' + (Math.random() * 30).toFixed(1) + 's');
      petal.style.setProperty('--sway', ((Math.random() * 2 - 1) * 90).toFixed(0) + 'px');
      petal.style.setProperty('--o', (0.16 + Math.random() * 0.28).toFixed(2));
      petals.appendChild(petal);
    }
    document.body.insertBefore(petals, document.body.firstChild);
  }

  var scrollLine = document.createElement('div');
  scrollLine.id = 'acgScrollLine';
  scrollLine.setAttribute('aria-hidden', 'true');
  document.body.appendChild(scrollLine);

  var loader = document.createElement('div');
  loader.id = 'acgLoader';
  loader.setAttribute('aria-hidden', 'true');
  loader.innerHTML = '<i></i>';
  document.body.appendChild(loader);

  var loadTip = document.createElement('div');
  loadTip.id = 'acgLoadTip';
  loadTip.setAttribute('role', 'status');
  loadTip.innerHTML = '<span class="acg-spinner"></span><span class="txt">正在加载数据…</span>';
  document.body.appendChild(loadTip);

  var scrollRaf = null;
  function updateScrollLine() {
    scrollRaf = null;
    var doc = document.documentElement;
    var max = Math.max(1, doc.scrollHeight - window.innerHeight);
    var pos = Math.min(1, Math.max(0, (window.scrollY || doc.scrollTop || 0) / max));
    scrollLine.style.transform = 'scaleX(' + pos.toFixed(4) + ')';
  }
  window.addEventListener('scroll', function () { if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollLine); }, { passive: true });
  window.addEventListener('resize', updateScrollLine, { passive: true });
  updateScrollLine();

  var loadingCount = 0, loadingLabel = '';
  function renderLoading() {
    document.body.classList.toggle('acg-loading', loadingCount > 0);
    var t = loadTip.querySelector('.txt');
    if (t) t.textContent = loadingLabel || '正在加载分类数据…';
  }
  function setLoading(delta, label) {
    loadingCount = Math.max(0, loadingCount + delta);
    if (label) loadingLabel = label;
    renderLoading();
  }
  // wrap the lazy loader so every on-demand category load shows visible feedback
  (function installLoadTracker() {
    var orig = window.__loadCat;
    if (typeof orig !== 'function') return;
    window.__loadCat = function (cat) {
      setLoading(1, '正在加载「' + cat + '」数据…');
      var promise;
      try { promise = orig.apply(this, arguments); }
      catch (e) { setLoading(-1); throw e; }
      setTimeout(function () { try { if (typeof window.render === 'function') window.render(); } catch (e) {} }, 0);
      Promise.resolve(promise).then(function () { setLoading(-1); }, function () { setLoading(-1); });
      return promise;
    };
  })();
  if (typeof resources !== 'undefined' && resources.length === 0) {
    setLoading(1, '正在加载游戏数据…');
    var bootTries = 0;
    var bootTimer = setInterval(function () {
      bootTries++;
      if (resources.length > 0 || bootTries > 240) { clearInterval(bootTimer); setLoading(-1); }
    }, 100);
  }

  /* ---------------------------------------------------------------------
     2. Header: category menu, quick theme switch, icons, tools panel
     --------------------------------------------------------------------- */
  var navEl = document.querySelector('.nav');
  var menuEl = $('menu');
  if (menuEl) {
    var cats = ['游戏', '动漫', '漫画', '书籍', '音乐', '三次元', '人物'];
    menuEl.innerHTML = '';
    cats.forEach(function (name) {
      var wrap = document.createElement('div');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = name;
      btn.setAttribute('data-cat', name);
      btn.onclick = function () {
        menuEl.classList.remove('open');
        if (typeof window.pickCategory === 'function') window.pickCategory(name);
      };
      wrap.appendChild(btn);
      menuEl.appendChild(wrap);
    });
  }
  var util = $('utilPanel');
  if (util && !util.querySelector('.util-title')) {
    var utilTitle = document.createElement('div');
    utilTitle.className = 'util-title';
    utilTitle.textContent = 'Manage · 管理';
    util.insertBefore(utilTitle, util.firstChild);
  }
  var avatarEl = $('navAvatar');
  var quickTheme = null;
  if (navEl && avatarEl) {
    quickTheme = document.createElement('button');
    quickTheme.type = 'button';
    quickTheme.id = 'acgThemeQuick';
    quickTheme.className = 'acg-icon-btn';
    navEl.insertBefore(quickTheme, avatarEl);
    quickTheme.addEventListener('click', function () {
      var real = $('themeBtn');
      if (real) real.click();
      setTimeout(updateThemeQuick, 0);
    });
  }
  function updateThemeQuick() {
    if (!quickTheme) return;
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    quickTheme.textContent = dark ? '☀' : '☾';
    quickTheme.title = dark ? '切换到浅色主题' : '切换到深色主题';
    quickTheme.setAttribute('aria-label', quickTheme.title);
  }
  updateThemeQuick();
  if (window.MutationObserver) {
    new MutationObserver(updateThemeQuick).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  var goBtn = document.querySelector('.search-go');
  if (goBtn) {
    goBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.6-3.6"></path></svg>';
    goBtn.setAttribute('aria-label', '搜索');
  }
  var scopeEl = document.querySelector('.search-scope');
  if (scopeEl) { scopeEl.textContent = '全站'; scopeEl.title = '全站搜索：会自动加载全部分类数据'; }

  /* ---------------------------------------------------------------------
     3. View switcher (poster wall by default, remembered) + hot sort
     --------------------------------------------------------------------- */
  var savedView = null;
  try { savedView = localStorage.getItem('naruto_view'); } catch (e) {}
  if ((savedView === 'grid' || savedView === 'list') && typeof state !== 'undefined') {
    state.view = savedView;
    if (typeof window.syncControls === 'function') { try { window.syncControls(); } catch (e) {} }
  }
  var origSetView = window.setView;
  if (typeof origSetView === 'function') {
    window.setView = function (v) {
      try { localStorage.setItem('naruto_view', v); } catch (e) {}
      return origSetView.apply(this, arguments);
    };
  }
  var vg = $('viewGrid'), vl = $('viewList');
  if (vg) { vg.innerHTML = '▦ 海报墙'; vg.title = '海报墙视图：封面卡片'; }
  if (vl) { vl.innerHTML = '☰ 列表'; vl.title = '列表视图：紧凑浏览'; }

  var sortSel = $('fSort');
  if (sortSel && !sortSel.querySelector('option[value="hot"]')) {
    var hotOpt = document.createElement('option');
    hotOpt.value = 'hot';
    hotOpt.textContent = '排序：热度最高';
    sortSel.appendChild(hotOpt);
  }
  function heatOf(r) {
    var note = String((r && r.note) || '');
    var m = note.match(/浏览\s*([\d,]+)/);
    if (m) return parseInt(m[1].replace(/,/g, ''), 10) || 0;
    m = note.match(/([\d,]+)\s*人(?:看过|读过|听过|收藏)/);
    if (m) return parseInt(m[1].replace(/,/g, ''), 10) || 0;
    return 0;
  }
  var prevFiltered = window.filtered;
  if (typeof prevFiltered === 'function') {
    window.filtered = function () {
      var list = prevFiltered.apply(this, arguments);
      if (typeof state !== 'undefined' && state.sort === 'hot') {
        list = list.slice().sort(function (a, b) {
          return (heatOf(b) - heatOf(a)) || ((Number(b.rating) || 0) - (Number(a.rating) || 0));
        });
      }
      return list;
    };
  }

  /* ---------------------------------------------------------------------
     4. Cards: semantic hooks, colored category badges, clickable covers
     --------------------------------------------------------------------- */
  var prevCard = window.cardHTML;
  if (typeof prevCard === 'function') {
    window.cardHTML = function (r, idx) {
      var html = prevCard.apply(this, arguments);
      if (typeof html !== 'string') return html;
      if (html.indexOf('<article class="bgm-row') === 0) {
        html = '<article data-id="' + esc(String(r.id)) + '" class="bgm-row' + html.slice('<article class="bgm-row'.length);
      }
      html = html.replace('<span class="bgm-cat">', '<span class="bgm-cat" data-cat="' + esc(r.category || '') + '">');
      html = html.replace(/<img src="/g, '<img decoding="async" src="');
      return html;
    };
  }
  var gridEl = $('grid');
  if (gridEl) {
    gridEl.addEventListener('click', function (e) {
      var cover = e.target && e.target.closest ? e.target.closest('.bgm-cover') : null;
      if (!cover) return;
      var row = cover.closest('.bgm-row[data-id]');
      if (row && typeof window.openDetail === 'function') window.openDetail(row.getAttribute('data-id'));
    });
  }

  /* ---------------------------------------------------------------------
     5. Render post-processing: accurate load status, skeleton, header pill
     --------------------------------------------------------------------- */
  function skeletonHTML() {
    var out = '';
    for (var i = 0; i < 8; i++) out += '<div class="acg-skel" aria-hidden="true"><div class="acg-skel-cover"></div><div class="acg-skel-line"></div><div class="acg-skel-line short"></div></div>';
    return out;
  }
  function afterRender() {
    var grid = $('grid');
    var rc = $('resultCount');
    if (!grid) return;
    var loadingNow = document.body.classList.contains('acg-loading');
    var catLoading = !!(window.__catIndex && typeof state !== 'undefined' && state.category && !state.q && !state.favOnly && window.__loadedCats && window.__loadedCats[state.category] === 'loading');
    var bootLoading = loadingNow && resources.length === 0;
    if ((catLoading || bootLoading) && !grid.querySelector('.bgm-row')) {
      grid.innerHTML = skeletonHTML();
      if (rc) rc.textContent = bootLoading ? '正在连接资料库…' : '正在加载「' + state.category + '」资源…';
    }
    var oc = $('onlineCount');
    if (oc) {
      if (window.__catIndex && typeof resources !== 'undefined') {
        var total = Number(window.__catTotal) || resources.length;
        oc.textContent = '已加载 ' + resources.length.toLocaleString() + ' / ' + total.toLocaleString() + ' 条';
        oc.title = '当前已加载 ' + resources.length + ' 条，全站共 ' + total + ' 条';
      } else if (typeof resources !== 'undefined') {
        oc.textContent = '共 ' + resources.length.toLocaleString() + ' 条';
      }
    }
    var si = $('searchInput');
    if (si && window.__catTotal) si.placeholder = '搜索 ' + Number(window.__catTotal).toLocaleString() + ' 部作品、标签或备注…';
    if (menuEl && typeof state !== 'undefined') {
      menuEl.querySelectorAll('button[data-cat]').forEach(function (b) {
        b.classList.toggle('on', !state.favOnly && state.category === b.getAttribute('data-cat'));
      });
    }
    // show the full category index even while only one category is loaded
    var ss = $('sideStats');
    if (ss && window.__catIndex && window.__catFiles) {
      var statsHtml = Object.keys(window.__catFiles).map(function (c) {
        return '<li><a onclick="pickCategory(' + jsq(c) + ')">' + esc(c) + '</a><span>' + (Number(window.__catCounts[c]) || 0).toLocaleString() + '</span></li>';
      }).join('') + '<li><span>全部</span><span>' + (Number(window.__catTotal) || 0).toLocaleString() + '</span></li>';
      ss.innerHTML = statsHtml;
      ss._html = statsHtml; // keep the legacy setHTML cache in sync
    }
    updateThemeQuick();
    updateScrollLine();
  }
  var prevRender = window.render;
  if (typeof prevRender === 'function') {
    window.render = function () {
      var ret = prevRender.apply(this, arguments);
      try { afterRender(); } catch (e) { if (window.console) console.warn('[acg] afterRender', e); }
      return ret;
    };
  }
  try { if (typeof window.render === 'function') window.render(); } catch (e) {}

  /* ---------------------------------------------------------------------
     6. Gacha reveal for "来一发！！！"
     --------------------------------------------------------------------- */
  (function initGacha() {
    var overlay = document.createElement('div');
    overlay.id = 'acgGacha';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '随机抽签');
    overlay.innerHTML =
      '<div class="acg-gacha-card" data-rarity="drawing">' +
        '<button type="button" class="acg-gacha-close" aria-label="关闭抽签">✕</button>' +
        '<div class="acg-gacha-head">Naruto Gacha · 命运抽签</div>' +
        '<div class="acg-gacha-rarity">✦ ✦ ✦</div>' +
        '<div class="acg-gacha-cover-wrap"><img alt="" referrerpolicy="no-referrer"><div class="acg-gacha-ph">✿</div></div>' +
        '<h2 class="acg-gacha-title">正在打开卡池…</h2>' +
        '<div class="acg-gacha-sub"></div>' +
        '<div class="acg-gacha-tags"></div>' +
        '<div class="acg-gacha-actions">' +
          '<button type="button" class="acg-gacha-detail">查看详情 →</button>' +
          '<button type="button" class="acg-gacha-again">再抽一次 ↻</button>' +
        '</div>' +
        '<p class="acg-gacha-note">✦ 今天的欧气，会落在谁身上呢 ✦</p>' +
      '</div>';
    document.body.appendChild(overlay);
    var card = overlay.querySelector('.acg-gacha-card');
    var rarityEl = overlay.querySelector('.acg-gacha-rarity');
    var titleEl = overlay.querySelector('.acg-gacha-title');
    var subEl = overlay.querySelector('.acg-gacha-sub');
    var tagsEl = overlay.querySelector('.acg-gacha-tags');
    var noteEl = overlay.querySelector('.acg-gacha-note');
    var coverWrap = overlay.querySelector('.acg-gacha-cover-wrap');
    var imgEl = overlay.querySelector('.acg-gacha-cover-wrap img');
    var detailBtn = overlay.querySelector('.acg-gacha-detail');
    var againBtn = overlay.querySelector('.acg-gacha-again');
    var closeBtn = overlay.querySelector('.acg-gacha-close');
    var busy = false, currentPick = null, lastOverflow = '';
    imgEl.addEventListener('error', function () { if (!card.classList.contains('drawing')) coverWrap.classList.add('no-img'); });

    function rarityOf(r) {
      var x = Number(r && r.rating) || 0;
      if (x >= 9) return ['SSR', 'UR 级邂逅 · 欧气爆发', '欧气爆发！这是命运级别的相遇'];
      if (x >= 8) return ['SR', 'SR 级邂逅 · 闪闪发光', '心跳加速！今天的手气相当不错'];
      if (x >= 6) return ['R', 'R 级邂逅 · 值得一看', '不错的邂逅，也许正是你想找的宝藏'];
      return ['N', 'N 级邂逅 · 冷门宝藏', '奇妙的相遇，冷门宝藏也值得被看见'];
    }
    function resetDrawing() {
      card.classList.add('drawing');
      card.setAttribute('data-rarity', 'drawing');
      rarityEl.innerHTML = '✦ ✦ ✦';
      titleEl.textContent = '命运抽签中…';
      subEl.innerHTML = '<span>正在从卡池里翻找你的缘分</span>';
      tagsEl.innerHTML = '';
      noteEl.textContent = '✦ 今天的欧气，会落在谁身上呢 ✦';
      coverWrap.classList.add('no-img');
      imgEl.removeAttribute('src');
      imgEl.alt = '';
      currentPick = null;
    }
    function showError(msg) {
      card.classList.remove('drawing');
      card.setAttribute('data-rarity', 'N');
      rarityEl.innerHTML = '……<small>卡池暂时走丢了</small>';
      titleEl.textContent = msg || '抽签失败，请稍后再试';
      subEl.innerHTML = '<span>检查网络连接后再抽一次吧</span>';
      tagsEl.innerHTML = '';
      noteEl.textContent = '✦ 别灰心，下一次好运正在路上 ✦';
      coverWrap.classList.add('no-img');
    }
    function reveal(r) {
      var info = rarityOf(r);
      card.classList.remove('drawing');
      card.setAttribute('data-rarity', info[0]);
      rarityEl.innerHTML = info[0] + '<small>' + info[1] + '</small>';
      titleEl.textContent = r.name || '未命名作品';
      var cat = r.category ? '<span class="gacha-cat">' + esc(r.category) + '</span>' : '';
      var rating = Number(r.rating) > 0 ? window.stars(r.rating) : '<span>暂无评分</span>';
      subEl.innerHTML = cat + rating;
      tagsEl.innerHTML = (r.tags || []).slice(0, 5).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
      noteEl.textContent = '✦ ' + info[2] + ' ✦';
      if (r.cover) {
        coverWrap.classList.remove('no-img');
        imgEl.alt = (r.name || '') + ' 封面';
        imgEl.src = r.cover;
        imgEl.onerror = function () {
          if (!this.dataset.r) {
            this.dataset.r = 1;
            this.src = this.src.replace('/r/400/', '/');
          } else {
            coverWrap.classList.add('no-img');
          }
        };
      } else {
        coverWrap.classList.add('no-img');
      }
    }
    function openOverlay() {
      if (!overlay.classList.contains('open')) lastOverflow = document.body.style.overflow || '';
      overlay.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
    function closeGacha() {
      overlay.classList.remove('open');
      card.classList.remove('drawing');
      document.body.style.overflow = lastOverflow || '';
    }
    async function choose() {
      if (!window.__catIndex || !window.__catTotal || !window.__catFiles) {
        if (!resources || !resources.length) return null;
        return { r: resources[Math.floor(Math.random() * resources.length)], pool: resources };
      }
      var cats = Object.keys(window.__catFiles);
      var total = 0;
      cats.forEach(function (c) { total += Number(window.__catCounts[c]) || 0; });
      if (!total) return null;
      var x = Math.random() * total, cat = cats[cats.length - 1];
      for (var i = 0; i < cats.length; i++) {
        x -= (Number(window.__catCounts[cats[i]]) || 0);
        if (x <= 0) { cat = cats[i]; break; }
      }
      if (window.__loadedCats[cat] !== true) {
        var ok = await window.__loadCat(cat);
        if (!ok) return null;
        if (typeof window.render === 'function') window.render();
      }
      var pool = resources.filter(function (r) { return r.category === cat; });
      if (!pool.length) pool = resources;
      if (!pool.length) return null;
      return { r: pool[Math.floor(Math.random() * pool.length)], pool: pool };
    }
    window.randomPick = async function () {
      if (busy) return;
      busy = true;
      openOverlay();
      resetDrawing();
      try {
        var picked = await choose();
        if (!picked || !picked.r) { showError('卡池暂时走丢了…'); busy = false; return; }
        var r = picked.r, pool = picked.pool && picked.pool.length ? picked.pool : [r];
        if (!reduceMotion) {
          for (var i = 0; i < 12; i++) {
            var cand = pool[Math.floor(Math.random() * pool.length)];
            titleEl.textContent = (cand && cand.name) ? cand.name : '……';
            rarityEl.textContent = i % 2 ? '✦ ✧ ✦' : '✧ ✦ ✧';
            await sleep(58 + i * 7);
          }
        }
        currentPick = r;
        reveal(r);
        busy = false;
        try { detailBtn.focus({ preventScroll: true }); } catch (e) {}
      } catch (err) {
        showError('抽签时遇到了一点小意外…');
        busy = false;
      }
    };
    detailBtn.addEventListener('click', function () {
      if (!currentPick) return;
      var id = currentPick.id;
      closeGacha();
      if (typeof window.openDetail === 'function') window.openDetail(id);
    });
    againBtn.addEventListener('click', function () { if (!busy) window.randomPick(); });
    closeBtn.addEventListener('click', closeGacha);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeGacha(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('open')) closeGacha();
    });
  })();
})();
