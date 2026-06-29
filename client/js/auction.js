/**
 * auction.js — Single auction page logic
 */

let auctionId   = null;
let currentUser = null;
let auctionData = null;

document.addEventListener('DOMContentLoaded', async () => {
  auctionId = new URLSearchParams(window.location.search).get('id');
  if (!auctionId) { window.location.href = 'dashboard.html'; return; }

  currentUser = await initAuth();
  initSocket();
  await loadAuction();

  joinAuction(auctionId);

  // Real-time bid updates
  socket.on('bidUpdate', ({ bid, currentBid, endTime }) => {
    updateBidDisplay(currentBid);
    addBidToHistory(bid, true);
    if (endTime) startAuctionCountdown(endTime, handleExpiry);
    showToast(`New bid: ₹${currentBid.toLocaleString('en-IN')}`, 'info');
    document.getElementById('bidAmount').placeholder = `Min: ₹${currentBid + 1}`;
    document.getElementById('minBidHint').textContent = `Minimum bid: ₹${(currentBid + 1).toLocaleString('en-IN')}`;
  });

  // Online count
  socket.on('onlineCount', (count) => {
    const el = document.getElementById('onlineCount');
    if (el) el.textContent = count;
  });

  // Auction ended
  socket.on('auctionEnded', (data) => {
    handleExpiry(data);
  });

  // Bid buttons
  document.getElementById('placeBidBtn')?.addEventListener('click', placeBid);
  document.getElementById('setProxyBtn')?.addEventListener('click', setProxyBid);
  document.getElementById('watchlistBtn')?.addEventListener('click', toggleWatchlist);
  document.getElementById('shareBtn')?.addEventListener('click', shareAuction);
  document.getElementById('payNowBtn')?.addEventListener('click', payNow);

  // Main image zoom
  document.getElementById('mainImage')?.addEventListener('click', () => {
    const src = document.getElementById('mainImage').src;
    document.getElementById('modalImage').src = src;
    new bootstrap.Modal(document.getElementById('imageModal')).show();
  });
});

async function loadAuction() {
  try {
    const res  = await fetch(`/api/auctions/${auctionId}`);
    if (!res.ok) { window.location.href = 'dashboard.html'; return; }
    const data = await res.json();
    auctionData = data.auction;

    renderAuction(data.auction, data.bids, data.isWatched);
  } catch (err) {
    console.error('Load auction error:', err);
  }
}

