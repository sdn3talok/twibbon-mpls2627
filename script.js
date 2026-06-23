// DOM Elements
const canvas = document.getElementById('twibbonCanvas');
const ctx = canvas.getContext('2d');
const canvasInstruction = document.getElementById('canvasInstruction');
const canvasLoader = document.getElementById('canvasLoader');

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const uploadPrompt = document.getElementById('uploadPrompt');
const uploadedInfo = document.getElementById('uploadedInfo');
const fileNameText = document.getElementById('fileNameText');
const fileSizeText = document.getElementById('fileSizeText');
const btnChangeFile = document.getElementById('btnChangeFile');

const adjustmentsGroup = document.getElementById('adjustmentsGroup');
const zoomSlider = document.getElementById('zoomSlider');
const zoomVal = document.getElementById('zoomVal');
const rotateSlider = document.getElementById('rotateSlider');
const rotateVal = document.getElementById('rotateVal');
const btnRotateLeft = document.getElementById('btnRotateLeft');
const btnRotateRight = document.getElementById('btnRotateRight');
const btnReset = document.getElementById('btnReset');

const actionsGroup = document.getElementById('actionsGroup');
const btnDownload = document.getElementById('btnDownload');
const btnShareWA = document.getElementById('btnShareWA');
const btnShareIG = document.getElementById('btnShareIG');

const igModal = document.getElementById('igModal');
const btnCloseModal = document.getElementById('btnCloseModal');
const btnOpenIG = document.getElementById('btnOpenIG');

const toast = document.getElementById('toast');

// Twibbon cutout coordinates (1024x1024 canvas)
const cx = 520;
const cy = 390;
const rx = 260;
const ry = 243;

// Application State
let twibbonImage = new Image();
let userImage = null;
let imageLoaded = false;

const photoState = {
    x: 0,         // offset X from center
    y: 0,         // offset Y from center
    baseScale: 1, // scale to fit the circle cutout
    zoom: 1,      // zoom multiplier (from slider)
    rotation: 0   // rotation in degrees
};

// Drag & Pan state
let isDragging = false;
let startX = 0;
let startY = 0;

// Initialize Webpage
window.addEventListener('DOMContentLoaded', () => {
    showLoader(true);
    // Load Twibbon template image
    twibbonImage.src = 'twibbon.jpg';
    twibbonImage.onload = () => {
        showLoader(false);
        draw();
    };
    twibbonImage.onerror = () => {
        showLoader(false);
        showToast('Gagal memuat bingkai twibbon. Coba segarkan halaman.');
    };

    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    // Dropzone / File input clicks
    dropzone.addEventListener('click', () => {
        if (!imageLoaded) fileInput.click();
    });
    btnChangeFile.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput.click();
    });

    fileInput.addEventListener('change', handleFileSelect);

    // Drag and drop events for dropzone
    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('dragover');
    });

    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            fileInput.files = e.dataTransfer.files;
            handleFileSelect();
        }
    });

    // Mouse Panning events on Canvas
    canvas.addEventListener('mousedown', dragStart);
    canvas.addEventListener('mousemove', dragMove);
    window.addEventListener('mouseup', dragEnd);

    // Touch Panning events on Canvas (Mobile support)
    canvas.addEventListener('touchstart', dragStart, { passive: false });
    canvas.addEventListener('touchmove', dragMove, { passive: false });
    window.addEventListener('touchend', dragEnd);
    window.addEventListener('touchcancel', dragEnd);

    // Slider controls
    zoomSlider.addEventListener('input', () => {
        photoState.zoom = parseFloat(zoomSlider.value) / 100;
        zoomVal.textContent = `${zoomSlider.value}%`;
        draw();
    });

    rotateSlider.addEventListener('input', () => {
        photoState.rotation = parseInt(rotateSlider.value);
        rotateVal.textContent = `${photoState.rotation}°`;
        draw();
    });

    // Quick adjustment buttons
    btnRotateLeft.addEventListener('click', () => {
        let currentRot = parseInt(rotateSlider.value);
        currentRot = (currentRot - 90 < -180) ? currentRot + 270 : currentRot - 90;
        rotateSlider.value = currentRot;
        rotateVal.textContent = `${currentRot}°`;
        photoState.rotation = currentRot;
        draw();
    });

    btnRotateRight.addEventListener('click', () => {
        let currentRot = parseInt(rotateSlider.value);
        currentRot = (currentRot + 90 > 180) ? currentRot - 270 : currentRot + 90;
        rotateSlider.value = currentRot;
        rotateVal.textContent = `${currentRot}°`;
        photoState.rotation = currentRot;
        draw();
    });

    btnReset.addEventListener('click', resetPhotoState);

    // Action buttons
    btnDownload.addEventListener('click', downloadTwibbon);
    btnShareWA.addEventListener('click', shareToWhatsApp);
    btnShareIG.addEventListener('click', openInstagramModal);

    // Modal events
    btnCloseModal.addEventListener('click', closeInstagramModal);
    igModal.addEventListener('click', (e) => {
        if (e.target === igModal) closeInstagramModal();
    });
    btnOpenIG.addEventListener('click', () => {
        window.open('instagram://', '_blank');
        // Fallback if instagram app not installed
        setTimeout(() => {
            window.open('https://instagram.com', '_blank');
        }, 1500);
        closeInstagramModal();
    });
}

