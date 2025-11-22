const params = new URLSearchParams(window.location.search);
const assignmentId = params.get('assignmentId');
const courseId = params.get('courseId');
const titleEl = document.getElementById('assignment-title');
const lessonEl = document.getElementById('assignment-lesson');
const metaEl = document.getElementById('assignment-meta');
const descriptionEl = document.getElementById('assignment-description');
const progressLabel = document.getElementById('assignment-progress-label');
const progressBar = document.getElementById('assignment-progress-bar');
const questionTitleEl = document.getElementById('assignment-question-title');
const questionTextEl = document.getElementById('assignment-question-text');
const optionsContainer = document.getElementById('assignment-options');
const textWrapper = document.getElementById('assignment-text-wrapper');
const textInput = document.getElementById('assignment-text-answer');
const submitBtn = document.getElementById('assignment-submit');
const saveBtn = document.getElementById('assignment-save');
const draftTimeEl = document.getElementById('assignment-draft-time');
const statusText = document.getElementById('assignment-status-text');
const logoutBtn = document.getElementById('assignment-logout');

let currentUser = null;
let assignmentDetail = null;
let draftKey = '';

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

function formatDueDate(value) {
  if (!value) return 'No due date specified';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `Due by ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} at ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
}

function showStatus(message, isError = true) {
  if (!statusText) return;
  statusText.textContent = message;
  statusText.classList.toggle('hidden', !message);
  statusText.classList.toggle('text-red-500', isError);
  statusText.classList.toggle('text-secondary', !isError);
}

function renderOptions(detail, preset = []) {
  optionsContainer.innerHTML = '';
  if (!detail.options.length) {
    optionsContainer.classList.add('hidden');
    textWrapper.classList.remove('hidden');
    return;
  }
  optionsContainer.classList.remove('hidden');
  textWrapper.classList.add('hidden');

  detail.options.forEach((option, index) => {
    const label = document.createElement('label');
    label.className =
      'flex items-center p-4 rounded-lg border border-border-color has-[:checked]:border-secondary has-[:checked]:bg-secondary/5 cursor-pointer transition-colors gap-4';
    const input = document.createElement('input');
    input.type = detail.multiple_select ? 'checkbox' : 'radio';
    input.name = 'assignment-option';
    input.value = index;
    input.className = detail.multiple_select ? 'form-checkbox text-secondary rounded' : 'form-radio text-secondary';
    input.checked = preset.includes(index);
    const span = document.createElement('span');
    span.className = 'text-text-primary text-base';
    span.textContent = option;
    label.appendChild(input);
    label.appendChild(span);
    optionsContainer.appendChild(label);
  });
}

async function fetchAssignment() {
  const res = await fetch(`http://127.0.0.1:8000/assignments/${assignmentId}`);
  if (!res.ok) {
    throw new Error('Unable to load assignment.');
  }
  return res.json();
}

function renderAssignment(detail) {
  assignmentDetail = detail;
  titleEl.textContent = detail.title;
  lessonEl.textContent = detail.lesson_title ? detail.lesson_title : 'Course Assignment';
  metaEl.textContent = formatDueDate(detail.due_at);
  descriptionEl.textContent = 'Complete this chapter assignment to keep moving forward with your learning path.';
  progressLabel.textContent = 'Question 1 of 1';
  progressBar.style.width = '100%';
  questionTitleEl.textContent = detail.lesson_title ? `${detail.lesson_title} · Question` : 'Assignment Question';
  questionTextEl.textContent = detail.prompt;
  renderOptions(detail);
}

function getSavedDraft() {
  if (!draftKey) return null;
  try {
    const raw = localStorage.getItem(draftKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function restoreDraft() {
  const draft = getSavedDraft();
  if (!draft) {
    draftTimeEl.textContent = '--';
    return;
  }
  if (assignmentDetail) {
    if (assignmentDetail.options.length) {
      const selected = draft.selected_options || [];
      renderOptions(assignmentDetail, selected);
    } else if (typeof draft.response_text === 'string') {
      textInput.value = draft.response_text;
    }
  }
  draftTimeEl.textContent = draft.saved_at || '--';
}

function collectSubmission() {
  if (!assignmentDetail) return null;
  if (assignmentDetail.options.length) {
    const selected = Array.from(optionsContainer.querySelectorAll('input[type="radio"], input[type="checkbox"]'))
      .filter((input) => input.checked)
      .map((input) => Number.parseInt(input.value || '0', 10));
    return { selected_options: selected, response_text: null };
  }
  return { selected_options: [], response_text: textInput.value.trim() };
}

function saveDraft() {
  if (!assignmentDetail || !draftKey) return;
  const submission = collectSubmission();
  if (!submission) return;
  const savedAt = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  localStorage.setItem(
    draftKey,
    JSON.stringify({
      ...submission,
      saved_at: savedAt,
    }),
  );
  draftTimeEl.textContent = savedAt;
  showStatus('Draft saved locally.', false);
}

async function submitAssignment() {
  if (!assignmentDetail) return;
  const submission = collectSubmission();
  if (!submission) return;
  if (assignmentDetail.options.length && !submission.selected_options.length) {
    showStatus('Please choose at least one answer.');
    return;
  }
  if (!assignmentDetail.options.length && !submission.response_text) {
    showStatus('Please provide your answer before submitting.');
    return;
  }
  showStatus('');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting...';
  try {
    const res = await fetch(`http://127.0.0.1:8000/assignments/${assignmentId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: currentUser.user_id,
        selected_options: submission.selected_options,
        response_text: submission.response_text,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || 'Failed to submit assignment.');
    }
    localStorage.removeItem(draftKey);
    const nextUrl = courseId
      ? `assignment-review.html?assignmentId=${assignmentId}&courseId=${courseId}`
      : `assignment-review.html?assignmentId=${assignmentId}`;
    window.location.href = nextUrl;
  } catch (err) {
    showStatus(err.message || 'Unable to submit assignment.');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit Assignment';
  }
}

async function init() {
  if (!assignmentId) {
    showStatus('No assignment selected.');
    submitBtn.disabled = true;
    return;
  }
  currentUser = requireLogin();
  if (!currentUser) return;
  draftKey = `assignmentDraft-${assignmentId}-${currentUser.user_id}`;
  try {
    const detail = await fetchAssignment();
    renderAssignment(detail);
    restoreDraft();
  } catch (err) {
    showStatus(err.message || 'Unable to load assignment.');
    submitBtn.disabled = true;
  }
  if (saveBtn) {
    saveBtn.addEventListener('click', saveDraft);
  }
  if (submitBtn) {
    submitBtn.addEventListener('click', submitAssignment);
  }
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('user');
      window.location.href = 'index.html';
    });
  }
}

document.addEventListener('DOMContentLoaded', init);