function renderAuction(a, bids, isWatched) {
  document.title = `${a.title} — BidSphere`;

  // Images
  const images = a.images?.length ? a.images : [];
  const mainImg = document.getElementById('mainImage');
  if (images.length > 0) {
    mainImg.src = `/uploads/${images[0]}`;
  } else {
    mainImg.src = 'https://via.placeholder.com/600x420/1e293b/f59e0b?text=No+Image';
  }

  const thumbRow = document.getElementById('thumbnailRow');
  thumbRow.innerHTML = images.map((img, i) => `
    <img src="/uploads/${img}" class="thumbnail-img ${i===0?'active':''}"
         onclick="switchImage('/uploads/${img}', this)" alt="Thumb ${i+1}"/>
  `).join('');

  // Badges
  document.getElementById('badgeRow').innerHTML = `
    <span class="badge bg-warning text-dark">${a.category}</span>
    <span class="badge bg-secondary">${a.condition}</span>
    ${a.requiresDeposit ? '<span class="badge bg-info">Deposit Required</span>' : ''}
  `;

  // Title, seller
  document.getElementById('auctionTitle').textContent = a.title;
  document.getElementById('sellerName').textContent   = a.seller?.name || 'Unknown';
  if (a.seller?.verified) document.getElementById('verifiedBadge')?.classList.remove('d-none');

  // Prices
  updateBidDisplay(a.currentBid || a.startingBid);
  document.getElementById('startingBidDisplay').textContent = `₹${a.startingBid.toLocaleString('en-IN')}`;
  document.getElementById('viewCount').textContent          = a.views || 0;
  document.getElementById('totalBids').textContent          = bids.length;

  // Min bid hint
  const minBid = (a.currentBid || a.startingBid) + 1;
  document.getElementById('bidAmount').min         = minBid;
  document.getElementById('bidAmount').placeholder = `Min: ₹${minBid}`;
  document.getElementById('minBidHint').textContent = `Minimum bid: ₹${minBid.toLocaleString('en-IN')}`;

  // Shipping
  document.getElementById('shippingInfo').innerHTML =
    a.shippingCost > 0
      ? `<i class="fa fa-truck me-1 text-warning"></i>Shipping: ₹${a.shippingCost.toLocaleString('en-IN')}`
      : `<i class="fa fa-truck me-1 text-success"></i>Free Shipping`;

  // Description
  document.getElementById('auctionDesc').textContent    = a.description;
  document.getElementById('shippingDetail').textContent =
    a.shippingCost > 0
      ? `Shipping cost: ₹${a.shippingCost.toLocaleString('en-IN')}. Seller will provide tracking info after payment.`
      : 'Free shipping included. Seller will provide tracking info after payment.';

  // Watchlist button state
  const wBtn = document.getElementById('watchlistBtn');
  if (isWatched) {
    wBtn.classList.add('btn-warning');
    wBtn.classList.remove('btn-outline-light');
    document.getElementById('watchBtnText').textContent = 'Watching';
  }

  // Countdown + status
  if (a.status === 'active' && new Date(a.endTime) > new Date()) {
    startAuctionCountdown(a.endTime, () => handleExpiry({ status: 'ended' }));
  } else {
    handleExpiry({ status: a.status, winnerId: a.winner?._id });
  }

  // Bid history
  renderBidHistory(bids);

  // Hide bid section from seller
  if (currentUser && a.seller?._id === currentUser._id.toString()) {
    document.getElementById('bidSection').innerHTML =
      `<div class="alert alert-info">You cannot bid on your own auction.</div>
       <a href="profile.html" class="btn btn-warning w-100">View Seller Dashboard</a>`;
  }

  // Hide bid section if not logged in (show prompt instead)
  if (!currentUser) {
    document.getElementById('bidSection').innerHTML = `
      <div class="alert alert-warning text-center">
        <i class="fa fa-lock fa-2x d-block mb-2"></i>
        Please <a href="login.html" class="text-dark fw-bold">log in</a> to place a bid.
      </div>`;
  }
}

function switchImage(src, thumbEl) {
  document.getElementById('mainImage').src = src;
  document.querySelectorAll('.thumbnail-img').forEach(t => t.classList.remove('active'));
  thumbEl.classList.add('active');
}

function updateBidDisplay(amount) {
  const el = document.getElementById('currentBidDisplay');
  if (el) {
    el.textContent = `₹${Number(amount).toLocaleString('en-IN')}`;
    el.classList.add('bid-flash');
    setTimeout(() => el.classList.remove('bid-flash'), 800);
  }
}

