// 1. Random Background Color Palette
const colors = [
    '#224f21', '#c1a93f', '#42374a', '#986a7b',
    '#0b0b0b', '#630f18', '#553c2e', '#677a77',
    '#29190d', '#232b44', //'#cbc488',
];
const randomHex = colors[Math.floor(Math.random() * colors.length)];
document.documentElement.style.setProperty('--random-bg', randomHex);

// 2. Exclusive Accordion & Smooth Scroll
const toggles = document.querySelectorAll('input[id^="toggle-trigger-"]');

toggles.forEach(toggle => {
    toggle.addEventListener('change', function() {
        if (this.checked) {
            toggles.forEach(otherToggle => {
                if (otherToggle !== this) otherToggle.checked = false;
            });

            const rowParente = this.closest('[class*="library-row"]');
            if (rowParente) {
                requestAnimationFrame(() => {
                    const positionElement = rowParente.getBoundingClientRect().top + window.scrollY;
                    window.scrollTo({
                        top: positionElement - 140,
                        behavior: 'smooth'
                    });
                });
            }
        }
    });
});

// 3. Custom Audio Player Engine
const player = document.getElementById('global-player');
const trackRows = document.querySelectorAll('.track-row');
let currentRow = null;

function formatTime(seconds) {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

trackRows.forEach(row => {
    const playBtn = row.querySelector('.play-btn');
    const progressWrapper = row.querySelector('.progress-wrapper');
    const src = row.getAttribute('data-src');

    playBtn.addEventListener('click', () => {
        // If clicking the currently active track, toggle play/pause
        if (currentRow === row) {
            if (player.paused) {
                player.play();
                playBtn.textContent = '❚❚';
                row.classList.add('playing');
            } else {
                player.pause();
                playBtn.textContent = '▶';
                row.classList.remove('playing');
            }
            return;
        }

        // Reset previous track UI
        if (currentRow) {
            currentRow.querySelector('.play-btn').textContent = '▶';
            currentRow.querySelector('.progress-bar').style.width = '0%';
            currentRow.classList.remove('playing');
        }

        // Load and play new track
        currentRow = row;
        player.src = src;
        player.play();
        playBtn.textContent = '❚❚';
        row.classList.add('playing');
    });

    // Click to scrub progress bar
    progressWrapper.addEventListener('click', (e) => {
        if (currentRow !== row || !player.duration) return;
        const rect = progressWrapper.getBoundingClientRect();
        const clickRatio = (e.clientX - rect.left) / rect.width;
        player.currentTime = clickRatio * player.duration;
    });
});

// Update progress bar and time display during playback
player.addEventListener('timeupdate', () => {
    if (!currentRow || !player.duration) return;
    const progressPercent = (player.currentTime / player.duration) * 100;
    currentRow.querySelector('.progress-bar').style.width = `${progressPercent}%`;
    currentRow.querySelector('.track-time').textContent = formatTime(player.currentTime);
});

// Reset UI when track finishes
player.addEventListener('ended', () => {
    if (!currentRow) return;
    currentRow.querySelector('.play-btn').textContent = '▶';
    currentRow.querySelector('.progress-bar').style.width = '0%';
    currentRow.classList.remove('playing');
    currentRow = null;
});
