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
  let activeObserver = null;

  // keep day cards from hiding under the sticky bar when jumped to
  function setHud() { document.documentElement.style.setProperty('--hud-h', document.getElementById('hud').offsetHeight + 'px'); }
  window.addEventListener('resize', setHud);

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- time helpers ---------- */

  // "6:30 PM" -> minutes after midnight, or null if blank / "??" / unparseable
  function parseTime(t) {
    const m = String(t || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]?\.?$/);
    if (!m) return null;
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
      return `<button class="tab${day.highlight ? ' is-anniv' : ''}" data-target="day-${esc(day.date)}" type="button">${p.wd}<span>${p.d}</span></button>`;
    }).join('');

    $('schedule').innerHTML = days.map((day, i) => {
      const p = dateParts(day.date);
      const items = (day.items || []).map((it, j) => {
        const timeLabel = it.time && String(it.time).trim() ? it.time : 'TBD';
        const tbd = parseTime(it.time) === null;
        const tag = it.tag ? `<span class="tag${/sunset/i.test(it.tag) ? ' sunset' : ''}">${esc(it.tag)}</span>` : '';
        const map = it.place ? `<a class="map" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(it.place)}" target="_blank" rel="noopener">Map &#8599;</a>` : '';
        const link = it.link ? `<a class="map" href="${esc(it.link)}" target="_blank" rel="noopener">Link &#8599;</a>` : '';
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
        <ol class="items">${items}</ol>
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
  }

  // Highlight the tab of whichever day card is on screen
  function watchActiveDay() {
    const tabs = [...document.querySelectorAll('.tab')];
    const setActive = (id) => tabs.forEach((t) => {
      const on = t.dataset.target === id;
      t.classList.toggle('is-active', on);
      if (on) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    activeObserver = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id);
    }, { rootMargin: `-${$('hud').offsetHeight + 10}px 0px -55% 0px` });
    document.querySelectorAll('.day').forEach((d) => activeObserver.observe(d));
    if (data.days[0]) setActive(`day-${data.days[0].date}`);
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
    status.classList.remove('is-live');
    if (now.date < first.date) {
      const startAt = all[0] ? all[0].at : stamp(first.date, 0);
      status.innerHTML = `<span class="status-label">Match starts in</span>
        <span class="status-main">${esc(all[0] ? `${all[0].it.time} ${dateParts(first.date).wd}: ${all[0].it.title}` : 'Soon')}</span>
        <span class="status-eta">${fmtDuration(startAt - nowStamp)}</span>`;
    } else if (now.date > last.date || (!next && !live)) {
      status.innerHTML = `<span class="status-label">GG</span><span class="status-main">Trip complete. Same time next year?</span>`;
    } else if (live && (!next || next.day.date !== now.date || next.at - nowStamp > 0)) {
      status.classList.add('is-live');
      const nextBit = next ? `<span class="status-eta">Next ${esc(next.timed ? next.it.time : 'TBD')}${next.timed ? ' in ' + fmtDuration(next.at - nowStamp) : ''}</span>` : '';
      status.innerHTML = `<span class="status-label">Live now</span>
        <span class="status-main"><b>${esc(live.it.time)}</b>${esc(live.it.title)}</span>${nextBit}`;
    } else if (next) {
      const p = dateParts(next.day.date);
      const when = next.day.date === now.date ? '' : `${p.wd} `;
      status.innerHTML = `<span class="status-label">Next up</span>
        <span class="status-main"><b>${esc(when)}${esc(next.timed ? next.it.time : 'TBD')}</b>${esc(next.it.title)}</span>
        <span class="status-eta">${next.timed ? 'in ' + fmtDuration(next.at - nowStamp) : 'Time TBD'}</span>`;
    }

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
