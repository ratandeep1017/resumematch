const HISTORY_KEY = 'resumematch_history_v1';
let lastReport = null;

const SAMPLES = {
    swe: {
        resume: `Alex Rivera, Backend Software Engineer
Experience:
- Built REST APIs using Node.js, Express, and PostgreSQL for an e-commerce checkout platform serving 50,000 monthly users.
- Containerized services with Docker and wrote unit tests using Jest.
- Worked with frontend teams to integrate authentication and payment workflows.`,
        jd: `Senior Backend Engineer
Requirements:
- 3+ years building Node.js and Express REST APIs with PostgreSQL or Redis.
- Hands-on experience with Docker, Kubernetes, AWS (ECS or Lambda), and CI/CD pipelines.
- Experience designing event-driven Webhooks and automated monitoring.`
    },
    pm: {
        resume: `Jordan Lee, Product Manager
Experience:
- Managed the product roadmap and sprint planning for a B2B SaaS analytics dashboard.
- Ran user interviews and worked with engineering and design teams to ship onboarding updates.
- Tracked product KPIs and retention metrics using SQL and Mixpanel.`,
        jd: `Senior Product Manager (Growth)
Requirements:
- Track record leading product-led growth, A/B experimentation, and funnel activation.
- Proficiency with SQL, Amplitude or Mixpanel, and customer discovery.
- Experience working with engineering on API integrations, pricing experiments, and enterprise onboarding.`
    }
};

const resumeEl = document.getElementById('resume');
const jdEl = document.getElementById('jd');

function updateCounter(textarea, counterId) {
    const text = textarea.value.trim();
    const words = text ? text.split(/\s+/).length : 0;
    document.getElementById(counterId).textContent = `${words} words · ${textarea.value.length} chars`;
}

if (resumeEl && jdEl) {
    resumeEl.addEventListener('input', () => updateCounter(resumeEl, 'resumeCounter'));
    jdEl.addEventListener('input', () => updateCounter(jdEl, 'jdCounter'));

    setupFileDrop(resumeEl, document.getElementById('resumeFileInput'), 'resumeCounter');
    setupFileDrop(jdEl, document.getElementById('jdFileInput'), 'jdCounter');
}

function setupFileDrop(textarea, fileInput, counterId) {
    const readTextFile = (file) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            textarea.value = e.target.result;
            updateCounter(textarea, counterId);
            window.showToast(`Loaded "${file.name}"`);
        };
        reader.readAsText(file);
    };

    if (fileInput) {
        fileInput.addEventListener('change', (e) => readTextFile(e.target.files[0]));
    }

    textarea.addEventListener('dragover', (e) => {
        e.preventDefault();
        textarea.classList.add('drag-over');
    });
    textarea.addEventListener('dragleave', () => textarea.classList.remove('drag-over'));
    textarea.addEventListener('drop', (e) => {
        e.preventDefault();
        textarea.classList.remove('drag-over');
        readTextFile(e.dataTransfer.files[0]);
    });
}

document.getElementById('sampleSweBtn')?.addEventListener('click', () => loadSample('swe'));
document.getElementById('samplePmBtn')?.addEventListener('click', () => loadSample('pm'));
document.getElementById('clearInputsBtn')?.addEventListener('click', () => {
    resumeEl.value = '';
    jdEl.value = '';
    updateCounter(resumeEl, 'resumeCounter');
    updateCounter(jdEl, 'jdCounter');
    document.getElementById('results').classList.add('hidden');
    window.showToast('Cleared inputs');
});

function loadSample(key) {
    resumeEl.value = SAMPLES[key].resume;
    jdEl.value = SAMPLES[key].jd;
    updateCounter(resumeEl, 'resumeCounter');
    updateCounter(jdEl, 'jdCounter');
    window.showToast('Sample loaded');
}

async function runAgent() {
    const resume = resumeEl.value.trim();
    const jd = jdEl.value.trim();
    const mode = document.getElementById('scoreMode').value;
    const btn = document.getElementById('matchBtn');
    const btnText = btn.querySelector('.btn-text');
    const loader = document.getElementById('loader');

    if (!resume || !jd) {
        window.showToast('Paste both your resume and job description first.');
        return;
    }

    btnText.textContent = 'Analyzing...';
    loader.classList.remove('hidden');
    btn.disabled = true;

    try {
        const response = await fetch('/api/match', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ resume, jd, mode })
        });

        const json = await response.json();
        if (!response.ok) throw new Error(json.error || 'Request failed');

        renderResults(json.source, json.data, resume, jd);
        window.showToast('Analysis complete');
    } catch (error) {
        window.showToast(error.message);
    } finally {
        btnText.textContent = 'Analyze with AI';
        loader.classList.add('hidden');
        btn.disabled = false;
    }
}

