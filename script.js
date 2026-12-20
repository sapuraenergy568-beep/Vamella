// ============================================================
//  Vamella — script.js
// ============================================================

if (window['pdfjsLib']) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// ======================== RADIAL MENU (drag + rotate) ========================
const RADIAL_STORAGE_KEY = 'vamella-radial-menu';
let radialState = {
  x: null,      // posisi kiri (px) dari viewport
  y: null,      // posisi atas (px) dari viewport
  rotation: 0   // sudut rotasi (derajat)
};

function loadRadialState() {
  try {
    const raw = localStorage.getItem(RADIAL_STORAGE_KEY);
    if (raw) radialState = Object.assign(radialState, JSON.parse(raw));
  } catch (e) { /* ignore */ }
}
function saveRadialState() {
  try {
    localStorage.setItem(RADIAL_STORAGE_KEY, JSON.stringify(radialState));
  } catch (e) { /* ignore */ }
}

function applyRadialPosition() {
  const toggle = document.getElementById('radialToggle');
  const menu = document.getElementById('radialMenu');
  if (!toggle || !menu) return;

  // Default: posisi tombol dari CSS (absolute di header)
  const defRect = toggle.getBoundingClientRect();
  const defX = defRect.left + defRect.width / 2;
  const defY = defRect.top + defRect.height / 2;

  const cx = radialState.x ?? defX;
  const cy = radialState.y ?? defY;

  // Posisi menu radial mengikuti tombol
  menu.style.left = cx + 'px';
  menu.style.top = cy + 'px';
  menu.style.transform = `rotate(${radialState.rotation}deg)`;

  // Tombol tetap di header saat tertutup; saat menu terbuka kita biarkan
  // tombol di tempat asal (header) supaya tetap bisa diklik.
}

function toggleRadialMenu() {
  const toggle = document.getElementById('radialToggle');
  const menu = document.getElementById('radialMenu');
  const overlay = document.getElementById('radialOverlay');
  const isOpen = menu.classList.toggle('open');
  toggle.classList.toggle('open', isOpen);
  overlay.classList.toggle('open', isOpen);
  toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  menu.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
  document.body.style.overflow = isOpen ? 'hidden' : '';
  if (isOpen) applyRadialPosition();
}

