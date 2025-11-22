const params = new URLSearchParams(window.location.search);
const assignmentId = params.get('assignmentId');
const courseId = params.get('courseId');

const titleEl = document.getElementById('assignment-review-title');
const lessonEl = document.getElementById('assignment-review-lesson');
const dateEl = document.getElementById('assignment-review-date');
const scoreEl = document.getElementById('assignment-review-score');
const promptEl = document.getElementById('assignment-review-prompt');
const optionsContainer = document.getElementById('assignment-review-options');
const answerBlock = document.getElementById('assignment-review-answer-block');
const answerEl = document.getElementById('assignment-review-answer');
const solutionBlock = document.getElementById('assignment-review-solution-block');
const solutionEl = document.getElementById('assignment-review-solution');
const statusEl = document.getElementById('assignment-review-status');
const backBtn = document.getElementById('back-to-player');
const logoutBtn = document.getElementById('assignment-review-logout');

let currentUser = null;
let assignmentDetail = null;
let submissionDetail = null;

function requireLogin() {
  try {
    const stored = JSON.parse(localStorage.getItem('user'));
    if (!stored) {
      window.location.href = 'login.html';
      return null;
    }
    return stored;
  } catch {
    window.location.href = 'login.html';
    return null;
  }
}

function formatDate(value) {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function fetchAssignmentDetail() {
  const res = await fetch(`http://127.0.0.1:8000/assignments/${assignmentId}`);
  if (!res.ok) throw new Error('Unable to load assignment detail.');
  return res.json();
}

async function fetchSubmission() {
  const res = await fetch(`http://127.0.0.1:8000/assignments/${assignmentId}/submission/${currentUser.user_id}`);
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) throw new Error('Unable to load submission.');
  return res.json();
}

function renderOptions(detail, submission) {
  optionsContainer.innerHTML = '';
  if (!detail.options.length) {
    optionsContainer.classList.add('hidden');
    return;
  }
  optionsContainer.classList.remove('hidden');
  const selected = submission?.selected_options || [];
  const correct = submission?.correct_options || [];
  const isWrong = submission?.is_correct === false;

  detail.options.forEach((option, index) => {
    const isSelected = selected.includes(index);
    const isCorrect = correct.includes(index);
    const revealCorrect = isWrong && isCorrect && !isSelected;
    let rowClass = 'flex items-center gap-4 rounded-lg border px-4 py-3 transition-colors ';
    let icon = 'radio_button_unchecked';
    let iconClass = 'text-gray-400';

    if (isSelected && isCorrect) {
      rowClass += 'border-success/60 bg-success/10';
      icon = 'check_circle';
      iconClass = 'text-success';
    } else if (isSelected && !isCorrect) {
      rowClass += 'border-error/60 bg-error/10';
      icon = 'cancel';
      iconClass = 'text-error';
    } else if (revealCorrect) {
      rowClass += 'border-primary/40 bg-primary/5';
      icon = 'task_alt';
      iconClass = 'text-primary';
    } else {
      rowClass += 'border-gray-200 bg-white';
    }

    const row = document.createElement('div');
    row.className = rowClass;
    row.innerHTML = `
      <span class="material-symbols-outlined ${iconClass} text-2xl">${icon}</span>
      <div class="flex-1">
        <p class="text-base text-text-light">${option}</p>
      </div>
    `;
    optionsContainer.appendChild(row);
  });
}

function renderSubmission() {
  if (!assignmentDetail) return;
  titleEl.textContent = assignmentDetail.title;
  lessonEl.textContent = assignmentDetail.lesson_title ? assignmentDetail.lesson_title : 'Lesson Review';
  promptEl.textContent = assignmentDetail.prompt;

  if (!submissionDetail) {
    scoreEl.textContent = '--';
    dateEl.textContent = '--';
    statusEl.textContent = 'We could not find a submission for this assignment.';
    statusEl.className = 'text-sm font-medium text-error';
    optionsContainer.innerHTML = '';
    optionsContainer.classList.add('hidden');
    answerBlock.classList.add('hidden');
    solutionBlock.classList.add('hidden');
    return;
  }

  dateEl.textContent = `Submitted at ${formatDate(submissionDetail.submitted_at)}`;
  const maxScore = submissionDetail.max_score;
  if (typeof submissionDetail.score === 'number' && maxScore) {
    scoreEl.textContent = `${submissionDetail.score}/${maxScore}`;
  } else if (typeof submissionDetail.score === 'number') {
    scoreEl.textContent = String(submissionDetail.score);
  } else if (maxScore) {
    scoreEl.textContent = `--/${maxScore}`;
  } else {
    scoreEl.textContent = '--';
  }

  if (assignmentDetail.options.length) {
    renderOptions(assignmentDetail, submissionDetail);
    answerBlock.classList.add('hidden');
  } else {
    optionsContainer.classList.add('hidden');
    answerBlock.classList.remove('hidden');
    answerEl.textContent = submissionDetail.response_text || '-';
  }

  if (submissionDetail.solution) {
    solutionBlock.classList.remove('hidden');
    solutionEl.textContent = submissionDetail.solution;
  } else {
    solutionBlock.classList.add('hidden');
  }

  if (submissionDetail.is_correct === true) {
    statusEl.textContent = 'Great job! Your response is correct.';
    statusEl.className = 'text-sm font-medium text-success';
  } else if (submissionDetail.is_correct === false) {
    statusEl.textContent = 'Not quite right this time. Review the insight below and revisit the chapter.';
    statusEl.className = 'text-sm font-medium text-error';
  } else {
    statusEl.textContent = 'Submission received. Awaiting instructor review.';
    statusEl.className = 'text-sm font-medium text-text-muted';
  }
}

async function init() {
  if (!assignmentId) {
    promptEl.textContent = 'Missing assignment.';
    return;
  }
  currentUser = requireLogin();
  if (!currentUser) return;
  try {
    const [detail, submission] = await Promise.all([fetchAssignmentDetail(), fetchSubmission()]);
    assignmentDetail = detail;
    submissionDetail = submission;
    renderSubmission();
  } catch (err) {
    promptEl.textContent = err.message || 'Unable to load submission review.';
    statusEl.textContent = '';
  }

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      const targetCourse = courseId || assignmentDetail?.course_id;
      if (targetCourse) {
        window.location.href = `course-player.html?courseId=${targetCourse}`;
      } else {
        window.location.href = 'dashboard.html';
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('user');
      window.location.href = 'index.html';
    });
  }
}

document.addEventListener('DOMContentLoaded', init);
