// ============================================================
//  JAVASCRIPT — Vamella
// ============================================================

// pdf.js worker (dipakai fitur Kompres PDF)
if (window['pdfjsLib']) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// ============================================================
// SIDEBAR
// ============================================================
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  sidebar.classList.toggle('open');
  overlay.classList.toggle('active');
  document.body.style.overflow = sidebar.classList.contains('open') ? 'hidden' : '';
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  sidebar.classList.remove('open');
  overlay.classList.remove('active');
  document.body.style.overflow = '';
}

// Tutup sidebar dengan tombol ESC
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') closeSidebar();
});

// ============================================================
// TOOL 1: WATERMARK REMOVER (UI Demo)
// ============================================================
function processWatermark() {
  const url = document.getElementById('video-url').value.trim();
  const box = document.getElementById('watermark-status');
  box.classList.add('show');
  if (!url) {
    box.className = 'status-box show status-info';
    box.textContent = 'Tempel link video dulu ya.';
    return;
  }
  box.className = 'status-box show status-info';
  box.textContent =
    'Fitur ini butuh koneksi ke layanan pengunduh video pihak ketiga (API) untuk benar-benar mengunduh dan membersihkan watermark dari TikTok/Instagram/Facebook. Tampilan dan alurnya sudah siap — tinggal disambungkan ke API tersebut agar fitur ini aktif sepenuhnya.';
}

// ============================================================
// TOOL 2: PDF MERGER (Fungsional)
// ============================================================
const dropzone = document.getElementById('dropzone');
const pdfInput = document.getElementById('pdf-input');
const fileListEl = document.getElementById('file-list');
const emptyHint = document.getElementById('empty-hint');
const mergeBtn = document.getElementById('merge-btn');
const pdfStatus = document.getElementById('pdf-status');
let selectedFiles = [];

dropzone.addEventListener('click', () => pdfInput.click());
dropzone.addEventListener('dragover', e => {
  e.preventDefault();
  dropzone.classList.add('drag');
});
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag'));
dropzone.addEventListener('drop', e => {
  e.preventDefault();
  dropzone.classList.remove('drag');
  addFiles(e.dataTransfer.files);
});
pdfInput.addEventListener('change', () => addFiles(pdfInput.files));

function addFiles(fileArray) {
  for (const f of fileArray) {
    if (f.type === 'application/pdf') {
      selectedFiles.push(f);
    } else {
      showPdfStatus('File "' + f.name + '" bukan PDF, dilewati.', 'error');
    }
  }
  renderFileList();
}

function removeFile(idx) {
  selectedFiles.splice(idx, 1);
  renderFileList();
}

function renderFileList() {
  fileListEl.innerHTML = '';
  if (selectedFiles.length === 0) {
    emptyHint.style.display = 'block';
    mergeBtn.disabled = true;
    return;
  }
  emptyHint.style.display = 'none';
  mergeBtn.disabled = selectedFiles.length < 2;
  selectedFiles.forEach((f, idx) => {
    const li = document.createElement('li');
    const sizeKb = (f.size / 1024).toFixed(0);
    li.innerHTML =
      `<span class="fname">${f.name}</span><span style="display:flex; align-items:center; gap:10px;"><span>${sizeKb} KB</span><button onclick="removeFile(${idx})">Hapus</button></span>`;
    fileListEl.appendChild(li);
  });
  if (selectedFiles.length === 1) {
    showPdfStatus('Tambahkan minimal 2 file PDF untuk digabungkan.', 'info');
  } else {
    pdfStatus.classList.remove('show');
  }
}

function showPdfStatus(msg, type = 'info') {
  pdfStatus.textContent = msg;
  pdfStatus.className = 'status-box show';
  if (type === 'info') pdfStatus.classList.add('status-info');
  else if (type === 'success') pdfStatus.classList.add('status-success');
  else if (type === 'error') pdfStatus.classList.add('status-error');
}

