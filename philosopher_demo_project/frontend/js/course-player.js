// course-player.js
// Handles the interactive course player view by loading course data, enrollment status, and lesson details.

const params = new URLSearchParams(window.location.search);
const courseId = params.get('courseId') || params.get('id');

const videoContainer = document.getElementById('lesson-video');
const lessonTitleEl = document.getElementById('lesson-title');
const lessonMetaEl = document.getElementById('lesson-meta');
const lessonDescEl = document.getElementById('lesson-description');
const videoFrameContainer = document.getElementById('lesson-video-frame');
const videoPlaceholderEl = document.getElementById('lesson-video-placeholder');
const prevBtn = document.getElementById('lesson-prev');
const nextBtn = document.getElementById('lesson-next');
const nextBtnLabel = nextBtn ? nextBtn.querySelector('.lesson-next-text') : null;
const nextBtnIcon = nextBtn ? nextBtn.querySelector('.lesson-next-icon') : null;
const courseCoverEl = document.getElementById('course-cover');
const courseNameEl = document.getElementById('course-name');
const coursePathEl = document.getElementById('course-path');
const courseProgressText = document.getElementById('course-progress-text');
const courseProgressBar = document.getElementById('course-progress-bar');
const courseGradeText = document.getElementById('course-grade-text');
const lessonListEl = document.getElementById('lesson-list');
const errorBox = document.getElementById('player-error');
const enrollBanner = document.getElementById('enroll-banner');
const enrollBtn = document.getElementById('enroll-now-btn');
const logoutBtn = document.getElementById('player-logout');
const lessonCompleteBtn = document.getElementById('lesson-complete-btn');
const lessonCompleteStatus = document.getElementById('lesson-complete-status');

let lessons = [];
let currentLessonIndex = 0;
let currentLesson = null;
let enrollment = null;
let courseData = null;
let assignmentStatusMap = {};
let completedLessons = new Set();
let completionDelayTimer = null;
let completionCountdownInterval = null;
let youtubeApiPromise = null;
let youtubePlayer = null;
let youtubeProgressInterval = null;
let youtubeAutoCompleteArmed = false;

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

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
}

function hideError() {
  errorBox.classList.add('hidden');
}

function getAssignmentStatusText(status) {
  if (!status || !status.submitted) {
    return { label: 'Not submitted', color: 'text-gray-400' };
  }
  if (typeof status.score === 'number' && status.max_score) {
    const scoreValue = Number(status.score);
    const maxScore = status.max_score || '?';
    return { label: `Score ${scoreValue}/${maxScore}`, color: 'text-emerald-600' };
  }
  return { label: 'Submitted', color: 'text-amber-600' };
}

function setAssignmentStatuses(list = []) {
  assignmentStatusMap = {};
  (list || []).forEach((item) => {
    assignmentStatusMap[item.assignment_id] = item;
  });
}

function setLessonCompletions(list = []) {
  completedLessons = new Set(list || []);
}

function isYouTubeUrl(url) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    return host === 'youtu.be' || host.includes('youtube.com');
  } catch {
    return false;
  }
}

function extractYouTubeId(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      return parsed.pathname.replace('/', '').split('/')[0] || '';
    }
    if (parsed.pathname.startsWith('/embed/')) {
      return parsed.pathname.split('/')[2] || '';
    }
    return parsed.searchParams.get('v') || '';
  } catch {
    return '';
  }
}

function loadYouTubeAPI() {
  if (youtubeApiPromise) return youtubeApiPromise;
  youtubeApiPromise = new Promise((resolve) => {
    if (window.YT && window.YT.Player) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => (youtubeApiPromise = null);
    window.onYouTubeIframeAPIReady = () => resolve();
    document.head.appendChild(script);
  });
  return youtubeApiPromise;
}

function disposeYouTubePlayer() {
  if (youtubeProgressInterval) {
    clearInterval(youtubeProgressInterval);
    youtubeProgressInterval = null;
  }
  if (youtubePlayer) {
    try {
      youtubePlayer.destroy();
    } catch {
      // ignore
    }
    youtubePlayer = null;
  }
  youtubeAutoCompleteArmed = false;
  if (videoFrameContainer) {
    videoFrameContainer.classList.add('hidden');
  }
}

