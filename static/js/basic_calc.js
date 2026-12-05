/* =========================================================
   OmniMath Studio — Basic Calculator, Clean Lattice & OmniBot
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const spacetimeCanvas = document.getElementById("spacetime-canvas");
    const chassisEl = document.getElementById("calc-chassis");
    const screenEl = document.getElementById("calc-screen");
    const exprEl = document.getElementById("calc-display-expr");
    const mainEl = document.getElementById("calc-display-main");
    const previewEl = document.getElementById("calc-display-preview");
    const memBadge = document.getElementById("mem-badge");
    const copyBtn = document.getElementById("copy-btn");
    const copyLabel = document.getElementById("copy-label");
    const pasteBtn = document.getElementById("paste-btn");
    const pasteLabel = document.getElementById("paste-label");
    const soundBtn = document.getElementById("sound-toggle-btn");
    const soundIcon = document.getElementById("sound-icon");
    const soundLabel = document.getElementById("sound-label");
    const replayBotBtn = document.getElementById("replay-bot-btn");

    const keypadEl = document.getElementById("calc-keypad");
    const memBarEl = document.getElementById("calc-mem-bar");
    const tapeListEl = document.getElementById("tape-list");
    const tapeEmptyEl = document.getElementById("tape-empty");
    const tapeCountEl = document.getElementById("tape-count");
    const tapeClearBtn = document.getElementById("tape-clear-btn");

    const portalEl = document.getElementById("omni-portal");
    const botEl = document.getElementById("omnibot-actor");
    const botSpeechEl = document.getElementById("omnibot-speech");
    const botEyesEl = document.getElementById("omni-eyes-normal");
    const pupilLeftEl = document.getElementById("omni-pupil-left");
    const pupilRightEl = document.getElementById("omni-pupil-right");
    const chatBtn = document.getElementById("chat-toggle-btn");
    const chatPanel = document.getElementById("chatbot-panel");
    const chatCloseBtn = document.getElementById("chat-close-btn");
    const floatingBg = document.getElementById("floating-math-bg");

    // Assign stagger index for key cascade entrance animation
    document.querySelectorAll(".k-btn").forEach((btn, idx) => {
        btn.style.setProperty("--idx", idx);
    });

    // -------------------------------------------------------
    // Calculator State
    // -------------------------------------------------------
    let expr = "";
    let lastAnswer = 0;
    let memoryValue = 0;
    let hasMemory = false;
    let justEvaluated = false;
    let isError = false;
    let soundEnabled = true;
    let speechTimer = null;
    let introTimers = [];
    let audioCtx = null;

    const HISTORY_KEY = "omnimath_basic_tape_v1";
    let history = loadHistory();

    // -------------------------------------------------------
    // 1. Clean Spacetime Gravity Lattice (Zero Dots or Sparks)
    // -------------------------------------------------------
    const gravityState = {
        mouseX: window.innerWidth * 0.5,
        mouseY: window.innerHeight * 0.4,
        smoothX: window.innerWidth * 0.5,
        smoothY: window.innerHeight * 0.4,
        active: 0,
        targetActive: 0,
        ripples: []
    };

    function emitSpacetimeWave(x, y) {
        gravityState.ripples.push({
            x,
            y,
            radius: 16,
            strength: 8
        });
    }

    function initSpacetimeCanvas() {
        if (!spacetimeCanvas) return;
        const ctx = spacetimeCanvas.getContext("2d");
        let width = 0;
        let height = 0;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            spacetimeCanvas.width = Math.floor(width * dpr);
            spacetimeCanvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        resize();
        window.addEventListener("resize", resize);

        const spacing = 48;

        function deformPoint(gx, gy, calcCenter) {
            let dxTotal = 0;
            let dyTotal = 0;

            if (calcCenter) {
                const cdx = calcCenter.x - gx;
                const cdy = calcCenter.y - gy;
                const cDistSq = cdx * cdx + cdy * cdy;
                const cSigma = 185;
                if (cDistSq > 1 && cDistSq < 180000) {
                    const cDist = Math.sqrt(cDistSq);
                    const cGaussian = Math.exp(-cDistSq / (2 * cSigma * cSigma));
                    const pull = cGaussian * 6.5;
                    dxTotal += (cdx / cDist) * pull;
                    dyTotal += (cdy / cDist) * pull;
                }
            }

            if (gravityState.active > 0.01) {
                const mdx = gravityState.smoothX - gx;
                const mdy = gravityState.smoothY - gy;
                const mDistSq = mdx * mdx + mdy * mdy;
                const mSigma = 115;
                if (mDistSq > 1 && mDistSq < 140000) {
                    const mDist = Math.sqrt(mDistSq);
                    const mGaussian = Math.exp(-mDistSq / (2 * mSigma * mSigma));
                    const pull = mGaussian * 9.5 * gravityState.active;
                    dxTotal += (mdx / mDist) * pull;
                    dyTotal += (mdy / mDist) * pull;
                }
            }

            for (let i = 0; i < gravityState.ripples.length; i++) {
                const r = gravityState.ripples[i];
                const rdx = gx - r.x;
                const rdy = gy - r.y;
                const rDist = Math.hypot(rdx, rdy);
                const band = Math.abs(rDist - r.radius);
                if (rDist > 1 && band < 72) {
                    const wave = Math.cos((band / 72) * (Math.PI * 0.5)) * r.strength;
                    dxTotal += (rdx / rDist) * wave;
                    dyTotal += (rdy / rDist) * wave;
                }
            }

            return { x: gx + dxTotal, y: gy + dyTotal };
        }

        function renderLoop() {
            gravityState.active += (gravityState.targetActive - gravityState.active) * 0.1;
            gravityState.smoothX += (gravityState.mouseX - gravityState.smoothX) * 0.16;
            gravityState.smoothY += (gravityState.mouseY - gravityState.smoothY) * 0.16;

            for (let i = gravityState.ripples.length - 1; i >= 0; i--) {
                const r = gravityState.ripples[i];
                r.radius += 8.5;
                r.strength *= 0.94;
                if (r.strength < 0.2) {
                    gravityState.ripples.splice(i, 1);
                }
            }

            ctx.clearRect(0, 0, width, height);

            let calcCenter = null;
            if (chassisEl) {
                const rect = chassisEl.getBoundingClientRect();
                calcCenter = {
                    x: rect.left + rect.width * 0.5,
                    y: rect.top + rect.height * 0.5
                };
            }

            const cols = Math.ceil(width / spacing) + 2;
            const rows = Math.ceil(height / spacing) + 2;
            const grid = new Array(rows);

            for (let r = 0; r < rows; r++) {
                grid[r] = new Array(cols);
                const gy = (r - 1) * spacing;
                for (let c = 0; c < cols; c++) {
                    const gx = (c - 1) * spacing;
                    grid[r][c] = deformPoint(gx, gy, calcCenter);
                }
            }

            const latticeGrad = ctx.createLinearGradient(0, 0, width * 0.35, height * 0.78);
            latticeGrad.addColorStop(0, "rgba(255, 255, 255, 0.15)");
            latticeGrad.addColorStop(0.45, "rgba(196, 181, 253, 0.16)");
            latticeGrad.addColorStop(1, "rgba(109, 40, 217, 0.1)");

            ctx.lineWidth = 1;
            ctx.strokeStyle = latticeGrad;

            ctx.beginPath();
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const pt = grid[r][c];
                    if (c === 0) ctx.moveTo(pt.x, pt.y);
                    else ctx.lineTo(pt.x, pt.y);
                }
            }
            for (let c = 0; c < cols; c++) {
                for (let r = 0; r < rows; r++) {
                    const pt = grid[r][c];
                    if (r === 0) ctx.moveTo(pt.x, pt.y);
                    else ctx.lineTo(pt.x, pt.y);
                }
            }
            ctx.stroke();

            requestAnimationFrame(renderLoop);
        }

        requestAnimationFrame(renderLoop);
    }

    initSpacetimeCanvas();

    // -------------------------------------------------------
    // 2. Audible Tactile Mechanical Key Sound (Web Audio API)
    // -------------------------------------------------------
    function ensureAudioContext() {
        if (!audioCtx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            audioCtx = new AudioCtx();
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume();
        }
        return audioCtx;
    }

    function playClickSound(type = "num") {
        if (!soundEnabled) return;
        try {
            const ctx = ensureAudioContext();
            if (!ctx) return;

            const now = ctx.currentTime;

            if (type === "equals") {
                const osc1 = ctx.createOscillator();
                const osc2 = ctx.createOscillator();
                const gain = ctx.createGain();

                osc1.type = "triangle";
                osc2.type = "sine";

                osc1.frequency.setValueAtTime(660, now);
                osc1.frequency.setValueAtTime(990, now + 0.055);
                osc2.frequency.setValueAtTime(1320, now + 0.055);

                gain.gain.setValueAtTime(0.001, now);
                gain.gain.linearRampToValueAtTime(0.24, now + 0.008);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

                osc1.connect(gain);
                osc2.connect(gain);
                gain.connect(ctx.destination);

                osc1.start(now);
                osc2.start(now + 0.055);
                osc1.stop(now + 0.19);
                osc2.stop(now + 0.19);
                return;
            }

            if (type === "error") {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.type = "triangle";
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.linearRampToValueAtTime(175, now + 0.16);

                gain.gain.setValueAtTime(0.001, now);
                gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.19);
                return;
            }

            const clickOsc = ctx.createOscillator();
            const bodyOsc = ctx.createOscillator();
            const gain = ctx.createGain();

            clickOsc.type = "square";
            bodyOsc.type = "triangle";

            const baseFreq = type === "op" ? 1080 : 920;
            const endFreq = type === "op" ? 410 : 340;

            clickOsc.frequency.setValueAtTime(2400, now);
            clickOsc.frequency.exponentialRampToValueAtTime(520, now + 0.016);

            bodyOsc.frequency.setValueAtTime(baseFreq, now);
            bodyOsc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.052);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.24, now + 0.004);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);

            clickOsc.connect(gain);
            bodyOsc.connect(gain);
            gain.connect(ctx.destination);

            clickOsc.start(now);
            bodyOsc.start(now);
            clickOsc.stop(now + 0.065);
            bodyOsc.stop(now + 0.065);
        } catch (_) {}
    }

    soundBtn.addEventListener("click", () => {
        soundEnabled = !soundEnabled;
        soundBtn.classList.toggle("is-muted", !soundEnabled);
        soundIcon.textContent = soundEnabled ? "🔊" : "🔇";
        soundLabel.textContent = soundEnabled ? "Keys On" : "Muted";
        if (soundEnabled) playClickSound("op");
    });

    // -------------------------------------------------------
    // 3. Mouse-Reactive Spacetime & Full-Range OmniBot Eye Tracking
    // -------------------------------------------------------
    function updateOmniBotGaze(clientX, clientY) {
        if (!botEl || !botEyesEl) return;
        if (!botEl.classList.contains("pose-fourth-wall")) return;
        if (botEl.classList.contains("is-error") || botEl.classList.contains("is-happy")) return;

        const rect = botEl.getBoundingClientRect();
        const bx = rect.left + rect.width * 0.5;
        const by = rect.top + rect.height * 0.36;

        const dx = clientX - bx;
        const dy = clientY - by;
        const dist = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const reach = Math.min(dist / 140, 1);

        // Subtle shift of the white eyes + wider shift of the dark purple pupils
        const eyeX = Math.cos(angle) * (1.8 * reach);
        const eyeY = Math.sin(angle) * (1.4 * reach);
        botEyesEl.style.transform = `translate(${eyeX.toFixed(2)}px, ${eyeY.toFixed(2)}px)`;

        const pupilX = Math.cos(angle) * (2.2 * reach);
        const pupilY = Math.sin(angle) * (1.9 * reach);
        const pupilTransform = `translate(${pupilX.toFixed(2)}px, ${pupilY.toFixed(2)}px)`;

        if (pupilLeftEl) pupilLeftEl.style.transform = pupilTransform;
        if (pupilRightEl) pupilRightEl.style.transform = pupilTransform;
    }

    window.addEventListener("mousemove", (e) => {
        gravityState.mouseX = e.clientX;
        gravityState.mouseY = e.clientY;
        gravityState.targetActive = 1;

        if (chassisEl) {
            const cRect = chassisEl.getBoundingClientRect();
            const relX = ((e.clientX - cRect.left) / cRect.width) * 100;
            const relY = ((e.clientY - cRect.top) / cRect.height) * 100;
            chassisEl.style.setProperty("--mx", `${relX.toFixed(1)}%`);
            chassisEl.style.setProperty("--my", `${relY.toFixed(1)}%`);
        }

        if (floatingBg) {
            const px = ((e.clientX / window.innerWidth) - 0.5) * -18;
            const py = ((e.clientY / window.innerHeight) - 0.5) * -14;
            floatingBg.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
        }

        updateOmniBotGaze(e.clientX, e.clientY);
    });

    document.addEventListener("mouseleave", () => {
        gravityState.targetActive = 0;
        if (botEyesEl) botEyesEl.style.transform = "";
        if (pupilLeftEl) pupilLeftEl.style.transform = "";
        if (pupilRightEl) pupilRightEl.style.transform = "";
    });

    // -------------------------------------------------------
    // 4. Side-Portal Entrance -> Exact Hub Resting Pose
    // -------------------------------------------------------
    function clearIntroTimers() {
        introTimers.forEach((id) => clearTimeout(id));
        introTimers = [];
    }

    function scheduleStep(fn, delay) {
        const id = setTimeout(fn, delay);
        introTimers.push(id);
    }

    function runSidePortalEntrance() {
        clearIntroTimers();

        portalEl.classList.remove("is-visible", "is-open");
        botSpeechEl.classList.remove("is-shown");

        botEl.classList.remove(
            "step-emerge",
            "step-glide-place",
            "step-fourth-wall",
            "pose-side-angle",
            "pose-fourth-wall",
            "is-happy",
            "is-error",
            "is-interactive"
        );
        botEl.classList.add("is-carrying", "pose-side-angle");

        if (botEyesEl) botEyesEl.style.transform = "";
        if (pupilLeftEl) pupilLeftEl.style.transform = "";
        if (pupilRightEl) pupilRightEl.style.transform = "";

        chatBtn.classList.remove("is-dropped");
        chatBtn.classList.add("is-pre-drop");

        void botEl.offsetWidth;

        scheduleStep(() => {
            portalEl.classList.add("is-visible");
        }, 200);

        scheduleStep(() => {
            portalEl.classList.add("is-open");
        }, 480);

        scheduleStep(() => {
            botEl.classList.add("step-emerge");
        }, 760);

        scheduleStep(() => {
            botEl.classList.remove("step-emerge");
            botEl.classList.add("step-glide-place");
        }, 1440);

        scheduleStep(() => {
            botEl.classList.remove("is-carrying");
            chatBtn.classList.remove("is-pre-drop");
            chatBtn.classList.add("is-dropped");
        }, 2320);

        scheduleStep(() => {
            botEl.classList.remove("step-glide-place", "pose-side-angle");
            botEl.classList.add("step-fourth-wall", "pose-fourth-wall", "is-interactive");
            updateOmniBotGaze(gravityState.mouseX, gravityState.mouseY);
        }, 2520);

        scheduleStep(() => {
            portalEl.classList.remove("is-open");
        }, 2600);

        scheduleStep(() => {
            portalEl.classList.remove("is-visible");
        }, 3000);

        scheduleStep(() => {
            botSay("Ready whenever you are!", "is-happy", 2600);
        }, 3100);
    }

    if (replayBotBtn) {
        replayBotBtn.addEventListener("click", () => {
            playClickSound("op");
            runSidePortalEntrance();
        });
    }

    // -------------------------------------------------------
    // 5. OmniBot Speech, Tips & Math Reactions
    // -------------------------------------------------------
    const BOT_TIPS = [
        "Tip: Use Ctrl+V or the Paste button to drop in numbers!",
        "Tip: Click any item on the Paper Tape to reuse it.",
        "Try 200 + 10% for instant smart percentage math!",
        "Parentheses ( ) follow full PEMDAS rules.",
        "Click the Chat Icon next to me to ask anything!"
    ];
    let tipIndex = 0;

    function botSay(text, state = "", duration = 2600) {
        if (!botEl || !botSpeechEl) return;
        clearTimeout(speechTimer);

        botSpeechEl.textContent = text;
        botEl.classList.remove("is-happy", "is-error");
        void botEl.offsetWidth;

        if (state) botEl.classList.add(state);
        botSpeechEl.classList.add("is-shown");

        speechTimer = setTimeout(() => {
            botSpeechEl.classList.remove("is-shown");
            botEl.classList.remove("is-happy", "is-error");
            updateOmniBotGaze(gravityState.mouseX, gravityState.mouseY);
        }, duration);
    }

    botEl.addEventListener("click", () => {
        if (!botEl.classList.contains("is-interactive")) return;
        playClickSound("op");
        botSay(BOT_TIPS[tipIndex % BOT_TIPS.length], "is-happy", 3200);
        tipIndex++;
    });

    botEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            botEl.click();
        }
    });

    function reactToResult(val) {
        if (!botEl.classList.contains("is-interactive")) return;
        if (Math.abs(val - 42) < 1e-9) {
            botSay("42! The answer to everything!", "is-happy", 3000);
        } else if (Math.abs(val - 1.618) < 0.002) {
            botSay("Golden Ratio φ spotted!", "is-happy", 3000);
        } else if (Math.abs(val) >= 1_000_000) {
            botSay("Huge number! Counting galaxies?", "is-happy", 2800);
        } else if (val < 0) {
            botSay("Into the negative zone!", "is-happy", 2200);
        } else if (val === 0) {
            botSay("Clean zero — perfectly balanced!", "is-happy", 2200);
        } else {
            const lines = ["Calculated!", "Spot on!", "Crisp math!", "Done!"];
            const pick = lines[Math.floor(Math.random() * lines.length)];
            botSay(pick, "is-happy", 1800);
        }
    }

    // -------------------------------------------------------
    // 6. Safe Recursive-Descent Math Parser (No eval!)
    // -------------------------------------------------------
    class CalcError extends Error {
        constructor(code, message) {
            super(message);
            this.code = code;
        }
    }

    function tokenize(raw) {
        const tokens = [];
        let i = 0;

        while (i < raw.length) {
            const ch = raw[i];
            if (ch === " ") {
                i++;
                continue;
            }
            if (/[0-9.]/.test(ch)) {
                let numStr = "";
                let dots = 0;
                while (i < raw.length && /[0-9.]/.test(raw[i])) {
                    if (raw[i] === ".") dots++;
                    if (dots > 1) throw new CalcError("SYNTAX", "Invalid decimal");
                    numStr += raw[i++];
                }
                if (i < raw.length && (raw[i] === "e" || raw[i] === "E")) {
                    numStr += raw[i++];
                    if (i < raw.length && (raw[i] === "+" || raw[i] === "-")) {
                        numStr += raw[i++];
                    }
                    let expDigits = "";
                    while (i < raw.length && /[0-9]/.test(raw[i])) {
                        expDigits += raw[i++];
                    }
                    if (!expDigits) throw new CalcError("SYNTAX", "Invalid exponent");
                    numStr += expDigits;
                }
                const val = parseFloat(numStr);
                if (Number.isNaN(val)) throw new CalcError("SYNTAX", "Invalid number");
                tokens.push({ type: "NUM", value: val });
                continue;
            }
            if ("+-*/".includes(ch)) {
                tokens.push({ type: "OP", value: ch });
                i++;
                continue;
            }
            if (ch === "(") { tokens.push({ type: "LPAREN" }); i++; continue; }
            if (ch === ")") { tokens.push({ type: "RPAREN" }); i++; continue; }
            if (ch === "%") { tokens.push({ type: "PERCENT" }); i++; continue; }
            if (ch === "√") { tokens.push({ type: "SQRT" }); i++; continue; }
            if (ch === "²") { tokens.push({ type: "SQ" }); i++; continue; }
            throw new CalcError("SYNTAX", "Unknown symbol");
        }

        const enriched = [];
        for (let j = 0; j < tokens.length; j++) {
            const cur = tokens[j];
            const prev = enriched[enriched.length - 1];
            if (prev) {
                const prevCanMul = ["NUM", "RPAREN", "PERCENT", "SQ"].includes(prev.type);
                const curCanMul = ["NUM", "LPAREN", "SQRT"].includes(cur.type);
                if (prevCanMul && curCanMul) {
                    enriched.push({ type: "OP", value: "*" });
                }
            }
            enriched.push(cur);
        }
        return enriched;
    }

    function evaluateExpression(rawInput) {
        if (!rawInput || !rawInput.trim()) return 0;

        let balanced = rawInput;
        let openCount = 0;
        for (const ch of balanced) {
            if (ch === "(") openCount++;
            else if (ch === ")") openCount--;
        }
        if (openCount > 0) balanced += ")".repeat(openCount);

        const tokens = tokenize(balanced);
        if (tokens.length === 0) return 0;

        let pos = 0;
        const peek = () => tokens[pos];
        const consume = () => tokens[pos++];

        function parseExpr() {
            let left = parseTerm();

            while (peek() && peek().type === "OP" && (peek().value === "+" || peek().value === "-")) {
                const op = consume().value;
                const right = parseTerm();

                if (right.isDirectPercent && !left.isDirectPercent) {
                    const delta = left.value * right.value;
                    left = {
                        value: op === "+" ? left.value + delta : left.value - delta,
                        isDirectPercent: false
                    };
                } else {
                    left = {
                        value: op === "+" ? left.value + right.value : left.value - right.value,
                        isDirectPercent: false
                    };
                }
            }
            return left;
        }

        function parseTerm() {
            let left = parseUnary();

            while (peek() && peek().type === "OP" && (peek().value === "*" || peek().value === "/")) {
                const op = consume().value;
                const right = parseUnary();
                if (op === "*") {
                    left = { value: left.value * right.value, isDirectPercent: false };
                } else {
                    if (right.value === 0) {
                        throw new CalcError("DIV_ZERO", "Cannot divide by zero");
                    }
                    left = { value: left.value / right.value, isDirectPercent: false };
                }
            }
            return left;
        }

        function parseUnary() {
            if (peek() && peek().type === "OP" && peek().value === "+") {
                consume();
                return parseUnary();
            }
            if (peek() && peek().type === "OP" && peek().value === "-") {
                consume();
                const operand = parseUnary();
                return { value: -operand.value, isDirectPercent: operand.isDirectPercent };
            }
            if (peek() && peek().type === "SQRT") {
                consume();
                const operand = parseUnary();
                if (operand.value < 0) {
                    throw new CalcError("NEG_SQRT", "No real square root");
                }
                return { value: Math.sqrt(operand.value), isDirectPercent: false };
            }
            return parsePostfix();
        }

        function parsePostfix() {
            let node = parsePrimary();

            while (peek() && (peek().type === "PERCENT" || peek().type === "SQ")) {
                const tk = consume();
                if (tk.type === "PERCENT") {
                    node = { value: node.value / 100, isDirectPercent: true };
                } else if (tk.type === "SQ") {
                    node = { value: node.value * node.value, isDirectPercent: false };
                }
            }
            return node;
        }

        function parsePrimary() {
            const tk = peek();
            if (!tk) throw new CalcError("SYNTAX", "Incomplete expression");

            if (tk.type === "NUM") {
                consume();
                return { value: tk.value, isDirectPercent: false };
            }
            if (tk.type === "LPAREN") {
                consume();
                const inner = parseExpr();
                if (!peek() || peek().type !== "RPAREN") {
                    throw new CalcError("SYNTAX", "Missing closing )");
                }
                consume();
                return { value: inner.value, isDirectPercent: false };
            }
            throw new CalcError("SYNTAX", "Unexpected token");
        }

        const resultObj = parseExpr();
        if (pos < tokens.length) {
            throw new CalcError("SYNTAX", "Unexpected trailing input");
        }

        const val = resultObj.value;
        if (!Number.isFinite(val)) {
            throw new CalcError("OVERFLOW", "Number too large");
        }

        return Math.abs(val) < 1e-14 ? 0 : Number(val.toPrecision(12));
    }

    // -------------------------------------------------------
    // 7. Display Formatting & Feedback Helpers
    // -------------------------------------------------------
    function prettifyExpression(str) {
        return str
            .replace(/\*/g, " × ")
            .replace(/\//g, " ÷ ")
            .replace(/\+/g, " + ")
            .replace(/(?<!^|[(\-+*/eE√])-/g, " − ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function formatNumber(num) {
        if (typeof num !== "number" || !Number.isFinite(num)) return String(num);
        if (num === 0) return "0";
        const abs = Math.abs(num);
        if (abs >= 1e12 || (abs > 0 && abs < 1e-7)) {
            return num.toExponential(6).replace(/\.?0+e/, "e");
        }
        const parts = String(num).split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return parts.join(".");
    }

    function updateScreen(popResult = false) {
        mainEl.classList.remove("is-error-text");

        if (!expr) {
            mainEl.textContent = "0";
            previewEl.innerHTML = "&nbsp;";
            return;
        }

        if (justEvaluated) {
            mainEl.textContent = formatNumber(lastAnswer);
            previewEl.innerHTML = "&nbsp;";
        } else {
            mainEl.textContent = prettifyExpression(expr);
            const hasOps = /[+\-*/%√²(]/.test(expr.slice(1)) || expr.startsWith("√");
            if (hasOps) {
                try {
                    const liveVal = evaluateExpression(expr);
                    previewEl.textContent = `= ${formatNumber(liveVal)}`;
                } catch (_) {
                    previewEl.innerHTML = "&nbsp;";
                }
            } else {
                previewEl.innerHTML = "&nbsp;";
            }
        }

        if (popResult) {
            mainEl.classList.remove("is-pop");
            void mainEl.offsetWidth;
            mainEl.classList.add("is-pop");
        }

        mainEl.scrollLeft = mainEl.scrollWidth;
    }

    function triggerScreenFlash() {
        screenEl.classList.remove("is-flash", "is-shake");
        void screenEl.offsetWidth;
        screenEl.classList.add("is-flash");
    }

    function triggerError(err) {
        isError = true;
        justEvaluated = false;
        playClickSound("error");

        screenEl.classList.remove("is-shake", "is-flash");
        void screenEl.offsetWidth;
        screenEl.classList.add("is-shake");

        mainEl.classList.add("is-error-text");
        previewEl.innerHTML = "&nbsp;";

        if (err.code === "DIV_ZERO") {
            mainEl.textContent = "Can't ÷ by 0";
            botSay("Whoa! Can't ÷ by 0!", "is-error", 3200);
        } else if (err.code === "NEG_SQRT") {
            mainEl.textContent = "Invalid √(−)";
            botSay("Imaginary numbers? Ask me in chat!", "is-error", 3200);
        } else if (err.code === "OVERFLOW") {
            mainEl.textContent = "Overflow";
            botSay("That number broke my visor!", "is-error", 2800);
        } else {
            mainEl.textContent = "Syntax Error";
            botSay("Hmm, double-check your expression!", "is-error", 2600);
        }
    }

    // -------------------------------------------------------
    // 8. Input, Paste & Operation Handlers
    // -------------------------------------------------------
    function sanitizePastedText(raw) {
        if (!raw) return "";
        return raw
            .replace(/,/g, "")
            .replace(/[$€£¥\s]/g, "")
            .replace(/[×xX]/g, "*")
            .replace(/÷/g, "/")
            .replace(/[−–—]/g, "-")
            .replace(/[^0-9.+\-*/()%√²]/g, "");
    }

    function applyPastedString(rawText) {
        const cleaned = sanitizePastedText(rawText);
        if (!cleaned) {
            botSay("Nothing numeric in clipboard to paste.", "", 2000);
            return false;
        }

        if (isError || justEvaluated || !expr) {
            expr = cleaned;
            exprEl.innerHTML = "&nbsp;";
            justEvaluated = false;
            isError = false;
        } else {
            const lastChar = expr.slice(-1);
            const startsWithDigitOrParen = /^[0-9.(√]/.test(cleaned);
            if (/[0-9)%²]/.test(lastChar) && startsWithDigitOrParen) {
                expr += "*" + cleaned;
            } else {
                expr += cleaned;
            }
        }

        playClickSound("op");
        updateScreen(true);
        botSay("Pasted from clipboard!", "is-happy", 1800);
        return true;
    }

    function appendValue(val) {
        if (isError) {
            expr = "";
            exprEl.innerHTML = "&nbsp;";
            isError = false;
        }

        const isOp = "+-*/".includes(val);
        const isNumOrDot = /[0-9.]/.test(val);

        if (justEvaluated) {
            if (isNumOrDot || val === "(") {
                expr = "";
                exprEl.innerHTML = "&nbsp;";
            } else {
                expr = String(lastAnswer);
                exprEl.innerHTML = "&nbsp;";
            }
            justEvaluated = false;
        }

        if (val === ".") {
            const match = expr.match(/[0-9.]+$/);
            if (match && match[0].includes(".")) return;
            if (!match) expr += "0";
        }

        if (val === "0" && expr === "0") return;
        if (/[1-9]/.test(val) && expr === "0") expr = "";

        if (isOp) {
            if (!expr && val !== "-") {
                expr = "0" + val;
                playClickSound("op");
                updateScreen();
                return;
            }
            const last = expr.slice(-1);
            if ("+-*/".includes(last)) {
                if (val === "-" && (last === "*" || last === "/")) {
                    expr += val;
                } else {
                    expr = expr.slice(0, -1) + val;
                }
                playClickSound("op");
                updateScreen();
                return;
            }
        }

        expr += val;
        playClickSound(isOp ? "op" : "num");
        updateScreen();
    }

    function handleClear() {
        expr = "";
        isError = false;
        justEvaluated = false;
        exprEl.innerHTML = "&nbsp;";
        playClickSound("op");
        updateScreen();
    }

    function handleBackspace() {
        if (isError || justEvaluated) {
            handleClear();
            return;
        }
        expr = expr.slice(0, -1);
        playClickSound("num");
        updateScreen();
    }

    function handleEquals() {
        if (!expr && !justEvaluated) return;
        const rawToEval = expr || String(lastAnswer);

        try {
            const result = evaluateExpression(rawToEval);
            const prettyExpr = prettifyExpression(rawToEval);

            exprEl.textContent = `${prettyExpr} =`;
            lastAnswer = result;
            expr = String(result);
            justEvaluated = true;
            isError = false;

            playClickSound("equals");
            triggerScreenFlash();
            if (chassisEl) {
                const cRect = chassisEl.getBoundingClientRect();
                emitSpacetimeWave(cRect.left + cRect.width * 0.5, cRect.top + cRect.height * 0.5);
            }
            updateScreen(true);

            addHistoryEntry(prettyExpr, rawToEval, result);
            reactToResult(result);
        } catch (err) {
            triggerError(err);
        }
    }

    function handleSqrt() {
        if (isError) handleClear();

        if (justEvaluated || /^-?[0-9.]+$/.test(expr)) {
            const base = expr || String(lastAnswer);
            expr = `√(${base})`;
            justEvaluated = false;
            handleEquals();
        } else {
            expr += "√(";
            playClickSound("op");
            updateScreen();
        }
    }

    function handleSquare() {
        if (isError) handleClear();

        if (justEvaluated || /^-?[0-9.]+$/.test(expr)) {
            const base = expr || String(lastAnswer);
            expr = base.startsWith("-") ? `(${base})²` : `${base}²`;
            justEvaluated = false;
            handleEquals();
        } else if (expr && /[0-9)%]$/.test(expr)) {
            expr += "²";
            playClickSound("op");
            updateScreen();
        }
    }

    function handleInverse() {
        if (isError) handleClear();

        if (justEvaluated || /^-?[0-9.]+$/.test(expr)) {
            const base = expr || String(lastAnswer);
            expr = `1/(${base})`;
            justEvaluated = false;
            handleEquals();
        } else {
            expr += "1/(";
            playClickSound("op");
            updateScreen();
        }
    }

    function handleNegate() {
        if (isError) handleClear();
        if (!expr) {
            expr = "-";
            updateScreen();
            return;
        }
        if (justEvaluated) {
            lastAnswer = -lastAnswer;
            expr = String(lastAnswer);
            exprEl.innerHTML = "&nbsp;";
            playClickSound("op");
            updateScreen(true);
            return;
        }

        const wrappedNeg = expr.match(/\(-([0-9.]+)\)$/);
        if (wrappedNeg) {
            expr = expr.slice(0, -wrappedNeg[0].length) + wrappedNeg[1];
        } else {
            const plainNum = expr.match(/([0-9.]+)$/);
            if (plainNum) {
                const startIdx = expr.length - plainNum[1].length;
                if (startIdx === 0) {
                    expr = "-" + plainNum[1];
                } else if (startIdx === 1 && expr[0] === "-") {
                    expr = plainNum[1];
                } else {
                    expr = expr.slice(0, startIdx) + `(-${plainNum[1]})`;
                }
            }
        }
        playClickSound("op");
        updateScreen();
    }

    function handleMemory(action) {
        playClickSound("op");
        let currentNum = lastAnswer;
        if (!justEvaluated && expr) {
            try { currentNum = evaluateExpression(expr); } catch (_) { return; }
        }

        if (action === "mc") {
            memoryValue = 0;
            hasMemory = false;
            botSay("Memory cleared!", "", 1700);
        } else if (action === "mr") {
            if (!hasMemory) {
                botSay("Memory is empty right now.", "", 1800);
                return;
            }
            if (justEvaluated || !expr) {
                expr = String(memoryValue);
                justEvaluated = false;
            } else {
                expr += memoryValue < 0 ? `(${memoryValue})` : String(memoryValue);
            }
            updateScreen();
            botSay(`Recalled ${formatNumber(memoryValue)}!`, "is-happy", 1800);
        } else if (action === "mplus") {
            memoryValue = Number((memoryValue + currentNum).toPrecision(12));
            hasMemory = true;
            botSay(`Saved! M = ${formatNumber(memoryValue)}`, "is-happy", 2000);
        } else if (action === "mminus") {
            memoryValue = Number((memoryValue - currentNum).toPrecision(12));
            hasMemory = true;
            botSay(`Updated! M = ${formatNumber(memoryValue)}`, "is-happy", 2000);
        }

        memBadge.classList.toggle("has-mem", hasMemory);
        memBadge.title = hasMemory ? `Memory: ${formatNumber(memoryValue)}` : "Memory empty";
    }

    function handleAns() {
        if (isError) handleClear();
        const ansStr = lastAnswer < 0 ? `(${lastAnswer})` : String(lastAnswer);
        if (justEvaluated || !expr) {
            expr = String(lastAnswer);
            justEvaluated = false;
        } else {
            expr += ansStr;
        }
        playClickSound("op");
        updateScreen();
    }

    function triggerButtonVisual(btn) {
        if (!btn) return;
        btn.classList.remove("is-key-pressed");
        void btn.offsetWidth;
        btn.classList.add("is-key-pressed");
        setTimeout(() => btn.classList.remove("is-key-pressed"), 150);
    }

    function dispatchButton(btn) {
        triggerButtonVisual(btn);

        const val = btn.dataset.value;
        const action = btn.dataset.action;

        if (val !== undefined) {
            appendValue(val);
            return;
        }
        switch (action) {
            case "clear": handleClear(); break;
            case "backspace": handleBackspace(); break;
            case "equals": handleEquals(); break;
            case "sqrt": handleSqrt(); break;
            case "square": handleSquare(); break;
            case "inv": handleInverse(); break;
            case "negate": handleNegate(); break;
            case "ans": handleAns(); break;
            case "mc":
            case "mr":
            case "mplus":
            case "mminus":
                handleMemory(action);
                break;
        }
    }

    keypadEl.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (btn) dispatchButton(btn);
    });

    memBarEl.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (btn) dispatchButton(btn);
    });

    // -------------------------------------------------------
    // 9. Physical Keyboard & Clipboard Paste Support
    // -------------------------------------------------------
    window.addEventListener("paste", (e) => {
        if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
            return;
        }
        const pasted = (e.clipboardData || window.clipboardData)?.getData("text");
        if (pasted) {
            e.preventDefault();
            if (applyPastedString(pasted)) {
                pasteLabel.textContent = "Pasted ✓";
                setTimeout(() => { pasteLabel.textContent = "Paste"; }, 1300);
            }
        }
    });

    window.addEventListener("keydown", (e) => {
        if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
            return;
        }
        if (e.metaKey || e.ctrlKey || e.altKey) return;

        let matchKey = e.key;
        if (matchKey === "=") matchKey = "Enter";
        if (matchKey === "Delete") matchKey = "Escape";

        const allowed = "0123456789.+-*/()%";
        if (allowed.includes(matchKey) || ["Enter", "Backspace", "Escape"].includes(matchKey)) {
            e.preventDefault();
            const visualBtn = document.querySelector(`.k-btn[data-key="${CSS.escape(matchKey)}"]`);
            if (visualBtn) {
                dispatchButton(visualBtn);
            }
        }
    });

    // -------------------------------------------------------
    // 10. Copy & Paste Screen Buttons
    // -------------------------------------------------------
    copyBtn.addEventListener("click", async () => {
        const textToCopy = justEvaluated ? String(lastAnswer) : mainEl.textContent.replace(/,/g, "");
        try {
            await navigator.clipboard.writeText(textToCopy);
            copyLabel.textContent = "Copied ✓";
            playClickSound("op");
            setTimeout(() => { copyLabel.textContent = "Copy"; }, 1400);
        } catch (_) {
            copyLabel.textContent = "Done";
            setTimeout(() => { copyLabel.textContent = "Copy"; }, 1200);
        }
    });

    pasteBtn.addEventListener("click", async () => {
        try {
            const clipText = await navigator.clipboard.readText();
            if (applyPastedString(clipText)) {
                pasteLabel.textContent = "Pasted ✓";
                setTimeout(() => { pasteLabel.textContent = "Paste"; }, 1300);
            }
        } catch (_) {
            botSay("Press Ctrl+V to paste directly!", "", 2200);
        }
    });

    // -------------------------------------------------------
    // 11. Interactive Calculation Paper Tape (localStorage)
    // -------------------------------------------------------
    function loadHistory() {
        try {
            const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function saveHistory() {
        try {
            localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 40)));
        } catch (_) {}
    }

    function addHistoryEntry(prettyExpr, rawExpr, result) {
        history.unshift({ prettyExpr, rawExpr, result });
        if (history.length > 40) history.pop();
        saveHistory();
        renderHistory();
    }

    function renderHistory() {
        tapeCountEl.textContent = history.length;
        tapeListEl.querySelectorAll(".tape-item").forEach((el) => el.remove());

        if (history.length === 0) {
            tapeEmptyEl.style.display = "block";
            return;
        }
        tapeEmptyEl.style.display = "none";

        history.forEach((item) => {
            const card = document.createElement("div");
            card.className = "tape-item";

            const topRow = document.createElement("div");
            topRow.className = "tape-item-top";

            const miniCopy = document.createElement("button");
            miniCopy.type = "button";
            miniCopy.className = "tape-copy-mini";
            miniCopy.textContent = "Copy";
            miniCopy.title = "Copy this result";
            miniCopy.addEventListener("click", async (e) => {
                e.stopPropagation();
                try {
                    await navigator.clipboard.writeText(String(item.result));
                    miniCopy.textContent = "Copied";
                    playClickSound("op");
                    setTimeout(() => { miniCopy.textContent = "Copy"; }, 1200);
                } catch (_) {}
            });

            const exprBtn = document.createElement("button");
            exprBtn.type = "button";
            exprBtn.className = "tape-expr";
            exprBtn.textContent = `${item.prettyExpr} =`;
            exprBtn.title = "Click to edit expression";
            exprBtn.addEventListener("click", () => {
                expr = item.rawExpr;
                justEvaluated = false;
                isError = false;
                exprEl.innerHTML = "&nbsp;";
                playClickSound("op");
                updateScreen();
                botSay("Loaded expression from tape!", "", 1800);
            });

            topRow.appendChild(miniCopy);
            topRow.appendChild(exprBtn);

            const resBtn = document.createElement("button");
            resBtn.type = "button";
            resBtn.className = "tape-res";
            resBtn.textContent = formatNumber(item.result);
            resBtn.title = "Click to insert this result";
            resBtn.addEventListener("click", () => {
                const valStr = item.result < 0 ? `(${item.result})` : String(item.result);
                if (justEvaluated || !expr || isError) {
                    expr = String(item.result);
                    justEvaluated = false;
                    isError = false;
                    exprEl.innerHTML = "&nbsp;";
                } else {
                    expr += valStr;
                }
                playClickSound("op");
                updateScreen();
                botSay("Reused result from tape!", "is-happy", 1700);
            });

            card.appendChild(topRow);
            card.appendChild(resBtn);
            tapeListEl.appendChild(card);
        });
    }

    tapeClearBtn.addEventListener("click", () => {
        if (history.length === 0) return;
        history = [];
        saveHistory();
        renderHistory();
        playClickSound("op");
        botSay("Paper tape cleared!", "", 1700);
    });

    // -------------------------------------------------------
    // 12. Safe Fallback Integration with chatbot.js
    // -------------------------------------------------------
    if (chatBtn && chatPanel) {
        chatBtn.addEventListener("click", () => {
            if (!chatBtn.classList.contains("is-dropped")) return;
            const before = getComputedStyle(chatPanel).display + "|" + chatPanel.className;
            setTimeout(() => {
                const after = getComputedStyle(chatPanel).display + "|" + chatPanel.className;
                if (before === after) {
                    chatPanel.classList.toggle("open");
                }
            }, 25);
        });
    }

    if (chatCloseBtn && chatPanel) {
        chatCloseBtn.addEventListener("click", () => {
            const before = getComputedStyle(chatPanel).display + "|" + chatPanel.className;
            setTimeout(() => {
                const after = getComputedStyle(chatPanel).display + "|" + chatPanel.className;
                if (before === after) {
                    chatPanel.classList.remove("open", "active");
                }
            }, 25);
        });
    }

    // Initial Render & Side Portal Entrance
    renderHistory();
    updateScreen();
    runSidePortalEntrance();
});