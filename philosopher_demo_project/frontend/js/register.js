// Register form logic for backend integration
const registerForm = document.getElementById('register-form');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const firstname = form.firstname.value.trim();
    const lastname = form.lastname.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const confirm_password = form.confirm_password.value;

    if (!firstname || !lastname) {
      alert('Firstname and lastname are required.');
      return;
    }
    if (password !== confirm_password) {
      alert('Passwords do not match.');
      return;
    }

    try {
      const res = await fetch('http://127.0.0.1:8000/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstname,
          lastname,
          email,
          password,
          role: 'student',
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Registration failed.');
      }

      const created = await res.json();
      localStorage.setItem('user', JSON.stringify(created)); // quick auto login for UX
      alert('Registration successful! Welcome aboard.');
      window.location.href = 'dashboard.html';
    } catch (err) {
      alert(err.message || 'Network error. Please try again.');
    }
  });
}
// Optional: toggle password visibility
function togglePassword(formId, fieldName) {
  const form = document.getElementById(formId);
  if (!form) return;
  const input = form.querySelector(`[name="${fieldName}"]`);
  if (input) {
    input.type = input.type === 'password' ? 'text' : 'password';
  }
}