async function mergePDFs() {
  if (selectedFiles.length < 2) {
    showPdfStatus('Pilih minimal 2 file PDF.', 'error');
    return;
  }

  showPdfStatus('⏳ Menggabungkan file PDF...', 'info');
  mergeBtn.disabled = true;

  try {
    const { PDFDocument } = PDFLib;
    const mergedPdf = await PDFDocument.create();

    for (const file of selectedFiles) {
      try {
        const bytes = await file.arrayBuffer();
        const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const pages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        pages.forEach(p => mergedPdf.addPage(p));
      } catch (fileErr) {
        console.warn('Gagal memuat file:', file.name, fileErr);
        showPdfStatus('⚠️ File "' + file.name + '" tidak bisa dibaca, dilewati.', 'error');
      }
    }

    if (mergedPdf.getPageCount() === 0) {
      showPdfStatus('❌ Tidak ada halaman yang berhasil digabung. Pastikan file PDF valid.', 'error');
      mergeBtn.disabled = false;
      return;
    }

    const mergedBytes = await mergedPdf.save();
    const blob = new Blob([mergedBytes], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'vamella-gabungan.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showPdfStatus('✅ Berhasil digabungkan! File otomatis terunduh.', 'success');
  } catch (err) {
    console.error(err);
    showPdfStatus('❌ Gagal menggabungkan file. Error: ' + err.message, 'error');
  }
  mergeBtn.disabled = selectedFiles.length < 2;
}

// ============================================================
// TOOL 3: KOMPRES PDF (Fungsional)
// ============================================================
const dropzoneCompress = document.getElementById('dropzoneCompress');
const compressInput = document.getElementById('compress-input');
const compressPreview = document.getElementById('compressPreview');
const compressFileName = document.getElementById('compressFileName');
const compressBtn = document.getElementById('compress-btn');
const compressStatus = document.getElementById('compress-status');
const compressResultArea = document.getElementById('compressResultArea');
const compressResultText = document.getElementById('compressResultText');

let compressFile = null;
let compressResultBytes = null;
let compressLevel = 'sedang';

const COMPRESS_PRESETS = {
  rendah: { scale: 2.0, quality: 0.9, label: 'Kualitas Tinggi' },
  sedang: { scale: 1.5, quality: 0.7, label: 'Seimbang' },
  tinggi: { scale: 1.0, quality: 0.5, label: 'Ukuran Terkecil' }
};

dropzoneCompress.addEventListener('click', () => compressInput.click());
dropzoneCompress.addEventListener('dragover', e => {
  e.preventDefault();
  dropzoneCompress.classList.add('drag');
});
dropzoneCompress.addEventListener('dragleave', () => dropzoneCompress.classList.remove('drag'));
dropzoneCompress.addEventListener('drop', e => {
  e.preventDefault();
  dropzoneCompress.classList.remove('drag');
  handleCompressFile(e.dataTransfer.files);
});
compressInput.addEventListener('change', () => handleCompressFile(compressInput.files));

function handleCompressFile(files) {
  if (!files || files.length === 0) return;
  const file = files[0];
  if (file.type !== 'application/pdf') {
    showCompressStatus('File harus berformat PDF.', 'error');
    return;
  }
  compressFile = file;
  compressResultBytes = null;
  compressResultArea.style.display = 'none';

  compressFileName.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
  compressPreview.style.display = 'flex';
  dropzoneCompress.classList.add('has-file');
  dropzoneCompress.querySelector('p').innerHTML = `<b>✅ ${file.name}</b>`;

  compressBtn.disabled = false;
  showCompressStatus('Siap dikompres. Pilih tingkat kualitas lalu klik "Kompres PDF".', 'info');
}

function setCompressLevel(level) {
  compressLevel = level;
  document.querySelectorAll('.quality-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.level === level);
  });
}

function showCompressStatus(msg, type = 'info') {
  compressStatus.textContent = msg;
  compressStatus.className = 'status-box show';
  if (type === 'info') compressStatus.classList.add('status-info');
  else if (type === 'success') compressStatus.classList.add('status-success');
  else if (type === 'error') compressStatus.classList.add('status-error');
}