function setNextButtonMode(mode) {
  if (!nextBtn) return;
  if (mode === 'review') {
    nextBtn.dataset.mode = 'review';
    if (nextBtnLabel) nextBtnLabel.textContent = 'Back to Course';
    if (nextBtnIcon) nextBtnIcon.textContent = 'arrow_back';
    nextBtn.disabled = false;
  } else {
    nextBtn.dataset.mode = 'next';
    if (nextBtnLabel) nextBtnLabel.textContent = 'Next Lesson';
    if (nextBtnIcon) nextBtnIcon.textContent = 'arrow_forward';
    nextBtn.disabled = lessons.length <= 1 && currentLessonIndex >= lessons.length - 1;
  }
}

function updateLessonNavigation() {
  if (prevBtn) {
    prevBtn.disabled = currentLessonIndex <= 0;
  }
  if (!lessons.length) {
    setNextButtonMode('review');
    return;
  }
  if (currentLessonIndex >= lessons.length - 1) {
    setNextButtonMode('review');
  } else {
    setNextButtonMode('next');
    nextBtn.disabled = false;
  }
}

function highlightLessonList() {
  const lessonButtons = Array.from(lessonListEl.querySelectorAll('button[data-lesson-index]'));
  lessonButtons.forEach((btn, idx) => {
    const icon = btn.querySelector('.lesson-icon');
    if (!icon) return;
    if (idx === currentLessonIndex) {
      btn.classList.add('bg-primary/20', 'text-primary');
      icon.textContent = 'play_circle';
      icon.classList.add('text-primary');
      icon.classList.remove('text-gray-500', 'text-emerald-600');
    } else if (completedLessons.has(Number(btn.dataset.lessonId))) {
      btn.classList.remove('bg-primary/20', 'text-primary');
      icon.textContent = 'check_circle';
      icon.classList.add('text-emerald-600');
      icon.classList.remove('text-primary', 'text-gray-500');
    } else {
      btn.classList.remove('bg-primary/20', 'text-primary');
      icon.textContent = 'radio_button_unchecked';
      icon.classList.add('text-gray-500');
      icon.classList.remove('text-primary', 'text-emerald-600');
    }
  });
}

function getWatchBadge(lesson) {
  const watched = completedLessons.has(lesson.lesson_id);
  return {
    className: watched ? 'text-emerald-700 bg-emerald-50 dark:bg-emerald-500/20' : 'text-gray-500 bg-gray-100 dark:bg-gray-800/60',
    label: watched ? 'Watched' : 'Pending',
  };
}

function renderLessons(list) {
  if (!list.length) {
    lessonListEl.innerHTML = '<div class="text-sm text-gray-500">No lessons available.</div>';
    return;
  }
  lessonListEl.innerHTML = '';
  list.forEach((lesson, idx) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex flex-col gap-1 rounded-lg px-2 py-1 hover:bg-black/5 dark:hover:bg-white/5 transition-colors';
    const lessonBtn = document.createElement('button');
    lessonBtn.type = 'button';
    lessonBtn.dataset.lessonIndex = idx;
    lessonBtn.dataset.lessonId = lesson.lesson_id;
    lessonBtn.className = 'flex items-center gap-3 px-1 py-2 rounded-lg text-left w-full';
    const watchBadge = getWatchBadge(lesson);
    lessonBtn.innerHTML = `
      <span class="material-symbols-outlined lesson-icon text-gray-500 !text-xl">radio_button_unchecked</span>
      <div class="flex flex-col flex-1">
        <p class="text-sm font-medium leading-normal">${lesson.order_number}. ${lesson.title}</p>
        <span class="text-xs text-gray-400">${lesson.duration} minutes</span>
      </div>
      <div class="flex flex-col items-end gap-1 text-right">
        <span class="text-[11px] font-semibold px-2 py-1 rounded-full ${watchBadge.className}">${watchBadge.label}</span>
        ${
          lesson.assignment_id
            ? '<span class="text-[11px] text-primary font-semibold bg-primary/10 px-2 py-1 rounded-full">Assignment</span>'
            : ''
        }
      </div>
    `;
    lessonBtn.addEventListener('click', () => selectLesson(idx));
    wrapper.appendChild(lessonBtn);

    if (lesson.assignment_id) {
      const assignmentBtn = document.createElement('button');
      assignmentBtn.type = 'button';
      assignmentBtn.className =
        'flex items-center gap-2 text-xs text-primary font-semibold ml-8 mt-1 hover:underline w-full justify-start';
      const status = assignmentStatusMap[lesson.assignment_id];
      const statusText = getAssignmentStatusText(status);
      assignmentBtn.innerHTML = `
        <span class="material-symbols-outlined !text-base">edit_document</span>
        <span>Open Assignment</span>
        <span class="ml-auto text-[11px] font-semibold ${statusText.color}">${statusText.label}</span>
      `;
      assignmentBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        window.location.href = `assignment.html?assignmentId=${lesson.assignment_id}&courseId=${courseId}`;
      });
      wrapper.appendChild(assignmentBtn);
    }

    lessonListEl.appendChild(wrapper);
  });
  highlightLessonList();
}