async function placeBid() {
  if (!currentUser) { window.location.href = 'login.html'; return; }
  const amount = parseFloat(document.getElementById('bidAmount').value);
  if (!amount || amount <= 0) { showToast('Please enter a valid bid amount.', 'danger'); return; }

  try {
    const res  = await fetch(`/api/auctions/${auctionId}/bid`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ amount })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    document.getElementById('bidAmount').value = '';
    document.getElementById('totalBids').textContent =
      parseInt(document.getElementById('totalBids').textContent) + 1;

    emitNewBid(auctionId, data.bid, data.auction);
    showToast('✅ Bid placed successfully!', 'success');
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function setProxyBid() {
  if (!currentUser) { window.location.href = 'login.html'; return; }
  const max = parseFloat(document.getElementById('proxyMaxAmount').value);
  if (!max || max <= 0) { showToast('Please enter a maximum amount.', 'danger'); return; }

  try {
    const res  = await fetch(`/api/auctions/${auctionId}/proxy-bid`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ maxAmount: max })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    document.getElementById('proxyMaxAmount').value = '';
    emitNewBid(auctionId, data.bid, data.auction);
    showToast(`✅ Proxy bid set! Auto-bidding up to ₹${max.toLocaleString('en-IN')}`, 'success');
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function toggleWatchlist() {
  if (!currentUser) { window.location.href = 'login.html'; return; }
  const btn  = document.getElementById('watchlistBtn');
  const text = document.getElementById('watchBtnText');

  const res  = await fetch(`/api/auctions/${auctionId}/watch`, { method: 'POST' });
  const data = await res.json();

  if (data.watched) {
    btn.classList.add('btn-warning'); btn.classList.remove('btn-outline-light');
    text.textContent = 'Watching';
    showToast('Added to watchlist', 'success');
  } else {
    btn.classList.remove('btn-warning'); btn.classList.add('btn-outline-light');
    text.textContent = 'Add to Watchlist';
    showToast('Removed from watchlist', 'info');
  }
}

function shareAuction() {
  if (navigator.share) {
    navigator.share({ title: auctionData?.title, url: window.location.href });
  } else {
    navigator.clipboard.writeText(window.location.href);
    showToast('Link copied to clipboard!', 'success');
  }
}

async function payNow() {
  try {
    const res  = await fetch(`/api/payment/checkout/${auctionId}`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    window.location.href = data.url;
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

function handleExpiry(data) {
  document.getElementById('bidSection').style.display  = 'none';
  document.getElementById('closedSection').style.display = 'block';

  if (data?.status === 'sold' && currentUser && data.winnerId === currentUser._id?.toString()) {
    document.getElementById('winnerPaySection').style.display = 'block';
  }

  const alertEl = document.getElementById('statusAlert');
  if (data?.status === 'reserve_not_met') {
    alertEl.className = 'alert alert-warning';
    alertEl.textContent = '⚠️ Reserve price not met — item unsold.';
    alertEl.classList.remove('d-none');
  } else if (data?.status === 'no_bids') {
    alertEl.className = 'alert alert-secondary';
    alertEl.textContent = 'No bids were placed. This auction has closed.';
    alertEl.classList.remove('d-none');
  }
}

function renderBidHistory(bids) {
  const container = document.getElementById('bidHistoryList');
  document.getElementById('bidHistoryCount').textContent = bids.length;

  if (!bids.length) {
    container.innerHTML = '<p class="text-white-50 text-center py-3">No bids yet. Be the first!</p>';
    return;
  }
  container.innerHTML = bids.map(b => buildBidItem(b)).join('');
}

function addBidToHistory(bid, animate = false) {
  const container = document.getElementById('bidHistoryList');
  const emptyMsg  = container.querySelector('p');
  if (emptyMsg) emptyMsg.remove();

  const el = document.createElement('div');
  el.innerHTML = buildBidItem(bid);
  if (animate) el.firstElementChild?.classList.add('fade-in-up');
  container.insertBefore(el.firstElementChild || el, container.firstChild);
}

function buildBidItem(b) {
  const avatar = b.bidder?.profileImage
    ? `/uploads/${b.bidder.profileImage}`
    : `https://ui-avatars.com/api/?name=${encodeURIComponent(b.bidder?.name||'?')}&background=1e293b&color=f59e0b&size=36`;

  return `
    <div class="bid-history-item">
      <img src="${avatar}" class="bid-avatar" alt="${b.bidder?.name}"/>
      <div class="flex-fill">
        <div class="text-white fw-bold small">${b.bidder?.name || 'Anonymous'}</div>
        <div class="text-white-50 small">${timeAgo(b.date)}</div>
      </div>
      <div class="text-warning fw-bold">₹${b.amount.toLocaleString('en-IN')}</div>
    </div>
  `;
}
