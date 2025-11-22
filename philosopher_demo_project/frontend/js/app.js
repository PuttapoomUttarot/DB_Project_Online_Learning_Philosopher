// Simple helper for landing page CTA
const exploreBtn = document.getElementById('explore-courses');
if (exploreBtn) {
  exploreBtn.addEventListener('click', () => {
    window.location.href = 'explore.html';
  });
}
