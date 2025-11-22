// quiz.js
// Handles quiz logic: fetch questions, render, submit answers, timer, and redirect to finished page

const quizParams = new URLSearchParams(window.location.search);
const courseId = quizParams.get('id');
const quizApiUrl = `http://127.0.0.1:8000/courses/${courseId}/quiz`;

let quizData = null;
let currentQuestion = 0;
let answers = [];
let timerInterval = null;
let timeLeft = 15 * 60; // 15 minutes in seconds
let currentUser = null;
let submitButton = null;
let timerDisplay = null;
let quizFormContainer = null;
let quizResultContainer = null;
let resultScoreEl = null;
let resultMessageEl = null;
let resultReviewBtn = null;
let resultBackBtn = null;
let quizComplete = false;
let latestResultId = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!courseId) {
    document.getElementById('quiz-question').textContent = 'No course selected.';
    document.getElementById('quiz-submit').disabled = true;
    return;
  }
  currentUser = getStoredUser();
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }
  submitButton = document.getElementById('quiz-submit');
  timerDisplay = document.getElementById('quiz-timer');
  quizFormContainer = document.getElementById('quiz-form-container');
  quizResultContainer = document.getElementById('quiz-result-container');
  resultScoreEl = document.getElementById('quiz-result-score');
  resultMessageEl = document.getElementById('quiz-result-message');
  resultReviewBtn = document.getElementById('quiz-result-review');
  resultBackBtn = document.getElementById('quiz-result-back');
  if (quizResultContainer) {
    quizResultContainer.style.display = 'none';
  }
  fetchQuiz();
  startTimer();
  if (submitButton) {
    submitButton.addEventListener('click', handleSubmitClick);
  }
  if (resultReviewBtn) {
    resultReviewBtn.addEventListener('click', handleReviewClick);
  }
  if (resultBackBtn) {
    resultBackBtn.addEventListener('click', redirectToCourseDetail);
  }
});

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

function startTimer() {
  updateTimerDisplay();
  timerInterval = setInterval(() => {
    timeLeft--;
    updateTimerDisplay();
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      finishQuiz();
    }
  }, 1000);
}

function updateTimerDisplay() {
  if (!timerDisplay) return;
  const min = String(Math.floor(timeLeft / 60)).padStart(2, '0');
  const sec = String(timeLeft % 60).padStart(2, '0');
  timerDisplay.textContent = `${min}:${sec}`;
}

async function fetchQuiz() {
  try {
    const res = await fetch(quizApiUrl);
    if (!res.ok) throw new Error('Quiz not found');
    quizData = await res.json();
    answers = new Array(quizData.questions.length).fill(null);
    renderQuestion();
  } catch (err) {
    document.getElementById('quiz-question').textContent = 'Failed to load quiz.';
    document.getElementById('quiz-submit').disabled = true;
  }
}

function renderQuestion() {
  const q = quizData.questions[currentQuestion];
  document.getElementById('quiz-progress').textContent = `Question ${currentQuestion + 1} of ${quizData.questions.length}`;
  document.getElementById('quiz-progress-bar').style.width = `${((currentQuestion + 1) / quizData.questions.length) * 100}%`;
  document.getElementById('quiz-question').textContent = q.question;
  const options = q.options.map((opt, i) => `
    <label class="flex items-center gap-4 rounded-lg border border-solid border-black/10 dark:border-white/10 p-4 cursor-pointer hover:bg-primary/10 has-[:checked]:bg-primary/20 has-[:checked]:border-primary dark:has-[:checked]:border-primary transition-colors">
      <input class="h-5 w-5 border-2 border-black/20 dark:border-white/20 bg-transparent text-primary checked:border-primary focus:ring-primary focus:ring-offset-background-light dark:focus:ring-offset-background-dark" name="quiz-question" type="radio" value="${i}" ${answers[currentQuestion] == i ? 'checked' : ''}/>
      <div class="flex grow flex-col">
        <p class="text-sm font-medium leading-normal">${opt}</p>
      </div>
    </label>
  `).join('');
  document.getElementById('quiz-options').innerHTML = options;
  updateSubmitButtonLabel();
}

function submitAnswer() {
  const selected = document.querySelector('input[name="quiz-question"]:checked');
  if (!selected) return;
  answers[currentQuestion] = parseInt(selected.value);
  if (currentQuestion < quizData.questions.length - 1) {
    currentQuestion++;
    renderQuestion();
  } else {
    finishQuiz();
  }
}

function handleSubmitClick() {
  if (quizComplete) {
    redirectToCourseDetail();
    return;
  }
  submitAnswer();
}

function updateSubmitButtonLabel() {
  if (!submitButton || !quizData) return;
  if (quizComplete) {
    return;
  }
  submitButton.textContent = currentQuestion === quizData.questions.length - 1 ? 'Submit Quiz' : 'Next Question';
}

async function finishQuiz() {
  clearInterval(timerInterval);
  // Submit answers to backend
  try {
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Submitting...';
    }
    const payload = { answers };
    if (quizData && quizData.quiz_id) {
      payload.quiz_id = quizData.quiz_id;
    }
    if (currentUser && currentUser.user_id) {
      payload.user_id = currentUser.user_id;
    }
    const res = await fetch(`${quizApiUrl}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('Failed to submit quiz');
    const result = await res.json();
    showQuizCompletion(result);
  } catch (err) {
    alert('Failed to submit quiz.');
  } finally {
    if (!quizComplete && submitButton) {
      submitButton.disabled = false;
      updateSubmitButtonLabel();
    }
  }
}

function showQuizCompletion(result) {
  quizComplete = true;
  latestResultId = result.result_id;
  redirectToCourseDetail();
}

function handleReviewClick() {
  if (!latestResultId) return;
  window.location.href = `quiz-finished.html?course_id=${courseId}&result_id=${latestResultId}`;
}

function redirectToCourseDetail() {
  if (courseId) {
    window.location.href = `course-detail.html?id=${courseId}`;
  } else {
    window.location.href = 'explore.html';
  }
}
