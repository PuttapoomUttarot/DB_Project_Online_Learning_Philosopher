// Example login logic for backend integration
const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('gmail').value;
    const password = document.getElementById('password').value;
    // TODO: Replace with your backend login endpoint
    try {
      const res = await fetch('http://127.0.0.1:8000/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (res.ok) {
        // Save user info to localStorage for dashboard
        const user = await res.json();
        localStorage.setItem('user', JSON.stringify(user));
        window.location.href = 'dashboard.html';
      } else {
        alert('Login failed. Please check your credentials.');
      }
    } catch (err) {
      alert('Network error. Please try again.');
    }
  });
}
