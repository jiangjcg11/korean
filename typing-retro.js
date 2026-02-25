const DEFAULT_TEXT = `모든 인간은 태어날 때부터 자유로우며 그 존엄과 권리에 있어 동등하다.
所有人生来自由，在尊严和权利上一律平等。
인간은 천부적으로 이성과 양심을 부여받았으며 서로 형제애의 정신으로 행동하여야 한다.
他们赋有理性和良心，并应以兄弟关系的精神相对待。`;

const STORAGE_KEY = 'tm_retro_v7_struct';

// --- NEW: 超大字体UI终极修复补丁 ---
const uiFixStyles = document.createElement('style');
uiFixStyles.innerHTML = `
    /* 1. 顶部原文和底部翻译同步样式，并跟随字体微微缩放，但不越界 */
    #game-original, #game-translation { 
        font-family: var(--korean-font);
        font-size: calc(1.1rem + 0.2rem * var(--font-scale)) !important; 
        color: #facc15 !important; /* 统一醒目的复古黄 */
        font-weight: bold;
        text-shadow: 0 0 8px rgba(250, 204, 21, 0.3);
        word-break: keep-all;      /* 防止韩文半个词被切断 */
    }
    
    /* 2. 给打字区上下留足巨大空间(Padding)，配合居中滚动，确保大字体不贴边 */
    #words-container {
        row-gap: calc(0.8rem + 0.4rem * var(--font-scale)) !important;
        column-gap: calc(0.5rem + 0.2rem * var(--font-scale)) !important;
        padding-top: 15vh !important; 
        padding-bottom: 25vh !important; 
    }
    
    /* 3. 终极奥义：解决大字体下输入法焦点导致的“屏幕乱跳”与“看不见原文” */
    #hidden-input {
        position: fixed !important;
        top: -1000px !important;
        left: -1000px !important;
    }
`;
document.head.appendChild(uiFixStyles);

// --- 韩文拼写实时检测引擎 (Hangul Jamo Decomposition) ---
const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅗㅏ','ㅗㅐ','ㅗㅣ','ㅛ','ㅜ','ㅜㅓ','ㅜㅔ','ㅜㅣ','ㅠ','ㅡ','ㅡㅣ','ㅣ'];
const JONG = ['','ㄱ','ㄲ','ㄱㅅ','ㄴ','ㄴㅈ','ㄴㅎ','ㄷ','ㄹ','ㄹㄱ','ㄹㅁ','ㄹㅂ','ㄹㅅ','ㄹㅌ','ㄹㅍ','ㄹㅎ','ㅁ','ㅂ','ㅂㅅ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const STANDALONE_JAMO = {
    'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ', 'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ',
    'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ'
};

function getJamo(str) {
    let result = '';
    for (let i = 0; i < str.length; i++) {
        const char = str[i];
        const code = char.charCodeAt(0);
        if (code >= 0xAC00 && code <= 0xD7A3) { 
            const index = code - 0xAC00;
            const cho = Math.floor(index / 588);
            const jung = Math.floor((index % 588) / 28);
            const jong = index % 28;
            result += CHO[cho] + JUNG[jung] + JONG[jong];
        } else if (STANDALONE_JAMO[char]) { 
            result += STANDALONE_JAMO[char];
        } else {
            result += char; 
        }
    }
    return result;
}

// --- Sound Effect Engine ---
const audioFx = {
    ctx: null,
    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
        }
    },
    playClick() {
        this.init();
        if(this.ctx.state === 'suspended') this.ctx.resume();
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.05);
        
        const vol = app.data.settings.volume !== undefined ? app.data.settings.volume : 0.5;
        gain.gain.setValueAtTime(0.05 * vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 0.05);
    },
    playError() {
        if (!app.data.settings.errorSound) return;
        this.init();
        if(this.ctx.state === 'suspended') this.ctx.resume();
        
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc1.type = 'square';
        osc2.type = 'sawtooth';
        
        osc1.frequency.setValueAtTime(160, this.ctx.currentTime);
        osc2.frequency.setValueAtTime(168, this.ctx.currentTime);
        
        const vol = app.data.settings.volume !== undefined ? app.data.settings.volume : 0.5;
        gain.gain.setValueAtTime(0.3 * vol, this.ctx.currentTime); 
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);
        
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc1.start();
        osc2.start();
        osc1.stop(this.ctx.currentTime + 0.15);
        osc2.stop(this.ctx.currentTime + 0.15);
    },
    playFinish() {
        this.init();
        const vol = app.data.settings.volume !== undefined ? app.data.settings.volume : 0.5;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(800, this.ctx.currentTime + 0.1);
        
        gain.gain.setValueAtTime(0.1 * vol, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.3);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 0.3);
    }
};