// Handle image upload selection
function handleFileSelect() {
    const file = fileInput.files[0];
    if (!file) return;

    // Check if it's an image
    if (!file.type.match('image.*')) {
        showToast('File harus berupa gambar (JPG, JPEG, PNG).');
        return;
    }

    showLoader(true);

    const reader = new FileReader();
    reader.onload = (e) => {
        userImage = new Image();
        userImage.onload = () => {
            imageLoaded = true;
            
            // Format File Info display
            fileNameText.textContent = file.name;
            fileSizeText.textContent = formatBytes(file.size);
            
            // Show file info in UI
            uploadPrompt.classList.add('hidden');
            uploadedInfo.classList.remove('hidden');
            canvasInstruction.classList.add('hidden');
            
            // Enable control panels
            adjustmentsGroup.classList.remove('disabled-group');
            zoomSlider.removeAttribute('disabled');
            rotateSlider.removeAttribute('disabled');
            btnRotateLeft.removeAttribute('disabled');
            btnRotateRight.removeAttribute('disabled');
            btnReset.removeAttribute('disabled');
            
            actionsGroup.classList.remove('disabled-group');
            btnDownload.removeAttribute('disabled');
            btnShareWA.removeAttribute('disabled');
            btnShareIG.removeAttribute('disabled');

            // Calculate base scale to make photo fill the cutout circle
            // Cutout size: width 2*rx, height 2*ry
            const fitWidthScale = (rx * 2) / userImage.width;
            const fitHeightScale = (ry * 2) / userImage.height;
            // Use maximum scale to ensure the image fully covers the cutout
            photoState.baseScale = Math.max(fitWidthScale, fitHeightScale) * 1.1; // Add 10% padding
            
            resetPhotoState();
            showLoader(false);
            showToast('Foto berhasil dimuat! Geser foto di dalam bingkai jika posisinya belum pas.');
        };
        userImage.onerror = () => {
            showLoader(false);
            showToast('Gagal membaca gambar. Coba file gambar lain.');
        };
        userImage.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// Reset photo state adjustments
function resetPhotoState() {
    photoState.x = 0;
    photoState.y = 0;
    photoState.zoom = 1;
    photoState.rotation = 0;

    zoomSlider.value = 100;
    zoomVal.textContent = '100%';
    rotateSlider.value = 0;
    rotateVal.textContent = '0°';

    draw();
}

// Draw Canvas
function draw() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (imageLoaded && userImage) {
        // Step 1: Draw user's photo with adjustments
        ctx.save();
        
        // Translate to the center of the cutout circle
        ctx.translate(cx + photoState.x, cy + photoState.y);
        // Apply rotation
        ctx.rotate((photoState.rotation * Math.PI) / 180);
        // Apply scale (baseScale * zoom slider multiplier)
        const finalScale = photoState.baseScale * photoState.zoom;
        ctx.scale(finalScale, finalScale);
        
        // Draw the image centered
        ctx.drawImage(userImage, -userImage.width / 2, -userImage.height / 2);
        
        ctx.restore();

        // Step 2: Overlay twibbon frame with cutout
        ctx.save();
        ctx.beginPath();
        // Outer rect (whole canvas)
        ctx.rect(0, 0, canvas.width, canvas.height);
        // Inner ellipse (cutout). Draw in opposite direction (counter-clockwise) to carve it out
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2, true);
        ctx.clip('evenodd');
        
        // Draw the twibbon template (it will only be drawn outside the cutout)
        ctx.drawImage(twibbonImage, 0, 0, canvas.width, canvas.height);
        
        ctx.restore();
    } else {
        // If no user photo uploaded, draw the original twibbon template directly
        ctx.drawImage(twibbonImage, 0, 0, canvas.width, canvas.height);
    }
}

