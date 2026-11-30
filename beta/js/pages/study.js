// Study Page (Pomodoro + Sessions)
const StudyPage = {
    sessions: [],
    timer: null,
    isRunning: false,
    isPaused: false,
    timeLeft: 25 * 60,
    totalTime: 25 * 60,
    mode: 'work',
    pomodoroCount: 0,
    settings: { work: 25, break: 5, longBreak: 15 },
    activeTab: 'pomodoro',
    isConcentrating: false,
    ambientPresets: [
        { title: 'Viaje en la lluvia', url: 'https://www.youtube.com/watch?v=5cWfYJuRFl8' },
        { title: 'Musica relajante', url: 'https://www.youtube.com/watch?v=n61ULEU7CO0' }
    ],
    ambientVideos: [],

    render() {
        return `
        <div class="tabs" style="max-width: 520px; margin-bottom: 20px;">
            <button class="tab active" data-tab="pomodoro">Pomodoro</button>
            <button class="tab" data-tab="sessions">Sesiones</button>
            <button class="tab" data-tab="stats">Estadísticas</button>
        </div>

        <div id="study-content">
            <div style="text-align:center;max-width:500px;margin:0 auto;">
                <div class="skeleton" style="width:200px;height:48px;margin:0 auto 24px;border-radius:12px;"></div>
                <div class="skeleton" style="width:240px;height:80px;margin:0 auto 24px;border-radius:16px;"></div>
                <div style="display:flex;gap:12px;justify-content:center;">
                    <div class="skeleton" style="width:100px;height:100px;border-radius:50%;"></div>
                    <div class="skeleton" style="width:100px;height:100px;border-radius:50%;"></div>
                </div>
            </div>
        </div>

        <!-- Concentration Mode Overlay -->
        <div id="concentration-overlay" class="concentration-overlay hidden">
            <div class="concentration-time" id="concentration-time">25:00</div>
            <div class="concentration-mode-label" id="concentration-mode-label">Modo estudio</div>
            <div style="margin:16px 0;display:flex;gap:8px;align-items:center;justify-content:center;">
                <button id="concentration-play" style="background:none;border:none;cursor:pointer;font-size:16px;color:var(--text-secondary);">▶</button>
                <select id="concentration-ambient" style="padding:8px;border:1px solid var(--border);border-radius:8px;font-size:13px;background:var(--bg-input);color:var(--text);"></select>
            </div>
            <div id="concentration-player" style="margin-bottom:16px;"></div>
            <div class="concentration-actions">
                <button class="concentration-btn" id="concentration-toggle">⏸</button>
                <button class="concentration-btn concentration-btn-exit" id="concentration-exit">✕</button>
            </div>
            <div style="display:flex;justify-content:center;margin-top:16px;">
                <button id="concentration-finish" style="background:#ef4444;color:#fff;border:none;padding:10px 24px;border-radius:8px;font-weight:600;cursor:pointer;">Acabar sesión</button>
            </div>
        </div>`;
    },

    async init() {
        this.activeTab = 'pomodoro';
        try { this.ambientVideos = JSON.parse(localStorage.getItem('study_ambient_videos') || '[]'); } catch (e) { this.ambientVideos = []; }
        await this.loadSettings();
        window.addEventListener('beforeunload', () => {
            if (this.isRunning || this.timeLeft < this.totalTime) {
                this.saveSession();
            }
        });

        document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.activeTab = tab.dataset.tab;
                this.showTab(tab.dataset.tab);
            });
        });

        this.showTab('pomodoro');
    },

    showTab(tab) {
        const container = document.getElementById('study-content');
        if (tab === 'pomodoro') this.renderPomodoro(container);
        else if (tab === 'sessions') this.renderSessionsTab(container);
        else {
            DB.getSubjects().then(s => { this._subjects = s; this.renderStatsTab(container); }).catch(() => this.renderStatsTab(container));
        }
    },

    // ============ POMODORO ============
    renderPomodoro(container) {
        container.innerHTML = `
        <div style="text-align: center; max-width: 500px; margin: 0 auto;">
            <div class="tabs" style="max-width: 520px; margin: 0 auto 30px;">
                <button class="tab active" data-mode="work">Pomodoro</button>
                <button class="tab" data-mode="break">Descanso</button>
                <button class="tab" data-mode="longBreak">Descanso largo</button>
            </div>

            <div class="timer-display" id="timer-display">${this.formatTime(this.timeLeft)}</div>

            <div style="margin: 24px 0; display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
                <button class="btn btn-primary" id="timer-start" style="width: 100px; height: 100px; border-radius: 50%; font-size: 16px;">
                    ▶ Iniciar
                </button>
                <button class="btn btn-ghost" id="btn-concentration" style="width: 100px; height: 100px; border-radius: 50%; font-size: 28px; align-self: center;" title="Modo concentración">
                    ${Icons.monitor}
                </button>
            </div>

            <div style="display: flex; gap: 12px; justify-content: center; margin-bottom: 16px;">
                <button class="btn btn-ghost btn-sm" id="timer-reset">↺ Resetear</button>
                <button class="btn btn-ghost btn-sm" id="timer-skip">⏭ Saltar</button>
            </div>
            <div style="display: flex; justify-content: center; margin-bottom: 30px;">
                <button class="btn btn-primary btn-sm" id="timer-finish" style="background:#ef4444;color:#fff;border:none;padding:10px 24px;border-radius:8px;font-weight:600;cursor:pointer;">Acabar sesión</button>
            </div>

            <div class="grid-2" style="text-align: center; max-width: 520px; margin: 0 auto 30px;">
                <div class="card" style="text-align: center;">
                    <div style="font-size: 32px; font-weight: 800; color: var(--primary);" id="pomodoro-count">${this.pomodoroCount}</div>
                    <p style="font-size: 12px; color: var(--text-secondary);">Pomodoros hoy</p>
                </div>
                <div class="card" style="text-align: center;">
                    <div style="font-size: 32px; font-weight: 800; color: var(--primary);" id="total-focus-time">${(this.pomodoroCount * this.settings.work / 60).toFixed(1)}h</div>
                    <p style="font-size: 12px; color: var(--text-secondary);">Tiempo enfocado</p>
                </div>
            </div>

            <div class="card" style="text-align: left; max-width: 520px; margin: 0 auto 16px;">
                <div class="card-header"><span class="card-title">1. Asignatura</span></div>
                <select id="timer-subject" style="width: 100%; padding: 10px; border: 1px solid var(--border); border-radius: 8px; font-size: 14px; background: var(--bg-input); color: var(--text); font-family: var(--font-family);">
                    <option value="">Seleccionar asignatura</option>
                </select>
            </div>

            <div id="pomodoro-step2" class="card" style="text-align: left; max-width: 520px; margin: 0 auto; display:none;">
                <div class="card-header"><span class="card-title">2. Temas</span></div>
                <textarea id="timer-topics" rows="2" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--bg-input);color:var(--text);font-family:var(--font-family);" placeholder="¿Qué estás estudiando?"></textarea>
            </div>

            <div id="pomodoro-step3" style="display:none;">
            <div class="card" style="text-align: left; max-width: 520px; margin: 16px auto 0;">
                <div class="card-header"><span class="card-title">${Icons.clock} Configurar temporizador</span></div>
                <div class="grid-3">
                    <div class="form-group">
                        <label>Estudio (min)</label>
                        <input type="number" id="study-pomodoro-work" value="${this.settings.work}" min="5" max="120">
                    </div>
                    <div class="form-group">
                        <label>Descanso (min)</label>
                        <input type="number" id="study-pomodoro-break" value="${this.settings.break}" min="1" max="30">
                    </div>
                    <div class="form-group">
                        <label>Descanso largo (min)</label>
                        <input type="number" id="study-pomodoro-long" value="${this.settings.longBreak}" min="5" max="60">
                    </div>
                </div>
                <button class="btn btn-primary btn-sm" id="save-study-timer">Guardar</button>
            </div>

            <div class="card" style="text-align: left; max-width: 520px; margin: 16px auto 0;">
                <div class="card-header"><span class="card-title">Música ambiente</span></div>
                <div id="ambient-player" style="margin-bottom:12px;display:none;"></div>
                <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px;">
                    <button id="ambient-play" title="Reproducir" style="background:none;border:none;cursor:pointer;font-size:18px;color:var(--text-secondary);" onmouseover="this.style.color='var(--primary)'" onmouseout="this.style.color='var(--text-secondary)'">▶</button>
                    <select id="ambient-select" style="flex:1;padding:10px;border:1px solid var(--border);border-radius:8px;font-size:14px;background:var(--bg-input);color:var(--text);font-family:var(--font-family);"></select>
                    <button id="ambient-edit" title="Editar nombre" style="background:none;border:none;cursor:pointer;font-size:18px;color:var(--text-secondary);" onmouseover="this.style.color='var(--primary)'" onmouseout="this.style.color='var(--text-secondary)'">✎</button>
                    <button id="ambient-delete" title="Eliminar" style="background:none;border:none;cursor:pointer;font-size:18px;color:var(--text-secondary);" onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='var(--text-secondary)'">🗑</button>
                </div>
                <button class="btn btn-secondary btn-sm" id="ambient-add" style="margin-top:4px;">+ Añadir video</button>
            </div>
            </div>
        </div>`;

        document.getElementById('save-study-timer').addEventListener('click', () => this.savePomodoroSettings());

        // Mode tabs
        container.querySelectorAll('.tab[data-mode]').forEach(tab => {
            tab.addEventListener('click', () => {
                container.querySelectorAll('.tab[data-mode]').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.setMode(tab.dataset.mode);
            });
        });

        document.getElementById('timer-start').addEventListener('click', () => this.toggleTimer());
        document.getElementById('timer-reset').addEventListener('click', () => this.resetTimer());
        document.getElementById('timer-skip').addEventListener('click', () => this.skipToNext());
        document.getElementById('btn-concentration').addEventListener('click', () => this.enterConcentration());

        this.loadSubjectsSelect();
        this.renderAmbientSelect();

        // Step flow
        const subjectSel = document.getElementById('timer-subject');
        if (subjectSel) {
            subjectSel.addEventListener('change', () => {
                const step2 = document.getElementById('pomodoro-step2');
                if (step2) step2.style.display = subjectSel.value ? 'block' : 'none';
            });
        }
        const topics = document.getElementById('timer-topics');
        if (topics) {
            topics.addEventListener('input', () => {
                const step3 = document.getElementById('pomodoro-step3');
                if (step3) step3.style.display = topics.value.trim() ? 'block' : 'none';
            });
        }

        const addBtn = document.getElementById('ambient-add');
        if (addBtn) addBtn.addEventListener('click', () => this.addAmbientVideo());
        const sel = document.getElementById('ambient-select');
        if (sel) sel.addEventListener('change', () => {
            const v = this.getAmbientByIndex(parseInt(sel.value));
            if (v) this.playAmbient(v.url);
        });
        const playBtn = document.getElementById('ambient-play');
        if (playBtn) playBtn.addEventListener('click', () => {
            const player = document.getElementById('ambient-player');
            if (player && player.querySelector('iframe')) {
                player.style.display = 'none';
                player.innerHTML = '';
                playBtn.textContent = '▶';
            } else {
                const v = this.getAmbientByIndex(parseInt(sel.value));
                if (v) { this.playAmbient(v.url); playBtn.textContent = '⏸'; }
            }
        });
        const editBtn = document.getElementById('ambient-edit');
        if (editBtn) editBtn.addEventListener('click', () => this.editAmbientName());
        const delBtn = document.getElementById('ambient-delete');
        if (delBtn) delBtn.addEventListener('click', () => this.deleteAmbientVideo());

        const finishBtn = document.getElementById('timer-finish');
        if (finishBtn) finishBtn.addEventListener('click', async () => {
            if (this.isRunning) { this.toggleTimer(); }
            await this.saveSession();
            this.resetTimer();
            alert('Sesión guardada');
        });
        const cfinish = document.getElementById('concentration-finish');
        if (cfinish) cfinish.addEventListener('click', async () => {
            if (this.isRunning) { this.toggleTimer(); }
            await this.saveSession();
            this.exitConcentration();
            this.resetTimer();
            alert('Sesión guardada');
        });
    },

    getAllAmbient() {
        return [...this.ambientPresets, ...this.ambientVideos];
    },

    getAmbientByIndex(i) {
        const all = this.getAllAmbient();
        return all[i] || null;
    },

    renderAmbientSelect() {
        const sel = document.getElementById('ambient-select');
        if (!sel) return;
        const all = this.getAllAmbient();
        const prev = sel.value;
        sel.innerHTML = all.map((v, i) => `<option value="${i}">${v.title}</option>`).join('');
        if (prev && parseInt(prev) < all.length) sel.value = prev;
        if (sel.value === '' && all.length) sel.value = '0';
    },

    playAmbient(url) {
        const player = document.getElementById('ambient-player');
        if (!player) return;
        const cplayer = document.getElementById('concentration-player');
        if (cplayer) { cplayer.style.display = 'none'; cplayer.innerHTML = ''; }
        const randomStart = url.includes('n61ULEU7CO0');
        const embed = this.youtubeEmbed(url, randomStart);
        if (!embed) { player.style.display = 'none'; player.innerHTML = ''; return; }
        player.style.display = 'block';
        player.innerHTML = `<div style="font-size:13px;color:var(--text-secondary);margin-bottom:8px;">♪ Reproduciendo...</div><iframe width="1" height="1" src="${embed}" frameborder="0" allow="autoplay; encrypted-media" style="position:fixed;left:-9999px;top:-9999px;opacity:0;border:0;" allowfullscreen></iframe>`;
    },

    playConcentrationAmbient(url) {
        const player = document.getElementById('concentration-player');
        if (!player) return;
        const aplayer = document.getElementById('ambient-player');
        if (aplayer) { aplayer.style.display = 'none'; aplayer.innerHTML = ''; }
        const randomStart = url.includes('n61ULEU7CO0');
        const embed = this.youtubeEmbed(url, randomStart);
        if (!embed) { player.style.display = 'none'; player.innerHTML = ''; return; }
        player.style.display = 'block';
        player.innerHTML = `<div style="font-size:12px;color:var(--text-secondary);margin-bottom:4px;">♪ Reproduciendo...</div><iframe width="1" height="1" src="${embed}" frameborder="0" allow="autoplay; encrypted-media" style="position:fixed;left:-9999px;top:-9999px;opacity:0;border:0;" allowfullscreen></iframe>`;
    },

    youtubeEmbed(url, randomStart) {
        const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
        if (!m) return null;
        const id = m[1];
        let src = `https://www.youtube.com/embed/${id}?autoplay=1&loop=1&playlist=${id}`;
        if (randomStart) {
            const start = Math.floor(Math.random() * 300);
            src += `&start=${start}`;
        }
        return src;
    },

    addAmbientVideo() {
        const url = prompt('Pega el enlace de YouTube:');
        if (!url) return;
        const title = prompt('Nombre del video:') || 'Video personalizado';
        if (!this.youtubeEmbed(url)) { alert('Enlace de YouTube no válido'); return; }
        this.ambientVideos.push({ title, url });
        localStorage.setItem('study_ambient_videos', JSON.stringify(this.ambientVideos));
        this.renderAmbientSelect();
    },

    editAmbientName() {
        const sel = document.getElementById('ambient-select');
        if (!sel) return;
        const idx = parseInt(sel.value);
        const presetCount = this.ambientPresets.length;
        if (idx < presetCount) { alert('No se puede editar un tema predefinido'); return; }
        const customIdx = idx - presetCount;
        const v = this.ambientVideos[customIdx];
        if (!v) return;
        const newName = prompt('Nuevo nombre:', v.title);
        if (!newName) return;
        v.title = newName;
        localStorage.setItem('study_ambient_videos', JSON.stringify(this.ambientVideos));
        this.renderAmbientSelect();
        sel.value = idx;
    },

    deleteAmbientVideo() {
        const sel = document.getElementById('ambient-select');
        if (!sel) return;
        const idx = parseInt(sel.value);
        const presetCount = this.ambientPresets.length;
        if (idx < presetCount) { alert('No se puede eliminar un tema predefinido'); return; }
        const customIdx = idx - presetCount;
        const v = this.ambientVideos[customIdx];
        if (!v) return;
        this.showConfirmModal(`¿Estás seguro que quieres borrar el video "${v.title}"?`, () => {
            this.ambientVideos.splice(customIdx, 1);
            localStorage.setItem('study_ambient_videos', JSON.stringify(this.ambientVideos));
            this.renderAmbientSelect();
            const player = document.getElementById('ambient-player');
            if (player) player.innerHTML = '';
        });
    },

    showConfirmModal(message, onConfirm) {
        const existing = document.getElementById('ambient-confirm-modal');
        if (existing) existing.remove();
        const modal = document.createElement('div');
        modal.id = 'ambient-confirm-modal';
        modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:9999;';
        modal.innerHTML = `
            <div style="background:var(--bg-card);padding:24px;border-radius:12px;max-width:400px;width:90%;text-align:center;">
                <p style="margin-bottom:20px;font-size:15px;">${message}</p>
                <div style="display:flex;gap:12px;justify-content:center;">
                    <button id="ambient-cancel" class="btn btn-secondary btn-sm">Cancelar</button>
                    <button id="ambient-confirm" class="btn btn-sm" style="background:#ef4444;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;">Confirmar</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('ambient-cancel').addEventListener('click', () => modal.remove());
        document.getElementById('ambient-confirm').addEventListener('click', () => { modal.remove(); onConfirm(); });
    },

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    },

    async loadSettings() {
        try {
            const settings = await DB.getSettings();
            if (settings.pomodoroWork) this.settings.work = settings.pomodoroWork;
            if (settings.pomodoroBreak) this.settings.break = settings.pomodoroBreak;
            if (settings.pomodoroLongBreak) this.settings.longBreak = settings.pomodoroLongBreak;
            this.totalTime = this.settings.work * 60;
            this.timeLeft = this.totalTime;
        } catch (e) {}
    },

    setMode(mode) {
        this.mode = mode;
        if (mode === 'work') this.totalTime = this.settings.work * 60;
        else if (mode === 'break') this.totalTime = this.settings.break * 60;
        else this.totalTime = this.settings.longBreak * 60;
        this.timeLeft = this.totalTime;
        this.updateDisplay();
        this.updateConcentrationModeLabel();
    },

    toggleTimer() {
        if (this.isRunning && !this.isPaused) this.pauseTimer();
        else this.startTimer();
    },

    startTimer() {
        this.isRunning = true;
        this.isPaused = false;
        clearInterval(this.timer);
        const btn = document.getElementById('timer-start');
        if (btn) btn.textContent = '⏸ Pausar';
        const cBtn = document.getElementById('concentration-toggle');
        if (cBtn) cBtn.textContent = '⏸';

        this.timer = setInterval(() => {
            this.timeLeft--;
            this.updateDisplay();
            if (this.timeLeft <= 0) this.timerComplete();
        }, 1000);
    },

    pauseTimer() {
        this.isPaused = true;
        clearInterval(this.timer);
        const btn = document.getElementById('timer-start');
        if (btn) btn.textContent = '▶ Reanudar';
        const cBtn = document.getElementById('concentration-toggle');
        if (cBtn) cBtn.textContent = '▶';
    },

    resetTimer() {
        clearInterval(this.timer);
        this.isRunning = false;
        this.isPaused = false;
        this.timeLeft = this.totalTime;
        const btn = document.getElementById('timer-start');
        if (btn) btn.textContent = '▶ Iniciar';
        this.updateDisplay();
    },

    skipToNext() {
        clearInterval(this.timer);
        this.isRunning = false;
        this.isPaused = false;
        if (this.mode === 'work') {
            this.pomodoroCount++;
            this.setMode(this.pomodoroCount % 4 === 0 ? 'longBreak' : 'break');
        } else {
            this.setMode('work');
        }
        const btn = document.getElementById('timer-start');
        if (btn) btn.textContent = '▶ Iniciar';
        this.updateStats();
    },

    timerComplete() {
        clearInterval(this.timer);
        this.isRunning = false;
        this.isPaused = false;

        if (this.mode === 'work') {
            this.pomodoroCount++;
            this.saveSession();
            this.setMode(this.pomodoroCount % 4 === 0 ? 'longBreak' : 'break');
            Utils.showToast('Pomodoro completado. ¡Descansa!', 'success');
        } else {
            this.setMode('work');
            Utils.showToast('Descanso terminado. ¡A estudiar!', 'info');
        }
        const btn = document.getElementById('timer-start');
        if (btn) btn.textContent = '▶ Iniciar';
        this.updateStats();
    },

    updateDisplay() {
        const display = this.formatTime(this.timeLeft);
        const el = document.getElementById('timer-display');
        if (el) el.textContent = display;
        const cEl = document.getElementById('concentration-time');
        if (cEl) cEl.textContent = display;
        document.title = this.isRunning ? `${display} - UniBoard` : 'UniBoard';
    },

    destroy() {
        clearInterval(this.timer);
        this.isRunning = false;
        this.isPaused = false;
    },

    updateStats() {
        const el1 = document.getElementById('pomodoro-count');
        const el2 = document.getElementById('total-focus-time');
        if (el1) el1.textContent = this.pomodoroCount;
        if (el2) el2.textContent = (this.pomodoroCount * this.settings.work / 60).toFixed(1) + 'h';
    },

    async savePomodoroSettings() {
        this.settings.work = parseInt(document.getElementById('study-pomodoro-work').value) || 25;
        this.settings.break = parseInt(document.getElementById('study-pomodoro-break').value) || 5;
        this.settings.longBreak = parseInt(document.getElementById('study-pomodoro-long').value) || 15;
        this.totalTime = this.settings.work * 60;
        this.timeLeft = this.totalTime;
        this.updateDisplay();
        try {
            await DB.updateSettings({
                pomodoroWork: this.settings.work,
                pomodoroBreak: this.settings.break,
                pomodoroLongBreak: this.settings.longBreak
            });
            Utils.showToast('Temporizador actualizado', 'success');
        } catch (e) { Utils.showToast('Error al guardar', 'error'); }
    },

    async saveSession() {
        try {
            const subjectSelect = document.getElementById('timer-subject');
            const subject = subjectSelect?.value || '';
            const subjectId = subjectSelect?.selectedOptions[0]?.dataset.id || '';
            const topics = document.getElementById('timer-topics')?.value || '';
            await DB.addStudySession({
                subject, subjectId, topics,
                duration: this.settings.work,
                date: new Date().toISOString().split('T')[0],
                type: 'pomodoro'
            });
            if (subjectId) {
                await DB.addStudyMinutesToSubject(subjectId, this.settings.work);
            }
            DB.updateStreak().catch(() => {});
            try { this.sessions = await DB.getStudySessions(); } catch (e) {}
            if (this.activeTab === 'stats') {
                const container = document.getElementById('study-content');
                if (container) this.renderStatsTab(container);
            }
            this.updateStats();
        } catch (e) {}
    },

    // ============ CONCENTRATION MODE ============
    enterConcentration() {
        this.isConcentrating = true;
        const aplayer = document.getElementById('ambient-player');
        if (aplayer) { aplayer.style.display = 'none'; aplayer.innerHTML = ''; }
        const playBtn = document.getElementById('ambient-play');
        if (playBtn) playBtn.textContent = '▶';
        const overlay = document.getElementById('concentration-overlay');
        overlay.classList.remove('hidden');
        this.updateConcentrationModeLabel();

        document.getElementById('concentration-toggle').onclick = () => this.toggleTimer();
        document.getElementById('concentration-exit').onclick = () => this.exitConcentration();

        const csel = document.getElementById('concentration-ambient');
        if (csel) {
            const all = this.getAllAmbient();
            csel.innerHTML = all.map((v, i) => `<option value="${i}">${v.title}</option>`).join('');
            csel.onchange = () => {
                const v = this.getAmbientByIndex(parseInt(csel.value));
                if (v) this.playConcentrationAmbient(v.url);
            };
        }
        const cplay = document.getElementById('concentration-play');
        if (cplay) cplay.onclick = () => {
            const cplayer = document.getElementById('concentration-player');
            if (cplayer && cplayer.querySelector('iframe')) {
                cplayer.style.display = 'none';
                cplayer.innerHTML = '';
                cplay.textContent = '▶';
            } else {
                const v = this.getAmbientByIndex(parseInt(csel.value));
                if (v) { this.playConcentrationAmbient(v.url); cplay.textContent = '⏸'; }
            }
        };

        try { document.documentElement.requestFullscreen(); } catch (e) {}
    },

    exitConcentration() {
        this.isConcentrating = false;
        const cplayer = document.getElementById('concentration-player');
        if (cplayer) { cplayer.style.display = 'none'; cplayer.innerHTML = ''; }
        const cplay = document.getElementById('concentration-play');
        if (cplay) cplay.textContent = '▶';
        document.getElementById('concentration-overlay').classList.add('hidden');
        try { document.exitFullscreen(); } catch (e) {}
    },

    updateConcentrationModeLabel() {
        const label = document.getElementById('concentration-mode-label');
        if (!label) return;
        const subject = document.getElementById('timer-subject')?.value;
        let text;
        if (this.mode === 'work') text = 'Modo estudio';
        else if (this.mode === 'break') text = 'Descanso';
        else text = 'Descanso largo';
        if (subject && this.mode === 'work') text += ` — ${subject}`;
        label.textContent = text;
    },

    // ============ SESSIONS ============
    async renderSessionsTab(container) {
        try {
            this.sessions = await DB.getStudySessions();
        } catch (e) { this.sessions = []; }

        const now = new Date();
        const weekStart = Utils.getStartOfWeek(now);
        const weekSessions = this.sessions.filter(s => new Date(s.date) >= weekStart);
        const totalMinutes = weekSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
        const daysWithSessions = new Set(weekSessions.map(s => new Date(s.date).toDateString())).size;

        let streak = 0;
        const today = new Date(); today.setHours(0, 0, 0, 0);
        for (let i = 0; i < 365; i++) {
            const checkDate = Utils.addDays(today, -i);
            if (this.sessions.some(s => Utils.isSameDay(new Date(s.date), checkDate))) streak++;
            else if (i > 0) break;
        }

        container.innerHTML = `
        <div style="display: flex; justify-content: flex-end; margin-bottom: 16px;">
            <button class="btn btn-primary btn-sm" id="add-study-btn">+ Nueva sesión</button>
        </div>
        <div class="grid-4" style="margin-bottom: 20px;">
            <div class="stat-card"><div class="stat-icon purple">${Icons.bookOpen}</div><div class="stat-info"><h4>${(totalMinutes / 60).toFixed(1)}h</h4><p>Total semana</p></div></div>
            <div class="stat-card"><div class="stat-icon green">${Icons.check}</div><div class="stat-info"><h4>${weekSessions.length}</h4><p>Sesiones</p></div></div>
            <div class="stat-card"><div class="stat-icon orange">${Icons.fire}</div><div class="stat-info"><h4>${streak}</h4><p>Racha</p></div></div>
            <div class="stat-card"><div class="stat-icon blue">${Icons.target}</div><div class="stat-info"><h4>${daysWithSessions > 0 ? (totalMinutes / 60 / daysWithSessions).toFixed(1) + 'h' : '0h'}</h4><p>Promedio</p></div></div>
        </div>
        <div id="sessions-list"></div>`;

        document.getElementById('add-study-btn').addEventListener('click', () => this.showAddSessionModal());
        this.renderSessionsList();
    },

    renderSessionsList() {
        const list = document.getElementById('sessions-list');
        if (!list) return;
        const recent = this.sessions.slice(0, 20);
        if (recent.length === 0) {
            list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">' + Icons.bookOpen + '</div><h3>Sin sesiones</h3><p>Registra tu primera sesión de estudio</p></div>';
            return;
        }
        list.innerHTML = Utils.sanitize(recent.map(s => `
            <div class="study-session">
                <div class="study-session-time">${s.duration || 0}min</div>
                <div class="study-session-info" style="flex: 1;">
                    <h4>${s.subject || 'Estudio general'}</h4>
                    <p>${s.topics || 'Sin temas'} · ${Utils.formatDate(s.date)}</p>
                </div>
                <button class="btn-icon" style="font-size: 14px;" onclick="StudyPage.deleteSession('${s.id}')">${Icons.trash}</button>
            </div>
        `).join(''));
    },

    showAddSessionModal() {
        const html = `
            <div class="form-group"><label>Asignatura</label><select id="study-subject"><option value="">General</option></select></div>
            <div class="grid-2">
                <div class="form-group"><label>Duración (min)</label><input type="number" id="study-duration" value="25" min="5" max="480"></div>
                <div class="form-group"><label>Fecha</label><input type="date" id="study-date" value="${new Date().toISOString().split('T')[0]}"></div>
            </div>
            <div class="form-group"><label>Temas</label><textarea id="study-topics" rows="2" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--bg-input);color:var(--text);font-family:var(--font-family);" placeholder="Capítulo 3: Derivadas..."></textarea></div>
            <div class="form-group"><label>Notas</label><textarea id="study-notes" rows="2" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--bg-input);color:var(--text);font-family:var(--font-family);" placeholder="Cómo me sentí..."></textarea></div>`;

        Utils.showModal('Nueva Sesión', html, async () => {
            const subjectSelect = document.getElementById('study-subject');
            const data = {
                subject: subjectSelect?.value || '',
                subjectId: subjectSelect?.selectedOptions[0]?.dataset.id || '',
                duration: parseInt(document.getElementById('study-duration').value) || 25,
                date: document.getElementById('study-date').value,
                topics: document.getElementById('study-topics').value,
                notes: document.getElementById('study-notes').value
            };
            try {
                await DB.addStudySession(data);
                if (data.subjectId) {
                    await DB.addStudyMinutesToSubject(data.subjectId, data.duration);
                }
                DB.updateStreak().catch(() => {});
                Utils.showToast('Sesión registrada', 'success');
                this.renderSessionsTab(document.getElementById('study-content'));
            } catch (e) { Utils.showToast('Error al guardar', 'error'); }
        });
        this.loadSubjectsSelect();
    },

    async deleteSession(id) {
        if (!confirm('¿Eliminar esta sesión?')) return;
        try {
            if (DB.isDemo()) {
                const items = JSON.parse(localStorage.getItem('uniguide_studySessions') || '[]').filter(i => i.id !== id);
                localStorage.setItem('uniguide_studySessions', JSON.stringify(items));
            } else {
                await db.collection('users').doc(Auth.currentUser.uid).collection('studySessions').doc(id).delete();
            }
            Utils.showToast('Sesión eliminada', 'success');
            this.renderSessionsTab(document.getElementById('study-content'));
        } catch (e) { Utils.showToast('Error al eliminar', 'error'); }
    },

    // ============ STATS ============
    renderStatsTab(container) {
        if (!this.statsPeriod) this.statsPeriod = 'week';
        if (this.statsSubject === undefined) this.statsSubject = null;
        const now = new Date();
        const period = this.statsPeriod;
        let filtered = this.sessions.slice();
        if (period === 'week') {
            const weekAgo = Utils.addDays(now, -7);
            filtered = filtered.filter(s => new Date(s.date) >= weekAgo);
        } else if (period === 'month') {
            const monthAgo = Utils.addDays(now, -30);
            filtered = filtered.filter(s => new Date(s.date) >= monthAgo);
        }

        const subjectColor = (name) => {
            const s = (this._subjects || []).find(x => x.name === name);
            return (s && s.color) || 'var(--primary)';
        };

        const groupBy = (key) => {
            const map = {};
            filtered.forEach(s => {
                const k = s[key] || 'Sin asignar';
                map[k] = (map[k] || 0) + (s.duration || 0);
            });
            return map;
        };

        const total = filtered.reduce((sum, s) => sum + (s.duration || 0), 0) || 1;

        // Drill-down: temas de una asignatura
        if (this.statsSubject) {
            const subj = this.statsSubject;
            const topicMap = {};
            filtered.filter(s => (s.subject || 'Sin asignar') === subj).forEach(s => {
                const t = s.topics || 'Sin tema';
                topicMap[t] = (topicMap[t] || 0) + (s.duration || 0);
            });
            const entries = Object.entries(topicMap).sort((a,b) => b[1]-a[1]);
            const color = subjectColor(subj);
            container.innerHTML = `
            <div class="card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
                    <h4 style="font-size:14px;">${subj} — Temas</h4>
                    <button class="btn btn-ghost btn-sm" id="stats-back">← Volver</button>
                </div>
                <div style="display:flex;gap:8px;margin-bottom:16px;">
                    <button class="btn btn-sm ${period==='week'?'btn-primary':'btn-ghost'}" data-period="week">Semana</button>
                    <button class="btn btn-sm ${period==='month'?'btn-primary':'btn-ghost'}" data-period="month">Mes</button>
                    <button class="btn btn-sm ${period==='total'?'btn-primary':'btn-ghost'}" data-period="total">Total</button>
                </div>
                ${entries.length ? entries.map(([name, mins]) => `
                    <div style="margin-bottom:12px;">
                        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
                            <span>${name}</span>
                            <span>${mins} min (${Math.round(mins/total*100)}%)</span>
                        </div>
                        <div style="height:10px;background:var(--bg-input);border-radius:5px;overflow:hidden;">
                            <div style="height:100%;width:${Math.round(mins/total*100)}%;background:${color};border-radius:5px;"></div>
                        </div>
                    </div>
                `).join('') : '<p style="color:var(--text-secondary);font-size:13px;">Sin datos</p>'}
            </div>`;
            container.querySelector('#stats-back')?.addEventListener('click', () => { this.statsSubject = null; this.renderStatsTab(container); });
            container.querySelectorAll('[data-period]').forEach(b => b.addEventListener('click', () => { this.statsPeriod = b.dataset.period; this.renderStatsTab(container); }));
            return;
        }

        // Asignaturas
        const subjectMap = groupBy('subject');
        const entries = Object.entries(subjectMap).sort((a,b) => b[1]-a[1]);
        container.innerHTML = `
        <div class="card">
            <h4 style="font-size: 14px; margin-bottom: 16px;">Estadísticas por asignatura</h4>
            <div style="display:flex;gap:8px;margin-bottom:16px;">
                <button class="btn btn-sm ${period==='week'?'btn-primary':'btn-ghost'}" data-period="week">Semana</button>
                <button class="btn btn-sm ${period==='month'?'btn-primary':'btn-ghost'}" data-period="month">Mes</button>
                <button class="btn btn-sm ${period==='total'?'btn-primary':'btn-ghost'}" data-period="total">Total</button>
            </div>
            ${entries.length ? entries.map(([name, mins]) => `
                <div class="stat-subject" data-subject="${name}" style="margin-bottom:12px;cursor:pointer;">
                    <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
                        <span style="display:flex;align-items:center;gap:8px;"><span style="width:12px;height:12px;border-radius:3px;background:${subjectColor(name)};display:inline-block;"></span>${name}</span>
                        <span>${mins} min (${Math.round(mins/total*100)}%)</span>
                    </div>
                    <div style="height:10px;background:var(--bg-input);border-radius:5px;overflow:hidden;">
                        <div style="height:100%;width:${Math.round(mins/total*100)}%;background:${subjectColor(name)};border-radius:5px;"></div>
                    </div>
                </div>
            `).join('') : '<p style="color:var(--text-secondary);font-size:13px;">Sin datos</p>'}
            <p style="font-size:12px;color:var(--text-secondary);margin-top:12px;">Total: ${total === 1 ? 0 : total} min · Haz clic en una asignatura para ver temas</p>
        </div>`;
        container.querySelectorAll('[data-period]').forEach(b => b.addEventListener('click', () => { this.statsPeriod = b.dataset.period; this.renderStatsTab(container); }));
        container.querySelectorAll('.stat-subject').forEach(el => el.addEventListener('click', () => { this.statsSubject = el.dataset.subject; this.renderStatsTab(container); }));
    },

    async loadSubjectsSelect() {
        try {
            const subjects = await DB.getSubjects();
            const selects = [document.getElementById('timer-subject'), document.getElementById('study-subject')];
            selects.forEach(sel => {
                if (!sel) return;
                const val = sel.value;
                sel.innerHTML = '<option value="">Seleccionar asignatura</option>' +
                    subjects.map(s => `<option value="${s.name}" data-id="${s.id}" ${s.name === val ? 'selected' : ''}>${s.name}</option>`).join('');
            });
        } catch (e) {}
    }
};