function closeRadialMenu() {
  const toggle = document.getElementById('radialToggle');
  const menu = document.getElementById('radialMenu');
  const overlay = document.getElementById('radialOverlay');
  menu.classList.remove('open');
  toggle.classList.remove('open');
  overlay.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

// ---------- Drag tombol (ubah posisi menu) ----------
function initRadialDrag() {
  const toggle = document.getElementById('radialToggle');
  const menu = document.getElementById('radialMenu');
  if (!toggle || !menu) return;

  let dragging = false, moved = false;
  let startX = 0, startY = 0, originX = 0, originY = 0;

  const getPoint = e => {
    if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    return { x: e.clientX, y: e.clientY };
  };

  const onStart = e => {
    const p = getPoint(e);
    dragging = true; moved = false;
    startX = p.x; startY = p.y;

    const rect = toggle.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;

    // kalau state sudah ada, pakai itu
    if (radialState.x != null) originX = radialState.x;
    if (radialState.y != null) originY = radialState.y;

    toggle.setPointerCapture?.(e.pointerId);
  };

  const onMove = e => {
    if (!dragging) return;
    const p = getPoint(e);
    const dx = p.x - startX, dy = p.y - startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;

    if (moved) {
      let nx = originX + dx;
      let ny = originY + dy;

      // batasi supaya tidak keluar layar
      nx = Math.max(28, Math.min(window.innerWidth - 28, nx));
      ny = Math.max(28, Math.min(window.innerHeight - 28, ny));

      radialState.x = nx;
      radialState.y = ny;
      toggle.style.transform = 'translateY(-50%) translate(' + (nx - (toggle.getBoundingClientRect().left + toggle.offsetWidth / 2)) + 'px,' + (ny - (toggle.getBoundingClientRect().top + toggle.offsetHeight / 2)) + 'px)';
      toggle.style.left = nx + 'px';
      toggle.style.top = ny + 'px';
      toggle.style.position = 'fixed';
      toggle.style.transform = 'translate(-50%,-50%)';
      applyRadialPosition();
    }
  };

  const onEnd = () => {
    if (!dragging) return;
    dragging = false;
    if (moved) {
      saveRadialState();
      // klik tidak dianggap toggle kalau baru saja drag
      toggle.dataset.dragged = '1';
      setTimeout(() => delete toggle.dataset.dragged, 50);
    }
  };

  // pointer events (mouse + touch)
  toggle.addEventListener('pointerdown', onStart);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onEnd);
  window.addEventListener('pointercancel', onEnd);

  // cegah klik toggle setelah drag
  toggle.addEventListener('click', e => {
    if (toggle.dataset.dragged) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  // double-click / double-tap reset
  let lastTap = 0;
  toggle.addEventListener('pointerup', () => {
    const now = Date.now();
    if (now - lastTap < 300) {
      // reset
      radialState = { x: null, y: null, rotation: 0 };
      saveRadialState();
      toggle.style.position = '';
      toggle.style.left = '';
      toggle.style.top = '';
      toggle.style.transform = '';
      applyRadialPosition();
    }
    lastTap = now;
  });
}

// ---------- Rotate menu radial (drag di area menu saat terbuka) ----------
function initRadialRotate() {
  const menu = document.getElementById('radialMenu');
  if (!menu) return;

  let rotating = false;
  let startAngle = 0;
  let startRotation = 0;

  const getPoint = e => {
    if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    return { x: e.clientX, y: e.clientY };
  };

  const centerOfMenu = () => {
    const r = menu.getBoundingClientRect();
    // menu width/height 0, jadi center = kiri/top
    return { x: r.left, y: r.top };
  };

  const angleFromCenter = (p) => {
    const c = centerOfMenu();
    return Math.atan2(p.y - c.y, p.x - c.x) * 180 / Math.PI;
  };

  const onStart = e => {
    if (!menu.classList.contains('open')) return;
    // jangan rotate kalau yang disentuh adalah item link
    if (e.target.closest('.radial-item')) return;
    const p = getPoint(e);
    rotating = true;
    startAngle = angleFromCenter(p);
    startRotation = radialState.rotation || 0;
  };

  const onMove = e => {
    if (!rotating) return;
    const p = getPoint(e);
    const ang = angleFromCenter(p);
    let delta = ang - startAngle;
    // normalisasi
    while (delta > 180) delta -= 360;
    while (delta < -180) delta += 360;
    radialState.rotation = startRotation + delta;
    menu.style.transform = `rotate(${radialState.rotation}deg)`;
  };

  const onEnd = () => {
    if (!rotating) return;
    rotating = false;
    saveRadialState();
  };

  menu.addEventListener('pointerdown', onStart);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onEnd);
  window.addEventListener('pointercancel', onEnd);
}

// init saat DOM siap
document.addEventListener('DOMContentLoaded', () => {
  loadRadialState();
  initRadialDrag();
  initRadialRotate();
  applyRadialPosition();
});

document.addEventListener('keydown', e => { if (e.key === 'Escape') closeRadialMenu(); });

// ======================== UTIL ========================
function showStatus(el, msg, type = 'info') {
  el.textContent = msg;
  el.className = `status-box show status-${type}`;
}
function dataUrlToUint8Array(dataUrl) {
  const b = atob(dataUrl.split(',')[1]), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
}
function formatSize(bytes) {
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(2) + ' MB' : (bytes / 1024).toFixed(0) + ' KB';
}
function addDropListeners(dropzone, input, onFiles) {
  dropzone.addEventListener('click', () => input.click());
  dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('drag'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag'));
  dropzone.addEventListener('drop', e => { e.preventDefault(); dropzone.classList.remove('drag'); onFiles(e.dataTransfer.files); });
  input.addEventListener('change', () => { onFiles(input.files); input.value = ''; });
}

// ======================== TOOL 1: WATERMARK ========================
const WATERMARK_API = {
  endpoint: 'https://tikxedd.vercel.app/api/resolve?url=',
  headers: {}
};

function extractVideoUrl(json) {
  if (!json) return null;

  if (json?.download?.noWatermark) return json.download.noWatermark;
  if (json?.download?.watermark) return json.download.watermark;

  if (typeof json === 'string' && /^https?:\/\//.test(json)) return json;

  const candidates = [
    json?.data?.video,
    json?.data?.video_url,
    json?.data?.url,
    json?.data?.nowm,
    json?.data?.play,
    json?.video,
    json?.video_url,
    json?.url,
    json?.nowm,
    json?.play,
    json?.result?.video,
    json?.result?.url,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && /^https?:\/\//.test(c)) return c;
  }

  if (Array.isArray(json?.data) && json.data.length) {
    const first = json.data[0];
    return first?.url || first?.video || first?.video_url || null;
  }

  return null;
}

async function processWatermark() {
  const url = document.getElementById('video-url').value.trim();
  const box = document.getElementById('watermark-status');
  const btn = document.getElementById('watermark-btn');
  const resultArea = document.getElementById('watermarkResultArea');
  const resultText = document.getElementById('watermarkResultText');
  const preview = document.getElementById('watermarkPreview');
  const dlBtn = document.getElementById('watermarkDownloadBtn');

  box.classList.add('show');
  resultArea.style.display = 'none';
  preview.innerHTML = '';

  if (!url) {
    showStatus(box, 'Tempel link video dulu ya.', 'info');
    return;
  }
  if (!/^https?:\/\//i.test(url)) {
    showStatus(box, 'Link tidak valid. Pastikan diawali http:// atau https://', 'error');
    return;
  }

  btn.disabled = true;
  showStatus(box, '⏳ Memproses link video...', 'info');

  try {
    const res = await fetch(WATERMARK_API.endpoint + encodeURIComponent(url), {
      method: 'GET',
      headers: WATERMARK_API.headers
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();

    const videoUrl = extractVideoUrl(json);
    if (!videoUrl) {
      console.warn('Response API tidak dikenali:', json);
      throw new Error('API tidak mengembalikan link video yang valid.');
    }

    resultText.textContent = 'Video berhasil diproses. Klik tombol di bawah untuk mengunduh.';
    preview.innerHTML = `<video src="${videoUrl}" controls playsinline style="max-width:100%;border-radius:8px;"></video>`;
    dlBtn.href = videoUrl;
    dlBtn.setAttribute('download', 'vamella-video.mp4');
    resultArea.style.display = 'block';
    showStatus(box, '✅ Berhasil! Video siap diunduh.', 'success');
    resultArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) {
    console.error(e);
    showStatus(box, '❌ Gagal memproses video. Error: ' + e.message + '. Coba lagi atau ganti API endpoint.', 'error');
  } finally {
    btn.disabled = false;
  }
}

// ======================== TOOL 2: PDF MERGER ========================
let pdfFiles = [];
{
  const dz = document.getElementById('dropzone'), input = document.getElementById('pdf-input');
  addDropListeners(dz, input, f => {
    for (const file of f) {
      if (file.type === 'application/pdf') pdfFiles.push(file);
      else showStatus(document.getElementById('pdf-status'), `File "${file.name}" bukan PDF, dilewati.`, 'error');
    }
    renderPdfList();
  });
}
function removeFile(i) { pdfFiles.splice(i, 1); renderPdfList(); }
function renderPdfList() {
  const ul = document.getElementById('file-list'), hint = document.getElementById('empty-hint'), btn = document.getElementById('merge-btn');
  ul.innerHTML = '';
  if (!pdfFiles.length) { hint.style.display = 'block'; btn.disabled = true; return; }
  hint.style.display = 'none';
  btn.disabled = pdfFiles.length < 2;
  pdfFiles.forEach((f, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="fname">${f.name}</span><span style="display:flex;align-items:center;gap:10px;"><span>${(f.size/1024).toFixed(0)} KB</span><button onclick="removeFile(${i})">Hapus</button></span>`;
    ul.appendChild(li);
  });
  if (pdfFiles.length === 1) showStatus(document.getElementById('pdf-status'), 'Tambahkan minimal 2 file PDF untuk digabungkan.', 'info');
  else document.getElementById('pdf-status').classList.remove('show');
}
async function mergePDFs() {
  const st = document.getElementById('pdf-status'), btn = document.getElementById('merge-btn');
  if (pdfFiles.length < 2) { showStatus(st, 'Pilih minimal 2 file PDF.', 'error'); return; }
  showStatus(st, '⏳ Menggabungkan file PDF...', 'info'); btn.disabled = true;
  try {
    const { PDFDocument } = PDFLib, merged = await PDFDocument.create();
    for (const f of pdfFiles) {
      try {
        const pdf = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
        (await merged.copyPages(pdf, pdf.getPageIndices())).forEach(p => merged.addPage(p));
      } catch (e) { console.warn(e); showStatus(st, `⚠️ File "${f.name}" tidak bisa dibaca, dilewati.`, 'error'); }
    }
    if (!merged.getPageCount()) { showStatus(st, '❌ Tidak ada halaman yang berhasil digabung. Pastikan file PDF valid.', 'error'); btn.disabled = false; return; }
    const blob = new Blob([await merged.save()], { type: 'application/pdf' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vamella-gabungan.pdf';
    document.body.appendChild(a); a.click(); a.remove();
    showStatus(st, '✅ Berhasil digabungkan! File otomatis terunduh.', 'success');
  } catch (e) { console.error(e); showStatus(st, '❌ Gagal menggabungkan file. Error: ' + e.message, 'error'); }
  btn.disabled = pdfFiles.length < 2;
}

// ======================== TOOL 3: KOMPRES PDF / FOTO ========================
const COMPRESS_PRESETS = {
  rendah: { pdfScale: 2.0, pdfQuality: 0.9, imgScale: 1.0, imgQuality: 0.92, label: 'Kualitas Tinggi' },
  sedang: { pdfScale: 1.5, pdfQuality: 0.7, imgScale: 0.85, imgQuality: 0.75, label: 'Seimbang' },
  tinggi: { pdfScale: 1.0, pdfQuality: 0.5, imgScale: 0.65, imgQuality: 0.5, label: 'Ukuran Terkecil' }
};
let compressFileObj = null, compressType = null, compressResultBytes = null, compressResultMime = 'application/pdf', compressLevel = 'sedang';
{
  const dz = document.getElementById('dropzoneCompress'), input = document.getElementById('compress-input');
  addDropListeners(dz, input, files => {
    if (!files || !files.length) return;
    const file = files[0];
    const isPdf = file.type === 'application/pdf';
    const isImg = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
    if (!isPdf && !isImg) { showStatus(document.getElementById('compress-status'), 'File harus PDF atau gambar (JPG/PNG/WebP).', 'error'); return; }
    compressFileObj = file; compressType = isPdf ? 'pdf' : 'image'; compressResultBytes = null;
    document.getElementById('compressResultArea').style.display = 'none';
    document.getElementById('compressFileName').textContent = `${file.name} (${formatSize(file.size)})`;
    document.getElementById('compressPreview').style.display = 'flex';
    dz.classList.add('has-file'); dz.querySelector('p').innerHTML = `<b>✅ ${file.name}</b>`;
    document.getElementById('compress-btn').disabled = false;
    showStatus(document.getElementById('compress-status'), `Siap dikompres${isPdf ? ' (PDF)' : ' (Foto)'}. Pilih tingkat kualitas lalu klik "Kompres File".`, 'info');
  });
}
function setCompressLevel(level) {
  compressLevel = level;
  document.querySelectorAll('.quality-btn').forEach(b => b.classList.toggle('active', b.dataset.level === level));
}
async function compressFile() {
  if (!compressFileObj) { showStatus(document.getElementById('compress-status'), 'Pilih file dulu.', 'error'); return; }
  if (compressType === 'pdf') await compressPDFFile(); else await compressImageFile();
}
async function compressImageFile() {
  const st = document.getElementById('compress-status'), btn = document.getElementById('compress-btn'), resultArea = document.getElementById('compressResultArea');
  const preset = COMPRESS_PRESETS[compressLevel], origSize = compressFileObj.size;
  btn.disabled = true; resultArea.style.display = 'none';
  showStatus(st, '⏳ Memproses gambar...', 'info');
  try {
    const img = await loadImageFromFile(compressFileObj);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * preset.imgScale));
    c.height = Math.max(1, Math.round(img.naturalHeight * preset.imgScale));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await canvasToBlob(c, 'image/jpeg', preset.imgQuality);
    compressResultBytes = new Uint8Array(await blob.arrayBuffer());
    compressResultMime = 'image/jpeg';
    const newSize = compressResultBytes.byteLength;
    const saved = origSize > 0 ? Math.max(0, Math.round((1 - newSize / origSize) * 100)) : 0;
    document.getElementById('compressResultText').textContent =
      `Ukuran turun dari ${formatSize(origSize)} menjadi ${formatSize(newSize)}` + (saved > 0 ? ` (hemat ~${saved}%).` : '.') + ` Dimensi: ${c.width}×${c.height}px.`;
    resultArea.style.display = 'block';
    showStatus(st, `✅ Selesai! Gambar berhasil dikompres (${preset.label}).`, 'success');
    resultArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) { console.error(e); showStatus(st, '❌ Gagal mengompres gambar. Error: ' + e.message, 'error'); }
  btn.disabled = false;
}
async function compressPDFFile() {
  const st = document.getElementById('compress-status'), btn = document.getElementById('compress-btn'), resultArea = document.getElementById('compressResultArea');
  if (!window['pdfjsLib']) { showStatus(st, '❌ Gagal memuat library pembaca PDF. Coba muat ulang halaman.', 'error'); return; }
  const preset = COMPRESS_PRESETS[compressLevel], origSize = compressFileObj.size;
  btn.disabled = true; resultArea.style.display = 'none';
  showStatus(st, '⏳ Memproses halaman 1...', 'info');
  try {
    const src = await pdfjsLib.getDocument({ data: await compressFileObj.arrayBuffer() }).promise;
    const { PDFDocument } = PDFLib, out = await PDFDocument.create();
    for (let i = 1; i <= src.numPages; i++) {
      showStatus(st, `⏳ Memproses halaman ${i} dari ${src.numPages}...`, 'info');
      const page = await src.getPage(i), vp = page.getViewport({ scale: preset.pdfScale });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      const jpegBytes = dataUrlToUint8Array(c.toDataURL('image/jpeg', preset.pdfQuality));
      const img = await out.embedJpg(jpegBytes);
      const p = out.addPage([c.width, c.height]);
      p.drawImage(img, { x: 0, y: 0, width: c.width, height: c.height });
      c.width = c.height = 0;
    }
    showStatus(st, '⏳ Menyusun ulang file PDF...', 'info');
    compressResultBytes = await out.save(); compressResultMime = 'application/pdf';
    const newSize = compressResultBytes.byteLength;
    const saved = origSize > 0 ? Math.max(0, Math.round((1 - newSize / origSize) * 100)) : 0;
    document.getElementById('compressResultText').textContent =
      `Ukuran turun dari ${formatSize(origSize)} menjadi ${formatSize(newSize)}` + (saved > 0 ? ` (hemat ~${saved}%).` : '.') + ` Total ${src.numPages} halaman.`;
    resultArea.style.display = 'block';
    showStatus(st, `✅ Selesai! ${src.numPages} halaman berhasil dikompres (${preset.label}).`, 'success');
    resultArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) { console.error(e); showStatus(st, '❌ Gagal mengompres PDF. Error: ' + e.message, 'error'); }
  btn.disabled = false;
}
function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gagal memuat gambar')); };
    img.src = url;
  });
}
function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas toBlob gagal')), type, quality));
}
function downloadCompressResult() {
  if (!compressResultBytes) { showStatus(document.getElementById('compress-status'), 'Belum ada hasil kompresi.', 'error'); return; }
  const blob = new Blob([compressResultBytes], { type: compressResultMime });
  const ext = compressResultMime === 'application/pdf' ? 'pdf' : 'jpg';
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `vamella-kompres.${ext}`;
  document.body.appendChild(a); a.click(); a.remove();
  showStatus(document.getElementById('compress-status'), '✅ File hasil kompresi berhasil di-download!', 'success');
}

// ======================== TOOL 4: GABUNG KARTU ========================
let f1 = null, f2 = null, f1Type, f2Type, mergedKartuBytes = null;
{
  const mk = (dz, inp, num) => addDropListeners(document.getElementById(dz), document.getElementById(inp), f => {
    if (!f.length) return;
    const file = f[0], valid = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (!valid.includes(file.type)) { showStatus(document.getElementById('kartu-status'), 'File harus berupa gambar (JPG/PNG) atau PDF.', 'error'); return; }
    const r = new FileReader();
    r.onload = e => {
      const data = e.target.result;
      if (num === 1) { f1 = data; f1Type = file.type; document.getElementById('name1').textContent = file.name; document.getElementById('name1').classList.add('has-file'); document.getElementById('dropzone1').classList.add('has-file'); document.getElementById('dropzone1').querySelector('p').innerHTML = `<b>✅ ${file.name}</b>`; }
      else { f2 = data; f2Type = file.type; document.getElementById('name2').textContent = file.name; document.getElementById('name2').classList.add('has-file'); document.getElementById('dropzone2').classList.add('has-file'); document.getElementById('dropzone2').querySelector('p').innerHTML = `<b>✅ ${file.name}</b>`; }
      if (f1 && f2) { document.getElementById('mergeKartuBtn').disabled = false; showStatus(document.getElementById('kartu-status'), '✅ 2 dokumen siap digabungkan!', 'success'); }
      else document.getElementById('kartu-status').classList.remove('show');
    };
    r.readAsDataURL(file);
  });
  mk('dropzone1', 'file1', 1); mk('dropzone2', 'file2', 2);
}
async function fileToPdf(dataUrl, fileType) {
  try {
    const { PDFDocument } = PDFLib;
    if (fileType === 'application/pdf' || dataUrl.startsWith('data:application/pdf')) {
      try { return await PDFDocument.load(dataUrlToUint8Array(dataUrl), { ignoreEncryption: true }); } catch { return null; }
    }
    if (fileType && fileType.startsWith('image/')) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = async () => {
          try {
            const pdf = await PDFDocument.create(), w = Math.min(img.width, 800), h = Math.min(img.height, 1000);
            const page = pdf.addPage([w, h]), c = document.createElement('canvas');
            c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
            page.drawImage(await pdf.embedPng(c.toDataURL('image/png')), { x: 0, y: 0, width: w, height: h });
            resolve(pdf);
          } catch (e) { reject(e); }
        };
        img.onerror = () => reject(new Error('Gagal memuat gambar'));
        img.src = dataUrl;
      });
    }
    return null;
  } catch { return null; }
}
async function mergeCards() {
  const st = document.getElementById('kartu-status'), btn = document.getElementById('mergeKartuBtn');
  if (!f1 || !f2) { showStatus(st, 'Harap upload 2 dokumen terlebih dahulu.', 'error'); return; }
  showStatus(st, '⏳ Menggabungkan dokumen...', 'info'); btn.disabled = true;
  try {
    const { PDFDocument } = PDFLib, merged = await PDFDocument.create();
    for (const [data, type] of [[f1, f1Type], [f2, f2Type]]) {
      const pdf = await fileToPdf(data, type);
      if (pdf) (await merged.copyPages(pdf, pdf.getPageIndices())).forEach(p => merged.addPage(p));
    }
    if (!merged.getPageCount()) { showStatus(st, '❌ Tidak ada halaman yang berhasil digabung. Pastikan file valid.', 'error'); btn.disabled = false; return; }
    mergedKartuBytes = await merged.save();
    document.getElementById('resultArea').style.display = 'block';
    showStatus(st, '✅ Berhasil! Klik "Download PDF" untuk menyimpan.', 'success');
    btn.innerHTML = '✅ Selesai';
    document.getElementById('resultArea').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) { console.error(e); showStatus(st, '❌ Gagal menggabungkan. Error: ' + e.message, 'error'); btn.disabled = false; }
}
function downloadKartuResult() {
  if (!mergedKartuBytes) { showStatus(document.getElementById('kartu-status'), 'Belum ada hasil gabungan.', 'error'); return; }
  const blob = new Blob([mergedKartuBytes], { type: 'application/pdf' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'gabungan-kartu.pdf';
  document.body.appendChild(a); a.click(); a.remove();
  showStatus(document.getElementById('kartu-status'), '✅ File berhasil di-download!', 'success');
}

// ======================== TOOL 5: GAMBAR/DOKUMEN KE PDF ========================
let imgPdfFiles = [], imgPdfPageSize = 'fit', imgPdfResultUrl = null;
{
  const dz = document.getElementById('dropzoneImgToPdf'), inp = document.getElementById('img-to-pdf-input');
  if (dz && inp) addDropListeners(dz, inp, f => {
    for (const file of (f || [])) {
      if (['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type))
        imgPdfFiles.push({ file, type: file.type === 'application/pdf' ? 'pdf' : 'image' });
    }
    renderImgPdfList();
  });
}
function removeImgPdfFile(i) { imgPdfFiles.splice(i, 1); renderImgPdfList(); }
function renderImgPdfList() {
  const ul = document.getElementById('img-to-pdf-file-list'), hint = document.getElementById('img-to-pdf-empty-hint'), btn = document.getElementById('img-to-pdf-btn');
  ul.innerHTML = '';
  if (!imgPdfFiles.length) { hint.style.display = 'block'; btn.disabled = true; return; }
  hint.style.display = 'none'; btn.disabled = false;
  imgPdfFiles.forEach((e, i) => {
    const li = document.createElement('li'), icon = e.type === 'pdf' ? '📄' : '🖼️';
    const sz = e.file.size < 1024 ? e.file.size + ' B' : e.file.size < 1048576 ? (e.file.size/1024).toFixed(1) + ' KB' : (e.file.size/1048576).toFixed(1) + ' MB';
    const name = document.createElement('span'); name.className = 'fname'; name.textContent = `${icon} ${e.file.name} (${sz})`;
    const rm = document.createElement('button'); rm.textContent = 'Hapus'; rm.onclick = () => removeImgPdfFile(i);
    li.append(name, rm); ul.appendChild(li);
  });
}
function setImgToPdfPageSize(size) {
  imgPdfPageSize = size;
  document.querySelectorAll('#img-to-pdf-size-group .quality-btn').forEach(b => b.classList.toggle('active', b.dataset.size === size));
}
function convertWebpToPngBytes(file) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      c.toBlob(b => { URL.revokeObjectURL(url); b.arrayBuffer().then(resolve).catch(reject); }, 'image/png');
    };
    img.onerror = e => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}
async function convertImagesToPDF() {
  if (!imgPdfFiles.length) return;
  const btn = document.getElementById('img-to-pdf-btn'), resultArea = document.getElementById('imgToPdfResultArea');
  btn.disabled = true; resultArea.style.display = 'none';
  showStatus(document.getElementById('img-to-pdf-status'), 'Sedang memproses file, mohon tunggu...', 'info');
  try {
    const { PDFDocument } = PDFLib, out = await PDFDocument.create();
    const PAGE = { a4: [595.28, 841.89], letter: [612, 792] }, M = 24;
    for (const e of imgPdfFiles) {
      if (e.type === 'pdf') {
        const src = await PDFDocument.load(await e.file.arrayBuffer());
        (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p));
        continue;
      }
      const bytes = await e.file.arrayBuffer();
      let emb;
      if (e.file.type === 'image/png') emb = await out.embedPng(bytes);
      else if (e.file.type === 'image/webp') emb = await out.embedPng(await convertWebpToPngBytes(e.file));
      else emb = await out.embedJpg(bytes);
      const iw = emb.width, ih = emb.height;
      if (imgPdfPageSize === 'fit') {
        const page = out.addPage([iw, ih]);
        page.drawImage(emb, { x: 0, y: 0, width: iw, height: ih });
      } else {
        const [pw, ph] = PAGE[imgPdfPageSize], page = out.addPage([pw, ph]);
        const sc = Math.min((pw - 2*M) / iw, (ph - 2*M) / ih, 1);
        const dw = iw * sc, dh = ih * sc;
        page.drawImage(emb, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
      }
    }
    const pdfBytes = await out.save();
    if (imgPdfResultUrl) URL.revokeObjectURL(imgPdfResultUrl);
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    imgPdfResultUrl = URL.createObjectURL(blob);
    document.getElementById('imgToPdfResultText').textContent = `${imgPdfFiles.length} file berhasil digabung jadi 1 PDF (${formatSize(pdfBytes.length)}).`;
    showStatus(document.getElementById('img-to-pdf-status'), 'Selesai! PDF siap diunduh.', 'success');
    resultArea.style.display = 'block';
  } catch (e) { console.error(e); showStatus(document.getElementById('img-to-pdf-status'), 'Gagal memproses file. Pastikan semua file valid lalu coba lagi.', 'error'); }
  btn.disabled = false;
}
function downloadImgToPdfResult() {
  if (!imgPdfResultUrl) return;
  const a = document.createElement('a'); a.href = imgPdfResultUrl; a.download = 'vamella-hasil.pdf';
  document.body.appendChild(a); a.click(); a.remove();
}

// ======================== TOOL 6: KALKULATOR DIAGONAL ========================
function hitungDiagonal() {
  const t = parseFloat(document.getElementById('diag-tinggi').value);
  const l = parseFloat(document.getElementById('diag-lebar').value);
  const st = document.getElementById('diagonal-status'), area = document.getElementById('diagonalResultArea');
  if (isNaN(t) || isNaN(l) || t <= 0 || l <= 0) {
    showStatus(st, '⚠️ Masukkan tinggi dan lebar yang valid (lebih dari 0) dalam milimeter.', 'error');
    area.style.display = 'none'; return;
  }
  const diag = Math.sqrt(t*t + l*l), sudut = Math.atan2(t, l) * (180 / Math.PI);
  showStatus(st, '✅ Perhitungan selesai!', 'success');
  document.getElementById('diagonalResultText').innerHTML = `Diagonal = <b style="color:#6EE7B7;font-size:20px;">${diag.toFixed(2)} mm</b>`;
  document.getElementById('diagonalResultDetail').innerHTML =
    `Tinggi: ${t} mm &nbsp;|&nbsp; Lebar: ${l} mm<br>Sudut kemiringan: <b>${sudut.toFixed(2)}°</b> dari sisi horizontal<br>Rumus: √(${t}² + ${l}²) = √(${(t*t + l*l).toFixed(2)}) = ${diag.toFixed(2)} mm`;
  area.style.display = 'block';
  area.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ======================== CRYSTAL ENGINE 3D ========================
function crystalEngine(canvasId, opts = {}) {
  const cv = document.getElementById(canvasId);
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const parent = opts.parent || cv.parentElement;
  const isMobile = () => window.matchMedia('(max-width:768px)').matches;

  let W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  let targetRotX = opts.rotX ?? -0.25;
  let targetRotY = opts.rotY ?? 0.35;
  let rotX = targetRotX, rotY = targetRotY;
  let autoSpin = 0;
  let mouse = { x: -9999, y: -9999 };
  let dragging = false, lastX = 0, lastY = 0;
  let idle = 0;

  const V = [
    [ 0.0, -1.35,  0.35],
    [ 0.85, -0.15,  0.55],
    [-0.90,  0.10,  0.45],
    [ 0.45,  1.25,  0.20],
    [-0.55,  1.10,  0.25],
    [ 0.00,  0.05, -0.75],
    [ 1.10,  0.95, -0.15],
    [-1.05,  0.85, -0.20],
    [ 0.20, -0.75, -0.35],
    [-0.35, -0.55, -0.40]
  ];
  const F = [
    [0, 1, 8], [0, 9, 2], [0, 8, 9],
    [1, 3, 6], [1, 6, 8], [1, 2, 0],
    [2, 4, 7], [2, 7, 9], [2, 1, 0],
    [3, 4, 7], [3, 7, 6], [3, 6, 1],
    [4, 3, 6], [4, 6, 7], [4, 2, 7],
    [5, 8, 6], [5, 9, 8], [5, 7, 9],
    [5, 6, 7], [8, 6, 7], [8, 7, 9],
    [0, 1, 2], [1, 2, 3], [2, 4, 3]
  ];

  const palette = opts.palette || [
    [212, 196, 255],
    [180, 150, 255],
    [145,  95, 250],
    [ 70, 150, 255],
    [130, 195, 255],
    [120, 130, 255]
  ];

  function resize() {
    const rect = parent.getBoundingClientRect();
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function rotPoint(p, rx, ry) {
    let [x, y, z] = p;
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const y2 = y * cx - z1 * sx;
    const z2 = y * sx + z1 * cx;
    return [x1, y2, z2];
  }
  function project(p, cx, cy, scale) {
    const fov = 3.2;
    const z = p[2] + fov;
    const k = fov / Math.max(0.2, z);
    return [cx + p[0] * scale * k, cy - p[1] * scale * k, p[2]];
  }

  function draw() {
    rotX += (targetRotX - rotX) * 0.08;
    rotY += (targetRotY - rotY) * 0.08;
    autoSpin += opts.spinSpeed ?? 0.0018;
    idle += 1;
    if (dragging) idle = 0;

    ctx.clearRect(0, 0, W, H);

    const mobile = isMobile();
    const cx = W * (opts.cx ?? 0.5);
    const cy = H * (mobile ? (opts.cyMobile ?? 0.26) : (opts.cy ?? 0.42));
    const scale = Math.min(W, H) * (mobile ? (opts.scaleMobile ?? 0.46) : (opts.scale ?? 0.42));

    const rY = rotY + autoSpin;
    const rX = rotX + Math.sin(autoSpin * 1.7) * 0.12;

    const pts3 = V.map(v => rotPoint(v, rX, rY));
    const pts2 = pts3.map(p => project(p, cx, cy, scale));

    const L = [0.35, -0.75, 0.56];
    const Ln = L.map(v => v / Math.hypot(...L));

    const faces = F.map((f, idx) => {
      const a = pts3[f[0]], b = pts3[f[1]], c = pts3[f[2]];
      const avgZ = (a[2] + b[2] + c[2]) / 3;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const dot = nx * Ln[0] + ny * Ln[1] + nz * Ln[2];
      const light = Math.max(0, (dot + 1) * 0.5);
      return { f, idx, avgZ, nx, ny, nz, light };
    }).sort((a, b) => a.avgZ - b.avgZ);

    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.72);
    g.addColorStop(0, 'rgba(147,100,255,.30)');
    g.addColorStop(.4, 'rgba(70,150,255,.18)');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    faces.forEach(face => {
      const [i0, i1, i2] = face.f;
      const p0 = pts2[i0], p1 = pts2[i1], p2 = pts2[i2];
      const alpha = 0.70 + face.light * 0.30;

      const base = palette[face.idx % palette.length];
      const shade = 0.35 + face.light * 0.78;
      const r = Math.min(255, Math.round(base[0] * shade + 38 * face.light));
      const gC = Math.min(255, Math.round(base[1] * shade + 42 * face.light));
      const b = Math.min(255, Math.round(base[2] * shade + 55 * face.light));

      const grd = ctx.createLinearGradient(p0[0], p0[1], p2[0], p2[1]);
      grd.addColorStop(0, `rgba(${Math.min(255, r + 28)},${Math.min(255, gC + 28)},${Math.min(255, b + 28)},${alpha})`);
      grd.addColorStop(.55, `rgba(${r},${gC},${b},${alpha * 0.95})`);
      grd.addColorStop(1, `rgba(${Math.round(r * 0.52)},${Math.round(gC * 0.52)},${Math.round(b * 0.6)},${alpha * 0.9})`);

      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.closePath();
      ctx.fillStyle = grd;
      ctx.fill();

      ctx.strokeStyle = `rgba(230,215,255,${0.12 + face.light * 0.30})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      if (face.light > 0.72) {
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.strokeStyle = `rgba(255,255,255,${(face.light - 0.72) * 1.4})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    });

    const dust = mobile ? 16 : 26;
    for (let i = 0; i < dust; i++) {
      const ang = (i / dust) * Math.PI * 2 + autoSpin * 2;
      const rad = scale * (1.15 + Math.sin(i * 2.3 + autoSpin * 3) * 0.25);
      const dx = cx + Math.cos(ang) * rad;
      const dy = cy + Math.sin(ang) * rad * 0.8;
      const d = Math.hypot(mouse.x - dx, mouse.y - dy);
      const near = Math.max(0, 1 - d / 220);
      const a = 0.18 + near * 0.55;
      ctx.fillStyle = (i % 2) ? `rgba(212,196,255,${a})` : `rgba(130,195,255,${a})`;
      ctx.beginPath();
      ctx.arc(dx, dy, 1 + near * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 300));
  window.addEventListener('load', () => setTimeout(resize, 200));
  setTimeout(resize, 50);

  parent.addEventListener('mousemove', e => {
    const r = parent.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    if (dragging) return;
    const nx = (mouse.x / r.width - 0.5) * 2;
    const ny = (mouse.y / r.height - 0.5) * 2;
    targetRotY = nx * (opts.rangeY ?? 0.9);
    targetRotX = -ny * (opts.rangeX ?? 0.7);
    idle = 0;
  });
  parent.addEventListener('mouseleave', () => {
    if (dragging) return;
    mouse.x = mouse.y = -9999;
    targetRotY = opts.rotY ?? 0.35;
    targetRotX = opts.rotX ?? -0.25;
  });

  function startDrag(x, y) { dragging = true; lastX = x; lastY = y; idle = 0; }
  function moveDrag(x, y) {
    if (!dragging) return;
    const dx = x - lastX, dy = y - lastY;
    targetRotY += dx * 0.012;
    targetRotX -= dy * 0.010;
    targetRotX = Math.max(-Math.PI/2.5, Math.min(Math.PI/2.5, targetRotX));
    lastX = x; lastY = y;
  }
  function endDrag() { dragging = false; }

  if (opts.drag) {
    parent.addEventListener('mousedown', e => startDrag(e.clientX, e.clientY));
    window.addEventListener('mousemove', e => moveDrag(e.clientX, e.clientY));
    window.addEventListener('mouseup', endDrag);
    parent.addEventListener('touchstart', e => { const t = e.touches[0]; startDrag(t.clientX, t.clientY); }, { passive: true });
    parent.addEventListener('touchmove', e => { const t = e.touches[0]; moveDrag(t.clientX, t.clientY); e.preventDefault(); }, { passive: false });
    parent.addEventListener('touchend', endDrag);
  }

  if (opts.touchFollow) {
    parent.addEventListener('touchmove', e => {
      const t = e.touches[0]; if (!t) return;
      const r = parent.getBoundingClientRect();
      mouse.x = t.clientX - r.left; mouse.y = t.clientY - r.top;
      const nx = (mouse.x / r.width - 0.5) * 2;
      const ny = (mouse.y / r.height - 0.5) * 2;
      targetRotY = nx * 0.9;
      targetRotX = -ny * 0.7;
    }, { passive: true });
    parent.addEventListener('touchend', () => {
      mouse.x = mouse.y = -9999;
      targetRotY = opts.rotY ?? 0.35;
      targetRotX = opts.rotX ?? -0.25;
    });
  }

  resize();
  draw();
}

// Logo kristal 3D di Hero
crystalEngine('wolfCanvas', {
  parent: document.getElementById('heroWolf'),
  cx: 0.5, cy: 0.50, cyMobile: 0.50,
  scale: 0.42, scaleMobile: 0.42,
  rotX: -0.22, rotY: 0.35,
  rangeX: 0.7, rangeY: 0.95,
  spinSpeed: 0.0024,
  drag: true,
  palette: [
    [226, 208, 255],
    [198, 162, 255],
    [168, 108, 252],
    [ 92, 166, 255],
    [156, 212, 255],
    [138, 142, 255]
  ]
});

// ===== 5 KRISTAL 3D DI BELAKANG TOOLS =====
crystalEngine('crystalBg', {
  parent: document.querySelector('.tools'),
  cx: 0.5, cy: 0.5, cyMobile: 0.5,
  scale: 0.50, scaleMobile: 0.46,
  rotX: -0.25, rotY: 0.35,
  rangeX: 0.7, rangeY: 0.9,
  spinSpeed: 0.0018,
  drag: false,
  touchFollow: true
});

crystalEngine('crystalBg2', {
  parent: document.querySelector('.tools'),
  cx: 0.5, cy: 0.5, cyMobile: 0.5,
  scale: 0.46, scaleMobile: 0.42,
  rotX: -0.20, rotY: 0.55,
  rangeX: 0.7, rangeY: 0.9,
  spinSpeed: 0.0022,
  drag: false,
  touchFollow: true,
  palette: [
    [190, 170, 255],
    [160, 130, 250],
    [120, 90, 240],
    [ 80, 150, 255],
    [140, 190, 255],
    [130, 140, 255]
  ]
});

crystalEngine('crystalBg3', {
  parent: document.querySelector('.tools'),
  cx: 0.5, cy: 0.5, cyMobile: 0.5,
  scale: 0.48, scaleMobile: 0.44,
  rotX: -0.30, rotY: -0.45,
  rangeX: 0.7, rangeY: 0.9,
  spinSpeed: 0.0020,
  drag: false,
  touchFollow: true,
  palette: [
    [212, 196, 255],
    [180, 150, 255],
    [145,  95, 250],
    [ 70, 150, 255],
    [130, 195, 255],
    [120, 130, 255]
  ]
});

crystalEngine('crystalBg4', {
  parent: document.querySelector('.tools'),
  cx: 0.5, cy: 0.5, cyMobile: 0.5,
  scale: 0.47, scaleMobile: 0.43,
  rotX: -0.28, rotY: 0.50,
  rangeX: 0.7, rangeY: 0.9,
  spinSpeed: 0.0021,
  drag: false,
  touchFollow: true,
  palette: [
    [200, 180, 255],
    [170, 140, 250],
    [135, 100, 245],
    [ 75, 155, 255],
    [145, 200, 255],
    [125, 135, 255]
  ]
});

crystalEngine('crystalBg5', {
  parent: document.querySelector('.tools'),
  cx: 0.5, cy: 0.5, cyMobile: 0.5,
  scale: 0.52, scaleMobile: 0.48,
  rotX: -0.18, rotY: 0.25,
  rangeX: 0.7, rangeY: 0.9,
  spinSpeed: 0.0016,
  drag: false,
  touchFollow: true,
  palette: [
    [226, 208, 255],
    [198, 162, 255],
    [168, 108, 252],
    [ 92, 166, 255],
    [156, 212, 255],
    [138, 142, 255]
  ]
});