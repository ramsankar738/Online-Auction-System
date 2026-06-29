/**
 * dashboard.js — Browse/search auctions page
 */

const CATEGORIES = ['Electronics','Fashion','Collectibles','Art','Jewellery','Vehicles','Real Estate','Books','Sports','Other'];

let currentPage = 1;
let currentFilters = {};

document.addEventListener('DOMContentLoaded', async () => {
  await initAuth();

  // Read URL params
  const params = new URLSearchParams(window.location.search);
  if (params.get('search'))   { currentFilters.search   = params.get('search'); document.getElementById('searchInput').value = params.get('search'); }
  if (params.get('category')) { currentFilters.category = params.get('category'); showActiveCategoryBadge(params.get('category')); }
  if (params.get('sort'))     { currentFilters.sort     = params.get('sort'); document.getElementById('sortSelect').value = params.get('sort'); }

  buildCategoryFilters();
  loadAuctions();

  // Search
  document.getElementById('searchBtn').addEventListener('click', doSearch);
  document.getElementById('searchInput').addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

  // Filters
  document.getElementById('applyFilters').addEventListener('click', () => {
    currentPage = 1;
    currentFilters.sort     = document.getElementById('sortSelect').value;
    currentFilters.minPrice = document.getElementById('minPrice').value;
    currentFilters.maxPrice = document.getElementById('maxPrice').value;
    const checked = document.querySelector('.category-filter-item input:checked');
    currentFilters.category = checked ? checked.value : '';
    if (currentFilters.category) showActiveCategoryBadge(currentFilters.category);
    else hideActiveCategoryBadge();
    loadAuctions();
  });

  document.getElementById('clearFilters').addEventListener('click', () => {
    currentFilters = {};
    document.getElementById('sortSelect').value = 'newest';
    document.getElementById('minPrice').value   = '';
    document.getElementById('maxPrice').value   = '';
    document.querySelectorAll('.category-filter-item input').forEach(i => i.checked = false);
    hideActiveCategoryBadge();
    currentPage = 1;
    loadAuctions();
  });

  document.getElementById('clearCategoryBtn')?.addEventListener('click', () => {
    currentFilters.category = '';
    hideActiveCategoryBadge();
    document.querySelectorAll('.category-filter-item input').forEach(i => i.checked = false);
    loadAuctions();
  });

  document.getElementById('sortSelect').addEventListener('change', () => {
    currentFilters.sort = document.getElementById('sortSelect').value;
    currentPage = 1;
    loadAuctions();
  });
});

function doSearch() {
  currentFilters.search = document.getElementById('searchInput').value.trim();
  currentPage = 1;
  loadAuctions();
}

function buildCategoryFilters() {
  const container = document.getElementById('categoryFilters');
  container.innerHTML = CATEGORIES.map(c => `
    <label class="category-filter-item">
      <input type="radio" name="catFilter" value="${c}" ${currentFilters.category === c ? 'checked' : ''}/>
      ${c}
    </label>
  `).join('');
}

async function loadAuctions() {
  const grid = document.getElementById('auctionsGrid');
  grid.innerHTML = `<div class="col-12 text-center py-5">
    <div class="spinner-border text-warning" role="status"></div>
    <p class="text-white-50 mt-2">Loading auctions…</p>
  </div>`;

  const q = new URLSearchParams({
    page:  currentPage,
    limit: 12,
    ...currentFilters
  });

  try {
    const res  = await fetch('/api/auctions?' + q);
    const data = await res.json();

    document.getElementById('resultCount').textContent =
      `Showing ${data.auctions.length} of ${data.total} auctions`;

    if (!data.auctions.length) {
      grid.innerHTML = `
        <div class="col-12 text-center py-5">
          <i class="fa fa-magnifying-glass fa-3x text-white-50 mb-3"></i>
          <h5 class="text-white">No auctions found</h5>
          <p class="text-white-50">Try different filters or search terms.</p>
        </div>`;
      document.getElementById('pagination').innerHTML = '';
      return;
    }

    grid.innerHTML = data.auctions.map(a => auctionCard(a)).join('');
    initAllCountdowns();
    renderPagination(data.pages, data.page);

  } catch (err) {
    grid.innerHTML = `<div class="col-12"><div class="alert alert-danger">Failed to load auctions. Is the server running?</div></div>`;
  }
}

function renderPagination(totalPages, currentP) {
  const ul = document.getElementById('pagination');
  if (totalPages <= 1) { ul.innerHTML = ''; return; }

  let html = '';
  html += `<li class="page-item ${currentP === 1 ? 'disabled' : ''}">
    <a class="page-link" onclick="goToPage(${currentP - 1})">‹</a></li>`;

  for (let i = 1; i <= totalPages; i++) {
    html += `<li class="page-item ${i === currentP ? 'active' : ''}">
      <a class="page-link" onclick="goToPage(${i})">${i}</a></li>`;
  }
  html += `<li class="page-item ${currentP === totalPages ? 'disabled' : ''}">
    <a class="page-link" onclick="goToPage(${currentP + 1})">›</a></li>`;

  ul.innerHTML = html;
}

function goToPage(page) {
  currentPage = page;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  loadAuctions();
}

function showActiveCategoryBadge(cat) {
  const wrap = document.getElementById('activeCategoryBadge');
  if (wrap) {
    wrap.style.display = 'block';
    document.getElementById('activeCategoryName').textContent = cat;
  }
}
function hideActiveCategoryBadge() {
  const wrap = document.getElementById('activeCategoryBadge');
  if (wrap) wrap.style.display = 'none';
}