// Get Client Coordinates for Touch/Mouse
function getClientCoords(e) {
    if (e.touches && e.touches.length > 0) {
        return {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY
        };
    }
    return {
        x: e.clientX,
        y: e.clientY
    };
}

// Drag / Pan Functions
function dragStart(e) {
    if (!imageLoaded) return;
    
    // Prevent scrolling on touch screens when panning inside canvas
    if (e.cancelable) e.preventDefault();
    
    isDragging = true;
    const coords = getClientCoords(e);
    startX = coords.x;
    startY = coords.y;
}

function dragMove(e) {
    if (!isDragging) return;
    
    if (e.cancelable) e.preventDefault();
    
    const coords = getClientCoords(e);
    const dx = coords.x - startX;
    const dy = coords.y - startY;

    // Calculate canvas-to-viewport ratio to keep drag motion 1:1 with cursor
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    // Apply translation delta
    photoState.x += dx * scaleX;
    photoState.y += dy * scaleY;

    // Update coordinates for next step
    startX = coords.x;
    startY = coords.y;

    draw();
}

function dragEnd() {
    isDragging = false;
}

// Convert Canvas to Blob helper
function getCanvasBlob() {
    return new Promise((resolve) => {
        canvas.toBlob((blob) => {
            resolve(blob);
        }, 'image/png');
    });
}

// Download Compiled Image
async function downloadTwibbon() {
    if (!imageLoaded) return;
    showLoader(true, 'Sedang mengunduh...');

    try {
        const blob = await getCanvasBlob();
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.download = 'twibbon_mpls_sdn3talok_2026.png';
        link.href = url;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        setTimeout(() => URL.revokeObjectURL(url), 100);
        showToast('Twibbon Anda berhasil diunduh!');
    } catch (err) {
        console.error(err);
        showToast('Gagal mengunduh gambar. Silakan coba lagi.');
    } finally {
        showLoader(false);
    }
}

// Share to WhatsApp
async function shareToWhatsApp() {
    if (!imageLoaded) return;
    showLoader(true, 'Menyiapkan pembagian...');

    try {
        const blob = await getCanvasBlob();
        const file = new File([blob], 'twibbon_mpls_sdn3talok.png', { type: 'image/png' });
        
        const shareText = 'Halo! Saya siap mengikuti MPLS SD Negeri 3 Talok 2026/2027. Ayo buat twibbon kamu juga!';
        
        // Check if Web Share API with files is supported
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
                files: [file],
                title: 'Twibbon MPLS SD Negeri 3 Talok',
                text: shareText
            });
            showToast('Berhasil dibagikan!');
        } else {
            // Fallback: Download first, then redirect to WhatsApp Web / App
            // We automatically trigger download for user convenience
            await downloadTwibbon();
            const encodedText = encodeURIComponent(`${shareText}\n\n(Catatan: Silakan lampirkan gambar twibbon yang baru saja terunduh)`);
            window.open(`https://api.whatsapp.com/send?text=${encodedText}`, '_blank');
            showToast('Twibbon diunduh! Silakan lampirkan gambar di WhatsApp Anda.');
        }
    } catch (err) {
        // If user cancelled sharing, don't show error
        if (err.name !== 'AbortError') {
            console.error(err);
            showToast('Gagal membagikan secara otomatis. Unduh gambar lalu bagikan secara manual.');
        }
    } finally {
        showLoader(false);
    }
}

// Instagram Modal controls
function openInstagramModal() {
    if (!imageLoaded) return;
    igModal.classList.remove('hidden');
    
    // Automatically trigger download when opening Instagram share, 
    // since Instagram requires local files to post.
    downloadTwibbon();
}

function closeInstagramModal() {
    igModal.classList.add('hidden');
}

// Utilities
function showLoader(show, text = 'Memproses gambar...') {
    if (show) {
        canvasLoader.querySelector('p').textContent = text;
        canvasLoader.classList.remove('hidden');
    } else {
        canvasLoader.classList.add('hidden');
    }
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.remove('hidden');
    
    // Reset toast animation by cloning
    const newToast = toast.cloneNode(true);
    toast.parentNode.replaceChild(newToast, toast);
    
    // Hide toast after animation completes (3 seconds total)
    setTimeout(() => {
        newToast.classList.add('hidden');
    }, 3000);
}

function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
