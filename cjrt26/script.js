/* ========================================
   Seattle trip schedule
   Reads schedule.json and builds the page.
   You shouldn't need to edit this file to change the plan:
   edit schedule.json instead (see README.md).

   Testing tip: add ?now=2026-12-05T13:00 to the URL to pretend
   it's that date/time in Seattle.
   ======================================== */
(function () {
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21 3 12V6l3-3h4l2 2 2-2h4l3 3v6z"/></svg>';

  let data = null;
  let tz = 'America/Los_Angeles';
  let lastStatusHtml = null;
  let lastSay = null;

  // keep day cards from hiding under the sticky bar when jumped to
  function setHud() { document.documentElement.style.setProperty('--hud-h', document.getElementById('hud').offsetHeight + 'px'); }
  window.addEventListener('resize', setHud);
  // the bar changes height when the status text wraps or the fonts load
  if (window.ResizeObserver) new ResizeObserver(setHud).observe(document.getElementById('hud'));

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- time helpers ---------- */

  // "6:30 PM" -> minutes after midnight, or null if blank / "??" / unparseable
  function parseTime(t) {
    const m = String(t || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]?\.?$/);
    if (!m) return null;
    if (Number(m[1]) < 1 || Number(m[1]) > 12 || Number(m[2] || 0) > 59) return null;
    let h = Number(m[1]) % 12;
    if (m[3].toUpperCase() === 'P') h += 12;
    return h * 60 + Number(m[2] || 0);
  }

  // Current wall-clock time in the trip's timezone: { date: "YYYY-MM-DD", min }
  function nowInTripTz() {
    const override = new URLSearchParams(location.search).get('now');
    if (override) {
      const m = override.match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{1,2}):(\d{2}))?/);
      if (m) return { date: m[1], min: m[2] ? Number(m[2]) * 60 + Number(m[3]) : 0 };
    }
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date());
    const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
  }

  // Comparable number for a (date, minutes) pair, in minutes
  function stamp(date, min) {
    const [y, mo, d] = date.split('-').map(Number);
    return Date.UTC(y, mo - 1, d) / 60000 + min;
  }

  function dateParts(date) {
    const [y, mo, d] = date.split('-').map(Number);
    const wd = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
    return { wd: DAY_NAMES[wd], mon: MONTHS[mo - 1], d: String(d).padStart(2, '0') };
  }

  function fmtDuration(mins) {
    if (mins < 1) return 'now';
    const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
    if (d) return `${d}d ${h}h`;
    if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${m}m`;
  }

  /* ---------- rendering ---------- */

  function render() {
    const days = data.days;
    const trip = data.trip || {};

    if (trip.title) { $('heroTitle').textContent = trip.title; document.title = `${trip.title} Trip Schedule`; }
    if (trip.subtitle) $('heroSub').textContent = trip.subtitle;

    $('dayNav').innerHTML = days.map((day, i) => {
      const p = dateParts(day.date);
      return `<button class="tab${day.highlight ? ' is-anniv' : ''}" data-target="day-${esc(day.date)}" type="button" aria-label="Day ${i + 1}, ${p.wd} ${p.mon} ${Number(p.d)}">${p.wd}<span>${p.d}</span></button>`;
    }).join('');

    $('schedule').innerHTML = days.map((day, i) => {
      const p = dateParts(day.date);
      const items = (day.items || []).map((it, j) => {
        const tbd = parseTime(it.time) === null;
        const rawTime = String(it.time ?? '').trim();
        // blank or "??" shows TBD; anything else we can't read (e.g. "Morning") is shown as written
        const timeLabel = tbd && /^\?*$/.test(rawTime) ? 'TBD' : rawTime;
        const tag = it.tag ? `<span class="tag${/sunset/i.test(it.tag) ? ' sunset' : ''}">${esc(it.tag)}</span>` : '';
        const map = it.place ? `<a class="map" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(it.place)}" target="_blank" rel="noopener" aria-label="Map: ${esc(it.place)} (opens in a new tab)">Map &#8599;</a>` : '';
        const link = /^https?:\/\//i.test(String(it.link || '').trim()) ? `<a class="map" href="${esc(String(it.link).trim())}" target="_blank" rel="noopener" aria-label="Link: ${esc(it.title)} (opens in a new tab)">Link &#8599;</a>` : '';
        return `<li class="item" data-day="${i}" data-idx="${j}">
          <div class="time${tbd ? ' tbd' : ''}">${esc(timeLabel)}</div>
          <div>
            <div class="title">${esc(it.title)}</div>
            ${it.details ? `<div class="details">${esc(it.details)}</div>` : ''}
            <div class="meta"><span class="flag" hidden></span>${tag}${map}${link}</div>
          </div>
        </li>`;
      }).join('');

      return `<section class="day${day.highlight ? ' is-anniv' : ''}" id="day-${esc(day.date)}">
        <header class="day-head">
          <div class="day-num">${String(i + 1).padStart(2, '0')}</div>
          <div>
            <div class="day-date">Day ${i + 1} &middot; ${p.wd} ${p.mon} ${p.d}</div>
            <h2 class="day-name">${esc(day.codename || p.wd)}</h2>
          </div>
          <span class="badge" hidden></span>
        </header>
        ${day.highlight ? `<div class="anniv-banner">${HEART}<span>${esc(day.highlight)}</span></div>` : ''}
        ${day.note ? `<p class="day-note">${esc(day.note)}</p>` : ''}
        <ol class="items" role="list">${items}</ol>
      </section>`;
    }).join('');

    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = document.getElementById(btn.dataset.target);
        if (el) el.scrollIntoView({ block: 'start' });
      });
    });

    watchActiveDay();
    updateLive(true);
    setInterval(() => updateLive(false), 30000);
    // phones pause timers while the tab is in the background, so refresh as soon as it's back
    document.addEventListener('visibilitychange', () => { if (!document.hidden) updateLive(false); });
  }

  // Highlight the tab of whichever day card is under the sticky bar
  function watchActiveDay() {
    const tabs = [...document.querySelectorAll('.tab')];
    const cards = [...document.querySelectorAll('.day')];
    let current = null;
    const setActive = (id) => {
      if (id === current) return;
      current = id;
      tabs.forEach((t) => {
        const on = t.dataset.target === id;
        t.classList.toggle('is-active', on);
        if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
      });
      // keep the active tab in view when the tab strip itself scrolls sideways
      const nav = $('dayNav');
      const tab = tabs.find((t) => t.dataset.target === id);
      if (tab && nav.scrollWidth > nav.clientWidth) {
        const left = tab.offsetLeft - nav.offsetLeft;
        if (left < nav.scrollLeft) nav.scrollLeft = left;
        else if (left + tab.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = left + tab.offsetWidth - nav.clientWidth;
      }
    };
    const pick = () => {
      if (!cards.length) return;
      // the active day is the last card whose top has reached the bar
      const line = $('hud').getBoundingClientRect().bottom + 60;
      let active = cards[0];
      for (const c of cards) if (c.getBoundingClientRect().top <= line) active = c;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atBottom) active = cards[cards.length - 1];
      setActive(active.id);
    };
    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; pick(); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    pick();
  }

  /* ---------- today / next up ---------- */

  function updateLive(firstRun) {
    const now = nowInTripTz();
    const nowStamp = stamp(now.date, now.min);
    const days = data.days;

    // flatten all items with a sortable stamp (untimed items sort to end of their day)
    const all = [];
    days.forEach((day, i) => (day.items || []).forEach((it, j) => {
      const t = parseTime(it.time);
      all.push({ day, i, j, it, timed: t !== null, at: stamp(day.date, t === null ? 1439 : t) });
    }));
    all.sort((a, b) => a.at - b.at);

    const upcoming = all.filter((x) => x.at > nowStamp);
    const next = upcoming[0] || null;

    // "live" = most recent timed item today that has started, if the next item today hasn't
    const startedToday = all.filter((x) => x.day.date === now.date && x.timed && x.at <= nowStamp);
    let live = startedToday[startedToday.length - 1] || null;
    if (live) {
      const later = all.find((x) => x.day.date === now.date && x.at > live.at && x.timed);
      const endsAt = later ? later.at : live.at + 120;
      if (nowStamp >= endsAt) live = null;
    }

    // item states
    document.querySelectorAll('.item').forEach((el) => {
      const rec = all.find((x) => x.i == el.dataset.day && x.j == el.dataset.idx);
      const flag = el.querySelector('.flag');
      el.classList.remove('is-past', 'is-live', 'is-next');
      flag.hidden = true;
      if (rec === live) { el.classList.add('is-live'); flag.textContent = 'Live'; flag.hidden = false; }
      else if (rec === next) { el.classList.add('is-next'); flag.textContent = 'Next up'; flag.hidden = false; }
      else if (rec.at <= nowStamp && (rec.timed || rec.day.date < now.date)) el.classList.add('is-past');
    });

    // day badges
    days.forEach((day) => {
      const sec = document.getElementById(`day-${day.date}`);
      const badge = sec.querySelector('.badge');
      const tab = document.querySelector(`.tab[data-target="day-${day.date}"]`);
      const isToday = day.date === now.date;
      tab.classList.toggle('is-today', isToday);
      badge.className = 'badge';
      badge.hidden = true;
      if (isToday) { badge.textContent = 'Today'; badge.hidden = false; }
      else if (day.date < now.date) { badge.textContent = 'Cleared'; badge.classList.add('done'); badge.hidden = false; }
    });

    // status bar
    const status = $('status');
    const first = days[0], last = days[days.length - 1];
    // weekday prefix when the next item isn't today, so "Next TBD" can't be read as today
    const nextDay = next && next.day.date !== now.date ? `${dateParts(next.day.date).wd} ` : '';
    let html = '', say = '', isLive = false;
    if (now.date < first.date) {
      const f = all[0];
      const startAt = f ? f.at : stamp(first.date, 0);
      const what = f ? `${f.timed ? f.it.time + ' ' : ''}${dateParts(f.day.date).wd}: ${f.it.title}` : 'Soon';
      html = `<span class="status-label">Match starts in</span>
        <span class="status-main">${esc(what)}</span>
        <span class="status-eta">${fmtDuration(startAt - nowStamp)}</span>`;
      say = `Trip starts ${what}`;
    } else if (now.date > last.date || (!next && !live)) {
      html = `<span class="status-label">GG</span><span class="status-main">Trip complete. Same time next year?</span>`;
      say = 'Trip complete';
    } else if (live) {
      isLive = true;
      const nextBit = next ? `<span class="status-eta">Next ${esc(nextDay)}${esc(next.timed ? next.it.time : 'TBD')}${next.timed ? ' in ' + fmtDuration(next.at - nowStamp) : ''}</span>` : '';
      html = `<span class="status-label">Live now</span>
        <span class="status-main"><b>${esc(live.it.time)}</b>${esc(live.it.title)}</span>${nextBit}`;
      say = `Live now: ${live.it.time} ${live.it.title}`;
    } else if (next) {
      html = `<span class="status-label">Next up</span>
        <span class="status-main"><b>${esc(nextDay)}${esc(next.timed ? next.it.time : 'TBD')}</b>${esc(next.it.title)}</span>
        <span class="status-eta">${next.timed ? 'in ' + fmtDuration(next.at - nowStamp) : 'Time TBD'}</span>`;
      say = `Next up: ${nextDay}${next.timed ? next.it.time : 'time TBD'} ${next.it.title}`;
    }
    status.classList.toggle('is-live', isLive);
    if (html !== lastStatusHtml) { status.innerHTML = html; lastStatusHtml = html; }
    // screen readers hear about a change of item, not every tick of the countdown
    if (say !== lastSay) { $('announce').textContent = say; lastSay = say; }

    // on first load during the trip, jump to today's card
    if (firstRun && !location.hash) {
      const today = document.getElementById(`day-${now.date}`);
      if (today && days[0].date !== now.date) {
        const go = () => { setHud(); today.scrollIntoView({ block: 'start', behavior: 'auto' }); };
        (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(go));
      }
    }
  }

  /* ---------- boot ---------- */


  fetch('schedule.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((json) => {
      data = json;
      if (!Array.isArray(data.days) || !data.days.length) throw new Error('schedule.json has no "days" list');
      tz = (data.trip && data.trip.timezone) || tz;
      render();
      setHud();
    })
    .catch((err) => {
      $('status').innerHTML = '<span class="status-label">Error</span>';
      $('schedule').innerHTML = `<div class="error"><h2>Schedule didn't load</h2>
        <p>Couldn't read <code>schedule.json</code> (${esc(err.message)}). If you just edited it, check for a missing comma or quote. Pasting it into jsonlint.com will point at the exact line.</p></div>`;
      console.error(err);
    });
})();
