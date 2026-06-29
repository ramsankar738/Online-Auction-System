/**
 * payment.js — Payment page helpers
 */
document.addEventListener('DOMContentLoaded', async () => {
  await initAuth();
  const params = new URLSearchParams(window.location.search);
  const auctionId = params.get('auction');
  if (!auctionId) return;

  const res  = await fetch(`/api/payment/transaction/${auctionId}`);
  const data = await res.json();
  if (!res.ok) return;

  const tx = data.transaction;
  document.getElementById('paymentDetails')?.innerHTML && (
    document.getElementById('paymentDetails').innerHTML = `
      <p class="text-white">Item: <strong>${tx.auction?.title}</strong></p>
      <p class="text-white">Amount: <strong>₹${tx.totalAmount?.toLocaleString('en-IN')}</strong></p>
      <p class="text-white">Status: <span class="badge bg-${tx.paymentStatus==='completed'?'success':'warning'}">${tx.paymentStatus}</span></p>
    `
  );
});