// --- Improved TTS System ---
const tts = {
    voices: [],
    init: function() {
        const loadVoices = () => {
            this.voices = window.speechSynthesis.getVoices().filter(v => v.lang.includes('ko') || v.lang.includes('KR'));
            if (typeof app !== 'undefined' && app.populateVoiceList) {
                app.populateVoiceList(this.voices);
            }
        };
        
        if (window.speechSynthesis.onvoiceschanged !== undefined) {
            window.speechSynthesis.onvoiceschanged = loadVoices;
        }
        loadVoices();
        setTimeout(loadVoices, 1000);
    },
    
    speak: function(text) {
        if (!app.data.settings.tts || !text) return;
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        
        if (app.data.settings.selectedVoice) {
            const selected = this.voices.find(v => v.name === app.data.settings.selectedVoice);
            if (selected) u.voice = selected;
        }
        
        if (!u.voice) {
            const best = this.voices.find(v => v.name.includes('Google') || v.name.includes('Microsoft')) || this.voices[0];
            if (best) u.voice = best;
        }

        u.lang = 'ko-KR';
        u.rate = 1.0; 
        
        const vol = app.data.settings.volume !== undefined ? app.data.settings.volume : 0.5;
        u.volume = vol; 
        
        window.speechSynthesis.speak(u);
    }
};

// --- Custom Prompt System ---
const customPrompt = {
    el: document.getElementById('custom-prompt-modal'),
    title: document.getElementById('prompt-title'),
    input: document.getElementById('prompt-input'),
    confirmBtn: document.getElementById('prompt-confirm-btn'),
    callback: null,

    open(titleText, cb, defaultValue = '') {
        this.title.innerText = titleText;
        this.input.value = defaultValue;
        this.callback = cb;
        this.el.classList.remove('hidden');
        this.el.classList.add('flex');
        setTimeout(() => this.input.focus(), 50);

        this.confirmBtn.onclick = () => this.confirm();
        this.input.onkeydown = (e) => {
            if (e.key === 'Enter') this.confirm();
            if (e.key === 'Escape') this.close();
        };
    },

    confirm() {
        const val = this.input.value.trim();
        if (val && this.callback) {
            this.callback(val);
            this.close();
        }
    },

    close() {
        this.el.classList.add('hidden');
        this.el.classList.remove('flex');
        this.input.onkeydown = null;
        this.callback = null;
    }
};