async function compressPDF() {
  if (!compressFile) {
    showCompressStatus('Pilih file PDF dulu.', 'error');
    return;
  }
  if (!window['pdfjsLib']) {
    showCompressStatus('❌ Gagal memuat library pembaca PDF. Coba muat ulang halaman.', 'error');
    return;
  }

  const preset = COMPRESS_PRESETS[compressLevel];
  compressBtn.disabled = true;
  compressResultArea.style.display = 'none';
  showCompressStatus('⏳ Memproses halaman 1...', 'info');

  try {
    const originalSize = compressFile.size;
    const arrayBuffer = await compressFile.arrayBuffer();

    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const sourcePdf = await loadingTask.promise;
    const totalPages = sourcePdf.numPages;

    const { PDFDocument } = PDFLib;
    const outPdf = await PDFDocument.create();

    for (let i = 1; i <= totalPages; i++) {
      showCompressStatus(`⏳ Memproses halaman ${i} dari ${totalPages}...`, 'info');

      const page = await sourcePdf.getPage(i);
      const viewport = page.getViewport({ scale: preset.scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');

      await page.render({ canvasContext: ctx, viewport: viewport }).promise;

      const jpegDataUrl = canvas.toDataURL('image/jpeg', preset.quality);
      const jpegBytes = dataUrlToUint8Array(jpegDataUrl);
      const jpegImage = await outPdf.embedJpg(jpegBytes);

      const pdfPage = outPdf.addPage([canvas.width, canvas.height]);
      pdfPage.drawImage(jpegImage, {
        x: 0,
        y: 0,
        width: canvas.width,
        height: canvas.height
      });

      canvas.width = 0;
      canvas.height = 0;
    }

    showCompressStatus('⏳ Menyusun ulang file PDF...', 'info');
    compressResultBytes = await outPdf.save();

    const newSize = compressResultBytes.byteLength;
    const savedPercent = originalSize > 0
      ? Math.max(0, Math.round((1 - newSize / originalSize) * 100))
      : 0;

    compressResultText.textContent =
      `Ukuran turun dari ${formatSize(originalSize)} menjadi ${formatSize(newSize)}` +
      (savedPercent > 0 ? ` (hemat ~${savedPercent}%).` : '.');

    compressResultArea.style.display = 'block';
    showCompressStatus(`✅ Selesai! ${totalPages} halaman berhasil dikompres (${preset.label}).`, 'success');
    compressResultArea.scrollIntoView({ behavior: 'smooth', block: 'center' });

  } catch (err) {
    console.error('Error compress:', err);
    showCompressStatus('❌ Gagal mengompres PDF. Error: ' + err.message, 'error');
  }

  compressBtn.disabled = false;
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1];
  const byteString = atob(base64);
  const bytes = new Uint8Array(byteString.length);
  for (let i = 0; i < byteString.length; i++) {
    bytes[i] = byteString.charCodeAt(i);
  }
  return bytes;
}

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  return (bytes / 1024).toFixed(0) + ' KB';
}

