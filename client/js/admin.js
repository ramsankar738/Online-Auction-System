/**
 * admin.js — Admin panel logic
 */
document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireAuth();
  if (!user || user.role !== 'admin') { window.location.href = 'index.html'; return; }

  loadDashboard();
  loadUsers();
  loadAuctions();
  loadTransactions();

  document.querySelectorAll('.admin-nav-link').forEach(link => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.admin-nav-link').forEach(l => l.classList.remove('active'));
      document.querySelectorAll('.admin-section').forEach(s => s.classList.add('d-none'));
      link.classList.add('active');
      const target = link.dataset.target;
      document.getElementById(target)?.classList.remove('d-none');
    });
  });
});

async function loadDashboard() {
  const res  = await fetch('/api/admin/dashboard');
  const data = await res.json();
  if (!res.ok) return;

  const { stats } = data;
  document.getElementById('statTotalUsers')?.textContent    !== undefined &&
    (document.getElementById('statTotalUsers').textContent    = stats.totalUsers.toLocaleString('en-IN'));
  document.getElementById('statTotalAuctions')?.textContent !== undefined &&
    (document.getElementById('statTotalAuctions').textContent = stats.totalAuctions.toLocaleString('en-IN'));
  document.getElementById('statActiveAuctions')?.textContent !== undefined &&
    (document.getElementById('statActiveAuctions').textContent = stats.activeAuctions.toLocaleString('en-IN'));
  document.getElementById('statRevenue')?.textContent       !== undefined &&
    (document.getElementById('statRevenue').textContent = '₹' + stats.totalRevenue.toLocaleString('en-IN'));
}

async function loadUsers() {
  const res  = await fetch('/api/admin/users');
  const data = await res.json();
  const tbody = document.getElementById('usersTable');
  if (!tbody || !data.users) return;

  tbody.innerHTML = data.users.map(u => `
    <tr>
      <td class="text-white">${u.name}</td>
      <td class="text-white-50">${u.email}</td>
      <td><span class="badge bg-${u.role==='admin'?'danger':u.role==='seller'?'warning text-dark':'info'}">${u.role}</span></td>
      <td><span class="badge bg-${u.verified?'success':'secondary'}">${u.verified?'Verified':'Unverified'}</span></td>
      <td>
        ${u.role==='seller'&&!u.verified?`<button class="btn btn-sm btn-outline-success me-1" onclick="verifySeller('${u._id}')">Verify</button>`:''}
        <button class="btn btn-sm btn-outline-danger" onclick="deleteUser('${u._id}')">Delete</button>
      </td>
    </tr>
  `).join('');
}

async function loadAuctions() {
  const res  = await fetch('/api/admin/auctions');
  const data = await res.json();
  const tbody = document.getElementById('auctionsTable');
  if (!tbody || !data.auctions) return;

  tbody.innerHTML = data.auctions.map(a => `
    <tr>
      <td class="text-white">${a.title}</td>
      <td class="text-white-50">${a.seller?.name||'?'}</td>
      <td><span class="badge bg-${a.status==='active'?'success':a.status==='closed'?'secondary':'warning'}">${a.status}</span></td>
      <td class="text-warning">₹${a.currentBid?.toLocaleString('en-IN')}</td>
      <td>
        <button class="btn btn-sm btn-outline-${a.approved?'warning':'success'} me-1"
          onclick="approveAuction('${a._id}', ${!a.approved})">${a.approved?'Unapprove':'Approve'}</button>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteAdminAuction('${a._id}')">Delete</button>
      </td>
    </tr>
  `).join('');
}

async function loadTransactions() {
  const res  = await fetch('/api/admin/transactions');
  const data = await res.json();
  const tbody = document.getElementById('transactionsTable');
  if (!tbody || !data.transactions) return;

  tbody.innerHTML = data.transactions.map(t => `
    <tr>
      <td class="text-white">${t.auction?.title||'?'}</td>
      <td class="text-white-50">${t.buyer?.name||'?'}</td>
      <td class="text-white-50">${t.seller?.name||'?'}</td>
      <td class="text-warning">₹${t.totalAmount?.toLocaleString('en-IN')}</td>
      <td><span class="badge bg-${t.paymentStatus==='completed'?'success':t.paymentStatus==='pending'?'warning':'danger'}">${t.paymentStatus}</span></td>
    </tr>
  `).join('');
}

async function verifySeller(id) {
  const res = await fetch(`/api/admin/users/${id}/verify`, { method: 'PUT' });
  if (res.ok) { loadUsers(); showToast('Seller verified!', 'success'); }
}

async function deleteUser(id) {
  if (!confirm('Delete this user?')) return;
  const res = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' });
  if (res.ok) { loadUsers(); showToast('User deleted.', 'info'); }
}

async function approveAuction(id, approved) {
  const res = await fetch(`/api/admin/auctions/${id}/approve`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ approved })
  });
  if (res.ok) { loadAuctions(); showToast(`Auction ${approved?'approved':'unapproved'}.`, 'success'); }
}

async function deleteAdminAuction(id) {
  if (!confirm('Delete this auction?')) return;
  const res = await fetch(`/api/auctions/${id}`, { method: 'DELETE' });
  if (res.ok) { loadAuctions(); showToast('Auction deleted.', 'info'); }
}
