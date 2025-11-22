// course-detail.js
// Loads course details from backend and renders the page dynamically

// Utility: get course_id from URL (?id=1)
function getCourseId() {
  const params = new URLSearchParams(window.location.search);
  return params.get('id');
}

const root = document.getElementById('course-detail-root');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const profileLink = document.getElementById('profile-link');
const courseId = getCourseId();

if (!courseId) {
  root.innerHTML = '<div class="text-center text-red-500">No course selected.</div>';
} else {
fetchCourseDetail(courseId);
updateHeaderAuth();
}

async function fetchCourseDetail(id) {
  try {
    const res = await fetch(`http://127.0.0.1:8000/courses/${id}`);
    if (!res.ok) throw new Error('Not found');
    const data = await res.json();
    renderCourseDetail(data);
  } catch (err) {
    root.innerHTML = '<div class="text-center text-red-500">Failed to load course details.</div>';
  }
}

function renderCourseDetail(data) {
  const { course, lessons } = data;
  root.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">
      <div class="lg:col-span-2 space-y-8">
        <div class="flex flex-wrap items-center gap-2">
          <a class="text-subtext-light dark:text-subtext-dark hover:text-primary text-sm font-medium" href="index.html">Home</a>
          <span class="material-symbols-outlined text-subtext-light dark:text-subtext-dark text-sm">chevron_right</span>
          <a class="text-subtext-light dark:text-subtext-dark hover:text-primary text-sm font-medium" href="explore.html">Courses</a>
          <span class="material-symbols-outlined text-subtext-light dark:text-subtext-dark text-sm">chevron_right</span>
          <span class="text-text-light dark:text-text-dark text-sm font-medium">${course.title}</span>
        </div>
        <div class="relative flex items-center justify-center bg-gray-900 bg-cover bg-center aspect-video rounded-xl overflow-hidden shadow-lg" style="background-image: url('${course.cover_image || `https://source.unsplash.com/featured/?philosophy,${encodeURIComponent(course.title)}` }');">
          <button class="flex shrink-0 items-center justify-center rounded-full size-16 bg-primary/80 text-white hover:bg-primary transition-colors">
            <span class="material-symbols-outlined text-4xl" style="font-variation-settings: 'FILL' 1;">play_arrow</span>
          </button>
        </div>
        <div>
          <p class="text-primary text-sm font-bold uppercase">${course.title}</p>
          <h1 class="text-text-light dark:text-text-dark text-3xl md:text-4xl font-black tracking-[-0.033em] mt-1">${course.title}: ${course.description || ''}</h1>
          <p class="text-subtext-light dark:text-subtext-dark text-base mt-2">Instructor: ${course.instructor}</p>
        </div>
        <div class="border-b border-border-light dark:border-border-dark">
          <div class="flex gap-8">
            <a class="flex flex-col items-center justify-center border-b-[3px] border-b-primary text-primary pb-3 pt-1" href="#">
              <p class="text-sm font-bold tracking-[0.015em]">Curriculum</p>
            </a>
          </div>
        </div>
        <div class="space-y-4">
          ${lessons
            .map((lesson) => {
              const watchBadgeId = `lesson-watch-${lesson.lesson_id}`;
              const assignmentBadgeId = lesson.assignment_id ? `lesson-assignment-${lesson.assignment_id}` : null;
              return `
                <div class="border border-border-light dark:border-border-dark rounded-xl bg-white dark:bg-gray-800/50">
                  <div class="flex justify-between items-center p-4 cursor-pointer">
                    <h3 class="font-bold text-lg text-text-light dark:text-text-dark">${lesson.title}</h3>
                    <span class="material-symbols-outlined text-subtext-light dark:text-subtext-dark">schedule</span>
                  </div>
                  <div class="border-t border-border-light dark:border-border-dark p-4 space-y-3">
                    <div class="flex items-center gap-4">
                      <p class="text-sm text-subtext-light dark:text-subtext-dark">Duration: ${lesson.duration} min</p>
                      <p class="text-sm text-subtext-light dark:text-subtext-dark">Order: ${lesson.order_number}</p>
                    </div>
                    <div class="flex flex-wrap gap-2 pt-1">
                      <span id="${watchBadgeId}" class="lesson-badge inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-gray-500 bg-gray-100 dark:bg-gray-800/60">
                        <span class="material-symbols-outlined lesson-badge-icon text-base">lock</span>
                        <span class="lesson-badge-label">Log in to track</span>
                      </span>
                      ${
                        assignmentBadgeId
                          ? `<span id="${assignmentBadgeId}" class="lesson-badge inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-gray-500 bg-gray-100 dark:bg-gray-800/60">
                              <span class="material-symbols-outlined lesson-badge-icon text-base">edit_document</span>
                              <span class="lesson-badge-label">Assignment pending</span>
                            </span>`
                          : ''
                      }
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
      <div class="lg:col-span-1 space-y-6">
        <div class="sticky top-24 space-y-6">
          <div class="border border-border-light dark:border-border-dark rounded-xl p-6 bg-white dark:bg-gray-800/50 shadow-sm">
            <a href="course-player.html?courseId=${course.course_id}" class="w-full flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-primary text-white text-base font-bold hover:bg-primary/90 transition-colors mb-3">
              <span class="material-symbols-outlined">school</span>
              Go to Course
            </a>
            <button id="course-quiz-btn" class="w-full flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-pink-500 text-white text-base font-bold hover:bg-pink-600 transition-colors mb-2">
              <span class="material-symbols-outlined">quiz</span>
              <span class="course-quiz-text">Take Quiz</span>
            </button>
            <p id="quiz-button-note" class="text-xs text-subtext-light dark:text-subtext-dark mb-2">Answer the quiz to test your knowledge.</p>
            <button id="review-course-btn" class="review-locked w-full flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 text-base font-bold transition-opacity mb-2 cursor-not-allowed" disabled>
              <span class="material-symbols-outlined review-btn-icon">rate_review</span>
              <span class="review-btn-text">Review Course</span>
            </button>
            <p id="review-button-note" class="text-xs text-subtext-light dark:text-subtext-dark">Finish the course to unlock reviews.</p>
            <div class="mt-6 border-t border-border-light dark:border-border-dark pt-6 space-y-4">
              <div class="flex justify-between items-center">
                <p class="text-sm font-medium text-subtext-light dark:text-subtext-dark">Duration</p>
                <p class="font-bold text-text-light dark:text-text-dark">${course.hours} hours</p>
              </div>
              <div class="flex justify-between items-center">
                <p class="text-sm font-medium text-subtext-light dark:text-subtext-dark">Students</p>
                <p class="font-bold text-text-light dark:text-text-dark">${course.students}</p>
              </div>
              <div class="flex justify-between items-center">
                <p class="text-sm font-medium text-subtext-light dark:text-subtext-dark">Level</p>
                <p class="font-bold text-text-light dark:text-text-dark">-</p>
              </div>
            </div>
          </div>
          <div class="border border-border-light dark:border-border-dark rounded-xl p-6 bg-white dark:bg-gray-800/50 shadow-sm">
            <h4 class="font-bold text-lg text-text-light dark:text-text-dark">Instructor</h4>
            <div class="flex items-center gap-4 mt-4">
              <div class="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-12" style="background-image: url('https://source.unsplash.com/featured/?person,${encodeURIComponent(course.instructor)}');"></div>
              <div>
                <p class="font-bold text-text-light dark:text-text-dark">${course.instructor}</p>
                <p class="text-sm text-subtext-light dark:text-subtext-dark">Instructor</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  initQuizButton(course.course_id);
  initReviewButton(course.course_id);
  decorateLessonStatuses(lessons, course.course_id);
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

function updateHeaderAuth() {
  const user = getStoredUser();
  if (loginBtn) {
    loginBtn.classList.toggle('hidden', Boolean(user));
  }
  if (logoutBtn) {
    logoutBtn.classList.toggle('hidden', !user);
  }
  refreshProfileBadge(user);
}

async function refreshProfileBadge(user) {
  if (!profileLink) return;
  if (!user) {
    profileLink.classList.add('hidden');
    profileLink.style.backgroundImage = '';
    return;
  }
  profileLink.classList.remove('hidden');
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

if (loginBtn) {
  loginBtn.addEventListener('click', () => {
    window.location.href = 'login.html';
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('user');
    updateHeaderAuth();
  });
}

if (profileLink) {
  profileLink.addEventListener('click', () => {
    if (getStoredUser()) {
      window.location.href = 'profile.html';
    } else {
      window.location.href = 'login.html';
    }
  });
}

async function initQuizButton(courseId) {
  const quizBtn = document.getElementById('course-quiz-btn');
  const quizText = quizBtn ? quizBtn.querySelector('.course-quiz-text') : null;
  const quizNote = document.getElementById('quiz-button-note');
  if (!quizBtn) return;
  const user = getStoredUser();
  quizBtn.disabled = true;
  quizBtn.classList.add('opacity-70', 'cursor-not-allowed');
  quizBtn.onclick = null;
  if (!user) {
    if (quizNote) quizNote.textContent = 'Log in to take the quiz for this course.';
    quizBtn.addEventListener('click', () => {
      window.location.href = 'login.html';
    });
    quizBtn.disabled = false;
    quizBtn.classList.remove('opacity-70', 'cursor-not-allowed');
    return;
  }
  try {
    const res = await fetch(`http://127.0.0.1:8000/users/${user.user_id}/courses/${courseId}/quiz-score`);
    if (res.status === 404) {
      quizBtn.disabled = true;
      quizBtn.classList.add('opacity-70', 'cursor-not-allowed');
      if (quizNote) quizNote.textContent = 'Enroll in this course to unlock the quiz.';
      return;
    }
    if (res.ok) {
      const data = await res.json();
      if (data.attempted) {
        quizBtn.disabled = true;
        quizBtn.classList.add('opacity-70', 'cursor-not-allowed');
        if (quizText) {
          quizText.textContent = `Quiz Score: ${data.score}/${data.total ?? '?'}`;
        }
        if (quizNote) quizNote.textContent = 'Quiz completed. Great job!';
        return;
      }
    }
    quizBtn.disabled = false;
    quizBtn.classList.remove('opacity-70', 'cursor-not-allowed');
    if (quizText) quizText.textContent = 'Take Quiz';
    if (quizNote) quizNote.textContent = 'Ready? Take the quiz to earn your score.';
    quizBtn.onclick = () => {
      window.location.href = `quiz.html?id=${courseId}`;
    };
  } catch (err) {
    quizBtn.disabled = false;
    quizBtn.classList.remove('opacity-70', 'cursor-not-allowed');
    quizBtn.onclick = () => {
      window.location.href = `quiz.html?id=${courseId}`;
    };
    if (quizNote) quizNote.textContent = 'Unable to check quiz status. You can still try.';
  }
}

async function initReviewButton(courseId) {
  const reviewBtn = document.getElementById('review-course-btn');
  const reviewNote = document.getElementById('review-button-note');
  const reviewIcon = reviewBtn ? reviewBtn.querySelector('.review-btn-icon') : null;
  const reviewText = reviewBtn ? reviewBtn.querySelector('.review-btn-text') : null;
  if (!reviewBtn) return;
  const user = getStoredUser();
  if (!user) {
    if (reviewNote) reviewNote.textContent = 'Log in and complete the course to review.';
    return;
  }
  try {
    const enrollmentRes = await fetch(`http://127.0.0.1:8000/users/${user.user_id}/courses/${courseId}`);
    if (!enrollmentRes.ok) {
      if (reviewNote) reviewNote.textContent = 'Enroll and finish the course to review.';
      return;
    }
    const enrollment = await enrollmentRes.json();
    const completed =
      (typeof enrollment.progress === 'number' && enrollment.progress >= 100) ||
      (enrollment.completion_status && enrollment.completion_status.toLowerCase() === 'completed');
    if (!completed) {
      if (reviewNote) reviewNote.textContent = 'Keep learning! Reviews unlock after you finish.';
      return;
    }

    const reviewRes = await fetch(`http://127.0.0.1:8000/courses/${courseId}/reviews/user/${user.user_id}`);
    if (reviewRes.ok) {
      reviewBtn.disabled = true;
      reviewBtn.classList.add('opacity-60', 'cursor-not-allowed', 'review-locked');
      if (reviewIcon) reviewIcon.textContent = 'check_circle';
      if (reviewText) reviewText.textContent = 'Reviewed';
      if (reviewNote) reviewNote.textContent = 'Thanks! Your review is live.';
      return;
    }
    reviewBtn.disabled = false;
    reviewBtn.classList.remove('opacity-60', 'cursor-not-allowed');
    reviewBtn.classList.add('review-ready');
    reviewBtn.classList.remove('review-locked');
    reviewBtn.addEventListener('click', () => {
      window.location.href = `course-review.html?courseId=${courseId}`;
    });
    if (reviewNote) reviewNote.textContent = 'Thanks for finishing the course. Leave a quick review!';
  } catch {
    if (reviewNote) reviewNote.textContent = 'Unable to verify progress right now.';
  }
}

function updateBadge(elementId, iconName, text, colorClasses) {
  const badge = document.getElementById(elementId);
  if (!badge) return;
  badge.className =
    'lesson-badge inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ' + colorClasses;
  const icon = badge.querySelector('.lesson-badge-icon');
  const label = badge.querySelector('.lesson-badge-label');
  if (icon) icon.textContent = iconName;
  if (label) label.textContent = text;
}

async function decorateLessonStatuses(lessons = [], courseId) {
  if (!lessons.length) return;
  const user = getStoredUser();

  // Reset badges before fetching.
  lessons.forEach((lesson) => {
    updateBadge(`lesson-watch-${lesson.lesson_id}`, 'lock', 'Log in to track', 'text-gray-500 bg-gray-100 dark:bg-gray-800/60');
    if (lesson.assignment_id) {
      updateBadge(
        `lesson-assignment-${lesson.assignment_id}`,
        'edit_document',
        'Assignment pending',
        'text-gray-500 bg-gray-100 dark:bg-gray-800/60',
      );
    }
  });

  if (!user) return;

  let assignmentStatuses = [];
  let enrollment = null;
  let completedLessons = new Set();
  try {
    const [assignmentRes, enrollmentRes, lessonRes] = await Promise.all([
      fetch(`http://127.0.0.1:8000/users/${user.user_id}/courses/${courseId}/assignments`),
      fetch(`http://127.0.0.1:8000/users/${user.user_id}/courses/${courseId}`),
      fetch(`http://127.0.0.1:8000/users/${user.user_id}/courses/${courseId}/lessons/completions`),
    ]);
    if (assignmentRes.ok) {
      assignmentStatuses = await assignmentRes.json();
    }
    if (enrollmentRes.ok) {
      enrollment = await enrollmentRes.json();
    }
    if (lessonRes.ok) {
      const lessonsJson = await lessonRes.json();
      completedLessons = new Set(lessonsJson.lesson_ids || []);
    }
  } catch {
    // best effort only
  }

  const assignmentMap = {};
  (assignmentStatuses || []).forEach((item) => {
    assignmentMap[item.assignment_id] = item;
  });

  if (!enrollment) {
    lessons.forEach((lesson) => {
      updateBadge(
        `lesson-watch-${lesson.lesson_id}`,
        'lock',
        'Enroll to track',
        'text-amber-600 bg-amber-50 dark:bg-amber-500/20',
      );
      if (lesson.assignment_id) {
        updateBadge(
          `lesson-assignment-${lesson.assignment_id}`,
          'lock',
          'Enroll to unlock',
          'text-amber-600 bg-amber-50 dark:bg-amber-500/20',
        );
      }
    });
    return;
  }

  let highlightedNext = false;
  lessons.forEach((lesson) => {
    if (completedLessons.has(lesson.lesson_id)) {
      updateBadge(
        `lesson-watch-${lesson.lesson_id}`,
        'check_circle',
        'Chapter watched',
        'text-emerald-700 bg-emerald-50 dark:bg-emerald-500/20',
      );
    } else if (!highlightedNext) {
      highlightedNext = true;
      updateBadge(
        `lesson-watch-${lesson.lesson_id}`,
        'play_circle',
        'Up next',
        'text-primary bg-primary/10 dark:bg-primary/20',
      );
    } else {
      updateBadge(
        `lesson-watch-${lesson.lesson_id}`,
        'visibility_off',
        'Not started',
        'text-gray-500 bg-gray-100 dark:bg-gray-800/60',
      );
    }

    if (lesson.assignment_id) {
      const status = assignmentMap[lesson.assignment_id];
      if (status && status.submitted) {
        const scoreText =
          typeof status.score === 'number' && status.max_score
            ? `Scored ${status.score}/${status.max_score}`
            : 'Assignment submitted';
        updateBadge(
          `lesson-assignment-${lesson.assignment_id}`,
          'check_circle',
          scoreText,
          'text-emerald-700 bg-emerald-50 dark:bg-emerald-500/20',
        );
      } else {
        updateBadge(
          `lesson-assignment-${lesson.assignment_id}`,
          'edit_square',
          'Assignment pending',
          'text-orange-600 bg-orange-50 dark:bg-orange-500/20',
        );
      }
    }
  });
}
