// course-review.js

const params = new URLSearchParams(window.location.search);
const courseId = params.get('courseId') || params.get('id');

const ratingInput = document.getElementById('rating-input');
const commentInput = document.getElementById('comment-input');
const reviewsList = document.getElementById('reviews-list');
const form = document.getElementById('review-form');
const logoutBtn = document.getElementById('review-logout');
const backBtn = document.getElementById('back-to-course');
const courseNameCaption = document.getElementById('course-name-caption');
const formWrapper = document.getElementById('review-form-wrapper');
const reviewStatus = document.getElementById('review-status');

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

function requireLogin() {
  const user = getUser();
  if (!user) {
    window.location.href = 'login.html';
  }
  return user;
}

const user = requireLogin();

async function fetchCourseName() {
  if (!courseId) return;
  try {
    const res = await fetch(`http://127.0.0.1:8000/courses/${courseId}`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    courseNameCaption.textContent = `You completed ${data.course.title}. Tell us what you think.`;
  } catch {
    courseNameCaption.textContent = 'Thank you for completing this course. Tell us what you think.';
  }
}

function renderReviews(list) {
  if (!list.length) {
    reviewsList.innerHTML = '<p class="text-sm text-neutral-500 dark:text-neutral-400">No reviews yet. Be the first to share your thoughts!</p>';
    return;
  }
  reviewsList.innerHTML = '';
  list.forEach(review => {
    const item = document.createElement('div');
    item.className = 'border border-neutral-200 dark:border-neutral-800 rounded-lg p-4 bg-neutral-50 dark:bg-neutral-900/50';
    item.innerHTML = `
      <div class="flex justify-between items-center mb-2">
        <div>
          <p class="font-semibold text-neutral-800 dark:text-neutral-200">${review.reviewer_name || 'Anonymous'}</p>
          <p class="text-xs text-neutral-500 dark:text-neutral-400">${new Date(review.review_date || '').toLocaleString() || ''}</p>
        </div>
        <div class="flex items-center gap-1 text-primary text-sm font-bold">
          <span class="material-symbols-outlined">star</span>
          ${review.rating}/5
        </div>
      </div>
      <p class="text-sm text-neutral-700 dark:text-neutral-300">${review.comment || 'No comment provided.'}</p>
    `;
    reviewsList.appendChild(item);
  });
}

async function loadReviews() {
  if (!courseId) return;
  try {
    const res = await fetch(`http://127.0.0.1:8000/courses/${courseId}/reviews`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    renderReviews(data);
  } catch {
    reviewsList.innerHTML = '<p class="text-sm text-red-500">Unable to load reviews.</p>';
  }
}

async function submitReview() {
  if (!courseId) return;
  const payload = {
    rating: Number(ratingInput.value),
    comment: commentInput.value.trim(),
  };
  const res = await fetch(`http://127.0.0.1:8000/courses/${courseId}/reviews?user_id=${user.user_id}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || 'Unable to submit review.');
  }
  return res.json();
}

async function fetchMyReview() {
  if (!courseId) return null;
  try {
    const res = await fetch(`http://127.0.0.1:8000/courses/${courseId}/reviews/user/${user.user_id}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error();
    return res.json();
  } catch {
    return null;
  }
}

function enterReviewedState(message) {
  if (formWrapper) formWrapper.classList.add('hidden');
  if (reviewStatus) {
    reviewStatus.textContent = message || 'You already reviewed this course.';
    reviewStatus.classList.remove('hidden');
  }
  if (backBtn) backBtn.classList.remove('hidden');
}

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await submitReview();
      await loadReviews();
      enterReviewedState('Thank you for your review!');
    } catch (err) {
      alert(err.message || 'Unable to submit review.');
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('user');
    window.location.href = 'index.html';
  });
}

if (backBtn) {
  backBtn.addEventListener('click', () => {
    window.location.href = `course-detail.html?id=${courseId}`;
  });
}

fetchCourseName();
loadReviews();
fetchMyReview().then(existing => {
  if (existing) {
    enterReviewedState('You already reviewed this course.');
  }
});
