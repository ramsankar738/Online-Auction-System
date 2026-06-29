/**
 * main.js — Shared utilities used across all pages
 */

/* ── Auth: check session and update navbar ──────────────────── */
async function initAuth() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const { user } = await res.json();
      showUserNav(user);
      loadNotifications(user);
      return user;
    }
  } catch {}
  showGuestNav();
  return null;
}

/* Show logged-in navbar */
function showUserNav(user) {
  document.getElementById('guestNav')?.style && (document.getElementById('guestNav').style.display = 'none');
  const uNav = document.getElementById('userNav');
  if (uNav) uNav.style.display = 'flex';

  const nameEl = document.getElementById('navUserName');
  if (nameEl) nameEl.textContent = user.name.split(' ')[0];

  // Show "List Item" button for sellers/admins
  const createBtn = document.getElementById('createAuctionNav');
  if (createBtn && (user.role === 'seller' || user.role === 'admin')) {
    createBtn.style.display = 'inline-block';
  }

  // Admin link
  if (user.role === 'admin') {
    const nav = document.getElementById('userNav');
    if (nav && !document.getElementById('adminNavLink')) {
      const a = document.createElement('a');
      a.href = 'admin.html';
      a.className = 'btn btn-outline-warning btn-sm';
      a.id = 'adminNavLink';
      a.innerHTML = '<i class="fa fa-shield me-1"></i>Admin';
      nav.insertBefore(a, nav.lastElementChild);
    }
  }

  // Logout
  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = 'index.html';
  });

  // Notification bell toggle
  const notifBtn = document.getElementById('notifBtn');
  const notifDropdown = document.getElementById('notifDropdown');
  if (notifBtn && notifDropdown) {
    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = notifDropdown.style.display === 'block';
      notifDropdown.style.display = isOpen ? 'none' : 'block';
      if (!isOpen) {
        fetch('/api/users/notifications/read', { method: 'PUT' });
        document.getElementById('notifCount').style.display = 'none';
      }
    });
    document.addEventListener('click', () => { notifDropdown.style.display = 'none'; });
  }
}

/* Show guest navbar */
function showGuestNav() {
  document.getElementById('guestNav')?.style && (document.getElementById('guestNav').style.display = 'flex');
  document.getElementById('userNav') && (document.getElementById('userNav').style.display = 'none');
}

/* Require auth — redirect to login if not logged in */
async function requireAuth() {
  const user = await initAuth();
  if (!user) {
    window.location.href = 'login.html';
    return null;
  }
  return user;
}

/* ── Load notifications ──────────────────────────────────────── */
async function loadNotifications(user) {
  try {
    const res = await fetch('/api/users/notifications');
    const { notifications } = await res.json();
    const unread = notifications.filter(n => !n.read);
    const badge = document.getElementById('notifCount');
    if (badge && unread.length > 0) {
      badge.textContent = unread.length > 9 ? '9+' : unread.length;
      badge.style.display = 'inline';
    }

    const dropdown = document.getElementById('notifDropdown');
    if (dropdown) {
      if (!notifications.length) {
        dropdown.innerHTML = '<div class="notif-item text-center text-white-50 py-4">No notifications</div>';
      } else {
        dropdown.innerHTML = notifications.slice(0, 10).map(n => `
          <div class="notif-item ${n.read ? '' : 'unread'}">
            <div>${n.message}</div>
            <div class="text-white-25 small mt-1">${timeAgo(n.createdAt)}</div>
          </div>
        `).join('');
      }
    }
  } catch {}
}

/* ── Auction Card Template ───────────────────────────────────── */
function auctionCard(a) {
  const img = a.images?.[0]
    ? `/uploads/${a.images[0]}`
    : 'https://via.placeholder.com/400x200/1e293b/f59e0b?text=No+Image';

  const timeLeft = new Date(a.endTime) - Date.now();
  const isEnding = timeLeft < 3600000 && timeLeft > 0; // < 1 hour

  return `
    <div class="col-md-6 col-xl-4 fade-in-up">
      <div class="auction-card glass-card p-0 overflow-hidden" onclick="window.location='auction.html?id=${a._id}'">
        <div class="position-relative overflow-hidden" style="height:200px">
          <img src="${img}" class="auction-card-img w-100 h-100" style="object-fit:cover" alt="${a.title}"/>
          <div class="position-absolute top-0 start-0 m-2 d-flex gap-1">
            <span class="badge bg-dark bg-opacity-75">${a.category}</span>
            ${isEnding ? '<span class="badge bg-danger">Ending Soon</span>' : ''}
          </div>
          <div class="position-absolute top-0 end-0 m-2">
            <span class="badge bg-dark bg-opacity-75">${a.condition}</span>
          </div>
        </div>
        <div class="auction-card-body">
          <div class="auction-card-title">${a.title}</div>
          <div class="d-flex justify-content-between align-items-center mb-2">
            <div>
              <div class="text-white-50 small">Current Bid</div>
              <div class="auction-card-price">₹${(a.currentBid || a.startingBid).toLocaleString('en-IN')}</div>
            </div>
            <div class="text-end">
              <div class="text-white-50 small">Seller</div>
              <div class="text-white small">${a.seller?.name || 'Unknown'}</div>
            </div>
          </div>
          <div class="d-flex justify-content-between align-items-center">
            <div class="card-countdown" data-endtime="${a.endTime}">
              <i class="fa fa-clock"></i>
              <span class="countdown-text">Loading…</span>
            </div>
            <div class="auction-card-meta">
              <i class="fa fa-eye me-1"></i>${a.views || 0}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ── Time utilities ─────────────────────────────────────────── */
function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr);
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function formatINR(amount) {
  return '₹' + Number(amount).toLocaleString('en-IN');
}

/* ── Toast notification ─────────────────────────────────────── */
function showToast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast-notif toast-${type}`;
  el.innerHTML = `<i class="fa fa-${type==='success'?'check-circle':type==='danger'?'exclamation-circle':'info-circle'} me-2"></i>${msg}`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('show'), 10);
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, 3500);
}

/* Inject toast styles once */
(function injectToastStyles() {
  if (document.getElementById('toastStyles')) return;
  const s = document.createElement('style');
  s.id = 'toastStyles';
  s.textContent = `
    .toast-notif {
      position: fixed; bottom: 24px; right: 24px; z-index: 9999;
      background: #1e293b; border: 1px solid rgba(255,255,255,0.1);
      color: #fff; padding: 12px 20px; border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4); font-size: 0.9rem;
      transform: translateY(20px); opacity: 0;
      transition: all 0.3s ease; max-width: 340px;
    }
    .toast-notif.show { transform: translateY(0); opacity: 1; }
    .toast-success { border-left: 4px solid #10b981; }
    .toast-danger  { border-left: 4px solid #ef4444; }
    .toast-info    { border-left: 4px solid #f59e0b; }
  `;
  document.head.appendChild(s);
})();

/* ── Run initAuth on every page ─────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => initAuth());
