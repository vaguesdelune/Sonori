const colors = [
    '#224f21', '#c1a93f', '#42374a', '#986a7b',
    '#0b0b0b', '#630f18', '#553c2e', '#677a77',
    '#29190d', '#232b44', '#a0bf61', '#a8aeb2',
    '#723f50', '#377555', '#cfa95d', '#47954e',
    '#385f71',
];
const randomHex = colors[Math.floor(Math.random() * colors.length)];
document.documentElement.style.setProperty('--random-bg', randomHex);


document.querySelectorAll('[data-request-type]').forEach((card) => {
    card.addEventListener('click', () => {
        const select = document.getElementById('request-type');
        if (select) {
            select.value = card.dataset.requestType;
        }
    });
});