const app = {
    data: {
        folders: [
            { 
                id: 'f1', 
                name: '示例文件夹 (Example)', 
                articles: [{ id: 'a1', title: '世界人权宣言 (双语)', content: DEFAULT_TEXT, completedCount: 0, progressIndex: 0, starredStrings: [] }] 
            }
        ],
        settings: { tts: true, errorSound: true, volume: 0.5, selectedVoice: "", fontScale: 1, fontFamily: "'Noto Sans KR', sans-serif" }
    },
    state: {
        activeFolderId: null,
        activeArticleId: null,
        viewStack: ['menu'],
        kbIndex: 0,
        viewIndices: {}
    },

    init() {
        const s = localStorage.getItem(STORAGE_KEY);
        if (s) this.data = JSON.parse(s);
        
        if (this.data.settings.errorSound === undefined) this.data.settings.errorSound = true;
        if (this.data.settings.volume === undefined) this.data.settings.volume = 0.5;
        if (this.data.settings.selectedVoice === undefined) this.data.settings.selectedVoice = "";
        if (this.data.settings.fontScale === undefined) this.data.settings.fontScale = 1;
        if (this.data.settings.fontFamily === undefined) this.data.settings.fontFamily = "'Noto Sans KR', sans-serif";
        
        this.navTo('menu'); 
        
        document.getElementById('tts-toggle').checked = this.data.settings.tts;
        const errToggle = document.getElementById('error-sound-toggle');
        if (errToggle) errToggle.checked = this.data.settings.errorSound;
        document.getElementById('volume-slider').value = this.data.settings.volume;
        document.getElementById('vol-display').innerText = Math.round(this.data.settings.volume * 100) + "%";
        
        document.documentElement.style.setProperty('--font-scale', this.data.settings.fontScale || 1);
        document.documentElement.style.setProperty('--korean-font', this.data.settings.fontFamily);
        const fontSelect = document.getElementById('font-select');
        if (fontSelect) fontSelect.value = this.data.settings.fontFamily;
        
        tts.init();
    },

    save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    },

    navTo(viewId, isBack = false) {
        const currentViewEl = document.querySelector('.view.active');
        if (currentViewEl) {
            const currentViewId = currentViewEl.id.replace('view-', '');
            if (currentViewId === 'articles' && this.state.activeFolderId) {
                this.state.viewIndices['articles_' + this.state.activeFolderId] = this.state.kbIndex;
            } else {
                this.state.viewIndices[currentViewId] = this.state.kbIndex;
            }
        }

        if (viewId === 'menu') this.state.viewStack = ['menu'];
        else if (!isBack && this.state.viewStack[this.state.viewStack.length-1] !== viewId) {
            this.state.viewStack.push(viewId);
        }

        document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
        document.getElementById(`view-${viewId}`).classList.add('active');

        if (viewId === 'articles' && this.state.activeFolderId) {
            this.state.kbIndex = this.state.viewIndices['articles_' + this.state.activeFolderId] || 0;
        } else if (isBack) {
            this.state.kbIndex = this.state.viewIndices[viewId] || 0;
        } else {
            this.state.kbIndex = 0;
        }

        if (viewId === 'menu') this.renderMainMenu(); 
        if (viewId === 'articles') this.renderArticles();
        if (viewId === 'folders') this.renderFolders();
        if (viewId === 'settings') this.renderSettings();
        if (viewId !== 'game') game.stop();
    },

    goBack() {
        const stack = this.state.viewStack;
        if (stack.length > 1) {
            stack.pop(); 
            const prev = stack[stack.length - 1];
            this.navTo(prev, true);
        }
    },

    renderMainMenu() {
        const list = document.getElementById('main-folder-list');
        list.innerHTML = '';

        if (this.data.folders.length === 0) {
            const emptyMsg = document.createElement('div');
            emptyMsg.className = "text-center text-gray-500 mt-4 mb-2";
            emptyMsg.innerText = "暂无文件夹";
            list.appendChild(emptyMsg);
        }

        this.data.folders.forEach((f, index) => {
            const div = document.createElement('div');
            const isSelected = index === this.state.kbIndex;
            div.className = `retro-list-item flex justify-between group items-center ${isSelected ? 'selected' : ''}`;
            div.id = `folder-item-${index}`;
            
            const articleCount = f.articles ? f.articles.length : 0;
            div.innerHTML = `
                <span class="truncate flex-1 text-left cursor-pointer">${f.name}</span> 
                <span class="text-xs text-gray-500 flex gap-1 items-center whitespace-nowrap">
                    <span class="mr-2">[${articleCount} 篇]</span>
                    <div class="flex gap-1">
                        <button title="上移" onclick="app.moveFolder(${index}, -1, event)" class="icon-btn hover:text-white"><i class="ph ph-caret-up"></i></button>
                        <button title="下移" onclick="app.moveFolder(${index}, 1, event)" class="icon-btn hover:text-white"><i class="ph ph-caret-down"></i></button>
                        <button title="重命名" onclick="app.renameFolder('${f.id}', event)" class="icon-btn hover:text-yellow-300"><i class="ph ph-pencil-simple"></i></button>
                        <button title="删除" onclick="app.deleteFolder('${f.id}', event)" class="icon-btn hover:text-red-500"><i class="ph ph-trash"></i></button>
                    </div>
                </span>
            `;
            div.firstElementChild.onclick = () => {
                this.state.kbIndex = index;
                this.state.activeFolderId = f.id;
                this.navTo('articles');
            };
            list.appendChild(div);
        });

        const newFolderIdx = this.data.folders.length;
        const btnNew = document.createElement('div');
        btnNew.id = `folder-item-${newFolderIdx}`;
        btnNew.className = `retro-list-item text-center text-yellow-300 ${this.state.kbIndex === newFolderIdx ? 'selected' : ''}`;
        btnNew.innerText = '[+ 新建文件夹]';
        btnNew.onclick = () => { this.state.kbIndex = newFolderIdx; customPrompt.open('新建文件夹名称:', (val) => app.createFolder(val)); };
        list.appendChild(btnNew);

        const settingsIdx = this.data.folders.length + 1;
        const btnSet = document.createElement('div');
        btnSet.id = `folder-item-${settingsIdx}`;
        btnSet.className = `retro-list-item text-center text-gray-400 ${this.state.kbIndex === settingsIdx ? 'selected' : ''}`;
        btnSet.innerText = '[ 设置 (SETTINGS) ]';
        btnSet.onclick = () => { this.state.kbIndex = settingsIdx; app.navTo('settings'); };
        list.appendChild(btnSet);
        
        const activeEl = document.getElementById(`folder-item-${this.state.kbIndex}`);
        if(activeEl) activeEl.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    },

    renderFolders() {
        const list = document.getElementById('folder-list-container');
        if (!list) return;
        list.innerHTML = '';
        
        this.data.folders.forEach((f, index) => {
            const div = document.createElement('div');
            const isSelected = index === this.state.kbIndex;
            div.className = `retro-list-item ${isSelected ? 'selected' : ''}`;
            div.id = `sub-folder-item-${index}`;
            div.innerText = f.name;
            div.onclick = () => {
                this.state.kbIndex = index;
                this.state.activeFolderId = f.id;
                this.navTo('articles');
            };
            list.appendChild(div);
        });

        const newIdx = this.data.folders.length;
        const btnNew = document.createElement('div');
        btnNew.id = `sub-folder-item-${newIdx}`;
        btnNew.className = `retro-list-item text-center text-yellow-300 ${this.state.kbIndex === newIdx ? 'selected' : ''}`;
        btnNew.innerText = '[+ 新建文件夹]';
        btnNew.onclick = () => { this.state.kbIndex = newIdx; customPrompt.open('新建文件夹名称:', (val) => app.createFolder(val)); };
        list.appendChild(btnNew);

        const activeEl = document.getElementById(`sub-folder-item-${this.state.kbIndex}`);
        if(activeEl) activeEl.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    },

    renderArticles() {
        const folder = this.data.folders.find(f => f.id === this.state.activeFolderId);
        if (!folder) return this.navTo('menu');
        document.getElementById('article-view-title').innerText = folder.name.toUpperCase();
        const list = document.getElementById('article-list-container');
        list.innerHTML = '';
        
        if (folder.articles.length === 0) {
            const emptyMsg = document.createElement('div');
            emptyMsg.className = "text-center text-gray-500 mt-4 mb-2";
            emptyMsg.innerText = "暂无文章";
            list.appendChild(emptyMsg);
        }

        folder.articles.forEach((a, index) => {
            const div = document.createElement('div');
            const isSelected = index === this.state.kbIndex;
            div.className = `retro-list-item flex justify-between items-center group ${isSelected ? 'selected' : ''}`;
            div.id = `article-item-${index}`;

            const count = a.completedCount || 0;
            const length = a.content.length;
            const progressIdx = a.progressIndex || 0;
            const estimatedSentences = a.content.split('\n').filter(x => x.trim()).length / 2;
            const percent = (estimatedSentences > 0 && progressIdx > 0) 
                ? Math.min(100, Math.round((progressIdx / estimatedSentences) * 100)) 
                : 0;
            const starCount = a.starredStrings ? a.starredStrings.length : 0;

            div.innerHTML = `
                <span class="truncate flex-1 text-left cursor-pointer">${a.title}</span> 
                <div class="text-xs text-gray-500 flex flex-col md:flex-row gap-1 md:gap-2 text-right items-center">
                    <span class="mr-1 text-yellow-400" title="标星数量">[★:${starCount}]</span>
                    <span class="mr-1 text-[#e2b714]">${percent > 0 && percent < 100 ? `[${percent}%]` : ''}</span>
                    <span class="mr-1">[${length}字]</span>
                    <span class="mr-1">[完成:${count}]</span>
                    <div class="flex gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                        <button title="仅练星标句" onclick="game.startById('${a.id}', 'starred', event)" class="icon-btn hover:text-yellow-400"><i class="ph ph-star"></i></button>
                        <button title="上移" onclick="app.moveArticle('${folder.id}', ${index}, -1, event)" class="icon-btn hover:text-white"><i class="ph ph-caret-up"></i></button>
                        <button title="下移" onclick="app.moveArticle('${folder.id}', ${index}, 1, event)" class="icon-btn hover:text-white"><i class="ph ph-caret-down"></i></button>
                        <button title="编辑" onclick="editor.open('${a.id}', event)" class="icon-btn hover:text-yellow-300"><i class="ph ph-pencil-simple"></i></button>
                    </div>
                </div>`;
            
            div.onclick = (e) => {
                const rect = div.getBoundingClientRect();
                const x = e.clientX - rect.left;
                if (x > rect.width * 0.7) { 
                    editor.open(a.id);
                } else {
                    this.state.kbIndex = index;
                    game.start(a, 'all'); 
                }
            };
            list.appendChild(div);
        });

        const newIdx = folder.articles.length;
        const btnNew = document.createElement('div');
        btnNew.id = `article-item-${newIdx}`;
        btnNew.className = `retro-list-item text-center text-yellow-300 ${this.state.kbIndex === newIdx ? 'selected' : ''}`;
        btnNew.innerText = '[+ 新建文章]';
        btnNew.onclick = () => { this.state.kbIndex = newIdx; editor.open(null); };
        list.appendChild(btnNew);
        
        const activeEl = document.getElementById(`article-item-${this.state.kbIndex}`);
        if(activeEl) activeEl.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    },

    renderSettings() {},
    
    populateVoiceList(voices) {
        const select = document.getElementById('voice-select');
        if(!select) return;
        select.innerHTML = '';
        const defaultOpt = document.createElement('option');
        defaultOpt.value = "";
        defaultOpt.textContent = "系统默认 (Default)";
        select.appendChild(defaultOpt);

        if (voices.length === 0) {
            const opt = document.createElement('option');
            opt.textContent = "未找到韩语语音包 (No KR Voices)";
            opt.disabled = true;
            select.appendChild(opt);
            return;
        }
        voices.forEach(v => {
            const option = document.createElement('option');
            option.textContent = `${v.name} (${v.lang})`;
            option.value = v.name;
            select.appendChild(option);
        });
        if(this.data.settings.selectedVoice) {
            select.value = this.data.settings.selectedVoice;
        }
    },

    setVolume(val) {
        const num = parseFloat(val);
        this.data.settings.volume = num;
        document.getElementById('vol-display').innerText = Math.round(num * 100) + "%";
        this.save();
        audioFx.playClick();
    },
    
    setVoice(val) {
        this.data.settings.selectedVoice = val;
        this.save();
        
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance("안녕하세요, 한국어 음성 테스트입니다.");
        const selected = tts.voices.find(v => v.name === val);
        if (selected) u.voice = selected;
        u.lang = 'ko-KR';
        u.volume = this.data.settings.volume !== undefined ? this.data.settings.volume : 0.5;
        window.speechSynthesis.speak(u);
    },

    setFontFamily(val) {
        this.data.settings.fontFamily = val;
        document.documentElement.style.setProperty('--korean-font', val);
        this.save();
    },

    setFontSize(action) {
        let current = this.data.settings.fontScale || 1;
        
        if (action === 'small') {
            current -= 0.1;
        } else if (action === 'large') {
            current += 0.1; 
        } else {
            current = 1;    
        }

        if (current < 0.5) current = 0.5;
        if (current > 6.0) current = 6.0; 

        current = Math.round(current * 10) / 10;

        this.data.settings.fontScale = current;
        document.documentElement.style.setProperty('--font-scale', current);
        this.save();
        game.autoScroll();
    },

    createFolder(name) {
        if (name && name.trim()) {
            const newId = Date.now().toString();
            this.data.folders.push({ id: newId, name: name.trim(), articles: [] });
            this.save();
            this.renderMainMenu();
            this.renderFolders();
        }
    },

    renameFolder(id, e) {
        if(e) e.stopPropagation();
        const folder = this.data.folders.find(f => f.id === id);
        if(!folder) return;
        
        customPrompt.open('重命名文件夹:', (val) => {
            if(val && val.trim() !== "") {
                folder.name = val.trim();
                this.save();
                this.renderMainMenu();
            }
        }, folder.name);
    },

    moveFolder(index, direction, e) {
        if(e) e.stopPropagation();
        if (direction === -1 && index > 0) {
            [this.data.folders[index], this.data.folders[index - 1]] = [this.data.folders[index - 1], this.data.folders[index]];
            this.save();
            this.renderMainMenu();
        } else if (direction === 1 && index < this.data.folders.length - 1) {
            [this.data.folders[index], this.data.folders[index + 1]] = [this.data.folders[index + 1], this.data.folders[index]];
            this.save();
            this.renderMainMenu();
        }
    },

    deleteFolder(folderId, e) {
        if(e) e.stopPropagation();
        const folder = this.data.folders.find(f => f.id === folderId);
        
        customPrompt.open(`输入 "delete" 以确认删除 "${folder.name}":`, (val) => {
            if(val && val.toLowerCase() === 'delete') {
                this.data.folders = this.data.folders.filter(f => f.id !== folderId);
                this.save();
                this.renderMainMenu();
                this.renderFolders();
            } else {
                alert("输入错误，取消删除。");
            }
        });
    },

    moveArticle(folderId, index, direction, e) {
        if(e) e.stopPropagation();
        const folder = this.data.folders.find(f => f.id === folderId);
        if (!folder) return;

        if (direction === -1 && index > 0) {
            [folder.articles[index], folder.articles[index - 1]] = [folder.articles[index - 1], folder.articles[index]];
            this.save();
            this.renderArticles();
        } else if (direction === 1 && index < folder.articles.length - 1) {
            [folder.articles[index], folder.articles[index + 1]] = [folder.articles[index + 1], folder.articles[index]];
            this.save();
            this.renderArticles();
        }
    },

    toggleSetting(key, val) {
        this.data.settings[key] = val;
        this.save();
    },
    
    incrementArticleCount(articleId) {
        for (const f of this.data.folders) {
            const a = f.articles.find(art => art.id === articleId);
            if (a) {
                a.completedCount = (a.completedCount || 0) + 1;
                a.progressIndex = 0;
                this.save();
                break;
            }
        }
    },

    exportData() {
        const dataStr = JSON.stringify(this.data, null, 2);
        const blob = new Blob([dataStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `typing_master_backup_${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    importData(input) {
        const file = input.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const importedData = JSON.parse(e.target.result);
                if (importedData.folders && Array.isArray(importedData.folders)) {
                    if (confirm("导入将覆盖当前所有数据，确定继续吗？")) {
                        this.data = importedData;
                        this.save();
                        this.init(); 
                        alert("导入成功！");
                    }
                } else {
                    alert("无效的数据文件格式。");
                }
            } catch (err) {
                alert("文件解析错误：" + err.message);
            }
            input.value = '';
        };
        reader.readAsText(file);
    }
};

const game = {
    sentences: [],
    currentSentenceIdx: 0,
    words: [], 
    userInputs: [],   
    wordErrors: [],   
    currentWordIdx: 0,
    activeArticleId: null, 
    currentMode: 'all', 
    lastErrorVal: null, 
    
    startTime: null,
    timer: null,
    correctChars: 0,
    totalChars: 0,
    prevWpm: 0,

    input: document.getElementById('hidden-input'),
    container: document.getElementById('words-container'),
    
    isComposing: false,

    startById(articleId, mode, e) {
        if(e) e.stopPropagation();
        const folder = app.data.folders.find(f => f.id === app.state.activeFolderId);
        if (!folder) return;
        const article = folder.articles.find(a => a.id === articleId);
        if(article) this.start(article, mode);
    },

    start(article, mode = 'all') {
        this.activeArticleId = article.id;
        this.currentMode = mode;
        this.lastErrorVal = null;
        
        const lines = article.content.split('\n').map(l => l.trim()).filter(l => l);
        let allSentences = [];
        for(let i=0; i<lines.length; i++) {
            const text = lines[i];
            let trans = "";
            if (i+1 < lines.length) {
                trans = lines[i+1];
                i++;
            }
            allSentences.push({ text, trans });
        }

        if (mode === 'starred') {
            const starred = article.starredStrings || [];
            this.sentences = allSentences.filter(s => starred.includes(s.text));
            if (this.sentences.length === 0) {
                alert("这篇文章还没有标星的句子！\n请先在普通练习中点击右上角的 ★ 标星。");
                return; 
            }
        } else {
            this.sentences = allSentences;
        }

        app.navTo('game');
        document.getElementById('game-title-display').innerText = article.title + (mode === 'starred' ? ' (★ 星标复习)' : '');

        let startIdx = 0;
        if (mode === 'all') {
            startIdx = article.progressIndex || 0;
            if (startIdx >= this.sentences.length) startIdx = 0; 
        }
        
        this.currentSentenceIdx = startIdx;
        this.correctChars = 0;
        this.totalChars = 0;
        this.startTime = null;
        
        this.loadSentence(startIdx);
        this.focus();
        
        this.input.oninput = (e) => this.handleInput(e);
        this.input.onkeydown = (e) => this.handleKey(e);
        this.input.addEventListener('compositionstart', () => { this.isComposing = true; });
        this.input.addEventListener('compositionend', (e) => { 
            this.isComposing = false; 
            this.handleInput(e);
        });
    },

    exit() {
        this.stop();
        app.goBack();
    },

    stop() {
        clearInterval(this.timer);
        this.input.oninput = null;
        this.input.onkeydown = null;
    },

    focus() {
        this.input.focus();
    },

    // 智能滚动：始终让当前块处于视口中央，配合巨大的 padding-top/bottom
    autoScroll() {
        const activeBlock = this.container.querySelector('.word-block.active');
        if (activeBlock) {
            activeBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    },

    loadSentence(idx) {
        if (this.currentMode === 'all' && this.activeArticleId && app.state.activeFolderId) {
            const folder = app.data.folders.find(f => f.id === app.state.activeFolderId);
            if (folder) {
                const a = folder.articles.find(art => art.id === this.activeArticleId);
                if (a) {
                    if (idx < this.sentences.length) {
                        a.progressIndex = idx;
                        app.save();
                    }
                }
            }
        }

        if (idx >= this.sentences.length) {
            this.container.innerHTML = '<div class="text-green-500 text-xl w-full text-center py-10">练习完成<br>COMPLETE</div>';
            document.getElementById('game-translation').innerText = "";
            this.prevWpm = parseInt(document.getElementById('stat-curr').innerText);
            document.getElementById('stat-prev').innerText = this.prevWpm;
            
            audioFx.playFinish();
            
            if (this.currentMode === 'all' && this.activeArticleId) {
                app.incrementArticleCount(this.activeArticleId);
            }
            
            this.stop();
            return;
        }

        this.currentSentenceIdx = idx;
        const sent = this.sentences[idx];
        document.getElementById('game-original').innerText = sent.text;
        document.getElementById('game-translation').innerText = sent.trans;
        
        const progressText = document.getElementById('game-progress-text');
        const progressContainer = document.getElementById('game-progress-segments');
        const total = this.sentences.length;
        const current = idx + 1;
        const remaining = total - current;
        
        progressText.innerText = `${current} / ${total} (剩余 ${remaining} 句)`;
        
        if (progressContainer) {
            progressContainer.innerHTML = ''; 
            for (let i = 0; i < total; i++) {
                const segment = document.createElement('div');
                segment.className = 'flex-1 h-full cursor-pointer transition-colors duration-200 hover:bg-yellow-400';
                if (i < idx) {
                    segment.classList.add('bg-white'); 
                } else if (i === idx) {
                    segment.classList.add('bg-yellow-500'); 
                } else {
                    segment.classList.add('bg-[#333]'); 
                }
                segment.onclick = () => {
                    this.lastErrorVal = null;
                    this.loadSentence(i);
                    this.focus();
                };
                progressContainer.appendChild(segment);
            }
        }

        this.words = sent.text.split(/\s+/).filter(w => w.trim().length > 0);
        this.userInputs = new Array(this.words.length).fill('');
        this.wordErrors = new Array(this.words.length).fill(false);
        this.currentWordIdx = 0;
        this.input.value = '';
        this.lastErrorVal = null;
        
        this.renderWords();
        this.updateStarUI();

        setTimeout(() => {
            const typingArea = document.querySelector('.typing-area');
            if(typingArea) typingArea.scrollTo({top: 0, behavior: 'smooth'});
        }, 50);

        if (this.words.length > 0) {
            this.speak(this.words[0]);
        }
    },

    renderWords() {
        this.container.innerHTML = '';
        
        this.words.forEach((w, i) => {
            const block = document.createElement('div');
            block.className = `word-block ${i === this.currentWordIdx ? 'active' : ''}`;
            
            const original = document.createElement('div');
            original.className = 'word-original';
            
            const typedStr = (i === this.currentWordIdx) ? this.input.value : (this.userInputs[i] || '');
            const isCurrent = (i === this.currentWordIdx);

            let origHtml = '';
            for (let j = 0; j < w.length; j++) {
                const t = w[j];
                const u = typedStr[j];
                let hasErr = false;

                if (isCurrent) {
                    if (u !== undefined && j < typedStr.length - 1 && u !== t) {
                        hasErr = true;
                    }
                } else if (i < this.currentWordIdx) {
                    if (u === undefined || u !== t) {
                        hasErr = true;
                    }
                }

                origHtml += `<span class="orig-char ${hasErr ? 'has-error' : ''}">${t}</span>`;
            }
            original.innerHTML = origHtml;
            
            const inputDiv = document.createElement('div');
            inputDiv.className = 'word-input';
            
            let inputHtml = '';
            const len = Math.max(w.length, typedStr.length);
            
            if (isCurrent && typedStr.length === 0) {
                inputHtml += '<span class="typing-char current-cursor-target" style="display:inline-block; width:0;">&nbsp;</span>';
            }

            for(let k=0; k<len; k++) {
                const t = w[k] || '';
                const u = typedStr[k];
                if (u === undefined) continue;
                
                const displayU = u === ' ' ? '&emsp;' : u;
                
                const isLastChar = isCurrent && (k === typedStr.length - 1);
                const cursorClass = isLastChar ? 'current-cursor-target' : '';

                if (u === t) {
                    inputHtml += `<span class="correct ${cursorClass}">${displayU}</span>`;
                } else {
                    if (isLastChar) {
                         inputHtml += `<span class="typing-char ${cursorClass}">${displayU}</span>`;
                    } else {
                         inputHtml += `<span class="incorrect">${displayU}</span>`;
                    }
                }
            }
            
            inputDiv.innerHTML = inputHtml;

            block.appendChild(original);
            block.appendChild(inputDiv);
            this.container.appendChild(block);
        });
    },

    handleInput(e) {
        const val = this.input.value;
        if (!this.startTime && val) {
            this.startTime = Date.now();
            this.timer = setInterval(() => this.updateStats(), 500);
        }

        const target = this.words[this.currentWordIdx];
        if (!target) return;

        if (val.endsWith(' ') && !this.isComposing) {
            if (val.length <= target.length) {
                this.userInputs[this.currentWordIdx] = val;
                this.renderWords();
                return; 
            } else {
                const clean = val.slice(0, -1);
                this.userInputs[this.currentWordIdx] = clean;
                
                const targetChars = Array.from(target);
                const typedChars = Array.from(clean);
                let wordHasErr = false;
                let correctCount = 0;
                const len = Math.max(targetChars.length, typedChars.length);
                for (let i = 0; i < len; i++) {
                    const t = targetChars[i] || '';
                    const u = typedChars[i] || '';
                    if (!u) {
                        wordHasErr = true;
                    } else if (u === t) {
                        correctCount++;
                    } else {
                        wordHasErr = true;
                    }
                }

                if (wordHasErr) {
                    audioFx.playError();
                }

                this.totalChars += targetChars.length;
                this.correctChars += correctCount;
                
                this.input.value = '';
                this.currentWordIdx++;
                this.lastErrorVal = null;
                
                this.renderWords(); 
                this.autoScroll(); 
                
                if (this.currentWordIdx >= this.words.length) {
                    setTimeout(() => this.loadSentence(this.currentSentenceIdx + 1), 100);
                } else {
                    this.speak(this.words[this.currentWordIdx]);
                }
                return;
            }
        }

        const cleanValForJamo = val.replace(/\s+$/, '');
        if (cleanValForJamo.length > 0) {
            const jamoTarget = getJamo(target);
            const jamoInput = getJamo(cleanValForJamo);
            
            if (!jamoTarget.startsWith(jamoInput)) {
                if (this.lastErrorVal !== cleanValForJamo) {
                    audioFx.playError();
                    this.lastErrorVal = cleanValForJamo; 
                }
            } else {
                this.lastErrorVal = null; 
            }
        } else {
            this.lastErrorVal = null;
        }

        this.userInputs[this.currentWordIdx] = val;
        this.renderWords();
    },

    handleKey(e) {
        if (e.key === 'Backspace' && this.input.value === '' && this.currentWordIdx > 0) {
            e.preventDefault();
            this.currentWordIdx--;
            this.input.value = this.userInputs[this.currentWordIdx] || '';
            this.userInputs[this.currentWordIdx] = '';
            this.lastErrorVal = null; 
            this.renderWords();
            this.autoScroll(); 
            this.speak(this.words[this.currentWordIdx]);
        }
    },

    updateStats() {
        if (!this.startTime) return;
        const min = (Date.now() - this.startTime) / 60000;
        const wpm = Math.round((this.correctChars / 5) / (min || 0.0001));
        const acc = this.totalChars === 0 ? 100 : Math.round((this.correctChars / this.totalChars) * 100);
        document.getElementById('stat-curr').innerText = wpm;
        document.getElementById('stat-acc').innerText = acc + "%";
    },

    speak(text) {
        if (app.data.settings.tts) {
            tts.speak(text);
        }
    },

    readCurrentSentence() {
        if (this.sentences[this.currentSentenceIdx]) {
            const text = this.sentences[this.currentSentenceIdx].text;
            tts.speak(text); 
            this.focus();
        }
    },

    toggleStar() {
        if (!this.activeArticleId || !app.state.activeFolderId) return;
        const folder = app.data.folders.find(f => f.id === app.state.activeFolderId);
        const article = folder ? folder.articles.find(a => a.id === this.activeArticleId) : null;
        if (!article) return;

        if (!article.starredStrings) article.starredStrings = [];
        
        const currentText = this.sentences[this.currentSentenceIdx].text;
        const idx = article.starredStrings.indexOf(currentText);
        
        if (idx > -1) {
            article.starredStrings.splice(idx, 1); 
        } else {
            article.starredStrings.push(currentText); 
        }
        
        app.save();
        this.updateStarUI(); 
        app.renderArticles(); 
    },

    updateStarUI() {
        const icon = document.getElementById('icon-star-sentence');
        const btn = document.getElementById('btn-star-sentence');
        if (!icon || !btn) return;
        
        const folder = app.data.folders.find(f => f.id === app.state.activeFolderId);
        const article = folder ? folder.articles.find(a => a.id === this.activeArticleId) : null;
        if (!article) return;

        const currentText = this.sentences[this.currentSentenceIdx]?.text;
        const isStarred = article.starredStrings && article.starredStrings.includes(currentText);

        if (isStarred) {
            icon.className = "ph-fill ph-star text-yellow-500"; 
            btn.style.borderColor = "#eab308"; 
            btn.style.color = "#eab308";
        } else {
            icon.className = "ph ph-star text-black"; 
            btn.style.borderColor = "black";
            btn.style.color = "black";
        }
    }
};

const editor = {
    id: null,
    open(articleId, e) {
        if(e) e.stopPropagation();
        const modal = document.getElementById('editor-modal');
        const titleEl = document.getElementById('edit-title');
        const textarea = document.getElementById('bulk-textarea');
        this.id = articleId;

        let contentToLoad = "";
        if (articleId) {
            let found = null;
            app.data.folders.forEach(f => {
                const a = f.articles.find(art => art.id === articleId);
                if(a) found = a;
            });
            if(found) {
                titleEl.value = found.title;
                contentToLoad = found.content;
            }
        } else {
            titleEl.value = '';
            contentToLoad = '';
        }
        
        textarea.value = contentToLoad;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    },
    
    readKorean() {
        const text = document.getElementById('bulk-textarea').value;
        if(!text) return;
        
        const lines = text.split('\n').map(l => l.trim());
        let koreanText = "";
        for(let i=0; i<lines.length; i++) {
            if (i % 2 === 0 && lines[i]) {
                koreanText += lines[i] + ". ";
            }
        }
        
        if (koreanText) {
            tts.speak(koreanText);
        }
    },

    close() {
        window.speechSynthesis.cancel(); 
        document.getElementById('editor-modal').classList.add('hidden');
        document.getElementById('editor-modal').classList.remove('flex');
    },
    save() {
        const title = document.getElementById('edit-title').value;
        const content = document.getElementById('bulk-textarea').value;
        
        if (!title || !content.trim()) {
            alert("请填写标题和内容");
            return;
        }

        if (this.id) {
            app.data.folders.forEach(f => {
                const a = f.articles.find(art => art.id === this.id);
                if(a) { a.title = title; a.content = content.trim(); }
            });
        } else {
            let folder = app.data.folders.find(f => f.id === app.state.activeFolderId) || app.data.folders[0];
            if (!folder) {
                return alert("请先选择一个文件夹");
            }
            folder.articles.push({ id: Date.now().toString(), title, content: content.trim() });
        }
        app.save();
        app.renderFolders(); 
        app.renderMainMenu(); 
        if(app.state.activeFolderId) app.renderArticles();
        this.close();
    },
    delete() {
        if(!this.id || !confirm("确定删除吗?")) return;
        app.data.folders.forEach(f => {
            f.articles = f.articles.filter(a => a.id !== this.id);
        });
        app.save();
        app.renderMainMenu(); 
        if(app.state.activeFolderId) app.renderArticles();
        this.close();
    }
};

// KEYBOARD NAVIGATION LOGIC
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (!document.getElementById('editor-modal').classList.contains('hidden')) {
            editor.close();
            return;
        } else if (!document.getElementById('custom-prompt-modal').classList.contains('hidden')) {
            customPrompt.close();
            return;
        } else if (app.state.viewStack.length > 1) {
            game.stop();
            app.goBack();
            return;
        }
    }
    
    if (!document.getElementById('editor-modal').classList.contains('hidden') || 
        !document.getElementById('custom-prompt-modal').classList.contains('hidden')) {
        return;
    }

    const currentView = app.state.viewStack[app.state.viewStack.length - 1];
    
    if (['menu', 'folders', 'articles'].includes(currentView)) {
        let maxIndex = 0;
        let listLength = 0;
        
        if (currentView === 'menu') {
            listLength = app.data.folders.length;
            maxIndex = listLength + 1; 
        } else if (currentView === 'folders') {
            listLength = app.data.folders.length;
            maxIndex = listLength; 
        } else if (currentView === 'articles') {
            const folder = app.data.folders.find(f => f.id === app.state.activeFolderId);
            listLength = folder ? folder.articles.length : 0;
            maxIndex = listLength; 
        }

        if (e.key === 'ArrowUp') {
            e.preventDefault(); 
            app.state.kbIndex = Math.max(0, app.state.kbIndex - 1);
            if(currentView === 'menu') app.renderMainMenu();
            else if(currentView === 'folders') app.renderFolders();
            else app.renderArticles();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault(); 
            app.state.kbIndex = Math.min(maxIndex, app.state.kbIndex + 1);
            if(currentView === 'menu') app.renderMainMenu();
            else if(currentView === 'folders') app.renderFolders();
            else app.renderArticles();
        } else if (e.key === 'Enter') {
            if (currentView === 'menu') {
                if (app.state.kbIndex < listLength) {
                    app.state.activeFolderId = app.data.folders[app.state.kbIndex].id;
                    app.navTo('articles');
                } else if (app.state.kbIndex === listLength) {
                    customPrompt.open('新建文件夹名称:', (val) => app.createFolder(val));
                } else if (app.state.kbIndex === listLength + 1) {
                    app.navTo('settings');
                }
            } else if (currentView === 'folders') {
                if (app.state.kbIndex < listLength) {
                    app.state.activeFolderId = app.data.folders[app.state.kbIndex].id;
                    app.navTo('articles');
                } else if (app.state.kbIndex === listLength) {
                    customPrompt.open('新建文件夹名称:', (val) => app.createFolder(val));
                }
            } else if (currentView === 'articles') {
                const folder = app.data.folders.find(f => f.id === app.state.activeFolderId);
                if (app.state.kbIndex < listLength) {
                    game.start(folder.articles[app.state.kbIndex], 'all');
                } else if (app.state.kbIndex === listLength) {
                    editor.open(null);
                }
            }
        }
    }
});

app.init();