function runLocalDemo() {
    if (!resumeEl.value.trim() || !jdEl.value.trim()) {
        loadSample('swe');
    }

    const activeResume = resumeEl.value.trim();
    const activeJd = jdEl.value.trim();

    const stopWords = new Set([
        'with', 'and', 'for', 'the', 'that', 'this', 'from', 'your', 'will', 'have',
        'experience', 'strong', 'years', 'building', 'using', 'requirements', 'senior',
        'team', 'teams', 'ability', 'work', 'working', 'scalable', 'proven', 'track', 'record'
    ]);

    const tokenize = (str) => {
        const matches = str.match(/[A-Za-z][A-Za-z0-9.+#/-]{1,}/g) || [];
        return [...new Set(matches.map(w => w.replace(/[.,;:()]+$/, '')).filter(w => w.length >= 3 && !stopWords.has(w.toLowerCase())))];
    };

    const jdTokens = tokenize(activeJd).slice(0, 18);
    const resumeLower = activeResume.toLowerCase();

    const matched = [];
    const missing = [];
    jdTokens.forEach(tok => {
        if (resumeLower.includes(tok.toLowerCase())) {
            matched.push(tok);
        } else {
            missing.push(tok);
        }
    });

    const rawScore = jdTokens.length > 0 ? Math.round((matched.length / jdTokens.length) * 100) : 50;
    const score = Math.max(18, Math.min(96, rawScore));
    const topMissing = missing.slice(0, 6);

    const k1 = topMissing[0] || 'CI/CD';
    const k2 = topMissing[1] || 'Docker';
    const k3 = topMissing[2] || 'monitoring';

    const demoData = {
        score,
        summary: `Local keyword scan matched ${matched.length} of ${jdTokens.length} extracted job description terms. Add a Gemini or Grok key in .env for AI rewrites.`,
        matched_keywords: matched.slice(0, 8),
        missing_keywords: topMissing,
        suggestions: [
            `Added ${k1} and ${k2} to backend deploy jobs, cutting release time from 30 minutes to 8 minutes.`,
            `Built ${k3} checks for core API endpoints to catch timeouts before customers hit errors.`,
            `Documented ${k1} setup and runbooks for the engineering team, speeding up new-hire onboarding.`
        ]
    };

    renderResults('Local Keyword Demo', demoData, activeResume, activeJd);
    window.showToast('Local demo scan complete');
}

function renderResults(source, data, resumeText, jdText, saveHistory = true) {
    const results = document.getElementById('results');
    const score = Math.max(0, Math.min(100, Number(data.score) || 0));

    const arc = document.getElementById('scoreArc');
    const circumference = 408.4;
    const targetOffset = circumference - (score / 100) * circumference;
    arc.style.strokeDasharray = circumference;
    arc.style.strokeDashoffset = circumference;
    results.classList.remove('hidden');
    void arc.getBoundingClientRect();
    requestAnimationFrame(() => {
        arc.style.strokeDashoffset = targetOffset;
    });

    window.animateNumber(document.getElementById('scoreValue'), score, '%', 850);
    document.getElementById('scoreVerdict').textContent =
        score >= 80 ? 'Strong keyword match. Only minor edits needed.'
            : score >= 55 ? 'Moderate match. Work missing terms into your bullets.'
                : 'Low keyword overlap. Update experience lines before applying.';

    document.getElementById('summaryText').textContent =
        data.summary || `Your resume scored ${score}% against the job description.`;

    const matchedEl = document.getElementById('matchedKeywords');
    matchedEl.innerHTML = '';
    const matchedList = Array.isArray(data.matched_keywords) ? data.matched_keywords : [];
    if (matchedList.length === 0) {
        matchedEl.innerHTML = '<span style="color:var(--text-muted); font-size:0.9rem;">No matched keywords listed.</span>';
    } else {
        matchedList.forEach(kw => {
            const span = document.createElement('span');
            span.className = 'kw-tag kw-matched';
            span.textContent = kw;
            matchedEl.appendChild(span);
        });
    }

    const missingEl = document.getElementById('missingKeywords');
    missingEl.innerHTML = '';
    const missingList = Array.isArray(data.missing_keywords) ? data.missing_keywords : [];
    if (missingList.length === 0) {
        missingEl.innerHTML = '<span style="color:var(--accent-emerald); font-size:0.9rem;">No missing keywords found.</span>';
    } else {
        missingList.forEach(kw => {
            const span = document.createElement('span');
            span.className = 'kw-tag kw-missing';
            span.textContent = kw;
            missingEl.appendChild(span);
        });
    }

    const suggEl = document.getElementById('suggestions');
    suggEl.innerHTML = '';
    const suggestions = Array.isArray(data.suggestions) ? data.suggestions : [];
    suggestions.forEach(text => {
        const card = document.createElement('div');
        card.className = 'suggestion-card';

        const p = document.createElement('p');
        p.textContent = text;
        p.style.fontSize = '0.93rem';
        p.style.color = '#e2e8f0';

        const copyBtn = document.createElement('button');
        copyBtn.className = 'btn btn-secondary btn-sm';
        copyBtn.type = 'button';
        copyBtn.textContent = 'Copy';
        copyBtn.style.flexShrink = '0';
        copyBtn.onclick = () => {
            navigator.clipboard.writeText(text);
            window.showToast('Copied to clipboard');
        };

        card.appendChild(p);
        card.appendChild(copyBtn);
        suggEl.appendChild(card);
    });

    lastReport = { source, data, resumeText, jdText, createdAt: new Date().toISOString() };
    if (saveHistory) {
        saveToHistory(lastReport);
    }

    results.classList.remove('hidden');
    results.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function copyAllSuggestions() {
    if (!lastReport?.data?.suggestions?.length) return;
    const text = lastReport.data.suggestions.map(s => `- ${s}`).join('\n');
    navigator.clipboard.writeText(text);
    window.showToast('All bullets copied');
}

function downloadReport() {
    if (!lastReport) return;
    const { data, createdAt } = lastReport;
    const md = `# ResumeMatch Report
Generated: ${new Date(createdAt).toLocaleString()}
Score: ${data.score}%

## Summary
${data.summary || 'N/A'}

## Matched Keywords
${(data.matched_keywords || []).map(k => `- ${k}`).join('\n') || '- None listed'}

## Missing Keywords
${(data.missing_keywords || []).map(k => `- ${k}`).join('\n') || '- None'}

## Suggested Bullet Rewrites
${(data.suggestions || []).map((s, i) => `${i + 1}. ${s}`).join('\n')}
`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resumematch-report-${data.score}pct.md`;
    a.click();
    URL.revokeObjectURL(url);
    window.showToast('Downloaded Markdown report');
}

function saveToHistory(entry) {
    try {
        const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
        const filtered = list.filter(item =>
            !(item.entry?.resumeText === entry.resumeText &&
              item.entry?.jdText === entry.jdText &&
              item.score === entry.data.score)
        );
        filtered.unshift({
            id: Date.now(),
            score: entry.data.score,
            source: entry.source,
            createdAt: entry.createdAt,
            preview: entry.jdText.split('\n')[0].slice(0, 56),
            entry
        });
        localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered.slice(0, 6)));
        renderHistory();
    } catch {
        // Ignore storage errors
    }
}

function renderHistory() {
    const container = document.getElementById('historyList');
    if (!container) return;
    let list = [];
    try {
        list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    } catch {
        list = [];
    }

    if (list.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted); font-size:0.9rem;">No scans yet. Run an analysis or local demo above.</p>';
        return;
    }

    container.innerHTML = '';
    list.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <strong style="color:var(--accent-cyan); font-size:1.05rem;">${item.score}% Match</strong>
                <span style="font-size:0.75rem; color:var(--text-muted);">${new Date(item.createdAt).toLocaleTimeString()}</span>
            </div>
            <div style="font-size:0.86rem; color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(item.preview || 'Job Description')}</div>
        `;
        div.addEventListener('click', () => {
            resumeEl.value = item.entry.resumeText;
            jdEl.value = item.entry.jdText;
            updateCounter(resumeEl, 'resumeCounter');
            updateCounter(jdEl, 'jdCounter');
            renderResults(item.entry.source, item.entry.data, item.entry.resumeText, item.entry.jdText, false);
            window.showToast('Restored scan from history');
        });
        container.appendChild(div);
    });
}

function clearHistory() {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
    window.showToast('History cleared');
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

renderHistory();
