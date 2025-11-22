// quiz-finished.js
// Loads quiz result and review after finishing the quiz

const params = new URLSearchParams(window.location.search);
const courseId = params.get('course_id');
const resultId = params.get('result_id');
const reviewApiUrl = `http://127.0.0.1:8000/courses/${courseId}/quiz/result/${resultId}`;
const backBtn = document.getElementById('quiz-finished-back');

document.addEventListener('DOMContentLoaded', () => {
  if (!courseId || !resultId) {
    document.getElementById('quiz-score').textContent = 'No result found.';
    return;
  }
  if (backBtn && courseId) {
    backBtn.addEventListener('click', () => {
      window.location.href = `course-detail.html?id=${courseId}`;
    });
  }
  fetchQuizReview();
});

async function fetchQuizReview() {
  try {
    const res = await fetch(reviewApiUrl);
    if (!res.ok) throw new Error('Not found');
    const data = await res.json();
    renderQuizReview(data);
  } catch (err) {
    document.getElementById('quiz-score').textContent = 'Failed to load review.';
  }
}

function renderQuizReview(data) {
  document.getElementById('quiz-score').textContent = `Your Score: ${data.score} / ${data.total}`;
  const reviewList = data.questions.map((q, idx) => {
    return `
      <div class="bg-white dark:bg-background-dark border border-black/10 dark:border-white/10 rounded-xl shadow-sm p-6">
        <h1 class="text-black dark:text-white text-[22px] font-bold leading-tight tracking-[-0.015em] text-left pb-4">${idx + 1}. ${q.question}</h1>
        <div class="space-y-3">
          ${q.options.map((opt, i) => {
            if (i === q.user_answer && i === q.correct_answer) {
              // Correct answer selected
              return `<div class='flex items-center gap-4 bg-success/10 dark:bg-success/20 px-4 py-3.5 rounded-lg border border-success'><div class='text-success flex items-center justify-center shrink-0 size-8'><span class='material-symbols-outlined' style='font-size: 24px;'>check_circle</span></div><p class='text-black dark:text-white text-base font-normal leading-normal flex-1 truncate'>${opt}</p></div>`;
            } else if (i === q.user_answer && i !== q.correct_answer) {
              // Incorrect answer selected
              return `<div class='flex items-center gap-4 bg-error/10 dark:bg-error/20 px-4 py-3.5 rounded-lg border border-error'><div class='text-error flex items-center justify-center shrink-0 size-8'><span class='material-symbols-outlined' style='font-size: 24px;'>cancel</span></div><p class='text-black dark:text-white text-base font-normal leading-normal flex-1 truncate'>${opt}</p></div>`;
            } else if (i === q.correct_answer) {
              // Correct answer (not selected)
              return `<div class='flex items-center gap-4 bg-success/10 dark:bg-success/20 px-4 py-3.5 rounded-lg border border-success'><div class='text-success flex items-center justify-center shrink-0 size-8'><span class='material-symbols-outlined' style='font-size: 24px;'>check_circle</span></div><p class='text-black dark:text-white text-base font-normal leading-normal flex-1 truncate'>${opt}</p></div>`;
            } else {
              // Other options
              return `<div class='flex items-center gap-4 bg-transparent px-4 py-3.5 rounded-lg border border-black/10 dark:border-white/10'><div class='flex items-center justify-center shrink-0 size-8'></div><p class='text-black/60 dark:text-white/60 text-base font-normal leading-normal flex-1 truncate'>${opt}</p></div>`;
            }
          }).join('')}
        </div>
      </div>
    `;
  }).join('');
  document.getElementById('quiz-review-list').innerHTML = reviewList;
}
