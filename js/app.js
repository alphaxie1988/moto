/* App flow: title → menu → intro card → countdown → play → result → (next) → licence result */
(function () {
  const U = LR.util;
  const $ = (s) => document.querySelector(s);
  const overlay = () => $('#overlay');

  /* ---------- Coach (original character, inline SVG) ---------- */
  function coach(mood = 'smile', size = 120, umbrella = false) {   // umbrella: on a rainy day the coach holds one (owner's request)
    const eyes = {
      happy: '<path d="M43 62 q6 -8 12 0" /><path d="M65 62 q6 -8 12 0" />',
      smile: '<ellipse cx="49" cy="60" rx="5" ry="7" class="f"/><ellipse cx="71" cy="60" rx="5" ry="7" class="f"/><circle cx="51" cy="57" r="2" fill="#fff"/><circle cx="73" cy="57" r="2" fill="#fff"/>',
      wow: '<circle cx="49" cy="60" r="7" class="f"/><circle cx="71" cy="60" r="7" class="f"/><circle cx="51" cy="57" r="2.5" fill="#fff"/><circle cx="73" cy="57" r="2.5" fill="#fff"/>',
      sad: '<path d="M43 58 q6 6 12 0" /><path d="M65 58 q6 6 12 0" /><path d="M42 50 l12 4" /><path d="M78 50 l-12 4" />',
    }[mood];
    const mouth = {
      happy: '<path d="M48 76 q12 16 24 0 z" fill="#d63a3a" stroke="#3a2a1a" stroke-width="3"/>',
      smile: '<path d="M50 77 q10 9 20 0" />',
      wow: '<ellipse cx="60" cy="80" rx="6" ry="8" fill="#d63a3a" stroke="#3a2a1a" stroke-width="3"/>',
      sad: '<path d="M50 83 q10 -8 20 0" />',
    }[mood];
    // the umbrella leans from the coach's right hand over the head; the picture grows upwards to fit it
    const brolly = umbrella ? `<g transform="rotate(-14 98 114)">
        <path d="M98 114 L98 -22" fill="none"/>
        <path d="M46 4 Q46 -44 98 -44 Q150 -44 150 4 Q137 -6 124 4 Q111 -6 98 4 Q85 -6 72 4 Q59 -6 46 4 Z" fill="#5ab0ff"/>
        <path d="M72 4 Q76 -30 98 -44 Q120 -30 124 4" fill="none" stroke-width="2.5"/>
        <circle cx="98" cy="-47" r="3" fill="#3a2a1a"/>
        <path d="M98 114 q0 9 -7 9" fill="none"/></g>` : '';
    const drops = umbrella ? '<g stroke="#5ab0ff" stroke-width="3" opacity=".8"><path d="M8 -10 l-3 9"/><path d="M14 30 l-3 9"/><path d="M118 40 l-3 9"/><path d="M4 70 l-3 9"/></g>' : '';
    const hand = umbrella ? '<path d="M84 104 Q96 104 99 112" fill="none" stroke-width="7" stroke="#2f6fe0"/><circle cx="98" cy="114" r="7" fill="#ffd7b5"/>' : '';
    const vb = umbrella ? '0 -54 126 192' : '0 0 120 138', w = umbrella ? size * (126 / 120) : size, h = umbrella ? size * (192 / 120) : size * 1.15;   // same scale as without
    return `<svg class="coach" width="${w}" height="${h}" viewBox="${vb}" aria-hidden="true">${drops}
      <g stroke="#3a2a1a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 138 Q20 102 60 100 Q100 102 102 138 Z" fill="#2f6fe0"/>
        <path d="M46 101 L60 118 L74 101" fill="#fff"/>
        <rect x="70" y="112" width="18" height="12" rx="3" fill="#ffd84d"/>
        <circle cx="60" cy="64" r="33" fill="#ffd7b5"/>
        <path d="M27 58 Q28 26 60 25 Q92 26 93 58 Q80 44 60 44 Q40 44 27 58 Z" fill="#ff5a3c"/>
        <path d="M86 50 Q104 50 108 58 Q96 60 88 57" fill="#ff5a3c"/>
        <circle cx="60" cy="27" r="5" fill="#ffd84d"/>
        <g fill="none" class="e">${eyes}</g>
        <circle cx="40" cy="72" r="6" fill="#ff9fb1" stroke="none" opacity=".8"/>
        <circle cx="80" cy="72" r="6" fill="#ff9fb1" stroke="none" opacity=".8"/>
        <g fill="none">${mouth}</g>
        ${hand}${brolly}
      </g>
    </svg>`;
  }

  /* ---------- looping gesture demos for the intro card ---------- */
  function demo(g) {
    if (g.demo === 'tilt') {
      return `<div class="demo"><div class="d-phone"><span>${g.icon}</span></div><div class="d-arrows"><span>↶</span><span>↷</span></div></div>`;
    }
    if (g.demo === 'clutch') {
      return `<div class="demo d-split">
        <div class="d-btn d-hold">BRAKE<i>👍</i></div>
        <div class="d-slider"><div class="d-knob"><i>👍</i></div></div></div>`;
    }
    if (g.demo === 'draw') {
      const cones = [30, 70, 110, 150].map((x, i) => `<path d="M${x} ${i % 2 ? 46 : 46} l-7 12 h14 z" fill="#ff7a1a" stroke="#3a2a1a" stroke-width="2"/>`).join('');
      return `<div class="demo"><svg viewBox="0 0 180 100" class="d-draw" aria-hidden="true">
        <line x1="0" y1="56" x2="180" y2="56" stroke="#fff" stroke-opacity=".25" stroke-width="2" stroke-dasharray="4 6"/>
        <path class="d-path" d="M5 56 C 18 20, 42 20, 50 56 S 82 92, 90 56 S 122 20, 130 56 S 162 92, 175 56" fill="none" stroke="#ffd84d" stroke-width="6" stroke-linecap="round"/>
        ${cones}
        <text font-size="22" text-anchor="middle" dx="4" dy="22">👆<animateMotion dur="2.6s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.8;1" calcMode="linear"
          path="M5 56 C 18 20, 42 20, 50 56 S 82 92, 90 56 S 122 20, 130 56 S 162 92, 175 56"/></text></svg></div>`;
    }
    if (g.demo === 'lift') {
      const arc = 'M60 30 A 62 62 0 0 1 118 86';
      return `<div class="demo"><svg viewBox="0 0 180 100" class="d-draw" aria-hidden="true">
        <line x1="20" y1="92" x2="170" y2="92" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>
        <g><animateTransform attributeName="transform" type="rotate" values="0 60 92;70 60 92;70 60 92;0 60 92;0 60 92" keyTimes="0;0.4;0.5;0.9;1" dur="3.2s" repeatCount="indefinite"/>
          <rect x="54" y="40" width="12" height="52" rx="6" fill="#17181c"/><rect x="40" y="34" width="40" height="12" rx="5" fill="#33373f"/>
          <line x1="36" y1="30" x2="84" y2="30" stroke="#17181c" stroke-width="5" stroke-linecap="round"/></g>
        <path d="${arc}" fill="none" stroke="#ffd84d" stroke-width="3" stroke-dasharray="4 6"/>
        <text font-size="22" text-anchor="middle" dx="2" dy="10">👆<animateMotion dur="3.2s" repeatCount="indefinite" keyPoints="0;1;1;0;0" keyTimes="0;0.4;0.5;0.9;1" calcMode="linear" path="M84 30 A 62 62 0 0 1 120 70"/></text>
      </svg></div>`;
    }
    return `<div class="demo d-split">
      <div class="d-btn d-squeeze rear">REAR</div>
      <div class="d-zone"><span class="d-dot"></span></div>
      <div class="d-btn d-squeeze">FRONT</div></div>`;
  }

  const LINES = {
    3: ['Perfect! You ride like a pro!', 'Wonderful! Textbook technique!', 'Amazing! The examiner is impressed!'],
    2: ['Great job! Just a little more polish.', 'Very good! Almost perfect!', 'Nice riding! Keep it up!'],
    1: ['Not bad! Let\'s practise a bit more.', 'You made it! Smoother next time.', 'OK! Room to improve.'],
    0: ['Oh no! Don\'t worry, try again!', 'Ouch! Shake it off, you can do it!', 'Hmm… Let\'s give it another go!'],
  };
  const MOOD = { 3: 'happy', 2: 'smile', 1: 'smile', 0: 'sad' };

  /* ---------- state ---------- */
  const app = (LR.app = { mode: 'practice', queue: [], idx: 0, results: {} });

  // one refit hook for the screen on show, rerun when the window changes size
  let fitFn = null;
  const onFit = (fn) => { fitFn = fn; };
  window.addEventListener('resize', () => { if (fitFn) requestAnimationFrame(fitFn); });
  function show(html) { fitFn = null; const o = overlay(); o.innerHTML = html; o.classList.remove('hidden'); o.scrollTop = 0; }
  function hide() { overlay().classList.add('hidden'); overlay().innerHTML = ''; }
  function quitBtn(on) { $('#quit').classList.toggle('hidden', !on); LR.ui.noQuit = !on; }   // noQuit: the top bar uses the cross's room
  const best = () => LR.progress.best(LR.level);
  const chip = (lv = LR.lvl()) => `<span class="cls-chip" style="background:${lv.color}">${lv.name} · ${lv.bike}</span>`;
  const starStr = (n, total = 3) => '★'.repeat(n) + '☆'.repeat(total - n);

  /* ---------- screens ---------- */
  // Opened from Telegram: fill a box with this chat's top five (owner asked for a place to see the high scores).
  // The box is only in the page when LR.tg.on, so a normal visit does nothing here.
  function tgTop(sel) {
    if (!(LR.tg && LR.tg.on) || !$(sel)) return;
    // Send the player's total first if it is higher than what was last sent (stars earned before the leaderboard
    // existed, or a send that failed), then show the table.
    LR.tg.sync().catch(() => null).then((sent) => (sent && sent.ok && sent.global ? sent : LR.tg.scores())).then((r) => {
      const el = $(sel); if (!el) return;
      const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const rows = (list) => list.map((x) => `${x.pos}. ${x.me ? '<b>' : ''}${esc(x.name)}${x.me ? ' (you)</b>' : ''} · ${x.score}`).join('<br>');
      if (!r.ok) { el.innerHTML = '🏆 High scores: ' + esc(r.error || 'not available'); return; }
      // global table only (owner's request; the chat's own table still lives in Telegram's chat): the top 3 show and the
      // rest opens like an accordion. No box at all until the relay has its database.
      const g = r.global, main = g ? g.top : [];
      if (!g) { if (r.globalError) el.innerHTML = '🌍 High scores: ' + esc(r.globalError); else el.remove(); return; }
      if (!main.length) { el.innerHTML = '🌍 No high scores yet. Earn a star on any course to be the first!'; return; }
      const more = [];
      if (main.length > 3) more.push(rows(main.slice(3)));
      if (g.rank && g.rank > main.length) more.push(`… ${g.rank}. <b>You</b> · ${g.best}`);
      el.innerHTML = `🌍 <b>Global high scores</b><br>${rows(main.slice(0, 3))}`
        + (more.length ? `<div class="tg-more hidden">${more.join('<br>')}</div><button class="tg-toggle" type="button">▼ Show more</button>` : '');
      const tog = el.querySelector('.tg-toggle');
      if (tog) tog.onclick = () => { LR.audio.tick(); const open = el.querySelector('.tg-more').classList.toggle('hidden'); tog.textContent = open ? '▼ Show more' : '▲ Show less'; };
    });
  }
  const tgBox = (id) => (LR.tg && LR.tg.on ? `<div class="note-box tg" id="${id}">🌍 Loading the high scores…</div>` : '');
  app.title = function () {
    LR.setScene(null); quitBtn(false);
    show(`<div class="screen title-screen">
      <div class="logo"><span>Licence</span><span>Rider!</span></div>
      <div class="sub">Motorcycle Circuit Test</div>
      <div class="bike-wrap"><canvas id="titleBike" width="300" height="215" title="Tap the rider to pick a helmet colour"></canvas>
        ${LR.store.get('helmetPicked', false) ? '' : '<button class="paint-bubble" id="paintBubble" aria-label="Pick a helmet colour">🎨</button>'}</div>
      <div class="helmet-row hidden" id="helmetRow">${LR.bike.HELMETS.map((c) => `<button class="swatch${c === ((LR.settings.helmet === '#2c2f36' ? '#5a606b' : LR.settings.helmet) || '#ffffff') ? ' on' : ''}" data-c="${c}" style="background:${c}" aria-label="Helmet colour"></button>`).join('')}</div>
      <div class="helmet-row hidden" id="stickerRow"><button class="swatch stk none${LR.settings.sticker ? '' : ' on'}" data-s="" aria-label="No sticker">✕</button>${LR.progress.stickers().map((k) => `<button class="swatch stk${k.got ? '' : ' locked'}${LR.settings.sticker === k.id ? ' on' : ''}" data-s="${k.id}" data-tip="${k.name}: ${k.how}" aria-label="${k.name} sticker${k.got ? '' : ' (locked)'}"><canvas width="48" height="48"></canvas>${k.got ? '' : '<i>🔒</i>'}</button>`).join('')}</div>
      <p class="tiny" id="helmetTip">👆 Tap the rider to pick your helmet colour</p>
      <div class="bubble-row">${coach('happy', 72)}<div class="bubble">Ready for your riding test? Let's go!</div></div>
      <button class="btn big" id="bStart">Start!</button>
      ${tgBox('tgHome')}
      <p class="tiny title-note">Best in portrait. Tilt games use your phone's gyroscope.</p>
      <div id="installSlot"></div>
      <p class="tiny disclaimer">The circuit map is modelled on the ComfortDelGro Driving Centre circuit. This app is not affiliated with or endorsed by ComfortDelGro Driving Centre.</p>
    </div>`);
    drawTitleBike(); renderInstall(); tgTop('#tgHome');
    // one screen, no scrolling (owner's request): the bike shrinks just enough for everything to fit, down to 55%
    const fitTitle = () => {
      const scr = $('.title-screen'), wrap = $('.bike-wrap'); if (!scr || !scr.isConnected) return;
      wrap.style.setProperty('--bs', 1);
      const over = scr.scrollHeight - overlay().clientHeight;
      if (over > 0) wrap.style.setProperty('--bs', U.clamp((215 - over) / 215, 0.55, 1));
    };
    fitTitle(); onFit(fitTitle);
    if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(fitTitle)).observe($('.title-screen'));   // the helmet rows, high scores and install hint change its height
    // tap the rider to open the helmet colours (owner's request)
    if ($('#paintBubble')) $('#paintBubble').onclick = () => $('#titleBike').onclick();   // the 🎨 bubble by the helmet opens them too
    $('#titleBike').onclick = () => { LR.audio.init(); LR.audio.tick(); $('#helmetRow').classList.toggle('hidden'); $('#stickerRow').classList.toggle('hidden'); $('#helmetTip').classList.add('hidden'); $('.title-screen').classList.toggle('picking', !$('#helmetRow').classList.contains('hidden')); };
    // helmet stickers, earned for milestones (owner's request): a locked one says how to earn it
    document.querySelectorAll('.stk').forEach((el) => {
      const cv = el.querySelector('canvas');
      if (cv) LR.bike.sticker(cv.getContext('2d'), el.dataset.s, 24, 24, 17);
      el.onclick = () => {
        LR.audio.init();
        if (el.classList.contains('locked')) { LR.audio.bonk(); $('#helmetTip').textContent = '🔒 ' + el.dataset.tip; $('#helmetTip').classList.remove('hidden'); return; }
        if (el.dataset.s) LR.settings.sticker = el.dataset.s; else delete LR.settings.sticker;
        LR.saveSettings(); LR.audio.tick(); LR.vibrate(20); $('#helmetTip').classList.add('hidden');
        document.querySelectorAll('.stk').forEach((s) => s.classList.toggle('on', s === el));
        drawTitleBike();
      };
    });
    document.querySelectorAll('.swatch:not(.stk)').forEach((el) => {
      el.onclick = () => {
        LR.settings.helmet = el.dataset.c; LR.saveSettings();
        LR.store.set('helmetPicked', true); if ($('#paintBubble')) $('#paintBubble').remove();   // found it: no more 🎨 bubble
        LR.audio.tick(); LR.vibrate(20);
        document.querySelectorAll('.swatch:not(.stk)').forEach((s) => s.classList.toggle('on', s === el));
        drawTitleBike();
      };
    });
    $('#bStart').onclick = async () => {
      LR.audio.init(); LR.audio.go();
      await LR.input.requestPermission();
      app.classes();
    };
  };

  /* ---------- install to home screen (PWA) ---------- */
  let installEvt = null;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; renderInstall(); });
  window.addEventListener('appinstalled', () => { installEvt = null; renderInstall(); });
  function renderInstall() {
    const slot = $('#installSlot'); if (!slot) return;
    if (standalone()) { slot.innerHTML = ''; return; }
    if (installEvt) {
      slot.innerHTML = '<button class="btn small alt" id="bInstall">📲 Add to home screen</button>';
      $('#bInstall').onclick = async () => { const e = installEvt; installEvt = null; e.prompt(); await e.userChoice.catch(() => {}); renderInstall(); };
    } else if (isIOS()) {
      slot.innerHTML = '<p class="tiny">📲 Play offline: tap Share ⬆️ then “Add to Home Screen”.</p>';
    } else slot.innerHTML = '';
  }

  function drawTitleBike() {
    const c = $('#titleBike'); if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = 300 * dpr; c.height = 215 * dpr;   // shown at the .bike-wrap's size, which shrinks to fit short screens
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    // ground near the bottom so the helmet (~2 m up at 92 px/m) stays inside the canvas
    x.fillStyle = 'rgba(58,42,26,0.15)'; x.beginPath(); x.ellipse(150, 203, 120, 9, 0, 0, Math.PI * 2); x.fill();
    LR.bike.side(x, 150, 201, 92, { wheelRot: 0.4, shadow: false });
  }

  app.classes = function () {
    LR.setScene(null); quitBtn(false); LR.setNight();
    const P = LR.progress;
    show(`<div class="screen class-screen">
      <div class="menu-head">${coach('smile', 70, LR.weather.rain)}<div><h1>Pick your licence</h1><p class="tiny left">Pass the licence test, or get ★★★ on every course, to unlock the next class.</p></div>
        <button class="gear home" id="bHome" aria-label="Home: helmet colour and stickers" title="Home: helmet colour and stickers">🏠</button>
        <button class="gear" id="bGear" aria-label="Settings"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.500 7.500 0 0 0-1.700-1l-.4-2.500h-4l-.4 2.500a7.500 7.500 0 0 0-1.700 1l-2.400-1-2 3.400 2 1.600a7.600 7.600 0 0 0 0 2l-2 1.600 2 3.400 2.400-1a7.500 7.500 0 0 0 1.700 1l.4 2.500h4l.4-2.500a7.500 7.500 0 0 0 1.700-1l2.400 1 2-3.400zM12 15.500a3.500 3.500 0 1 1 0-7 3.500 3.500 0 0 1 0 7z"/></svg></button></div>
      ${P.licenceEarned() ? '<button class="btn big green" id="bGrand">🪪 My riding licence</button>' : ''}
      ${P.goldLicence() ? '' : `<p class="gold-tip">🏆 ${P.licenceEarned() ? 'Turn your licence gold: get <b>★ ' + P.maxAll() + ' / ' + P.maxAll() + '</b> on every course!' : P.allPerfect() ? 'Every star! Now pass all 3 TP Tests to earn your <b>golden licence</b>!' : 'Pass all 3 TP Tests to earn your riding licence. Get <b>★ ' + P.maxAll() + ' / ' + P.maxAll() + '</b> on every course too for a special <b>golden licence</b>!'} <span>(You have ★ ${LR.levelOrder.reduce((t, lv) => t + P.total(lv), 0)})</span></p>`}
      <div class="lvls">${LR.levelOrder.map((id, i) => {
        const lv = LR.levels[id], open = P.unlocked(id), prev = LR.levelOrder[i - 1];
        return `<button class="lvl ${open ? '' : 'locked'} ${id === LR.level ? 'cur' : ''}" data-lv="${id}" ${open ? '' : 'aria-disabled="true"'}>
          <canvas class="lvl-bike" data-bike="${lv.bike}"></canvas>
          <div class="lvl-info">
          <div class="lvl-top"><span class="diff" style="background:${lv.color}">${lv.diff}</span><b>${lv.name}</b>${open ? `<span class="st">★ ${P.total(id)}/${P.max(id)}</span>` : ''}</div>
          <div class="lvl-mid"><span class="bike-nm">${lv.bike}</span><small>${lv.cc}</small></div>
          ${open
            ? (P.passed(id) || P.perfect(id) ? `<div class="lvl-bot">${P.passed(id) ? '<span class="done">TEST PASSED</span>' : ''}${P.perfect(id) ? '<span class="done">ALL CLEAR!</span>' : ''}</div>` : '')
            : `<div class="lvl-bot lock">🔒 Pass the ${LR.levels[prev].name} test, or get ★★★ on all its courses <b>(${P.total(prev)}/${P.max(prev)})</b></div>`}
          </div>
        </button>`; }).join('')}</div>
    </div>`);
    // responsive height (owner's request): the cards share out the spare height; scale the bike and text to fit each card
    const fitCards = () => {
      const cards = [...document.querySelectorAll('.lvl')];
      if (!cards.length || !cards[0].isConnected) return;
      cards.forEach((c) => { c.style.removeProperty('--k'); c.style.removeProperty('--kt'); });
      document.querySelectorAll('.lvl-bike').forEach((c) => { c.style.width = ''; c.style.height = ''; });
      const h = Math.min(...cards.map((c) => c.offsetHeight)), w = cards[0].clientWidth;
      const k = Math.max(1, Math.min(h / 92, (w * 0.3) / 104, 2.2)), kt = Math.min(k, 1.08);
      cards.forEach((c) => { c.style.setProperty('--k', k); c.style.setProperty('--kt', kt); });
      document.querySelectorAll('.lvl-bike').forEach((c) => {
        const dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(104 * k), ch = Math.round(56 * k);
        c.style.width = cw + 'px'; c.style.height = ch + 'px';
        c.width = cw * dpr; c.height = ch * dpr;
        const x = c.getContext('2d'); x.scale(dpr * k, dpr * k);
        LR.bike.withModel(c.dataset.bike, () => LR.bike.side(x, 50, 53, 31, { wheelRot: 0.4, shadow: false, rider: null }));
      });
    };
    fitCards(); onFit(fitCards);
    if ($('#bGrand')) $('#bGrand').onclick = () => { LR.audio.good(); app.grandLicence(); };
    $('#bGear').onclick = () => { LR.audio.init(); app.settings(); };
    $('#bHome').onclick = () => { LR.audio.init(); LR.audio.tick(); app.title(); };   // back to the title screen, where the helmet colour and stickers are picked (owner's request)
    document.querySelectorAll('.lvl').forEach((el) => {
      el.onclick = () => {
        if (!LR.setLevel(el.dataset.lv)) { LR.audio.bonk(); LR.vibrate(40); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); return; }
        LR.audio.good(); app.menu();
      };
    });
  };

  app.menu = function (opts = {}) {
    LR.setScene(null); quitBtn(false); LR.setNight();   // 7 pm to 7 am on the player's clock is a night ride
    const b = best(), lastLic = LR.store.get('bestLicence_' + LR.level, null) || LR.store.get('lastLicence_' + LR.level, null), fresh = LR.progress.newStickers();
    const testOk = LR.progress.testReady(LR.level);   // the TP Test opens once every course has at least ★ (owner's request)
    const gyro = LR.input.hasGyro ? '📱 Gyro ready' : LR.input.permission === 'denied' ? '⚠️ Gyro blocked: drag to tilt' : '🖱️ No gyro: drag or ← → keys';
    show(`<div class="screen menu-screen">
      <div class="pill gyro-pill">${gyro}</div>
      ${opts.warn ? `<div class="warn-box">⚠️ ${opts.warn}</div>` : ''}
      ${fresh.length ? `<div class="note-box">🎉 New helmet sticker${fresh.length > 1 ? 's' : ''}: ${fresh.map((k) => k.name).join(', ')}! Tap 🏠 on the Change class screen, then tap your rider to wear it.</div>` : ''}
      <div class="cls-row"><button class="btn small alt" id="bClass">🔙 Change class</button>${chip()}</div>
      <h2>Practice courses</h2>
      <div class="courses">
        ${LR.order.map((id) => { const g = LR.games[id]; return `<button class="course" data-id="${id}">
          <span class="num">${LR.num(id)}</span><span class="ic">${g.icon}</span><span class="nm">${g.title}</span>
          <span class="st">${starStr(b[id] || 0)}</span></button>`; }).join('')}
      </div>
      <div class="duo">
        <button class="btn big map-btn" id="bFree">🛵 Self Practice<small class="btn-sub">Ride past a course marker</small></button>
        ${testOk ? '<button class="btn big green" id="bTest">🏁 TP Test<small class="btn-sub">(Full Circuit)</small></button>'
          : `<button class="btn big green locked" id="bTest" aria-disabled="true">🔒 TP Test<small class="btn-sub">★ every course first (${LR.progress.starless(LR.level)} left)</small></button>`}
      </div>
      ${lastLic ? `<p class="tiny">Best ${LR.lvl().name} test: <b>${lastLic.pass ? 'PASSED' : 'FAILED'}</b> · ${lastLic.demerits} demerit pts</p>` : ''}
    </div>`);
    // responsive height (owner's request): the tiles share out the spare height; grow the icon and text with them
    const fitTiles = () => {
      const g = $('.courses'); if (!g || !g.isConnected) return;
      g.style.removeProperty('--k'); g.style.removeProperty('--kt');
      const h = g.querySelector('.course').offsetHeight, w = g.querySelector('.course').clientWidth;
      const k = Math.max(1, Math.min(h / 100, w / 90, 2.2));
      g.style.setProperty('--k', k); g.style.setProperty('--kt', Math.min(k, 1.2));
    };
    fitTiles(); onFit(fitTiles);
    $('#bTest').onclick = () => {
      LR.audio.init();
      if (!testOk) { const el = $('#bTest'); LR.audio.bonk(); LR.vibrate(40); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); return; }
      app.mapStart('test');
    };
    $('#bFree').onclick = () => { LR.audio.init(); app.mapStart('free'); };
    document.querySelectorAll('.course').forEach((el) => {
      el.onclick = () => { app.mode = 'practice'; app.queue = [el.dataset.id]; app.idx = 0; app.results = {}; app.intro(); };
    });
    $('#bClass').onclick = () => app.classes();
  };

  /* ---------- settings: opened from the gear on the class picker (owner's request) ---------- */
  app.settings = function () {
    LR.setScene(null); quitBtn(false);
    const I = LR.input, gyro = I.hasGyro;
    const canAsk = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
    const st = LR.settings, tile = (id, ic, name, state, on = true, cls = '') =>
      `<button class="set-tile ${cls}" id="${id}"><span class="ic">${ic}</span>${name}<small class="${on ? '' : 'off'}">${state}</small></button>`;
    // one screen, no scrolling (owner's request): every switch is a tile that changes on tap, the tilt gauge sits in one card below
    show(`<div class="screen settings-screen">
      <div class="menu-head">${coach('smile', 54)}<div><h1>Settings</h1></div></div>
      <div class="set-grid">
        ${tile('bSound', st.sound ? '🔊' : '🔇', 'Sound', st.sound ? 'On' : 'Off', st.sound)}
        ${tile('bHap', st.haptics ? '📳' : '📴', 'Buzz', st.haptics ? 'On' : 'Off', st.haptics)}
        ${tile('bRain', { dry: '☀️', wet: '🌧️' }[st.rain] || '🌦️', 'Weather', { dry: 'Always dry', wet: 'Always wet' }[st.rain] || 'Auto')}
        ${tile('bDay', { day: '🌞', night: '🌙' }[st.daytime] || '🕒', 'Time', { day: 'Always day', night: 'Always night' }[st.daytime] || 'Auto')}
        ${tile('bGuide', '📐', 'Tilt guide', st.tiltGuide === false ? 'Off' : 'On', st.tiltGuide !== false)}
        ${tile('bReset', '🗑️', 'Reset progress', 'Start over', true, 'danger')}
      </div>
      <p class="tiny">Auto weather: rain on some days. Auto time: night from 7 pm to 7 am.</p>
      <div class="card set-card">
        <h2>Tilt control</h2>
        ${gyro ? `
          <div class="gauge" id="gauge"><i class="g-full l"></i><i class="g-full r"></i><i class="g-mid"></i><b class="g-dot" id="gDot"></b></div>
          <p class="tiny">Full lean at ${I.FULL_LEAN}° of tilt. Tap the LEAN gauge in a course to zero it.</p>`
        : `<div class="pill">${I.permission === 'denied' ? '⚠️ Gyro blocked' : '🖱️ No gyro found'}</div>
          <p class="tiny">${I.permission === 'denied' ? 'Allow Motion & Orientation access for this site, then reload.' : 'No tilt sensor here.'} Drag left and right, or use the ← → keys, to steer.</p>
          ${canAsk ? '<button class="btn small alt" id="bAsk">Turn on gyro</button>' : ''}`}
      </div>
      <button class="btn big" id="bBack">Done</button>
    </div>`);
    $('#bSound').onclick = () => { LR.settings.sound = !LR.settings.sound; LR.saveSettings(); app.settings(); };
    $('#bHap').onclick = () => { LR.settings.haptics = !LR.settings.haptics; LR.saveSettings(); LR.vibrate(40); app.settings(); };
    const cycle = (key, list) => { LR.settings[key] = list[(list.indexOf(LR.settings[key] || 'auto') + 1) % list.length]; LR.saveSettings(); LR.setNight(); LR.audio.tick(); app.settings(); };
    $('#bRain').onclick = () => cycle('rain', ['auto', 'dry', 'wet']);
    $('#bDay').onclick = () => cycle('daytime', ['auto', 'day', 'night']);
    $('#bGuide').onclick = () => { LR.settings.tiltGuide = LR.settings.tiltGuide === false; LR.saveSettings(); LR.audio.tick(); app.settings(); };
    $('#bReset').onclick = () => { LR.audio.bonk(); app.resetConfirm(); };
    $('#bBack').onclick = () => { LR.audio.good(); app.classes(); };
    if ($('#bAsk')) $('#bAsk').onclick = async () => { await I.requestPermission(); setTimeout(app.settings, 400); };

    // live gauge of the phone's tilt
    const gauge = $('#gauge');
    const centre = I.gamma || 0;
    const tick = () => {
      if (gauge ? !gauge.isConnected : !document.querySelector('.settings-screen')) return;   // left the screen
      if (I.hasGyro !== gyro) return app.settings();                                           // gyro woke up: show the gauge
      if (gauge) {
        const v = (I.gamma || 0) - centre;
        $('#gDot').style.left = 50 + U.clamp(v / 45, -1, 1) * 46 + '%';
        $('#gDot').classList.toggle('full', Math.abs(v) >= I.FULL_LEAN);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  // "Reset progress", played as a licence revoked for too many demerit points
  app.resetConfirm = function () {
    LR.setScene(null); quitBtn(false);
    show(`<div class="screen intro-screen">
      <div class="card">
        <div class="intro-title"><span class="ic">🚫</span><h1>Licence Revoked!</h1></div>
        <div class="bubble-row">${coach('sad', 80)}<div class="bubble">Too many demerit points! Your licence is suspended. Back to riding school to earn it all over again!</div></div>
        <p class="tiny">This wipes every star, passed test and unlocked class. Sound, buzz and tilt settings stay.</p>
        <button class="btn big" id="bRevoke">🔁 Start over</button>
        <button class="btn small alt" id="bKeep">Keep my licence</button>
      </div>
    </div>`);
    $('#bRevoke').onclick = () => { LR.progress.reset(); LR.audio.sad(); LR.vibrate([60, 40, 120]); app.classes(); };
    $('#bKeep').onclick = () => { LR.audio.good(); app.settings(); };
  };

  /* ---------- the circuit: TP Test (Full Circuit) and Self Practice, both open from the start (owner's request) ---------- */
  const inMap = () => app.mode === 'mapfree' || app.mode === 'maptest';
  app.mapStart = function (mode) {
    LR.circuit.fresh(mode); app.mode = mode === 'test' ? 'maptest' : 'mapfree'; app.results = {};
    // Class 2's TP Test begins with Bike Handling straight away, before the circuit is shown at all (owner's request).
    // Afterwards the rider is at START (see LR.circuit.exit). If the player quits it, the marker below Figure 8 still starts it.
    if (mode === 'test' && LR.order[0] === 'handling') { app.queue = ['handling']; app.idx = 0; return app.intro(); }
    app.mapResume();
  };
  app.mapResume = function () {
    hide(); quitBtn(true); LR.fx.clear();
    LR.setScene(new LR.circuit.Scene(
      (id) => { app.queue = [id]; app.idx = 0; app.intro(); },
      () => { const st = LR.circuit.state; app.licence({ fail: st.fail, demerits: st.dem, grass: st.grass }); },
    ));
  };

  app.intro = function () {
    const id = app.queue[app.idx], g = LR.games[id];
    LR.setScene(null); quitBtn(false);
    const prog = `<div class="cls-row">${chip()}<div class="pill">${app.mode === 'maptest' ? `TP Test · ${Object.keys(LR.circuit.state.done).length + 1} of ${LR.order.length}` : inMap() ? '🛵 Self Practice' : 'Practice'}</div></div>`;
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    show(`<div class="screen intro-screen">
      <div class="card">
        ${prog}
        <div class="intro-title"><span class="ic">${g.icon}</span><h1>${g.title}</h1></div>
        ${demo(g)}
        <div class="bubble-row">${coach('wow', 80)}<div class="bubble tip">${g.tip}</div></div>
        ${touch ? '' : `<p class="tiny">${g.keys}</p>`}
        <button class="btn big" id="bGo">Ready!</button>
        ${app.mode === 'maptest' ? '' : `<button class="btn small alt" id="bBack">${inMap() ? '🗺️ Back to map' : 'Back'}</button>`}
      </div></div>`);
    $('#bGo').onclick = () => { LR.audio.init(); app.play(id); };
    if ($('#bBack')) $('#bBack').onclick = () => (inMap() ? app.mapResume() : app.menu());   // none in the TP Test: reaching a course means taking it (owner's request)
  };

  app.play = function (id) {
    hide(); quitBtn(app.mode !== 'maptest');   // no cross button inside a course during the TP Test (owner's request); the circuit keeps it
    const def = LR.games[id];
    LR.input.tiltMode = def.controls === 'tilt';
    LR.fx.clear();
    LR.setScene(new PlayScene(def, (res) => app.result(id, res)));
  };

  app.result = function (id, res) {
    const g = LR.games[id];
    LR.input.tiltMode = false; quitBtn(false);
    app.results[id] = res;
    const nxt = LR.progress.next(LR.level), wasOpen = nxt && LR.progress.unlocked(nxt), wasGold = LR.progress.goldLicence();
    LR.progress.record(LR.level, id, res.stars);
    if (LR.tg && LR.tg.on) LR.tg.sync();   // opened from Telegram: a new best star raises the high score straight away
    const grand = !wasGold && LR.progress.goldLicence();   // a course can only turn an earned licence gold: the licence itself needs every TP Test passed
    if (grand) setTimeout(() => LR.audio.fanfare(), 1100);
    const unlocked = nxt && !wasOpen && LR.progress.unlocked(nxt) ? LR.levels[nxt] : null;
    if (unlocked) setTimeout(() => LR.audio.fanfare(), 1100);
    const line = res.fail && res.reason ? `${res.reason}! ${U.pick(LINES[0])}` : U.pick(LINES[res.stars]);
    show(`<div class="screen result-screen">
      <div class="card">
        <div class="cls-row">${chip()}<div class="pill">${g.icon} ${g.title}</div></div>
        <div class="stars">${[0, 1, 2].map((i) => `<span class="star ${i < res.stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.25}s">★</span>`).join('')}</div>
        <div class="bubble-row">${coach(res.fail ? 'sad' : MOOD[res.stars], 84)}<div class="bubble">${line}</div></div>
        <table class="stats">${res.stats.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}
          <tr class="dem"><td>Demerit points</td><td>${res.demerits}${res.fail ? ' · <b class="bad">FAIL</b>' : ''}</td></tr></table>
        ${unlocked ? `<div class="unlock">🔓 <b>${unlocked.name} unlocked!</b><span>You can now ride the ${unlocked.bike}. Pick it from “Change class”.</span></div>` : ''}
        ${grand ? `<div class="unlock">🏆 <b>All 3 classes: ★ ${LR.progress.maxAll()} / ${LR.progress.maxAll()}!</b><span>Your riding licence has turned gold!</span>
          <button class="btn big green" id="bGrand">🪪 Collect golden licence</button></div>` : ''}
        ${app.mode === 'maptest' ? '<button class="btn big green" id="bToMap">🗺️ Back to the map</button>'
          : app.mode === 'mapfree' ? '<button class="btn big" id="bRetry">↻ Try again</button><button class="btn small alt" id="bToMap">🗺️ Back to the map</button>'
          : `<button class="btn big" id="bRetry">↻ Try again</button><button class="btn small alt" id="bMenu">Courses</button>`}
      </div></div>`);
    [0, 1, 2].forEach((i) => { if (i < res.stars) setTimeout(() => LR.audio.star(i), 250 + i * 250); });
    if (grand) $('#bGrand').onclick = () => app.grandLicence(() => app.result(id, res));
    if (inMap() && LR.circuit.state) { LR.circuit.state.done[id] = true; LR.circuit.exit(id); }   // ride on from the course's exit
    if (inMap()) { if ($('#bRetry')) $('#bRetry').onclick = () => app.play(id); $('#bToMap').onclick = () => app.mapResume(); }
    else { $('#bRetry').onclick = () => app.play(id); $('#bMenu').onclick = () => app.menu(); }
  };

  // TP Test (Full Circuit) result; circuit = the riding between courses ({ fail, demerits, grass }), shown as an extra row
  app.licence = function (circuit) {
    const rows = LR.order.map((id) => ({ id, g: LR.games[id], r: app.results[id] }));
    if (circuit) {
      const d = circuit.demerits;
      rows.push({ id: 'circuit', g: { title: 'Circuit riding', icon: '🗺️' },
        r: { stars: circuit.fail ? 0 : d === 0 ? 3 : d <= 4 ? 2 : d <= 8 ? 1 : 0, demerits: circuit.fail ? 20 : d, fail: !!circuit.fail, reason: circuit.fail } });
    }
    const dem = rows.reduce((s, x) => s + (x.r ? x.r.demerits : 0), 0);
    const fails = rows.filter((x) => x.r && x.r.fail);
    const stars = rows.reduce((s, x) => s + (x.r ? x.r.stars : 0), 0);
    const pass = !fails.length && dem <= 18;
    // the menu shows the class's best TP Test (owner's request; it showed the last one): a pass beats a fail, then fewer
    // demerit points, then more stars. Before there was a best, the last result stands in for it.
    { const now = { pass, demerits: dem, stars }, key = 'bestLicence_' + LR.level;
      const old = LR.store.get(key, null) || LR.store.get('lastLicence_' + LR.level, null);
      const better = !old || (now.pass !== !!old.pass ? now.pass : now.demerits !== old.demerits ? now.demerits < old.demerits : now.stars > (old.stars || 0));
      LR.store.set(key, better ? now : old); }
    LR.store.set('lastLicence_' + LR.level, { pass, demerits: dem, stars });
    const lv = LR.lvl();
    const nxt = LR.progress.next(LR.level), wasOpen = nxt && LR.progress.unlocked(nxt), wasAll = LR.progress.licenceEarned();
    if (pass) LR.progress.markPassed(LR.level);
    if (pass && dem === 0) LR.store.set('cleanTest', true);   // earns the Heart helmet sticker
    const grand = !wasAll && LR.progress.licenceEarned();   // passing the last of the three TP Tests earns the licence card
    const unlocked = nxt && !wasOpen && LR.progress.unlocked(nxt) ? LR.levels[nxt] : null;
    pass ? LR.audio.fanfare() : LR.audio.sad();
    let tgScore = null, tgTest = null;   // opened from Telegram: this test's worth, and the player's high score with it counted
    if (LR.tg && LR.tg.on) { tgTest = LR.tg.test({ pass, stars, demerits: dem, level: LR.level }); LR.tg.keepTest(LR.level, tgTest); tgScore = LR.tg.total(); }
    const today = new Date().toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
    show(`<div class="screen licence-screen">
      <h1 class="lic-h">Licence Test Result</h1>
      <div class="licence">
        <div class="lic-top"><span>RIDING LICENCE · ${lv.name.toUpperCase()}</span><span>${today}</span></div>
        <div class="lic-body">
          <div class="lic-photo">${coach(pass ? 'happy' : 'sad', 64)}</div>
          <div class="lic-info">
            <div><small>Bike</small><b>${lv.bike} (${lv.diff})</b></div>
            <div><small>Total stars</small><b>${stars} / ${rows.length * 3} ★</b></div>
            <div><small>Demerit points</small><b class="${dem > 18 ? 'bad' : ''}">${dem}</b></div>
          </div>
        </div>
        <div class="stamp ${pass ? 'pass' : 'fail'}">${pass ? 'PASSED' : 'FAILED'}</div>
      </div>
      <table class="stats lic-table">${rows.map((x, i) => `<tr><td>${i + 1}. ${x.g.title}</td><td class="st">${starStr(x.r ? x.r.stars : 0)}</td><td>${x.r ? x.r.demerits : '-'}${x.r && x.r.fail ? ' <b class="bad">✗</b>' : ''}</td></tr>`).join('')}</table>
      <div class="bubble-row">${coach(pass ? 'happy' : 'smile', 70)}<div class="bubble">${pass
        ? 'Congratulations! You passed! Ride safe out there! 🎉'
        : fails.length ? `Immediate fail: ${fails.map((f) => (f.r.reason && f.id === 'circuit' ? f.r.reason : f.g.title)).join(', ')}. Practise and come back!` : 'Over 18 demerit points. So close! Try again!'}</div></div>
      ${unlocked ? `<div class="unlock">🔓 <b>${unlocked.name} unlocked!</b><span>You can now ride the ${unlocked.bike}. Pick it from “Change class”.</span></div>` : ''}
      ${grand ? `<div class="unlock">🏆 <b>All 3 TP Tests passed!</b><span>${LR.progress.goldLicence() ? 'With every star too, it is a golden licence!' : `You've earned your riding licence! Get ★ ${LR.progress.maxAll()} / ${LR.progress.maxAll()} for a golden one.`}</span>
        <button class="btn big green" id="bGrand">🪪 Collect licence</button></div>` : ''}
      ${tgScore != null ? `<div class="unlock" id="tgBox">🏆 <b>Your high score: ${tgScore}</b><span>${pass ? `This test: ${tgTest} points` : 'A failed test adds no test points'} · Stars: ${LR.tg.stars()} · Tests: ${LR.tg.tests()}</span><br><span id="tgList">Sending your score…</span></div>` : ''}
      <p class="tiny">Game rules: pass with 18 demerit points or fewer and no immediate-fail mistakes. Just for fun, not the official scoring.</p>
      <button class="btn big" id="bAgain">↻ Retake test</button>
      <div class="row"><button class="btn small alt" id="bShare">📤 Share result</button><button class="btn small alt" id="bHomeR">🏠 Home</button></div>
    </div>`);
    $('#bAgain').onclick = () => app.mapStart('test');
    if (tgScore != null) LR.tg.sync(true).then((r) => {
      const el = $('#tgList'); if (!el) return;
      const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const rows = (list) => list.slice(0, 5).map((x) => `${x.pos}. ${x.me ? '<b>' : ''}${esc(x.name)}${x.me ? '</b>' : ''} · ${x.score}`).join('<br>');
      el.innerHTML = !r.ok ? esc('Could not send it: ' + (r.error || 'try again'))
        : (r.newBest ? 'New high score! ' : '') + (r.global && r.global.rank ? `You are <b>#${r.global.rank}</b> of all riders.` : '')
          + (r.global && r.global.top.length ? '<br>🌍 Global high scores:<br>' + rows(r.global.top) : '');   // global only (owner's request)
    });
    shareSetup($('#bShare'), { lv, pass, stars, max: rows.length * 3, dem, today,
      rows: rows.map((x) => ({ title: x.g.title, stars: x.r ? x.r.stars : 0, dem: x.r ? x.r.demerits : null, fail: !!(x.r && x.r.fail) })) });
    if (grand) $('#bGrand').onclick = () => { LR.audio.good(); app.grandLicence(() => app.menu()); };
    $('#bHomeR').onclick = () => { LR.audio.tick(); app.title(); };   // back to the title screen; the Menu button was removed (owner's requests)
  };

  /* ---------- share the TP Test result as a picture (owner's request): the phone's share sheet, or a download ---------- */
  const SITE = 'alphaxie1988.github.io/moto';
  function shareCard(d) {
    const ui = LR.ui, INK = ui.INK, W = 360, top = 232, H = top + d.rows.length * 22 + 56, k = 3;
    const c = document.createElement('canvas'); c.width = W * k; c.height = H * k;
    const x = c.getContext('2d'); x.scale(k, k);
    // sunburst background, as on the menus
    x.fillStyle = '#ffd84d'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#ffe680';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.beginPath(); x.moveTo(W / 2, H * 0.4); x.arc(W / 2, H * 0.4, H, a, a + Math.PI / 12); x.closePath(); x.fill(); }
    ui.text(x, 'Licence Rider!', W / 2, 34, 34, '#ff5a3c');
    ui.plain(x, 'TP Test Result · ' + d.today, W / 2, 62, 13, INK, 'center', 800);
    // cream card
    const cx = 16, cy = 80, cw = W - 32, ch = H - cy - 46;
    ui.rr(x, cx, cy + 6, cw, ch, 22); x.fillStyle = INK; x.fill();
    ui.rr(x, cx, cy, cw, ch, 22); x.fillStyle = '#fff8e7'; x.fill(); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
    // class chip, bike, totals
    x.font = `800 14px ${ui.FONT}`;
    const chip = `${d.lv.name} · ${d.lv.bike}`, tw = x.measureText(chip).width + 24;
    ui.rr(x, cx + 14, cy + 14, tw, 26, 13); x.fillStyle = d.lv.color; x.fill(); x.lineWidth = 3; x.strokeStyle = INK; x.stroke();
    ui.plain(x, chip, cx + 14 + tw / 2, cy + 28, 14, '#fff', 'center', 800);
    LR.bike.withModel(d.lv.bike, () => LR.bike.side(x, cx + 82, cy + 133, 46, { wheelRot: 0.4, shadow: false }));   // sized so the helmet clears the class chip
    ui.plain(x, 'Total stars', cx + 178, cy + 60, 11, INK, 'left', 700);
    ui.plain(x, `★ ${d.stars} / ${d.max}`, cx + 178, cy + 79, 22, INK, 'left', 800);
    ui.plain(x, 'Demerit points', cx + 178, cy + 104, 11, INK, 'left', 700);
    ui.plain(x, String(d.dem), cx + 178, cy + 123, 22, d.dem > 18 ? '#e0301e' : INK, 'left', 800);
    // stamp
    const sc = d.pass ? '#1f9a43' : '#e0301e';
    x.save(); x.translate(cx + cw - 70, cy + 30); x.rotate(-0.12);
    ui.rr(x, -52, -17, 104, 34, 8); x.lineWidth = 4; x.strokeStyle = sc; x.stroke();
    ui.plain(x, d.pass ? 'PASSED' : 'FAILED', 0, 1, 22, sc, 'center', 800);
    x.restore();
    // one row per course
    d.rows.forEach((r, i) => {
      const y = top + i * 22;
      if (i) { x.strokeStyle = '#e5d8bd'; x.lineWidth = 1.5; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(cx + 14, y - 11); x.lineTo(cx + cw - 14, y - 11); x.stroke(); x.setLineDash([]); }
      ui.plain(x, `${i + 1}. ${r.title}`, cx + 16, y, 14, INK, 'left', 700);
      ui.plain(x, '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), cx + cw - 78, y, 14, '#e39a00', 'center', 800);
      ui.plain(x, r.dem == null ? '-' : r.dem + (r.fail ? ' ✗' : ''), cx + cw - 16, y, 14, r.fail ? '#e0301e' : INK, 'right', 800);
    });
    ui.plain(x, 'Play it: ' + SITE, W / 2, H - 28, 14, INK, 'center', 800);
    ui.plain(x, 'A game, just for fun. Not an official test result.', W / 2, H - 12, 10, INK, 'center', 700);
    return c;
  }
  // The picture is made as soon as the result shows, so the tap can open the share sheet straight away.
  function shareSetup(btn, d) {
    if (!btn) return;
    let file = null;
    const name = `licence-rider-${d.lv.short}.png`;
    const make = () => { try { shareCard(d).toBlob((b) => { if (b) file = new File([b], name, { type: 'image/png' }); }, 'image/png'); } catch (e) { /* no canvas export */ } };
    document.fonts && document.fonts.ready ? document.fonts.ready.then(make) : make();
    const save = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      btn.textContent = '✅ Picture saved';
    };
    btn.onclick = async () => {
      if (!file) { LR.audio.bonk(); return; }
      LR.audio.good();
      const text = `I ${d.pass ? 'passed' : 'took'} the ${d.lv.name} TP Test on Licence Rider! ★ ${d.stars}/${d.max}, ${d.dem} demerit points.`;
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Licence Rider', text: window.LR_TG ? text : `${text} https://${SITE}/` }); }   // from Telegram: no link out (its rules for game pages)
        catch (e) { if (e && e.name !== 'AbortError') save(); }   // closing the share sheet is not an error
      } else save();
    };
  }

  /* ---------- cartoon licence card: earned with ★★★ on every course of all 3 classes, or by passing all 3 TP Tests ---------- */
  function riderFace() {
    return `<svg viewBox="0 0 100 120" aria-hidden="true"><g stroke="#3a2a1a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M14 120 Q16 92 50 90 Q84 92 86 120 Z" fill="#2649c7"/>
      <path d="M40 91 L50 104 L60 91" fill="#fff"/>
      <circle cx="50" cy="56" r="27" fill="#ffd7b5"/>
      <path d="M18 60 Q14 18 50 16 Q86 18 82 60 L76 60 Q76 40 50 40 Q24 40 24 60 Z" fill="#ff5a3c"/>
      <path d="M26 42 Q50 30 74 42" fill="none" stroke="#fff" stroke-width="5" stroke-opacity=".8"/>
      <path d="M26 40 Q50 26 74 40 L72 34 Q50 22 28 34 Z" fill="#7fd3ff" fill-opacity=".85"/>
      <g fill="none"><path d="M36 57 q5 -7 10 0"/><path d="M54 57 q5 -7 10 0"/></g>
      <circle cx="34" cy="66" r="5" fill="#ff9fb1" stroke="none" opacity=".8"/><circle cx="66" cy="66" r="5" fill="#ff9fb1" stroke="none" opacity=".8"/>
      <path d="M40 68 q10 13 20 0 z" fill="#d63a3a"/></g></svg>`;
  }
  function moonStars() {
    const st = [[64, 18], [80, 30], [74, 50], [54, 50], [48, 30]]
      .map(([x, y]) => `<path transform="translate(${x} ${y}) scale(7)" d="M0 -1 L.29 -.4 L.95 -.31 L.48 .15 L.59 .81 L0 .5 L-.59 .81 L-.48 .15 L-.95 -.31 L-.29 -.4 Z"/>`).join('');
    return `<svg class="gl-flag" viewBox="0 0 100 70" aria-hidden="true">
      <mask id="glMoon"><rect width="100" height="70" fill="#fff"/><circle cx="46" cy="35" r="26" fill="#000"/></mask>
      <g fill="#ff5a6e"><circle cx="35" cy="35" r="30" mask="url(#glMoon)"/>${st}</g></svg>`;
  }
  function barcode(seed) {
    let x = 0, r = seed, out = '';
    while (x < 196) { r = (r * 9301 + 49297) % 233280; const w = 1 + (r % 3); if ((r >> 3) & 1) out += `<rect x="${x}" width="${w}" height="30"/>`; x += w + 1; }
    return `<svg viewBox="0 0 196 30" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
  }

  app.grandLicence = function (back) {
    LR.setScene(null); quitBtn(false);
    if (!LR.store.get('grandIssued', null)) {
      LR.store.set('grandIssued', new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase());
      LR.store.set('grandNo', 'LR-' + String(100000 + Math.floor(Math.random() * 900000)));
    }
    const no = LR.store.get('grandNo', 'LR-000063'), issued = LR.store.get('grandIssued', '');
    const name = () => (LR.store.get('riderName', '') || 'SUPER RIDER');
    const classes = LR.levelOrder.map((id) => { const lv = LR.levels[id]; return `<span style="background:${lv.color}">${lv.short}</span>`; }).join('');
    LR.audio.fanfare();
    const perfect = LR.progress.goldLicence(), maxStars = LR.progress.maxAll();
    show(`<div class="screen grand-screen">
      <h1 class="lic-h">${perfect ? `Golden licence! ★ ${maxStars} / ${maxStars}` : 'You did it! All 3 tests passed'}</h1>
      <div class="gl-card${perfect ? ' gold' : ''}">
        ${moonStars()}
        <div class="gl-head"><b>REPUBLIC OF SINGAPORE</b><i>DRIVING LICENCE</i></div>
        <div class="gl-body">
          <div class="gl-photo">${riderFace()}<span>SAMPLE</span></div>
          <div class="gl-info">
            <small>Licence Number</small><b>${no}</b>
            <small>Name</small><b id="glName"></b>
            <small>Classes</small><b class="gl-cls">${classes}</b>
            <small>Issue Date</small><b>${issued}</b>
          </div>
        </div>
        <div class="gl-bar">${barcode(no.replace(/\D/g, '') | 0)}<em>LICENCE RIDER GAME · NOT A REAL LICENCE</em></div>
        <div class="gl-stamp">${perfect ? '★★★ GOLD' : 'PASSED'}</div>
      </div>
      <label class="gl-name">Name on your licence
        <input id="glInput" maxlength="16" autocomplete="off" spellcheck="false" placeholder="SUPER RIDER"></label>
      <div class="bubble-row">${coach('happy', 70)}<div class="bubble">${perfect ? 'Perfect on every course, every bike! That earns the golden licence!' : `You passed the TP Test on every bike! Get ★ ${maxStars} / ${maxStars} for the golden licence.`} Ride safe out there! 🎉</div></div>
      <button class="btn big" id="bDone">${back ? 'Continue ▶' : 'Back'}</button>
    </div>`);
    const nm = $('#glName'), inp = $('#glInput');
    nm.textContent = name(); inp.value = LR.store.get('riderName', '');
    inp.oninput = () => { inp.value = inp.value.toUpperCase(); LR.store.set('riderName', inp.value.trim()); nm.textContent = name(); };
    $('#bDone').onclick = () => (back ? back() : app.classes());
  };

  /* ---------- play scene wrapper ---------- */
  function PlayScene(def, onDone) {
    this.def = def; this.g = def.create(); this.state = 'count'; this.t = 0; this.onDone = onDone; this.lastCount = 4;
  }
  PlayScene.prototype.resize = function () { if (this.g.layout) this.g.layout(); };
  PlayScene.prototype.pointer = function (type, p) { if (this.g.pointer) this.g.pointer(type, p); };
  PlayScene.prototype.update = function (dt) {
    this.t += dt;
    if (this.state === 'count') {
      const n = 3 - Math.floor(this.t / 0.8);
      if (n !== this.lastCount && n > 0) { this.lastCount = n; LR.audio.count(); }
      this.g.update(dt, false);
      if (this.t >= 2.4) {
        this.state = 'play'; this.t = 0; LR.input.calibrate(); LR.audio.go();
        LR.fx.pop('GO!', LR.W / 2, LR.H * 0.42, '#3fbf5f', 64);
        if (this.g.start) this.g.start();
      }
    } else if (this.state === 'play') {
      this.g.update(dt, true);
      if (this.g.finished) { this.state = 'end'; this.t = 0; }
    } else if (this.state === 'end') {
      this.g.update(dt, false);
      if (this.t > 2.0 && !this.sent) { this.sent = true; if (this.g.stop) this.g.stop(); LR.audio.engineStop(); this.onDone(this.g.result); }
    }
    LR.fx.update(dt);
  };
  PlayScene.prototype.draw = function (ctx) {
    this.g.draw(ctx);
    if (LR.weather.night) LR.ui.night(ctx);
    LR.fx.draw(ctx);
    if (this.state === 'count') {
      ctx.fillStyle = 'rgba(58,42,26,0.25)'; ctx.fillRect(0, 0, LR.W, LR.H);
      const n = 3 - Math.floor(this.t / 0.8), k = (this.t % 0.8) / 0.8;
      ctx.save(); ctx.translate(LR.W / 2, LR.H * 0.42); const s = 1.6 - k * 0.6; ctx.scale(s, s);
      LR.ui.text(ctx, String(Math.max(1, n)), 0, 0, 90, '#ffd84d'); ctx.restore();
      if (this.def.controls === 'tilt') LR.ui.hint(ctx, 'Hold your phone steady…', LR.W / 2, LR.H * 0.58);
    }
  };

  /* ---------- boot ---------- */
  window.addEventListener('DOMContentLoaded', () => {
    LR.init();
    $('#quit').onclick = () => {
      if (!LR.scene) return;
      if (LR.scene instanceof LR.circuit.Scene) { LR.scene.leave(); LR.fx.clear(); return app.menu(); }
      if (LR.scene.g && LR.scene.g.stop) LR.scene.g.stop();
      LR.audio.engineStop(); LR.fx.clear(); LR.input.tiltMode = false;
      inMap() ? app.mapResume() : app.intro();
    };
    app.title();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawTitleBike);
    // rain on about one day in three; ?rain=1 or ?rain=0 forces it
    { const q = new URLSearchParams(location.search), r = q.get('rain'), n = q.get('night');
      LR.weather.rainForced = r !== null ? r !== '0' : null; LR.weather.nightForced = n !== null ? n !== '0' : null; LR.setNight(); }
    // testing: ?mapview[=2B|2A|2] opens the Circuit Map overview straight away (Self Practice)
    // owner's tool: ?routeedit[=2B|2A|2] opens the route editor on the whole map (see MAP.routes)
    const re = new URLSearchParams(location.search).get('routeedit');
    if (re !== null) {
      if (LR.levels[re]) { LR.level = re; LR.bike.setModel(LR.levels[re].bike); }
      LR.circuit.preview = true; LR.circuit.routeEdit = true;
      app.mapStart('free');
    }
    const mv = new URLSearchParams(location.search).get('mapview');
    if (mv !== null) {
      if (LR.levels[mv]) { LR.level = mv; LR.bike.setModel(LR.levels[mv].bike); }   // just for this visit, not saved
      LR.circuit.preview = true;
      app.mapStart('free');
    }
    setTimeout(LR.circuit.preload, 600);   // build the circuit's pictures behind the title screen
  });
})();
