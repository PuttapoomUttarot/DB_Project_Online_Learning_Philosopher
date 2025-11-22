const params = new URLSearchParams(window.location.search);
const courseId = params.get('courseId');

const certificateCard = document.getElementById('certificate-card');
const studentNameEl = document.getElementById('certificate-student');
const courseNameEl = document.getElementById('certificate-course');
const dateEl = document.getElementById('certificate-date');
const instructorEl = document.getElementById('instructor-name');
const signatureImg = document.getElementById('signature-img');
const qrImg = document.getElementById('certificate-qr');
const stateEl = document.getElementById('certificate-state');
const downloadBtn = document.getElementById('download-btn');

let certificateData = null;

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

async function fetchCertificate(user) {
  const res = await fetch(`http://127.0.0.1:8000/users/${user.user_id}/courses/${courseId}/certificate`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || 'Certificate not available yet.');
  }
  return res.json();
}

function renderCertificate(data) {
  certificateData = data;
  studentNameEl.textContent = data.student_name;
  courseNameEl.textContent = data.course_name;
  dateEl.textContent = new Date(data.completion_date).toLocaleDateString();
  instructorEl.textContent = data.instructor_name || 'Instructor';
  signatureImg.src = data.instructor_signature || signatureImg.src;
  qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(data.verification_url)}`;
  stateEl.textContent = 'Congratulations! You can download your certificate.';
  downloadBtn.classList.remove('hidden');
  downloadBtn.disabled = false;
}

async function init() {
  if (!courseId) {
    stateEl.textContent = 'Missing course information.';
    return;
  }
  const user = getUser();
  if (!user) {
    stateEl.innerHTML = 'Please <a class="text-primary font-semibold" href="login.html">log in</a> to access your certificate.';
    downloadBtn.classList.add('hidden');
    return;
  }
  try {
    const cert = await fetchCertificate(user);
    renderCertificate(cert);
  } catch (err) {
    stateEl.textContent = err.message;
    downloadBtn.disabled = true;
    downloadBtn.classList.remove('hidden');
  }
}

async function downloadPdf() {
  if (!certificateData) return;
  downloadBtn.disabled = true;
  downloadBtn.textContent = 'Generating...';
  try {
    const canvas = await html2canvas(certificateCard, { scale: 2 });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new window.jspdf.jsPDF('landscape', 'pt', 'a4');
    const width = pdf.internal.pageSize.getWidth();
    const height = pdf.internal.pageSize.getHeight();
    pdf.addImage(imgData, 'PNG', 20, 20, width - 40, height - 40);
    pdf.save(`certificate-${certificateData.verification_code}.pdf`);
  } finally {
    downloadBtn.disabled = false;
    downloadBtn.innerHTML = '<span class="material-symbols-outlined text-xl">download</span>Download Certificate (PDF)';
  }
}

if (downloadBtn) {
  downloadBtn.addEventListener('click', downloadPdf);
}

init();
