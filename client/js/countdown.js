/**
 * countdown.js — Reusable countdown timer utilities
 */

/* Format ms into { days, hours, mins, secs } */
function msToTime(ms) {
  if (ms <= 0) return { days: 0, hours: 0, mins: 0, secs: 0 };
  const totalSecs = Math.floor(ms / 1000);
  return {
    days:  Math.floor(totalSecs / 86400),
    hours: Math.floor((totalSecs % 86400) / 3600),
    mins:  Math.floor((totalSecs % 3600) / 60),
    secs:  totalSecs % 60
  };
}

function pad(n) { return String(n).padStart(2, '0'); }

/* ── Card countdowns (used on index + dashboard) ────────────── */
function initAllCountdowns() {
  document.querySelectorAll('.card-countdown[data-endtime]').forEach(el => {
    startCardCountdown(el);
  });
}

function startCardCountdown(el) {
  const endTime = new Date(el.dataset.endtime);
  const textEl  = el.querySelector('.countdown-text');
  if (!textEl) return;

  function tick() {
    const diff = endTime - Date.now();
    if (diff <= 0) {
      textEl.textContent = 'Ended';
      el.style.color = 'rgba(255,255,255,0.4)';
      return;
    }
    const t = msToTime(diff);
    if (t.days > 0) {
      textEl.textContent = `${t.days}d ${pad(t.hours)}h`;
    } else {
      textEl.textContent = `${pad(t.hours)}:${pad(t.mins)}:${pad(t.secs)}`;
    }
    // Red when < 1 hour
    el.style.color = diff < 3600000 ? '#ef4444' : '#f59e0b';
  }

  tick();
  const interval = setInterval(() => {
    if (!document.contains(el)) { clearInterval(interval); return; }
    tick();
  }, 1000);
}

/* ── Full countdown (auction detail page) ───────────────────── */
let auctionCountdownInterval = null;

function startAuctionCountdown(endTimeStr, onExpire) {
  if (auctionCountdownInterval) clearInterval(auctionCountdownInterval);

  const endTime = new Date(endTimeStr);

  const daysEl  = document.getElementById('cd-days');
  const hoursEl = document.getElementById('cd-hours');
  const minsEl  = document.getElementById('cd-mins');
  const secsEl  = document.getElementById('cd-secs');
  if (!daysEl) return;

  function tick() {
    const diff = endTime - Date.now();
    if (diff <= 0) {
      daysEl.textContent = hoursEl.textContent = minsEl.textContent = secsEl.textContent = '00';
      clearInterval(auctionCountdownInterval);
      if (typeof onExpire === 'function') onExpire();
      return;
    }
    const t = msToTime(diff);
    daysEl.textContent  = pad(t.days);
    hoursEl.textContent = pad(t.hours);
    minsEl.textContent  = pad(t.mins);
    secsEl.textContent  = pad(t.secs);

    // Flash red when < 5 minutes
    const wrapper = document.getElementById('auctionCountdown');
    if (wrapper) {
      wrapper.style.color = diff < 300000 ? '#ef4444' : '';
    }
  }

  tick();
  auctionCountdownInterval = setInterval(tick, 1000);
}
