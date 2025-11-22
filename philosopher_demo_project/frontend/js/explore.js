// explore.js
// Handles Explore Course page logic: fetches courses, manages login state, and enroll button behavior

const coursesList = document.getElementById('courses-list');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const profileLink = document.getElementById('profile-link');

// Simulate login state with localStorage (for demo)
function isLoggedIn() {
  return !!localStorage.getItem('user');
}

function setLoggedIn(user) {
  localStorage.setItem('user', JSON.stringify(user));
}

function setLoggedOut() {
  localStorage.removeItem('user');
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

function updateLoginUI() {
  if (isLoggedIn()) {
    loginBtn.classList.add('hidden');
    logoutBtn.classList.remove('hidden');
  } else {
    loginBtn.classList.remove('hidden');
    logoutBtn.classList.add('hidden');
  }
  refreshProfileBadge();
}

loginBtn.addEventListener('click', () => {
  window.location.href = 'login.html';
});

logoutBtn.addEventListener('click', () => {
  setLoggedOut();
  updateLoginUI();
  renderCourses(window._courses || []);
});

if (profileLink) {
  profileLink.addEventListener('click', () => {
    if (isLoggedIn()) {
      window.location.href = 'profile.html';
    } else {
      window.location.href = 'login.html';
    }
  });
}

async function refreshProfileBadge() {
  if (!profileLink) return;
  if (!isLoggedIn()) {
    profileLink.classList.add('hidden');
    profileLink.style.backgroundImage = '';
    return;
  }
  profileLink.classList.remove('hidden');
  const user = getUser();
  try {
    const res = await fetch(`http://127.0.0.1:8000/users/${user.user_id}/profile`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    const picture = data.profile_picture || 'https://source.unsplash.com/featured/?philosophy,portrait';
    profileLink.style.backgroundImage = `url('${picture}')`;
  } catch {
    profileLink.style.backgroundImage = "url('https://source.unsplash.com/featured/?philosophy,portrait')";
  }
}

// Fetch courses from backend
async function fetchCourses() {
  try {
    const res = await fetch('http://127.0.0.1:8000/courses');
    if (!res.ok) throw new Error('Failed to fetch courses');
    const data = await res.json();
    window._courses = data;
    renderCourses(data);
  } catch (err) {
    coursesList.innerHTML = '<div class="col-span-full text-center text-red-500">Failed to load courses.</div>';
  }
}

async function renderCourses(courses) {
  const loggedIn = isLoggedIn();
  let enrolledCourseIds = [];
  if (loggedIn) {
    // Fetch enrolled courses for the user
    try {
      const user = getUser();
      const res = await fetch(`http://127.0.0.1:8000/users/${user.user_id}/dashboard`);
      if (res.ok) {
        const data = await res.json();
        enrolledCourseIds = data.courses.map(c => c.course_id);
      }
    } catch {}
  }
  coursesList.innerHTML = '';
  if (!courses.length) {
    coursesList.innerHTML = '<div class="col-span-full text-center text-gray-500">No courses found.</div>';
    return;
  }
  courses.forEach(course => {
    const enrolled = enrolledCourseIds.includes(course.course_id);
    const coverImage =
      course.cover_image ||
      `https://source.unsplash.com/featured/?philosophy,${encodeURIComponent(course.title)}`;
    const card = document.createElement('div');
    card.className = 'flex flex-col gap-3 pb-3 rounded-lg bg-white dark:bg-gray-800/50 p-3 transition-shadow hover:shadow-lg dark:hover:shadow-primary/10';
    card.innerHTML = `
      <a href="course-detail.html?id=${course.course_id}">
        <div class="w-full bg-center bg-no-repeat aspect-video bg-cover rounded-lg cursor-pointer" style="background-image: url('${coverImage}');"></div>
      </a>
      <div class="flex flex-col flex-1">
        <div class="flex-1">
          <a href="course-detail.html?id=${course.course_id}" class="hover:underline">
            <p class="text-[#111814] dark:text-white text-base font-medium leading-normal cursor-pointer">${course.title}</p>
          </a>
          <p class="text-[#618971] dark:text-gray-400 text-sm font-normal leading-normal mt-1">${course.description || ''}</p>
          <p class="text-[#618971] dark:text-gray-400 text-sm font-normal leading-normal mt-2">${course.hours}h | ${course.instructor} ${renderStars(course.rating)}</p>
        </div>
        <button class="mt-4 flex w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg h-10 px-4 ${loggedIn ? 'bg-pink-400' : 'bg-primary'} text-background-dark text-sm font-bold leading-normal tracking-[0.015em] enroll-btn ${enrolled ? 'opacity-60' : ''}" data-id="${course.course_id}" ${enrolled ? 'disabled' : ''}>${enrolled ? 'Enrolled' : 'Enroll'}</button>
      </div>
    `;
    coursesList.appendChild(card);
  });
  // Add enroll button listeners
  document.querySelectorAll('.enroll-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      if (!isLoggedIn()) {
        window.location.href = 'login.html';
      } else {
        const courseId = Number(btn.getAttribute('data-id'));
        const user = getUser();
        try {
          const res = await fetch('http://127.0.0.1:8000/enroll', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: user.user_id, course_id: courseId })
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.detail || 'Unable to enroll.');
          }
          btn.textContent = 'Enrolled';
          btn.disabled = true;
          btn.classList.add('opacity-60');
          enrolledCourseIds.push(courseId);
        } catch (err) {
          alert(err.message || 'Unable to enroll.');
        }
      }
    });
  });
}

function renderStars(rating) {
  if (!rating) return '';
  const full = Math.floor(rating);
  const half = rating - full >= 0.5 ? 1 : 0;
  let stars = '★'.repeat(full) + (half ? '½' : '');
  return `<span class="text-yellow-400">${stars}</span>`;
}

// On load
updateLoginUI();
fetchCourses();