function downloadCompressResult() {
  if (!compressResultBytes) {
    showCompressStatus('Belum ada hasil kompresi.', 'error');
    return;
  }
  const blob = new Blob([compressResultBytes], { type: 'application/pdf' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'vamella-kompres.pdf';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  showCompressStatus('✅ File hasil kompresi berhasil di-download!', 'success');
}

// ============================================================
// TOOL 4: GABUNG KARTU / DOKUMEN
// ============================================================
let file1Data = null;
let file2Data = null;
let file1Name = null;
let file2Name = null;
let file1Type = null;
let file2Type = null;
let mergedKartuBytes = null;

const dropzone1 = document.getElementById('dropzone1');
const dropzone2 = document.getElementById('dropzone2');
const fileInput1 = document.getElementById('file1');
const fileInput2 = document.getElementById('file2');
const name1 = document.getElementById('name1');
const name2 = document.getElementById('name2');
const mergeKartuBtn = document.getElementById('mergeKartuBtn');
const kartuStatus = document.getElementById('kartu-status');
const resultArea = document.getElementById('resultArea');

dropzone1.addEventListener('click', () => fileInput1.click());
dropzone1.addEventListener('dragover', e => { e.preventDefault(); dropzone1.classList.add('drag'); });
dropzone1.addEventListener('dragleave', () => dropzone1.classList.remove('drag'));
dropzone1.addEventListener('drop', e => {
  e.preventDefault();
  dropzone1.classList.remove('drag');
  handleKartuFile(e.dataTransfer.files, 1);
});
fileInput1.addEventListener('change', () => handleKartuFile(fileInput1.files, 1));

dropzone2.addEventListener('click', () => fileInput2.click());
dropzone2.addEventListener('dragover', e => { e.preventDefault(); dropzone2.classList.add('drag'); });
dropzone2.addEventListener('dragleave', () => dropzone2.classList.remove('drag'));
dropzone2.addEventListener('drop', e => {
  e.preventDefault();
  dropzone2.classList.remove('drag');
  handleKartuFile(e.dataTransfer.files, 2);
});
fileInput2.addEventListener('change', () => handleKartuFile(fileInput2.files, 2));

function handleKartuFile(files, num) {
  if (files.length === 0) return;
  const file = files[0];
  const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
  if (!validTypes.includes(file.type)) {
    showKartuStatus('File harus berupa gambar (JPG/PNG) atau PDF.', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e) {
    const data = e.target.result;
    if (num === 1) {
      file1Data = data;
      file1Name = file.name;
      file1Type = file.type;
      name1.textContent = file.name;
      name1.classList.add('has-file');
      dropzone1.classList.add('has-file');
      dropzone1.querySelector('p').innerHTML = `<b>✅ ${file.name}</b>`;
    } else {
      file2Data = data;
      file2Name = file.name;
      file2Type = file.type;
      name2.textContent = file.name;
      name2.classList.add('has-file');
      dropzone2.classList.add('has-file');
      dropzone2.querySelector('p').innerHTML = `<b>✅ ${file.name}</b>`;
    }
    checkKartuReady();
  };
  reader.readAsDataURL(file);
}

function checkKartuReady() {
  if (file1Data && file2Data) {
    mergeKartuBtn.disabled = false;
    showKartuStatus('✅ 2 dokumen siap digabungkan!', 'success');
  } else {
    mergeKartuBtn.disabled = true;
    kartuStatus.classList.remove('show');
  }
}

function showKartuStatus(msg, type = 'info') {
  kartuStatus.textContent = msg;
  kartuStatus.className = 'status-box show';
  if (type === 'info') kartuStatus.classList.add('status-info');
  else if (type === 'success') kartuStatus.classList.add('status-success');
  else if (type === 'error') kartuStatus.classList.add('status-error');
}

async function mergeCards() {
  if (!file1Data || !file2Data) {
    showKartuStatus('Harap upload 2 dokumen terlebih dahulu.', 'error');
    return;
  }

  showKartuStatus('⏳ Menggabungkan dokumen...', 'info');
  mergeKartuBtn.disabled = true;

  try {
    const { PDFDocument } = PDFLib;
    const mergedPdf = await PDFDocument.create();

    const pdf1 = await fileToPdf(file1Data, file1Type);
    if (pdf1) {
      try {
        const pages1 = await mergedPdf.copyPages(pdf1, pdf1.getPageIndices());
        pages1.forEach(p => mergedPdf.addPage(p));
      } catch (copyErr) {
        console.warn('Gagal copy halaman dari file 1:', copyErr);
      }
    }

    const pdf2 = await fileToPdf(file2Data, file2Type);
    if (pdf2) {
      try {
        const pages2 = await mergedPdf.copyPages(pdf2, pdf2.getPageIndices());
        pages2.forEach(p => mergedPdf.addPage(p));
      } catch (copyErr) {
        console.warn('Gagal copy halaman dari file 2:', copyErr);
      }
    }

    if (mergedPdf.getPageCount() === 0) {
      showKartuStatus('❌ Tidak ada halaman yang berhasil digabung. Pastikan file valid.', 'error');
      mergeKartuBtn.disabled = false;
      return;
    }

    mergedKartuBytes = await mergedPdf.save();
    resultArea.style.display = 'block';
    showKartuStatus('✅ Berhasil! Klik "Download PDF" untuk menyimpan.', 'success');
    mergeKartuBtn.innerHTML = '✅ Selesai';

    resultArea.scrollIntoView({ behavior: 'smooth', block: 'center' });

  } catch (err) {
    console.error('Error merge:', err);
    showKartuStatus('❌ Gagal menggabungkan. Error: ' + err.message, 'error');
    mergeKartuBtn.disabled = false;
  }
}

async function fileToPdf(dataUrl, fileType) {
  try {
    const { PDFDocument } = PDFLib;

    if (fileType === 'application/pdf' || dataUrl.startsWith('data:application/pdf')) {
      try {
        const base64 = dataUrl.split(',')[1];
        const byteString = atob(base64);
        const bytes = new Uint8Array(byteString.length);
        for (let i = 0; i < byteString.length; i++) {
          bytes[i] = byteString.charCodeAt(i);
        }
        return await PDFDocument.load(bytes, { ignoreEncryption: true });
      } catch (pdfErr) {
        console.warn('Gagal load PDF:', pdfErr);
        return null;
      }
    }

    if (fileType && fileType.startsWith('image/')) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = async function() {
          try {
            const pdf = await PDFDocument.create();
            const width = Math.min(img.width, 800);
            const height = Math.min(img.height, 1000);
            const page = pdf.addPage([width, height]);

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            const pngDataUrl = canvas.toDataURL('image/png');

            const pngImage = await pdf.embedPng(pngDataUrl);
            page.drawImage(pngImage, {
              x: 0,
              y: 0,
              width: width,
              height: height,
            });
            resolve(pdf);
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = function() {
          reject(new Error('Gagal memuat gambar'));
        };
        img.src = dataUrl;
      });
    }

    return null;
  } catch (err) {
    console.error('Error converting file:', err);
    return null;
  }
}

function downloadKartuResult() {
  if (!mergedKartuBytes) {
    showKartuStatus('Belum ada hasil gabungan.', 'error');
    return;
  }

  const blob = new Blob([mergedKartuBytes], { type: 'application/pdf' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'gabungan-kartu.pdf';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  showKartuStatus('✅ File berhasil di-download!', 'success');
}

/* ============================================================
   TOOL 5 : Ubah Gambar/Dokumen ke PDF
   Pakai pdf-lib (sudah dimuat di index.html)
   File ini berdiri sendiri, tidak bergantung ke script.js
   ============================================================ */

   let imgToPdfFiles = [];        // { file, type: 'image' | 'pdf' }
   let imgToPdfPageSize = 'fit';  // 'a4' | 'letter' | 'fit'
   let imgToPdfResultBytes = null;
   let imgToPdfResultUrl = null;
   
   (function initImgToPdfTool() {
     const dropzone = document.getElementById('dropzoneImgToPdf');
     const input = document.getElementById('img-to-pdf-input');
   
     if (!dropzone || !input) return;
   
     dropzone.addEventListener('click', () => input.click());
   
     dropzone.addEventListener('dragover', (e) => {
       e.preventDefault();
       dropzone.classList.add('drag');
     });
   
     dropzone.addEventListener('dragleave', () => {
       dropzone.classList.remove('drag');
     });
   
     dropzone.addEventListener('drop', (e) => {
       e.preventDefault();
       dropzone.classList.remove('drag');
       handleImgToPdfFiles(e.dataTransfer.files);
     });
   
     input.addEventListener('change', (e) => {
       handleImgToPdfFiles(e.target.files);
       input.value = '';
     });
   })();
   
   function handleImgToPdfFiles(fileListRaw) {
     const accepted = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
     const incoming = Array.from(fileListRaw || []);
   
     incoming.forEach((file) => {
       if (!accepted.includes(file.type)) return;
       imgToPdfFiles.push({
         file,
         type: file.type === 'application/pdf' ? 'pdf' : 'image',
       });
     });
   
     renderImgToPdfFileList();
   }
   
   function removeImgToPdfFile(index) {
     imgToPdfFiles.splice(index, 1);
     renderImgToPdfFileList();
   }
   
   function renderImgToPdfFileList() {
     const listEl = document.getElementById('img-to-pdf-file-list');
     const emptyHint = document.getElementById('img-to-pdf-empty-hint');
     const btn = document.getElementById('img-to-pdf-btn');
   
     listEl.innerHTML = '';
   
     if (imgToPdfFiles.length === 0) {
       emptyHint.style.display = 'block';
       btn.disabled = true;
       return;
     }
   
     emptyHint.style.display = 'none';
     btn.disabled = false;
   
     imgToPdfFiles.forEach((entry, index) => {
       const li = document.createElement('li');
       const icon = entry.type === 'pdf' ? '📄' : '🖼️';
       const sizeLabel = formatImgToPdfFileSize(entry.file.size);
   
       const nameSpan = document.createElement('span');
       nameSpan.className = 'fname';
       nameSpan.textContent = `${icon} ${entry.file.name} (${sizeLabel})`;
   
       const removeBtn = document.createElement('button');
       removeBtn.textContent = 'Hapus';
       removeBtn.onclick = () => removeImgToPdfFile(index);
   
       li.appendChild(nameSpan);
       li.appendChild(removeBtn);
       listEl.appendChild(li);
     });
   }
   
   function formatImgToPdfFileSize(bytes) {
     if (bytes < 1024) return `${bytes} B`;
     if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
     return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
   }
   
   function setImgToPdfPageSize(size) {
     imgToPdfPageSize = size;
     document.querySelectorAll('#img-to-pdf-size-group .quality-btn').forEach((b) => {
       b.classList.toggle('active', b.dataset.size === size);
     });
   }
   
   function showImgToPdfStatus(message, type) {
     const box = document.getElementById('img-to-pdf-status');
     box.textContent = message;
     box.className = `status-box show status-${type}`;
   }
   
   async function convertImagesToPDF() {
     if (imgToPdfFiles.length === 0) return;
   
     const btn = document.getElementById('img-to-pdf-btn');
     const resultArea = document.getElementById('imgToPdfResultArea');
   
     btn.disabled = true;
     resultArea.style.display = 'none';
     showImgToPdfStatus('Sedang memproses file, mohon tunggu...', 'info');
   
     try {
       const { PDFDocument } = PDFLib;
       const outDoc = await PDFDocument.create();
   
       const PAGE_SIZES = {
         a4: [595.28, 841.89],
         letter: [612, 792],
       };
       const MARGIN = 24;
   
       for (const entry of imgToPdfFiles) {
         if (entry.type === 'pdf') {
           const bytes = await entry.file.arrayBuffer();
           const srcDoc = await PDFDocument.load(bytes);
           const pages = await outDoc.copyPages(srcDoc, srcDoc.getPageIndices());
           pages.forEach((p) => outDoc.addPage(p));
           continue;
         }
   
         // Gambar (JPG / PNG / WebP -> di-embed sebagai JPG/PNG)
         const bytes = await entry.file.arrayBuffer();
         let embedded;
         if (entry.file.type === 'image/png') {
           embedded = await outDoc.embedPng(bytes);
         } else if (entry.file.type === 'image/webp') {
           // pdf-lib tidak support WebP langsung, convert dulu ke PNG lewat canvas
           const pngBytes = await convertWebpToPngBytes(entry.file);
           embedded = await outDoc.embedPng(pngBytes);
         } else {
           embedded = await outDoc.embedJpg(bytes);
         }
   
         const imgW = embedded.width;
         const imgH = embedded.height;
   
         if (imgToPdfPageSize === 'fit') {
           const page = outDoc.addPage([imgW, imgH]);
           page.drawImage(embedded, { x: 0, y: 0, width: imgW, height: imgH });
         } else {
           const [pageW, pageH] = PAGE_SIZES[imgToPdfPageSize];
           const page = outDoc.addPage([pageW, pageH]);
   
           const maxW = pageW - MARGIN * 2;
           const maxH = pageH - MARGIN * 2;
           const scale = Math.min(maxW / imgW, maxH / imgH, 1);
           const drawW = imgW * scale;
           const drawH = imgH * scale;
   
           page.drawImage(embedded, {
             x: (pageW - drawW) / 2,
             y: (pageH - drawH) / 2,
             width: drawW,
             height: drawH,
           });
         }
       }
   
       const pdfBytes = await outDoc.save();
       imgToPdfResultBytes = pdfBytes;
   
       if (imgToPdfResultUrl) URL.revokeObjectURL(imgToPdfResultUrl);
       const blob = new Blob([pdfBytes], { type: 'application/pdf' });
       imgToPdfResultUrl = URL.createObjectURL(blob);
   
       document.getElementById('imgToPdfResultText').textContent =
         `${imgToPdfFiles.length} file berhasil digabung jadi 1 PDF (${formatImgToPdfFileSize(pdfBytes.length)}).`;
   
       showImgToPdfStatus('Selesai! PDF siap diunduh.', 'success');
       resultArea.style.display = 'block';
     } catch (err) {
       console.error(err);
       showImgToPdfStatus('Gagal memproses file. Pastikan semua file valid lalu coba lagi.', 'error');
     } finally {
       btn.disabled = false;
     }
   }
   
   function convertWebpToPngBytes(file) {
     return new Promise((resolve, reject) => {
       const img = new Image();
       const url = URL.createObjectURL(file);
       img.onload = () => {
         const canvas = document.createElement('canvas');
         canvas.width = img.naturalWidth;
         canvas.height = img.naturalHeight;
         const ctx = canvas.getContext('2d');
         ctx.drawImage(img, 0, 0);
         canvas.toBlob((blob) => {
           URL.revokeObjectURL(url);
           blob.arrayBuffer().then(resolve).catch(reject);
         }, 'image/png');
       };
       img.onerror = (e) => {
         URL.revokeObjectURL(url);
         reject(e);
       };
       img.src = url;
     });
   }
   
   function downloadImgToPdfResult() {
     if (!imgToPdfResultUrl) return;
     const a = document.createElement('a');
     a.href = imgToPdfResultUrl;
     a.download = 'vamella-hasil.pdf';
     document.body.appendChild(a);
     a.click();
     document.body.removeChild(a);
   }