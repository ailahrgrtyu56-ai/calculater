/* ============================================================================
   OmniMath Studio — OmniBot AI Agent (Cross-Page Unified Controller)
   ============================================================================ */

(() => {
    const STORAGE_KEYS = {
        HISTORY: "omnimath_chat_history_v2",
        TUTOR_MODE: "omnimath_tutor_mode_v2",
        API_KEY: "omnimath_gemini_api_key_v2",
        PENDING_ACTION: "omnimath_agent_pending_action_v2"
    };

    const TOOL_ROUTES = {
        basic: "/calculator/basic",
        integration: "/calculator/integration",
        differentiation: "/calculator/differentiation",
        geogebra: "/calculator/geogebra"
    };

    const QUICK_PROMPTS = [
        { label: "3D Ellipsoid", prompt: "Plot x^2/9 + y^2/4 + z^2/16 = 1 in 3D" },
        { label: "Integrate x*sin(x)", prompt: "Integrate x * sin(x)" },
        { label: "Tangent at x=2", prompt: "Find the tangent line to x^3 - 3*x at x = 2" },
        { label: "Explain Current", prompt: "Explain my current expression step by step" }
    ];

    const toggleBtn = document.getElementById("chat-toggle-btn");
    const panel = document.getElementById("chatbot-panel");
    if (!toggleBtn || !panel) return;

    function injectAgentStyles() {
        if (document.getElementById("omnibot-agent-styles")) return;
        const style = document.createElement("style");
        style.id = "omnibot-agent-styles";
        style.textContent = `
            #chatbot-panel.omnibot-upgraded {
                width: 390px !important;
                max-width: calc(100vw - 24px) !important;
                height: 525px !important;
                max-height: calc(100vh - 110px) !important;
                border-radius: 22px !important;
                background: #ffffff !important;
                border: 1.5px solid rgba(109, 40, 217, 0.24) !important;
                box-shadow: 0 10px 0 #d9cdf2, 0 26px 58px rgba(36, 15, 66, 0.25) !important;
                display: flex !important;
                flex-direction: column !important;
                overflow: hidden !important;
                z-index: 990 !important;
                font-family: 'Segoe UI', system-ui, -apple-system, sans-serif !important;
            }
            #chatbot-panel.omnibot-upgraded.hidden:not(.open) {
                display: none !important;
            }
            .ob-header {
                padding: 11px 13px;
                background: linear-gradient(135deg, #240f42 0%, #4c1d95 100%);
                color: #ffffff;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                flex-shrink: 0;
            }
            .ob-title-group {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
            }
            .ob-status-dot {
                width: 9px;
                height: 9px;
                border-radius: 50%;
                background: #34d399;
                box-shadow: 0 0 8px rgba(52, 211, 153, 0.85);
                flex-shrink: 0;
            }
            .ob-title-group h3 {
                margin: 0;
                font-size: 13.5px;
                font-weight: 800;
                color: #ffffff;
                line-height: 1.2;
                white-space: nowrap;
            }
            .ob-title-group small {
                display: block;
                font-size: 10.5px;
                color: #ddd6fe;
                white-space: nowrap;
            }
            .ob-header-actions {
                display: flex;
                align-items: center;
                gap: 5px;
                flex-shrink: 0;
            }
            .ob-mode-btn {
                border: 1px solid rgba(255, 255, 255, 0.28);
                background: rgba(255, 255, 255, 0.14);
                color: #ffffff;
                font-size: 11px;
                font-weight: 800;
                padding: 5px 9px;
                border-radius: 999px;
                cursor: pointer;
                transition: all 0.16s ease;
            }
            .ob-mode-btn.is-tutor {
                background: #f59e0b;
                border-color: #fbbf24;
                color: #1e0b3b;
            }
            .ob-icon-btn {
                width: 28px;
                height: 28px;
                border-radius: 50%;
                border: 1px solid rgba(255, 255, 255, 0.18);
                background: rgba(255, 255, 255, 0.14);
                color: #ffffff;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                padding: 0;
                transition: background 0.15s ease;
            }
            .ob-icon-btn:hover {
                background: rgba(255, 255, 255, 0.28);
            }
            .ob-key-drawer {
                padding: 10px 12px;
                background: #f3eeff;
                border-bottom: 1px solid rgba(109, 40, 217, 0.18);
                display: none;
                flex-direction: column;
                gap: 6px;
                flex-shrink: 0;
            }
            .ob-key-drawer.is-open {
                display: flex;
            }
            .ob-key-drawer label {
                font-size: 11px;
                font-weight: 700;
                color: #3b1866;
            }
            .ob-key-row {
                display: flex;
                gap: 6px;
            }
            .ob-key-row input {
                flex: 1;
                padding: 6px 9px;
                border-radius: 8px;
                border: 1px solid rgba(109, 40, 217, 0.28);
                font-size: 12px;
                outline: none;
            }
            .ob-key-row button {
                padding: 6px 11px;
                border-radius: 8px;
                border: none;
                background: #6d28d9;
                color: #ffffff;
                font-size: 11.5px;
                font-weight: 700;
                cursor: pointer;
            }
            .ob-messages {
                flex: 1;
                padding: 13px;
                overflow-y: auto;
                background: #faf8ff;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            .ob-bubble {
                max-width: 88%;
                padding: 10px 13px;
                border-radius: 16px;
                font-size: 13px;
                line-height: 1.5;
                word-wrap: break-word;
            }
            .ob-bubble.bot {
                align-self: flex-start;
                background: #ffffff;
                color: #1d0e36;
                border: 1px solid rgba(109, 40, 217, 0.16);
                box-shadow: 0 3px 10px rgba(36, 15, 66, 0.05);
            }
            .ob-bubble.user {
                align-self: flex-end;
                background: linear-gradient(135deg, #6d28d9 0%, #4c1d95 100%);
                color: #ffffff;
            }
            .ob-engine-tag {
                display: inline-block;
                font-size: 9.5px;
                font-weight: 800;
                letter-spacing: 0.04em;
                text-transform: uppercase;
                color: #6d28d9;
                background: #f3eeff;
                padding: 2px 7px;
                border-radius: 999px;
                margin-bottom: 5px;
            }
            .ob-math-block {
                margin: 7px 0;
                padding: 7px 10px;
                border-radius: 10px;
                background: #f8f5ff;
                border: 1px solid rgba(109, 40, 217, 0.14);
                overflow-x: auto;
            }
            .ob-action-btn {
                margin-top: 8px;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 7px 12px;
                border-radius: 10px;
                border: none;
                background: linear-gradient(135deg, #7c3aed 0%, #4c1d95 100%);
                color: #ffffff;
                font-size: 12px;
                font-weight: 800;
                cursor: pointer;
                box-shadow: 0 3px 10px rgba(109, 40, 217, 0.28);
            }
            .ob-quick-bar {
                padding: 7px 10px;
                background: #ffffff;
                border-top: 1px solid rgba(109, 40, 217, 0.1);
                display: flex;
                gap: 6px;
                overflow-x: auto;
                flex-shrink: 0;
            }
            .ob-quick-chip {
                border: 1px solid rgba(109, 40, 217, 0.22);
                background: #f6f2ff;
                color: #4c1d95;
                font-size: 11px;
                font-weight: 700;
                padding: 4px 10px;
                border-radius: 999px;
                white-space: nowrap;
                cursor: pointer;
            }
            .ob-quick-chip:hover {
                background: #6d28d9;
                color: #ffffff;
            }
            .ob-form {
                padding: 10px 12px;
                background: #ffffff;
                border-top: 1px solid rgba(109, 40, 217, 0.15);
                display: flex;
                gap: 8px;
                flex-shrink: 0;
            }
            .ob-input {
                flex: 1;
                min-width: 0;
                padding: 9px 12px;
                border-radius: 12px;
                border: 1.5px solid rgba(109, 40, 217, 0.22);
                background: #faf8ff;
                color: #1d0e36;
                font-size: 13px;
                outline: none;
            }
            .ob-input:focus {
                border-color: #6d28d9;
                background: #ffffff;
            }
            .ob-send {
                padding: 0 15px;
                border-radius: 12px;
                border: none;
                background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
                color: #ffffff;
                font-size: 13px;
                font-weight: 800;
                cursor: pointer;
            }
            .ob-typing {
                display: inline-flex;
                gap: 4px;
                padding: 4px 2px;
            }
            .ob-typing span {
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: #7c3aed;
                animation: obBounce 1.1s infinite ease-in-out;
            }
            .ob-typing span:nth-child(2) { animation-delay: 0.18s; }
            .ob-typing span:nth-child(3) { animation-delay: 0.36s; }
            @keyframes obBounce {
                0%, 80%, 100% { transform: scale(0.6); opacity: 0.45; }
                40% { transform: scale(1); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    function ensureKaTeXLoaded(callback) {
        if (window.katex) {
            if (callback) callback();
            return;
        }
        if (!document.querySelector('link[href*="katex.min.css"]')) {
            const link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css";
            document.head.appendChild(link);
        }
        if (!document.querySelector('script[src*="katex.min.js"]')) {
            const script = document.createElement("script");
            script.src = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js";
            script.onload = () => { if (callback) callback(); };
            document.head.appendChild(script);
        }
    }

    injectAgentStyles();
    ensureKaTeXLoaded();

    panel.classList.add("omnibot-upgraded");
    panel.innerHTML = `
        <div class="ob-header">
            <div class="ob-title-group">
                <span class="ob-status-dot"></span>
                <div>
                    <h3>OmniBot AI Agent</h3>
                    <small id="ob-subtitle">Solver Mode · SymPy Verified</small>
                </div>
            </div>
            <div class="ob-header-actions">
                <button type="button" class="ob-mode-btn" id="ob-mode-toggle" title="Switch between Direct Solver and Socratic Tutor">Solver</button>
                <button type="button" class="ob-icon-btn" id="ob-key-toggle" title="Gemini API Key Settings" aria-label="Gemini API Key Settings">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="3"></circle>
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                    </svg>
                </button>
                <button type="button" class="ob-icon-btn" id="ob-clear-chat" title="Clear Chat History">Clr</button>
                <button type="button" class="ob-icon-btn" id="ob-close-btn" title="Close">✕</button>
            </div>
        </div>

        <div class="ob-key-drawer" id="ob-key-drawer">
            <label for="ob-api-key-input">Optional Google Gemini API Key (leave empty for built-in SymPy engine):</label>
            <div class="ob-key-row">
                <input type="password" id="ob-api-key-input" placeholder="AIzaSy...">
                <button type="button" id="ob-save-key-btn">Save</button>
            </div>
        </div>

        <div class="ob-messages" id="ob-messages"></div>
        <div class="ob-quick-bar" id="ob-quick-bar"></div>

        <form class="ob-form" id="ob-form" autocomplete="off">
            <input type="text" class="ob-input" id="ob-input" placeholder="Ask math, plot 3D, integrate, or differentiate...">
            <button type="submit" class="ob-send">Send</button>
        </form>
    `;

    const messagesEl = document.getElementById("ob-messages");
    const quickBarEl = document.getElementById("ob-quick-bar");
    const formEl = document.getElementById("ob-form");
    const inputEl = document.getElementById("ob-input");
    const subtitleEl = document.getElementById("ob-subtitle");
    const modeToggleBtn = document.getElementById("ob-mode-toggle");
    const keyToggleBtn = document.getElementById("ob-key-toggle");
    const keyDrawerEl = document.getElementById("ob-key-drawer");
    const apiKeyInput = document.getElementById("ob-api-key-input");
    const saveKeyBtn = document.getElementById("ob-save-key-btn");
    const clearChatBtn = document.getElementById("ob-clear-chat");
    const closeBtn = document.getElementById("ob-close-btn");

    let tutorMode = localStorage.getItem(STORAGE_KEYS.TUTOR_MODE) === "true";
    let chatHistory = [];
    try {
        const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEYS.HISTORY) || "[]");
        if (Array.isArray(saved)) chatHistory = saved;
    } catch (_) {
        chatHistory = [];
    }

    if (apiKeyInput) {
        apiKeyInput.value = localStorage.getItem(STORAGE_KEYS.API_KEY) || "";
    }

    function syncModeUI() {
        if (tutorMode) {
            modeToggleBtn.textContent = "Tutor";
            modeToggleBtn.classList.add("is-tutor");
            subtitleEl.textContent = "Socratic Tutor · Step-by-Step";
        } else {
            modeToggleBtn.textContent = "Solver";
            modeToggleBtn.classList.remove("is-tutor");
            subtitleEl.textContent = "Solver Mode · SymPy Verified";
        }
    }

    syncModeUI();

    function saveHistory() {
        try {
            sessionStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(chatHistory.slice(-24)));
        } catch (_) {}
    }

    function getCurrentPageContext() {
        const path = window.location.pathname;
        let currentPage = "entrance";
        if (path.includes("/geogebra")) currentPage = "geogebra";
        else if (path.includes("/integration")) currentPage = "integration";
        else if (path.includes("/differentiation")) currentPage = "differentiation";
        else if (path.includes("/basic")) currentPage = "basic";
        else if (path.includes("/calculator")) currentPage = "hub";

        const candidateSelectors = [
            "#ggb-expr-input",
            "#expr-input",
            "#function-input",
            "#calc-input",
            "main input[type='text']"
        ];
        let currentExpr = "";
        for (const sel of candidateSelectors) {
            const el = document.querySelector(sel);
            if (el && typeof el.value === "string" && el.value.trim()) {
                currentExpr = el.value.trim();
                break;
            }
        }

        return { page: currentPage, path, current_expr: currentExpr };
    }

    function fillInputValue(el, val) {
        if (!el || val === undefined || val === null) return;
        el.focus();
        el.value = String(val);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
    }

    function executeToolActionLocally(action) {
        if (!action || action.type !== "navigate_tool") return;
        const tool = (action.tool || "").toLowerCase();

        if (tool === "geogebra") {
            const dimBtn = document.getElementById(action.mode === "2d" ? "btn-mode-2d" : "btn-mode-3d");
            if (dimBtn && !dimBtn.classList.contains("active")) {
                dimBtn.click();
            }

            let attempts = 0;
            const waitForGeoGebra = setInterval(() => {
                attempts += 1;
                const exprBox = document.getElementById("ggb-expr-input");
                const plotBtn = document.getElementById("ggb-plot-btn");
                const appletReady = Boolean(window.ggbApplet && typeof window.ggbApplet.evalCommand === "function");
                const canvasMounted = Boolean(document.querySelector(".ggb-viewport canvas, #ggb-element canvas"));

                if ((exprBox && plotBtn && (appletReady || (canvasMounted && attempts >= 3))) || attempts > 16) {
                    clearInterval(waitForGeoGebra);
                    if (exprBox && action.expr) fillInputValue(exprBox, action.expr);
                    if (plotBtn) plotBtn.click();
                }
            }, 220);
            return;
        }

        if (tool === "integration") {
            if (action.mode) {
                const modeTab = document.querySelector(`[data-mode="${action.mode}"], #mode-${action.mode}`);
                if (modeTab) modeTab.click();
            }
            setTimeout(() => {
                const exprBox = document.querySelector("#expr-input, #integrand-input, main input[type='text']");
                if (exprBox && action.expr) fillInputValue(exprBox, action.expr);
                if (action.a) {
                    const aBox = document.querySelector("#lower-bound, #a-input, input[name='a']");
                    if (aBox) fillInputValue(aBox, action.a);
                }
                if (action.b) {
                    const bBox = document.querySelector("#upper-bound, #b-input, input[name='b']");
                    if (bBox) fillInputValue(bBox, action.b);
                }
                const runBtn = document.querySelector("#integrate-btn, #solve-btn, .solve-primary-btn, main button[type='submit']");
                if (runBtn) runBtn.click();
            }, 200);
            return;
        }

        if (tool === "differentiation") {
            if (action.mode) {
                const modeTab = document.querySelector(`[data-mode="${action.mode}"], #mode-${action.mode}`);
                if (modeTab) modeTab.click();
            }
            setTimeout(() => {
                const exprBox = document.querySelector("#expr-input, #function-input, main input[type='text']");
                if (exprBox && action.expr) fillInputValue(exprBox, action.expr);
                if (action.point) {
                    const ptBox = document.querySelector("#point-input, #x0-input, input[name='point']");
                    if (ptBox) fillInputValue(ptBox, action.point);
                }
                const runBtn = document.querySelector("#diff-btn, #solve-btn, .solve-primary-btn, main button[type='submit']");
                if (runBtn) runBtn.click();
            }, 200);
            return;
        }

        if (tool === "basic") {
            const exprBox = document.querySelector("#calc-display, #display, main input[type='text']");
            if (exprBox && action.expr) fillInputValue(exprBox, action.expr);
        }
    }

    function dispatchAgentAction(action) {
        if (!action || action.type !== "navigate_tool" || !action.tool) return;
        const targetRoute = TOOL_ROUTES[action.tool];
        if (!targetRoute) return;

        if (window.location.pathname === targetRoute) {
            executeToolActionLocally(action);
        } else {
            try {
                sessionStorage.setItem(STORAGE_KEYS.PENDING_ACTION, JSON.stringify(action));
            } catch (_) {}
            window.location.href = targetRoute;
        }
    }

    function checkAndRunPendingArrivalAction() {
        try {
            const raw = sessionStorage.getItem(STORAGE_KEYS.PENDING_ACTION);
            if (!raw) return;
            const action = JSON.parse(raw);
            const targetRoute = TOOL_ROUTES[action.tool];
            if (targetRoute && window.location.pathname === targetRoute) {
                sessionStorage.removeItem(STORAGE_KEYS.PENDING_ACTION);
                setTimeout(() => executeToolActionLocally(action), 450);
            }
        } catch (_) {}
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    }

    function renderFormattedContent(container, rawText) {
        const blocks = [];
        let processed = String(rawText || "");

        processed = processed.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
            const id = blocks.length;
            blocks.push({ display: true, tex: tex.trim() });
            return `@@MATH_BLOCK_${id}@@`;
        });

        processed = processed.replace(/\$([^$\n]+?)\$/g, (_, tex) => {
            const id = blocks.length;
            blocks.push({ display: false, tex: tex.trim() });
            return `@@MATH_INLINE_${id}@@`;
        });

        let html = escapeHtml(processed);
        html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        html = html.replace(/\*(?!\s)([^*\n]+?)(?<!\s)\*/g, "<em>$1</em>");
        html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
        html = html.replace(/\n/g, "<br>");

        html = html.replace(/@@MATH_(BLOCK|INLINE)_(\d+)@@/g, (_, kind, idxStr) => {
            const idx = Number(idxStr);
            if (kind === "BLOCK") {
                return `<div class="ob-math-block" data-math-idx="${idx}"></div>`;
            }
            return `<span class="ob-math-inline" data-math-idx="${idx}"></span>`;
        });

        container.innerHTML = html;

        const applyKatex = () => {
            container.querySelectorAll("[data-math-idx]").forEach((node) => {
                const item = blocks[Number(node.getAttribute("data-math-idx"))];
                if (!item) return;
                if (window.katex) {
                    try {
                        window.katex.render(item.tex, node, {
                            throwOnError: false,
                            displayMode: item.display
                        });
                    } catch (_) {
                        node.textContent = item.tex;
                    }
                } else {
                    node.textContent = item.tex;
                }
            });
        };

        if (window.katex) applyKatex();
        else ensureKaTeXLoaded(applyKatex);
    }

    function appendBubble(turn) {
        const bubble = document.createElement("div");
        bubble.className = `ob-bubble ${turn.role === "user" ? "user" : "bot"}`;

        if (turn.role === "user") {
            bubble.textContent = turn.text;
        } else {
            if (turn.engine) {
                const badge = document.createElement("div");
                badge.className = "ob-engine-tag";
                badge.textContent = turn.engine;
                bubble.appendChild(badge);
            }

            const bodyDiv = document.createElement("div");
            renderFormattedContent(bodyDiv, turn.text);
            bubble.appendChild(bodyDiv);

            if (turn.action && turn.action.type === "navigate_tool" && turn.action.tool) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "ob-action-btn";
                const labelMap = {
                    geogebra: `Open in GeoGebra ${(turn.action.mode || "3D").toUpperCase()}`,
                    integration: "Open in Integration Tool",
                    differentiation: "Open in Differentiation Tool",
                    basic: "Open in Basic Calculator"
                };
                btn.textContent = labelMap[turn.action.tool] || "Launch Studio Tool";
                btn.addEventListener("click", () => dispatchAgentAction(turn.action));
                bubble.appendChild(btn);
            }
        }

        messagesEl.appendChild(bubble);
        messagesEl.scrollTop = messagesEl.scrollHeight;
        return bubble;
    }

    function renderAllHistory() {
        messagesEl.innerHTML = "";
        if (chatHistory.length === 0) {
            appendBubble({
                role: "bot",
                engine: "OmniBot Core",
                text:
                    "Welcome to **OmniBot AI Agent**! Ask any math question, or tell me to plot in **2D/3D**, **integrate**, or **differentiate** directly inside the studio."
            });
            return;
        }
        chatHistory.forEach((turn) => appendBubble(turn));
    }

    function renderQuickPrompts() {
        quickBarEl.innerHTML = "";
        QUICK_PROMPTS.forEach((item) => {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "ob-quick-chip";
            chip.textContent = item.label;
            chip.addEventListener("click", () => sendMessage(item.prompt));
            quickBarEl.appendChild(chip);
        });
    }

    async function sendMessage(rawText) {
        const text = (rawText || "").trim();
        if (!text) return;

        const priorHistory = chatHistory.slice(-10);
        const userTurn = { role: "user", text };
        chatHistory.push(userTurn);
        saveHistory();
        appendBubble(userTurn);

        const typingBubble = document.createElement("div");
        typingBubble.className = "ob-bubble bot";
        typingBubble.innerHTML = `<div class="ob-typing"><span></span><span></span><span></span></div>`;
        messagesEl.appendChild(typingBubble);
        messagesEl.scrollTop = messagesEl.scrollHeight;

        const apiKey = (localStorage.getItem(STORAGE_KEYS.API_KEY) || "").trim();

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message: text,
                    tutor_mode: tutorMode,
                    history: priorHistory,
                    page_context: getCurrentPageContext(),
                    api_key: apiKey
                })
            });

            const data = await response.json();
            typingBubble.remove();

            if (!response.ok || !data.ok) {
                appendBubble({
                    role: "bot",
                    engine: "System Notice",
                    text: data.error || "Unable to reach the assistant right now. Please try again."
                });
                return;
            }

            const botTurn = {
                role: "bot",
                engine: data.engine || "OmniBot AI",
                text: data.reply || "Done!",
                action: data.action || { type: "none" }
            };

            chatHistory.push(botTurn);
            saveHistory();
            appendBubble(botTurn);

            if (botTurn.action && botTurn.action.type === "navigate_tool") {
                setTimeout(() => dispatchAgentAction(botTurn.action), 750);
            }
        } catch (_) {
            typingBubble.remove();
            appendBubble({
                role: "bot",
                engine: "Connection Error",
                text: "Could not connect to `/api/chat`. Make sure your Flask server is running."
            });
        }
    }

    function openChatPanel() {
        panel.classList.remove("hidden");
        panel.classList.add("open");
        panel.setAttribute("aria-hidden", "false");
        setTimeout(() => inputEl && inputEl.focus(), 60);
    }

    function closeChatPanel() {
        panel.classList.add("hidden");
        panel.classList.remove("open", "active");
        panel.setAttribute("aria-hidden", "true");
    }

    toggleBtn.addEventListener("click", () => {
        const isClosed = panel.classList.contains("hidden") && !panel.classList.contains("open");
        if (isClosed) openChatPanel();
        else closeChatPanel();
    });

    closeBtn.addEventListener("click", closeChatPanel);

    modeToggleBtn.addEventListener("click", () => {
        tutorMode = !tutorMode;
        localStorage.setItem(STORAGE_KEYS.TUTOR_MODE, String(tutorMode));
        syncModeUI();
    });

    keyToggleBtn.addEventListener("click", () => {
        keyDrawerEl.classList.toggle("is-open");
    });

    saveKeyBtn.addEventListener("click", () => {
        localStorage.setItem(STORAGE_KEYS.API_KEY, (apiKeyInput.value || "").trim());
        keyDrawerEl.classList.remove("is-open");
        appendBubble({
            role: "bot",
            engine: "Settings Saved",
            text: apiKeyInput.value.trim()
                ? "Google Gemini API key saved! Full AI + SymPy verification is active."
                : "API key cleared. Running in built-in SymPy engine mode."
        });
    });

    clearChatBtn.addEventListener("click", () => {
        chatHistory = [];
        saveHistory();
        renderAllHistory();
    });

    formEl.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = inputEl.value;
        if (!val.trim()) return;
        inputEl.value = "";
        sendMessage(val);
    });

    renderAllHistory();
    renderQuickPrompts();
    checkAndRunPendingArrivalAction();
})();