function renderCourse(course, enrollmentData) {
  courseNameEl.textContent = course.title;
  coursePathEl.textContent = `${course.title} • ${course.instructor}`;
  const coverUrl =
    course.cover_image || `https://source.unsplash.com/featured/?learning,${encodeURIComponent(course.title)}`;
  courseCoverEl.style.backgroundImage = `url('${coverUrl}')`;
  const totalLessons = lessons.length;
  const progressPercent = enrollmentData ? enrollmentData.progress : 0;
  const approxLessons = totalLessons ? Math.round((progressPercent / 100) * totalLessons) : 0;
  courseProgressText.textContent = `Progress ${progressPercent}% • ${approxLessons}/${totalLessons || 0} steps`;
  courseProgressBar.style.width = `${progressPercent}%`;
  if (courseGradeText) {
    if (enrollmentData && enrollmentData.grade_letter) {
      const scorePortion =
        typeof enrollmentData.grade_score === 'number' ? ` (${Math.round(enrollmentData.grade_score)}%)` : '';
      courseGradeText.textContent = `Grade: ${enrollmentData.grade_letter}${scorePortion}`;
    } else {
      courseGradeText.textContent = 'Grade: Pending';
    }
  }
}

async function setupYouTubePlayer(videoId) {
  if (!videoFrameContainer) return;
  videoFrameContainer.classList.remove('hidden');
  try {
    await loadYouTubeAPI();
    if (youtubeProgressInterval) {
      clearInterval(youtubeProgressInterval);
      youtubeProgressInterval = null;
    }
    if (youtubePlayer) {
      youtubePlayer.destroy();
      youtubePlayer = null;
    }
    youtubePlayer = new YT.Player('lesson-video-frame', {
      videoId,
      playerVars: { rel: 0, modestbranding: 1 },
      events: {
        onStateChange: handleYouTubeStateChange,
      },
    });
  } catch (err) {
    console.error('Unable to set up YouTube player', err);
    disposeYouTubePlayer();
  }
}

function handleYouTubeStateChange(event) {
  if (!youtubePlayer) return;
  if (event.data === YT.PlayerState.PLAYING) {
    if (youtubeProgressInterval) clearInterval(youtubeProgressInterval);
    youtubeProgressInterval = setInterval(checkYouTubeProgress, 2000);
  } else if (event.data === YT.PlayerState.PAUSED || event.data === YT.PlayerState.ENDED) {
    if (youtubeProgressInterval) {
      clearInterval(youtubeProgressInterval);
      youtubeProgressInterval = null;
    }
    if (event.data === YT.PlayerState.ENDED) {
      checkYouTubeProgress(true);
    }
  }
}

function checkYouTubeProgress(force = false) {
  if (!youtubePlayer || !youtubeAutoCompleteArmed) return;
  const duration = youtubePlayer.getDuration();
  if (!duration) return;
  const ratio = youtubePlayer.getCurrentTime() / duration;
  if (force || ratio >= 0.9) {
    youtubeAutoCompleteArmed = false;
    if (youtubeProgressInterval) {
      clearInterval(youtubeProgressInterval);
      youtubeProgressInterval = null;
    }
    autoMarkLessonComplete();
  }
}

function autoMarkLessonComplete() {
  if (!currentLesson || completedLessons.has(currentLesson.lesson_id)) return;
  if (lessonCompleteStatus) {
    lessonCompleteStatus.textContent = 'Detected 90% watch time. Recording completion...';
  }
  completeLesson();
}

function updateEnrollmentUI(isEnrolled) {
  if (isEnrolled) {
    enrollBanner.classList.add('hidden');
  } else {
    enrollBanner.classList.remove('hidden');
  }
}

async function enrollUser(user, courseIdValue) {
  const res = await fetch('http://127.0.0.1:8000/enroll', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: user.user_id, course_id: Number(courseIdValue) }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || 'Unable to enroll.');
  }
  return res.json();
}

async function fetchEnrollment(userId, cId) {
  const res = await fetch(`http://127.0.0.1:8000/users/${userId}/courses/${cId}`);
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) throw new Error('Failed to load enrollment.');
  return res.json();
}

