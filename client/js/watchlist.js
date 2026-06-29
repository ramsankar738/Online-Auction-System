/**
 * watchlist.js — Watchlist page logic
 */
document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireAuth();
  const res  = await fetch('/api/auctions/user/watchlist');
  const data = await res.json();
  const grid = document.getElementById('watchlistGrid');

  if (!data.watchlist?.length) {
    grid.innerHTML = `
      <div class="col-12 text-center py-5">
        <i class="fa fa-heart fa-4x text-white-50 mb-3"></i>
        <h5 class="text-white">Your watchlist is empty</h5>
        <p class="text-white-50">Browse auctions and click the heart icon to add items.</p>
        <a href="dashboard.html" class="btn btn-warning mt-2">Browse Auctions</a>
      </div>`;
    return;
  }

  grid.innerHTML = data.watchlist.map(item => {
    const a = item.auction;
    if (!a) return '';
    const img = a.images?.[0] ? `/uploads/${a.images[0]}` : 'https://via.placeholder.com/400x200/1e293b/f59e0b?text=No+Image';
    return `
      <div class="col-md-6 col-xl-4">
        <div class="auction-card glass-card p-0 overflow-hidden">
          <div style="height:180px;overflow:hidden;">
            <img src="${img}" class="w-100 h-100" style="object-fit:cover" alt="${a.title}"/>
          </div>
          <div class="p-3">
            <h6 class="text-white fw-bold mb-1">${a.title}</h6>
            <div class="text-warning fw-bold mb-2">₹${(a.currentBid||a.startingBid).toLocaleString('en-IN')}</div>
            <div class="card-countdown mb-2" data-endtime="${a.endTime}">
              <i class="fa fa-clock me-1"></i><span class="countdown-text">—</span>
            </div>
            <div class="d-flex gap-2">
              <a href="auction.html?id=${a._id}" class="btn btn-warning btn-sm flex-fill">View Auction</a>
              <button class="btn btn-outline-danger btn-sm" onclick="removeWatch('${a._id}', this)">
                <i class="fa fa-heart-crack"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  initAllCountdowns();
});

async function removeWatch(auctionId, btn) {
  const res = await fetch(`/api/auctions/${auctionId}/watch`, { method: 'POST' });
  if (res.ok) {
    btn.closest('.col-md-6').remove();
    showToast('Removed from watchlist', 'info');
  }
}
