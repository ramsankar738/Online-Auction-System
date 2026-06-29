/**
 * login.js — Login page logic
 */
document.addEventListener('DOMContentLoaded', async () => {
  // Redirect if already logged in
  const res = await fetch('/api/auth/me');
  if (res.ok) { window.location.href = 'dashboard.html'; return; }

  // Password toggle
  document.getElementById('togglePassword').addEventListener('click', () => {
    const input = document.getElementById('loginPassword');
    const icon  = document.getElementById('eyeIcon');
    if (input.type === 'password') {
      input.type = 'text';
      icon.className = 'fa fa-eye-slash';
    } else {
      input.type = 'password';
      icon.className = 'fa fa-eye';
    }
  });

  // Form submit
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alert   = document.getElementById('loginAlert');
    const spinner = document.getElementById('loginSpinner');
    const btnText = document.getElementById('loginBtnText');

    const email    = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!email || !password) {
      showFormAlert(alert, 'Please fill in all fields.', 'danger');
      return;
    }

    // Loading state
    spinner.classList.remove('d-none');
    btnText.textContent = 'Signing in…';
    alert.classList.add('d-none');

    try {
      const res = await fetch('/api/auth/login', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email, password })
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Login failed.');

      showFormAlert(alert, '✅ Login successful! Redirecting…', 'success');
      setTimeout(() => {
        const role = data.user.role;
        if (role === 'admin') window.location.href = 'admin.html';
        else window.location.href = 'dashboard.html';
      }, 800);

    } catch (err) {
      showFormAlert(alert, err.message, 'danger');
      spinner.classList.add('d-none');
      btnText.textContent = 'Sign In';
    }
  });

  function showFormAlert(el, msg, type) {
    el.className = `alert alert-${type}`;
    el.textContent = msg;
    el.classList.remove('d-none');
  }
});