async function fetchAssignmentStatuses(userId, cId) {
  try {
    const res = await fetch(`http://127.0.0.1:8000/users/${userId}/courses/${cId}/assignments`);
    if (!res.ok) throw new Error();
    return res.json();
  } catch {
    return [];
  }
}

async function fetchLessonCompletions(userId, cId) {
  try {
    const res = await fetch(`http://127.0.0.1:8000/users/${userId}/courses/${cId}/lessons/completions`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    return data.lesson_ids || [];
  } catch {
    return [];
  }
}

function getRequiredWatchDelay(lesson) {
  const minutes = Math.max(lesson.duration || 1, 1);
  return Math.min(Math.max(Math.round(minutes / 2), 4), 20);
}

function prepareLessonCompletion(lesson) {
  if (!lessonCompleteBtn || !lessonCompleteStatus) return;
  clearTimeout(completionDelayTimer);
  clearInterval(completionCountdownInterval);
  const label = lessonCompleteBtn.querySelector('.lesson-complete-label');
  if (!currentUser) {
    lessonCompleteBtn.disabled = true;
    label.textContent = 'Log in to track';
    lessonCompleteStatus.textContent = 'Sign in to record lesson progress.';
    return;
  }
  if (!enrollment) {
    lessonCompleteBtn.disabled = true;
    label.textContent = 'Enroll to unlock';
    lessonCompleteStatus.textContent = 'Enroll in this course to start tracking.';
    return;
  }
  if (completedLessons.has(lesson.lesson_id)) {
    lessonCompleteBtn.disabled = true;
    label.textContent = 'Lesson completed';
    lessonCompleteStatus.textContent = 'Great job! This lesson is already recorded.';
    return;
  }
  if (isYouTubeUrl(lesson.content_url || '')) {
    lessonCompleteBtn.disabled = true;
    label.textContent = 'Auto tracking enabled';
    lessonCompleteStatus.textContent = 'Watch 90% of the video to record completion.';
    youtubeAutoCompleteArmed = true;
    return;
  }
  youtubeAutoCompleteArmed = false;
  const waitSeconds = getRequiredWatchDelay(lesson);
  lessonCompleteBtn.disabled = true;
  label.textContent = 'Preparing...';
  lessonCompleteStatus.textContent = `Stay for ${waitSeconds}s to unlock completion.`;
  let remaining = waitSeconds;
  completionCountdownInterval = setInterval(() => {
    remaining -= 1;
    if (remaining > 0) {
      lessonCompleteStatus.textContent = `Stay for ${remaining}s to unlock completion.`;
    }
  }, 1000);
  completionDelayTimer = setTimeout(() => {
    clearInterval(completionCountdownInterval);
    lessonCompleteBtn.disabled = false;
    label.textContent = 'Mark Lesson Complete';
    lessonCompleteStatus.textContent = 'Ready! Click to record this lesson.';
  }, waitSeconds * 1000);
}

async function completeLesson() {
  if (!lessonCompleteBtn || !currentLesson || completedLessons.has(currentLesson.lesson_id)) return;
  const label = lessonCompleteBtn.querySelector('.lesson-complete-label');
  lessonCompleteBtn.disabled = true;
  label.textContent = 'Saving...';
  lessonCompleteStatus.textContent = 'Recording your lesson...';
  try {
    const res = await fetch(`http://127.0.0.1:8000/lessons/${currentLesson.lesson_id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: currentUser.user_id }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || 'Unable to update lesson.');
    }
    completedLessons.add(currentLesson.lesson_id);
    lessonCompleteStatus.textContent = 'Lesson recorded successfully.';
    label.textContent = 'Lesson completed';
    await refreshProgressData();
  } catch (err) {
    lessonCompleteStatus.textContent = err.message || 'Unable to record lesson.';
    prepareLessonCompletion(currentLesson);
  }
}

async function refreshProgressData() {
  try {
    const [enrollmentData, assignmentStatuses, lessonCompletions] = await Promise.all([
      fetchEnrollment(currentUser.user_id, courseId),
      fetchAssignmentStatuses(currentUser.user_id, courseId),
      fetchLessonCompletions(currentUser.user_id, courseId),
    ]);
    enrollment = enrollmentData;
    setAssignmentStatuses(assignmentStatuses || []);
    setLessonCompletions(lessonCompletions || []);
    renderCourse(courseData, enrollment || { progress: 0 });
    renderLessons(lessons);
    if (lessons[currentLessonIndex]) {
      selectLesson(currentLessonIndex);
    }
  } catch (err) {
    console.error('Unable to refresh progress', err);
  }
}

function selectLesson(index) {
  if (!lessons.length) return;
  currentLessonIndex = Math.min(Math.max(index, 0), lessons.length - 1);
  currentLesson = lessons[currentLessonIndex];
  lessonTitleEl.textContent = `Lesson ${currentLesson.order_number}: ${currentLesson.title}`;
  lessonMetaEl.textContent = `Duration ${currentLesson.duration} minutes • Order ${currentLesson.order_number}`;
  lessonDescEl.textContent = `This lesson explores "${currentLesson.title}" in detail and builds upon the previous material. Follow along to complete the sequence.`;
  const videoUrl = currentLesson.content_url || '';
  if (isYouTubeUrl(videoUrl)) {
    const ytId = extractYouTubeId(videoUrl);
    if (ytId) {
      setupYouTubePlayer(ytId);
      if (videoPlaceholderEl) {
        videoPlaceholderEl.classList.add('hidden');
      }
      if (videoContainer) {
        videoContainer.style.backgroundImage = '';
        videoContainer.classList.remove('bg-cover', 'bg-center');
      }
      youtubeAutoCompleteArmed = !completedLessons.has(currentLesson.lesson_id);
    } else {
      disposeYouTubePlayer();
      if (videoPlaceholderEl) {
        videoPlaceholderEl.classList.remove('hidden');
        const textNode = videoPlaceholderEl.querySelector('p');
        if (textNode) textNode.textContent = 'Video cannot be loaded for this lesson.';
      }
    }
  } else {
    disposeYouTubePlayer();
    if (videoPlaceholderEl) {
      videoPlaceholderEl.classList.remove('hidden');
      const textNode = videoPlaceholderEl.querySelector('p');
      if (textNode) {
        textNode.textContent = videoUrl
          ? 'This video cannot be embedded. Please use the resources tab.'
          : 'This lesson does not have a video yet. Please check back later.';
      }
    }
    if (videoContainer) {
      const imageUrl = `https://source.unsplash.com/featured/?philosophy,${encodeURIComponent(currentLesson.title)}`;
      videoContainer.style.backgroundImage = `url('${imageUrl}')`;
      videoContainer.classList.add('bg-cover', 'bg-center');
    }
  }
  highlightLessonList();
  updateLessonNavigation();
  prepareLessonCompletion(currentLesson);
}

async function loadData() {
  hideError();
  if (!courseId) {
    showError('Missing course id. Please open this page from a course.');
    return;
  }
  const user = requireLogin();
  try {
    const [courseResponse, enrollmentResponse, assignmentStatuses, lessonCompletions] = await Promise.all([
      fetch(`http://127.0.0.1:8000/courses/${courseId}`),
      fetchEnrollment(user.user_id, courseId),
      fetchAssignmentStatuses(user.user_id, courseId),
      fetchLessonCompletions(user.user_id, courseId),
    ]);
    if (!courseResponse.ok) {
      throw new Error('Unable to load course data.');
    }
    const courseJson = await courseResponse.json();
    courseData = courseJson.course;
    lessons = courseJson.lessons || [];
    enrollment = enrollmentResponse;
    setAssignmentStatuses(assignmentStatuses || []);
    setLessonCompletions(lessonCompletions || []);
    updateEnrollmentUI(Boolean(enrollment));
    renderLessons(lessons);
    selectLesson(0);
    renderCourse(courseData, enrollment || { progress: 0 });
  } catch (err) {
    showError(err.message || 'Something went wrong while loading the course.');
  }
}

const currentUser = requireLogin();

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('user');
    window.location.href = 'index.html';
  });
}

if (prevBtn) {
  prevBtn.addEventListener('click', () => selectLesson(currentLessonIndex - 1));
}

if (nextBtn) {
  nextBtn.addEventListener('click', () => {
    if (nextBtn.dataset.mode === 'review') {
      window.location.href = `course-detail.html?id=${courseId}`;
      return;
    }
    selectLesson(currentLessonIndex + 1);
  });
}

if (enrollBtn) {
  enrollBtn.addEventListener('click', async () => {
    try {
      await enrollUser(currentUser, courseId);
      await refreshProgressData();
      updateEnrollmentUI(true);
      alert('Enrollment completed. Enjoy your lessons!');
    } catch (err) {
      alert(err.message || 'Unable to enroll.');
    }
  });
}

if (lessonCompleteBtn) {
  lessonCompleteBtn.addEventListener('click', completeLesson);
}

loadData();
