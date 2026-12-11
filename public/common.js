// Shared UI, Motion Observer, Health Status & Toast Helpers
(function () {
    // 1. Mobile Navigation Toggle
    const toggleBtn = document.getElementById('mobileToggle');
    const navLinks = document.getElementById('navLinks');
    if (toggleBtn && navLinks) {
        toggleBtn.addEventListener('click', () => {
            navLinks.classList.toggle('open');
        });
    }

    // 2. Scroll Reveal Observer
    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window && revealEls.length > 0) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });

        revealEls.forEach(el => observer.observe(el));
    } else {
        revealEls.forEach(el => el.classList.add('visible'));
    }

    // 3. Live Server Health Indicator
    const statusText = document.getElementById('serverStatusText');
    const statusDot = document.getElementById('serverStatusDot');
    if (statusText) {
        fetch('/health')
            .then(r => r.json())
            .then(data => {
                if (data.status === 'ok') {
                    const hasAI = data.providers?.geminiConfigured || data.providers?.grokConfigured;
                    statusText.textContent = hasAI ? 'AI Ready' : 'Demo Ready';
                    if (statusDot) statusDot.style.background = hasAI ? '#10b981' : '#38bdf8';
                }
            })
            .catch(() => {
                statusText.textContent = 'Offline';
                if (statusDot) statusDot.style.background = '#f43f5e';
            });
    }
})();

// Global Toast Helper
window.showToast = function (message) {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 260);
    }, 2600);
};

// Animated Number Counter
window.animateNumber = function (el, target, suffix = '%', duration = 900) {
    const start = 0;
    const startTime = performance.now();
    function frame(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(start + (target - start) * eased);
        el.textContent = `${current}${suffix}`;
        if (progress < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
};
