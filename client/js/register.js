/**
 * register.js — Register page logic
 */
document.addEventListener('DOMContentLoaded', async () => {
  // Redirect if already logged in
  const res = await fetch('/api/auth/me');
  if (res.ok) { window.location.href = 'dashboard.html'; return; }

  // Password toggle
  document.getElementById('toggleRegPassword').addEventListener('click', () => {
    const input = document.getElementById('regPassword');
    const icon  = document.getElementById('regEyeIcon');
    input.type = input.type === 'password' ? 'text' : 'password';
    icon.className = input.type === 'password' ? 'fa fa-eye' : 'fa fa-eye-slash';
  });

  // Password strength meter
  document.getElementById('regPassword').addEventListener('input', function () {
    const val   = this.value;
    const bar   = document.getElementById('pwdStrengthBar');
    const text  = document.getElementById('pwdStrengthText');
    let strength = 0;
    if (val.length >= 6)              strength++;
    if (/[A-Z]/.test(val))           strength++;
    if (/[0-9]/.test(val))           strength++;
    if (/[^A-Za-z0-9]/.test(val))    strength++;

    const levels = [
      { pct: '25%', color: '#ef4444', label: 'Weak' },
      { pct: '50%', color: '#f97316', label: 'Fair' },
      { pct: '75%', color: '#eab308', label: 'Good' },
      { pct: '100%',color: '#10b981', label: 'Strong' }
    ];
    const lvl = levels[Math.max(0, strength - 1)];
    if (val.length === 0) {
      bar.style.width = '0%';
      text.textContent = '';
    } else {
      bar.style.width = lvl.pct;
      bar.style.backgroundColor = lvl.color;
      text.textContent = lvl.label;
      text.style.color = lvl.color;
    }
  });

  // Role card selection
  document.querySelectorAll('.role-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.role-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      card.querySelector('input[type=radio]').checked = true;
    });
  });
  // Default select buyer card
  document.getElementById('buyerCard')?.classList.add('selected');

  // Form submit
  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alert   = document.getElementById('registerAlert');
    const spinner = document.getElementById('regSpinner');
    const btnText = document.getElementById('regBtnText');

    const name     = document.getElementById('regName').value.trim();
    const email    = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const role     = document.querySelector('input[name=role]:checked')?.value || 'buyer';

    if (!name || !email || !password) {
      showAlert(alert, 'Please fill in all fields.', 'danger'); return;
    }
    if (password.length < 6) {
      showAlert(alert, 'Password must be at least 6 characters.', 'danger'); return;
    }

    spinner.classList.remove('d-none');
    btnText.textContent = 'Creating…';
    alert.classList.add('d-none');

    try {
      const res = await fetch('/api/auth/register', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ name, email, password, role })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');

      showAlert(alert, '🎉 Account created! Redirecting…', 'success');
      setTimeout(() => window.location.href = 'dashboard.html', 1000);
    } catch (err) {
      showAlert(alert, err.message, 'danger');
      spinner.classList.add('d-none');
      btnText.textContent = 'Create Account';
    }
  });

  function showAlert(el, msg, type) {
    el.className = `alert alert-${type}`;
    el.textContent = msg;
    el.classList.remove('d-none');
  }
});
