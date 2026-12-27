// 1. Random Background Color Palette
const colors = [
    '#224f21', '#c1a93f', '#42374a', '#986a7b',
    '#0b0b0b', '#630f18', '#553c2e', '#677a77',
    '#29190d', '#232b44', '#a0bf61', '#a8aeb2',
    '#723f50', '#377555', '#cfa95d', '#47954e',
    '#385f71',
];
document.documentElement.style.setProperty(
    '--random-bg',
    colors[Math.floor(Math.random() * colors.length)]
);

// 2. Exclusive Accordion & Smooth Scroll
const toggles = document.querySelectorAll('input[id^="toggle-trigger-"]');
toggles.forEach(toggle => {
    toggle.addEventListener('change', function () {
        if (!this.checked) return;
        toggles.forEach(other => {
            if (other !== this) other.checked = false;
        });
        const rowParent = this.closest('[class*="library-row"]');
        if (rowParent) {
            requestAnimationFrame(() => {
                const top = rowParent.getBoundingClientRect().top + window.scrollY;
                window.scrollTo({ top: top - 140, behavior: 'smooth' });
            });
        }
    });
});

// 3. Waveform Canvas Renderer (supports pre-generated peaks + fallback bar)
function parsePeaks(row) {
    try {
        const raw = row.dataset.peaks;
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
    } catch {
        return null;
    }
}

function drawWaveform(canvas, peaks, progress = 0, hoverRatio = null) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 240;
    const height = rect.height || 36;
    const dpr = window.devicePixelRatio || 1;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Fallback flat progress bar if peaks are missing
    if (!peaks || peaks.length === 0) {
        const barH = 4;
        const y = (height - barH) / 2;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fillRect(0, y, width, barH);
        if (hoverRatio !== null) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.fillRect(0, y, width * hoverRatio, barH);
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, y, width * progress, barH);
        return;
    }

    const count = peaks.length;
    const gap = 2;
    const barW = Math.max(1.5, (width - gap * (count - 1)) / count);
    const centerY = height / 2;

    for (let i = 0; i < count; i++) {
        const ratio = i / count;
        const amp = Math.max(0.12, Math.min(1, peaks[i]));
        const barH = amp * (height - 6);
        const x = i * (barW + gap);
        const y = centerY - barH / 2;

        if (ratio <= progress) {
            ctx.fillStyle = '#ffffff';
        } else if (hoverRatio !== null && ratio <= hoverRatio) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        }
        ctx.fillRect(x, y, barW, barH);
    }
}

// 4. Audio Engine + Sticky Mini-Player Sync
const player = document.getElementById('global-player');
const trackRows = Array.from(document.querySelectorAll('.track-row'));
const miniPlayer = document.getElementById('mini-player');
const mpPlayBtn = document.getElementById('mp-play-btn');
const mpTitle = document.getElementById('mp-title');
const mpSub = document.getElementById('mp-sub');
const mpWaveWrapper = document.getElementById('mp-wave-wrapper');
const mpWaveCanvas = document.getElementById('mp-wave-canvas');
const mpCurrent = document.getElementById('mp-current');
const mpDuration = document.getElementById('mp-duration');
const mpCloseBtn = document.getElementById('mp-close-btn');

let currentRow = null;
let currentPeaks = null;
let mpHoverRatio = null;
const rowState = new Map();

function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function setMiniPlayerVisible(visible) {
    miniPlayer.classList.toggle('is-hidden', !visible);
    document.body.classList.toggle('has-mini-player', visible);
}

function updatePlayButtons(isPlaying) {
    const icon = isPlaying ? '❚❚' : '▶';
    if (currentRow) {
        currentRow.querySelector('.play-btn').textContent = icon;
        currentRow.classList.toggle('playing', isPlaying);
    }
    mpPlayBtn.textContent = icon;
}

function loadAndPlayRow(row) {
    if (currentRow === row) {
        if (player.paused) {
            player.play();
            updatePlayButtons(true);
        } else {
            player.pause();
            updatePlayButtons(false);
        }
        return;
    }

    if (currentRow) {
        currentRow.querySelector('.play-btn').textContent = '▶';
        currentRow.classList.remove('playing');
        const prev = rowState.get(currentRow);
        if (prev) drawWaveform(prev.canvas, prev.peaks, 0, null);
    }

    currentRow = row;
    const state = rowState.get(row);
    currentPeaks = state ? state.peaks : null;

    player.src = row.dataset.src;
    player.play();

    mpTitle.textContent = row.dataset.title || 'Untitled';
    const metaParts = [row.dataset.pack, row.dataset.bpm ? `${row.dataset.bpm} BPM` : '', row.dataset.key].filter(Boolean);
    mpSub.textContent = metaParts.join(' • ') || 'Sonori';
    mpCurrent.textContent = '0:00';
    mpDuration.textContent = '0:00';

    setMiniPlayerVisible(true);
    updatePlayButtons(true);
    drawWaveform(mpWaveCanvas, currentPeaks, 0, null);
}

