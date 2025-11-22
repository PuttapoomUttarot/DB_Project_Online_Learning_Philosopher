// dashboard.js
// Handles dashboard page logic: fetches user dashboard data from backend, manages logout, and navigation

// Simulate login state with localStorage (for demo)
function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

function setLoggedOut() {
  localStorage.removeItem('user');
}

const user = getUser();
if (!user) {
  // If not logged in, redirect to login page
  window.location.href = 'login.html';
}

const userNameEl = document.getElementById('user-name');
const userRoleEl = document.getElementById('user-role');
const coursesEl = document.getElementById('dashboard-courses');
const logoutBtn = document.getElementById('logout-btn');

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    setLoggedOut();
    window.location.href = 'index.html';
  });
}

async function fetchDashboard() {
  try {
    // user_id is from backend login response
    const res = await fetch(`http://127.0.0.1:8000/users/${user.user_id}/dashboard`);
    if (!res.ok) throw new Error('Failed to fetch dashboard');
    const data = await res.json();
    renderDashboard(data);
  } catch (err) {
    coursesEl.innerHTML = '<div class="col-span-full text-center text-red-500">Failed to load dashboard.</div>';
  }
}

function renderDashboard(data) {
  userNameEl.textContent = data.user_name;
  userRoleEl.textContent = data.role.charAt(0).toUpperCase() + data.role.slice(1);
  if (!data.courses.length) {
    coursesEl.innerHTML = '<div class="col-span-full text-center text-gray-500">You are not enrolled in any courses yet.</div>';
    return;
  }
  coursesEl.innerHTML = '';
  data.courses.forEach(course => {
    const card = document.createElement('div');
    card.className = 'flex flex-col bg-card-light dark:bg-card-dark rounded-xl border border-border-light dark:border-border-dark overflow-hidden shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 p-4';
    card.innerHTML = `
      <h3 class="text-base font-bold leading-normal mb-1">${course.course_title}</h3>
      <div class="flex items-center gap-2 text-sm mb-2">
        <span class="text-primary font-semibold">Progress:</span> ${course.progress}%
      </div>
      <div class="flex items-center gap-2 text-sm mb-2">
        <span class="text-primary font-semibold">Grade:</span> ${course.grade || '-'}
      </div>
      <div class="flex items-center gap-2 text-sm mb-4">
        <span class="text-primary font-semibold">Certificate:</span> ${course.certificate_issued ? '✅' : '❌'}
      </div>
    `;
    if (course.certificate_issued) {
      const certBtn = document.createElement('button');
      certBtn.className = 'mt-auto flex items-center justify-center gap-2 rounded-lg bg-primary/90 text-white px-4 py-2 text-sm font-semibold hover:bg-primary';
      certBtn.textContent = 'View Certificate';
      certBtn.addEventListener('click', () => {
        window.location.href = `certificate.html?courseId=${course.course_id}`;
      });
      card.appendChild(certBtn);
    } else {
      const note = document.createElement('p');
      note.className = 'text-xs text-gray-500 mt-auto';
      note.textContent = 'Complete the entire course to unlock your certificate.';
      card.appendChild(note);
    }
    coursesEl.appendChild(card);
  });
}

fetchDashboard();
