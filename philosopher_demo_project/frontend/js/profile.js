// profile.js
// Handles loading and updating the logged-in user's profile information

const profilePictureEl = document.getElementById('profile-picture');
const profileNameEl = document.getElementById('profile-name');
const profileEmailEl = document.getElementById('profile-email');
const profileRoleEl = document.getElementById('profile-role');
const profileJoinedEl = document.getElementById('profile-joined');
const fullNameInput = document.getElementById('full-name-input');
const emailInput = document.getElementById('email-input');
const statusInput = document.getElementById('status-input');
const formEl = document.getElementById('profile-form');
const pictureInput = document.getElementById('profile-picture-input');
const pictureBtn = document.getElementById('profile-picture-btn');
const resetBtn = document.getElementById('profile-cancel');
const logoutBtn = document.getElementById('profile-logout');
const deleteBtn = document.getElementById('profile-delete');

let originalProfile = null;

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

function setUser(user) {
  localStorage.setItem('user', JSON.stringify(user));
}

function requireLogin() {
  const user = getUser();
  if (!user) {
    window.location.href = 'login.html';
  }
  return user;
}

function formatDate(value) {
  if (!value) return '';
  try {
    const d = new Date(value);
    return isNaN(d.getTime()) ? value : d.toLocaleDateString();
  } catch {
    return value;
  }
}

function renderProfile(data) {
  originalProfile = data;
  profileNameEl.textContent = data.full_name || '-';
  profileEmailEl.textContent = data.email || '';
  profileRoleEl.textContent = data.role ? data.role.toUpperCase() : '';
  profileJoinedEl.textContent = data.date_joined ? `Joined ${formatDate(data.date_joined)}` : '';
  fullNameInput.value = data.full_name || '';
  emailInput.value = data.email || '';
  statusInput.value = data.status || '';
  pictureInput.value = data.profile_picture || '';
  const pictureUrl = data.profile_picture
    ? `url('${data.profile_picture}')`
    : "url('https://source.unsplash.com/featured/?philosophy,portrait')";
  profilePictureEl.style.backgroundImage = pictureUrl;
}

async function fetchProfile(user) {
  try {
    const res = await fetch(`http://127.0.0.1:8000/users/${user.user_id}/profile`);
    if (!res.ok) {
      throw new Error('Failed to load profile.');
    }
    const data = await res.json();
    renderProfile(data);
  } catch (err) {
    alert(err.message || 'Unable to load profile.');
  }
}

function buildPayload() {
  return {
    full_name: fullNameInput.value.trim(),
    profile_picture: pictureInput.value.trim(),
    status: statusInput.value,
  };
}

async function submitProfile(user, payload) {
  const res = await fetch(`http://127.0.0.1:8000/users/${user.user_id}/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || 'Unable to save changes.');
  }
  const updated = await res.json();
  setUser({ ...user, full_name: updated.full_name });
  renderProfile(updated);
  alert('Profile updated successfully.');
}

const currentUser = requireLogin();

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('user');
    window.location.href = 'index.html';
  });
}

if (pictureBtn) {
  pictureBtn.addEventListener('click', () => {
    const url = prompt('Enter image URL', pictureInput.value || '');
    if (url === null) return;
    pictureInput.value = url.trim();
    const img = url.trim()
      ? `url('${url.trim()}')`
      : "url('https://source.unsplash.com/featured/?philosophy,portrait')";
    profilePictureEl.style.backgroundImage = img;
  });
}

if (resetBtn) {
  resetBtn.addEventListener('click', () => {
    if (originalProfile) {
      renderProfile(originalProfile);
    }
  });
}

if (formEl) {
  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const payload = buildPayload();
      if (!payload.full_name) {
        alert('Full name is required.');
        return;
      }
      await submitProfile(currentUser, payload);
    } catch (err) {
      alert(err.message || 'Unable to save profile.');
    }
  });
}

async function deleteAccount(user) {
  if (!user) return;
  const confirmed = confirm(
    'Delete your account permanently? This will remove all enrollments, grades, and submissions.',
  );
  if (!confirmed) return;
  if (deleteBtn) {
    deleteBtn.disabled = true;
    deleteBtn.innerHTML = '<span class="material-symbols-outlined text-base">hourglass_top</span>Deleting...';
  }
  try {
    const res = await fetch(`http://127.0.0.1:8000/users/${user.user_id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || 'Unable to delete account.');
    }
    localStorage.removeItem('user');
    alert('Account deleted successfully. We hope to see you again.');
    window.location.href = 'index.html';
  } catch (err) {
    alert(err.message || 'Unable to delete account.');
    if (deleteBtn) {
      deleteBtn.disabled = false;
      deleteBtn.innerHTML =
        '<span class="material-symbols-outlined text-base">delete_forever</span>Delete Account';
    }
  }
}

if (deleteBtn) {
  deleteBtn.addEventListener('click', () => deleteAccount(currentUser));
}

fetchProfile(currentUser);