function bindScrubber(wrapper, canvas, getPeaks, onSeek, onHoverChange) {
    let dragging = false;

    const ratioFromEvent = (e) => {
        const rect = wrapper.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    };

    const handleSeek = (e) => {
        onSeek(ratioFromEvent(e));
    };

    wrapper.addEventListener('pointerdown', (e) => {
        dragging = true;
        wrapper.setPointerCapture(e.pointerId);
        handleSeek(e);
    });

    wrapper.addEventListener('pointermove', (e) => {
        const r = ratioFromEvent(e);
        onHoverChange(r);
        if (dragging) handleSeek(e);
    });

    wrapper.addEventListener('pointerup', () => { dragging = false; });
    wrapper.addEventListener('pointerleave', () => {
        dragging = false;
        onHoverChange(null);
    });
}

// Initialize each track row
trackRows.forEach(row => {
    const playBtn = row.querySelector('.play-btn');
    const wrapper = row.querySelector('.waveform-wrapper');
    const canvas = row.querySelector('.waveform-canvas');
    const copyBadge = row.querySelector('.meta-copy-badge');
    const peaks = parsePeaks(row);
    const state = { canvas, peaks, hoverRatio: null };
    rowState.set(row, state);

    drawWaveform(canvas, peaks, 0, null);

    playBtn.addEventListener('click', () => loadAndPlayRow(row));

    bindScrubber(
        wrapper,
        canvas,
        () => peaks,
        (ratio) => {
            if (currentRow !== row) {
                loadAndPlayRow(row);
                player.addEventListener('loadedmetadata', () => {
                    player.currentTime = ratio * player.duration;
                }, { once: true });
                return;
            }
            if (player.duration) player.currentTime = ratio * player.duration;
        },
        (hoverRatio) => {
            state.hoverRatio = hoverRatio;
            const prog = currentRow === row && player.duration ? player.currentTime / player.duration : 0;
            drawWaveform(canvas, peaks, prog, hoverRatio);
        }
    );

    // One-click metadata copy badge
    if (copyBadge) {
        const originalText = copyBadge.textContent.trim();
        copyBadge.addEventListener('click', async (e) => {
            e.stopPropagation();
            const ref = `${row.dataset.title} — ${row.dataset.bpm} BPM — ${row.dataset.key} — ISRC: ${row.dataset.isrc}`;
            try {
                await navigator.clipboard.writeText(ref);
                copyBadge.textContent = 'Copied';
                copyBadge.classList.add('is-copied');
                setTimeout(() => {
                    copyBadge.textContent = originalText;
                    copyBadge.classList.remove('is-copied');
                }, 1400);
            } catch {
                copyBadge.textContent = 'Copy failed';
                setTimeout(() => { copyBadge.textContent = originalText; }, 1400);
            }
        });
    }
});

// Mini-player controls
mpPlayBtn.addEventListener('click', () => {
    if (!currentRow) return;
    loadAndPlayRow(currentRow);
});

mpCloseBtn.addEventListener('click', () => {
    player.pause();
    updatePlayButtons(false);
    setMiniPlayerVisible(false);
});

bindScrubber(
    mpWaveWrapper,
    mpWaveCanvas,
    () => currentPeaks,
    (ratio) => {
        if (currentRow && player.duration) player.currentTime = ratio * player.duration;
    },
    (hoverRatio) => {
        mpHoverRatio = hoverRatio;
        const prog = player.duration ? player.currentTime / player.duration : 0;
        drawWaveform(mpWaveCanvas, currentPeaks, prog, hoverRatio);
    }
);

player.addEventListener('loadedmetadata', () => {
    mpDuration.textContent = formatTime(player.duration);
});

player.addEventListener('timeupdate', () => {
    if (!currentRow || !player.duration) return;
    const progress = player.currentTime / player.duration;
    const state = rowState.get(currentRow);
    if (state) drawWaveform(state.canvas, state.peaks, progress, state.hoverRatio);
    drawWaveform(mpWaveCanvas, currentPeaks, progress, mpHoverRatio);
    currentRow.querySelector('.track-time').textContent = formatTime(player.currentTime);
    mpCurrent.textContent = formatTime(player.currentTime);
});

player.addEventListener('ended', () => {
    if (!currentRow) return;
    const state = rowState.get(currentRow);
    if (state) drawWaveform(state.canvas, state.peaks, 0, null);
    drawWaveform(mpWaveCanvas, currentPeaks, 0, null);
    updatePlayButtons(false);
});

// Redraw canvases cleanly on viewport resize
window.addEventListener('resize', () => {
    trackRows.forEach(row => {
        const state = rowState.get(row);
        const prog = currentRow === row && player.duration ? player.currentTime / player.duration : 0;
        if (state) drawWaveform(state.canvas, state.peaks, prog, state.hoverRatio);
    });
    const mpProg = player.duration ? player.currentTime / player.duration : 0;
    drawWaveform(mpWaveCanvas, currentPeaks, mpProg, mpHoverRatio);
});

// 5. Keyboard Shortcuts (Space = play/pause, ArrowUp/ArrowDown = prev/next track)
document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (['input', 'textarea', 'select', 'button'].includes(tag) || e.target?.isContentEditable) return;

    if (e.code === 'Space') {
        if (!currentRow) return;
        e.preventDefault();
        loadAndPlayRow(currentRow);
    } else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        if (trackRows.length === 0) return;
        e.preventDefault();
        const idx = currentRow ? trackRows.indexOf(currentRow) : -1;
        const nextIdx = e.code === 'ArrowDown'
            ? (idx + 1) % trackRows.length
            : (idx - 1 + trackRows.length) % trackRows.length;
        loadAndPlayRow(trackRows[nextIdx]);
    }
});