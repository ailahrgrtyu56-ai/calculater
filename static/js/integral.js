/* =========================================================
   OmniMath Studio — Streamlined Integration Lab Engine
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const spacetimeCanvas = document.getElementById("spacetime-canvas");
    const modeTabs = document.querySelectorAll(".mode-tab");
    const appModeSelect = document.getElementById("app-mode-select");
    const modeCaptionBadge = document.getElementById("mode-caption-badge");

    const integrandInput = document.getElementById("integrand-input");
    const integrandGInput = document.getElementById("integrand-g-input");
    const secondFnShell = document.getElementById("second-fn-shell");
    const clearExprBtn = document.getElementById("clear-expr-btn");
    const integralPrefixGlyph = document.getElementById("integral-prefix-glyph");
    const livePreviewMath = document.getElementById("live-preview-math");

    const varPrimary = document.getElementById("var-primary");
    const varSecondary = document.getElementById("var-secondary");
    const varTertiary = document.getElementById("var-tertiary");
    const diffV2Box = document.getElementById("diff-v2-box");
    const diffV3Box = document.getElementById("diff-v3-box");

    const boundsV1Group = document.getElementById("bounds-v1-group");
    const boundsV2Group = document.getElementById("bounds-v2-group");
    const boundsV3Group = document.getElementById("bounds-v3-group");
    const lblV1 = document.getElementById("lbl-v1");
    const lblV2 = document.getElementById("lbl-v2");
    const lblV3 = document.getElementById("lbl-v3");

    const limitA = document.getElementById("limit-a");
    const limitB = document.getElementById("limit-b");
    const limitC = document.getElementById("limit-c");
    const limitD = document.getElementById("limit-d");
    const limitE = document.getElementById("limit-e");
    const limitF = document.getElementById("limit-f");

    // Collapsible Drawers
    const toggleKbBtn = document.getElementById("toggle-kb-btn");
    const togglePresetsBtn = document.getElementById("toggle-presets-btn");
    const mathKeyboardDrawer = document.getElementById("math-keyboard-drawer");
    const presetsDrawer = document.getElementById("presets-drawer");

    const solveBtn = document.getElementById("solve-btn");
    const solveBtnText = document.getElementById("solve-btn-text");
    const errorBanner = document.getElementById("error-banner");

    // Block 2: Result Block
    const resultBlock = document.getElementById("result-block");
    const verifiedBadge = document.getElementById("verified-badge");
    const convergenceBadge = document.getElementById("convergence-badge");
    const resultProblemRender = document.getElementById("result-problem-render");
    const resultAnswerRender = document.getElementById("result-answer-render");
    const resultApproxLine = document.getElementById("result-approx-line");
    const resultApproxVal = document.getElementById("result-approx-val");
    const resultShowcaseGrid = document.querySelector(".result-showcase-grid");
    const areaPlotCard = document.getElementById("area-plot-card");
    const areaPlotSvg = document.getElementById("area-plot-svg");
    const plotDomainLabel = document.getElementById("plot-domain-label");
    const openGeogebraBtn = document.getElementById("open-geogebra-btn");
    const copyLatexBtn = document.getElementById("copy-latex-btn");
    const copyTextBtn = document.getElementById("copy-text-btn");
    const animateStepsBtn = document.getElementById("animate-steps-btn");
    const stepsCountPill = document.getElementById("steps-count-pill");

    // Block 3: Kinetic Derivation Theatre
    const derivationTheatre = document.getElementById("derivation-theatre");
    const derivationTimeline = document.getElementById("derivation-timeline");
    const morphRuleBadge = document.getElementById("morph-rule-badge");
    const morphStepTitle = document.getElementById("morph-step-title");
    const morphMathCanvas = document.getElementById("morph-math-canvas");
    const stepPrevBtn = document.getElementById("step-prev-btn");
    const stepPlayBtn = document.getElementById("step-play-btn");
    const stepNextBtn = document.getElementById("step-next-btn");
    const closeTheatreBtn = document.getElementById("close-theatre-btn");
    const stepProgressFill = document.getElementById("step-progress-fill");
    const stepCounter = document.getElementById("step-counter");

    // OmniBot, Portal & Chat
    const portalEl = document.getElementById("omni-portal");
    const botEl = document.getElementById("omnibot-actor");
    const botSpeechEl = document.getElementById("omnibot-speech");
    const botEyesEl = document.getElementById("omni-eyes-normal");
    const pupilLeftEl = document.getElementById("omni-pupil-left");
    const pupilRightEl = document.getElementById("omni-pupil-right");
    const chatBtn = document.getElementById("chat-toggle-btn");
    const chatPanel = document.getElementById("chatbot-panel");
    const chatCloseBtn = document.getElementById("chat-close-btn");

    // State
    let currentMode = "indefinite";
    let lastResultData = null;
    let currentSteps = [];
    let revealedCount = 0;
    let playTimer = null;
    let speechTimer = null;
    let introTimers = [];
    let intTipIdx = 0;

    // -------------------------------------------------------
    // 1. Clean Spacetime Gravity Lattice Background
    // -------------------------------------------------------
    const gravityState = {
        mouseX: window.innerWidth * 0.5,
        mouseY: window.innerHeight * 0.4,
        smoothX: window.innerWidth * 0.5,
        smoothY: window.innerHeight * 0.4,
        active: 0,
        targetActive: 0
    };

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

        function renderLoop() {
            gravityState.active += (gravityState.targetActive - gravityState.active) * 0.1;
            gravityState.smoothX += (gravityState.mouseX - gravityState.smoothX) * 0.16;
            gravityState.smoothY += (gravityState.mouseY - gravityState.smoothY) * 0.16;

            ctx.clearRect(0, 0, width, height);

            const cols = Math.ceil(width / spacing) + 2;
            const rows = Math.ceil(height / spacing) + 2;
            const grid = new Array(rows);

            for (let r = 0; r < rows; r++) {
                grid[r] = new Array(cols);
                const gy = (r - 1) * spacing;
                for (let c = 0; c < cols; c++) {
                    const gx = (c - 1) * spacing;
                    let dx = 0;
                    let dy = 0;
                    if (gravityState.active > 0.01) {
                        const mdx = gravityState.smoothX - gx;
                        const mdy = gravityState.smoothY - gy;
                        const mDistSq = mdx * mdx + mdy * mdy;
                        const sigma = 115;
                        if (mDistSq > 1 && mDistSq < 140000) {
                            const mDist = Math.sqrt(mDistSq);
                            const pull = Math.exp(-mDistSq / (2 * sigma * sigma)) * 9 * gravityState.active;
                            dx = (mdx / mDist) * pull;
                            dy = (mdy / mDist) * pull;
                        }
                    }
                    grid[r][c] = { x: gx + dx, y: gy + dy };
                }
            }

            const grad = ctx.createLinearGradient(0, 0, width * 0.35, height * 0.78);
            grad.addColorStop(0, "rgba(255, 255, 255, 0.15)");
            grad.addColorStop(0.45, "rgba(196, 181, 253, 0.16)");
            grad.addColorStop(1, "rgba(109, 40, 217, 0.1)");

            ctx.lineWidth = 1;
            ctx.strokeStyle = grad;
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
    // 2. KaTeX Live Preview Renderer
    // -------------------------------------------------------
    function exprToPreviewLatex(raw) {
        if (!raw || !raw.trim()) return "\\square";
        let s = raw.trim();
        s = s.replace(/oo/g, "\\infty");
        s = s.replace(/\bpi\b/g, "\\pi");
        s = s.replace(/\btheta\b/g, "\\theta");
        s = s.replace(/\bphi\b/g, "\\phi");
        s = s.replace(/\brho\b/g, "\\rho");
        s = s.replace(/\*/g, " \\cdot ");
        s = s.replace(/sqrt\(([^()]+)\)/g, "\\sqrt{$1}");
        s = s.replace(/\b(sin|cos|tan|sec|csc|cot|sinh|cosh|tanh|ln|log|arcsin|arccos|arctan)\b/g, "\\$1");
        s = s.replace(/\^\(([^()]+)\)/g, "^{$1}");
        s = s.replace(/\^([a-zA-Z0-9-]+)/g, "^{$1}");
        return s;
    }

    function formatVarLatex(v) {
        if (v === "theta") return "\\theta";
        if (v === "phi") return "\\phi";
        if (v === "rho") return "\\rho";
        return v;
    }

    function updateLivePreview() {
        const exprLatex = exprToPreviewLatex(integrandInput.value);
        const exprGLatex = exprToPreviewLatex(integrandGInput.value);
        const v1 = formatVarLatex(varPrimary.value);
        const v2 = formatVarLatex(varSecondary.value);
        const v3 = formatVarLatex(varTertiary.value);

        const a = exprToPreviewLatex(limitA.value || "0");
        const b = exprToPreviewLatex(limitB.value || "1");
        const c = exprToPreviewLatex(limitC.value || "0");
        const d = exprToPreviewLatex(limitD.value || "1");
        const e = exprToPreviewLatex(limitE.value || "0");
        const f = exprToPreviewLatex(limitF.value || "1");

        let fullLatex = "";
        if (currentMode === "indefinite") {
            fullLatex = `\\int ${exprLatex}\\,d${v1}`;
        } else if (currentMode === "definite" || currentMode === "improper") {
            fullLatex = `\\int_{${a}}^{${b}} ${exprLatex}\\,d${v1}`;
        } else if (currentMode === "area_between") {
            fullLatex = `\\int_{${a}}^{${b}} \\left|${exprLatex} - (${exprGLatex})\\right|\\,d${v1}`;
        } else if (currentMode === "arc_length") {
            fullLatex = `\\int_{${a}}^{${b}} \\sqrt{1 + \\left[\\frac{d}{d${v1}}(${exprLatex})\\right]^2}\\,d${v1}`;
        } else if (currentMode === "volume_disk") {
            fullLatex = `\\pi \\int_{${a}}^{${b}} \\left(${exprLatex}\\right)^2\\,d${v1}`;
        } else if (currentMode === "volume_shell") {
            fullLatex = `2\\pi \\int_{${a}}^{${b}} ${v1}\\left(${exprLatex}\\right)\\,d${v1}`;
        } else if (currentMode === "average_value") {
            fullLatex = `\\frac{1}{${b} - (${a})} \\int_{${a}}^{${b}} ${exprLatex}\\,d${v1}`;
        } else if (currentMode === "double") {
            fullLatex = `\\int_{${c}}^{${d}} \\int_{${a}}^{${b}} ${exprLatex}\\,d${v1}\\,d${v2}`;
        } else if (currentMode === "triple") {
            fullLatex = `\\int_{${e}}^{${f}} \\int_{${c}}^{${d}} \\int_{${a}}^{${b}} ${exprLatex}\\,d${v1}\\,d${v2}\\,d${v3}`;
        }

        if (window.katex && livePreviewMath) {
            try {
                window.katex.render(fullLatex, livePreviewMath, { throwOnError: false, displayMode: false });
            } catch (_) {
                livePreviewMath.textContent = fullLatex;
            }
        } else if (livePreviewMath) {
            livePreviewMath.textContent = fullLatex;
        }
    }

    // -------------------------------------------------------
    // 3. Mode Switching & Applications Selector
    // -------------------------------------------------------
    const MODE_CAPTIONS = {
        indefinite: "INDEFINITE INTEGRAL",
        definite: "DEFINITE INTEGRAL",
        improper: "IMPROPER INTEGRAL",
        double: "DOUBLE INTEGRAL (CALC 3)",
        triple: "TRIPLE INTEGRAL (CALC 3)",
        area_between: "AREA BETWEEN 2 CURVES",
        arc_length: "ARC LENGTH FORMULA",
        volume_disk: "VOLUME OF REVOLUTION (DISK)",
        volume_shell: "VOLUME OF REVOLUTION (SHELL)",
        average_value: "AVERAGE VALUE OF FUNCTION"
    };

    function applyModeUI(mode) {
        currentMode = mode;
        modeCaptionBadge.textContent = MODE_CAPTIONS[mode] || "INTEGRAL";

        const isApp = ["area_between", "arc_length", "volume_disk", "volume_shell", "average_value"].includes(mode);
        modeTabs.forEach((t) => t.classList.toggle("is-active", !isApp && t.dataset.mode === mode));
        if (isApp) {
            appModeSelect.value = mode;
            appModeSelect.classList.add("has-selection");
        } else {
            appModeSelect.value = "";
            appModeSelect.classList.remove("has-selection");
        }

        boundsV1Group.classList.add("is-hidden");
        boundsV2Group.classList.add("is-hidden");
        boundsV3Group.classList.add("is-hidden");
        diffV2Box.classList.add("is-hidden");
        diffV3Box.classList.add("is-hidden");
        secondFnShell.classList.add("is-hidden");

        if (mode === "indefinite") {
            integralPrefixGlyph.textContent = "∫";
        } else if (mode === "definite" || isApp) {
            integralPrefixGlyph.textContent = "∫";
            boundsV1Group.classList.remove("is-hidden");
            if (mode === "area_between") {
                secondFnShell.classList.remove("is-hidden");
            }
        } else if (mode === "improper") {
            integralPrefixGlyph.textContent = "∫";
            boundsV1Group.classList.remove("is-hidden");
            if (limitB.value === "1") limitB.value = "oo";
        } else if (mode === "double") {
            integralPrefixGlyph.textContent = "∬";
            boundsV1Group.classList.remove("is-hidden");
            boundsV2Group.classList.remove("is-hidden");
            diffV2Box.classList.remove("is-hidden");
        } else if (mode === "triple") {
            integralPrefixGlyph.textContent = "∭";
            boundsV1Group.classList.remove("is-hidden");
            boundsV2Group.classList.remove("is-hidden");
            boundsV3Group.classList.remove("is-hidden");
            diffV2Box.classList.remove("is-hidden");
            diffV3Box.classList.remove("is-hidden");
        }

        lblV1.textContent = varPrimary.value;
        lblV2.textContent = varSecondary.value;
        lblV3.textContent = varTertiary.value;
        updateLivePreview();
    }

    modeTabs.forEach((tab) => {
        tab.addEventListener("click", () => applyModeUI(tab.dataset.mode));
    });

    appModeSelect.addEventListener("change", () => {
        if (appModeSelect.value) {
            applyModeUI(appModeSelect.value);
        } else {
            applyModeUI("definite");
        }
    });

    [varPrimary, varSecondary, varTertiary].forEach((sel) => {
        sel.addEventListener("change", () => {
            lblV1.textContent = varPrimary.value;
            lblV2.textContent = varSecondary.value;
            lblV3.textContent = varTertiary.value;
            updateLivePreview();
        });
    });

    [integrandInput, integrandGInput, limitA, limitB, limitC, limitD, limitE, limitF].forEach((inp) => {
        inp.addEventListener("input", updateLivePreview);
    });

    clearExprBtn.addEventListener("click", () => {
        integrandInput.value = "";
        integrandInput.focus();
        updateLivePreview();
    });

    // -------------------------------------------------------
    // 4. Collapsible Drawers & Dedicated Math Keyboard
    // -------------------------------------------------------
    toggleKbBtn.addEventListener("click", () => {
        const opening = mathKeyboardDrawer.classList.contains("is-hidden");
        mathKeyboardDrawer.classList.toggle("is-hidden", !opening);
        toggleKbBtn.classList.toggle("is-open", opening);
        if (opening) {
            presetsDrawer.classList.add("is-hidden");
            togglePresetsBtn.classList.remove("is-open");
        }
    });

    togglePresetsBtn.addEventListener("click", () => {
        const opening = presetsDrawer.classList.contains("is-hidden");
        presetsDrawer.classList.toggle("is-hidden", !opening);
        togglePresetsBtn.classList.toggle("is-open", opening);
        if (opening) {
            mathKeyboardDrawer.classList.add("is-hidden");
            toggleKbBtn.classList.remove("is-open");
        }
    });

    const kbTabs = document.querySelectorAll(".kb-tab");
    const kbPanels = document.querySelectorAll("[data-kb-panel]");

    kbTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            const target = tab.dataset.kbTab;
            kbTabs.forEach((t) => t.classList.toggle("is-active", t === tab));
            kbPanels.forEach((p) => p.classList.toggle("is-hidden", p.dataset.kbPanel !== target));
        });
    });

    let activeMathInput = integrandInput;
    [integrandInput, integrandGInput, limitA, limitB, limitC, limitD, limitE, limitF].forEach((el) => {
        el.addEventListener("focus", () => { activeMathInput = el; });
    });

    function insertAtCursor(inputEl, snippet, offset = 0) {
        const start = inputEl.selectionStart ?? inputEl.value.length;
        const end = inputEl.selectionEnd ?? inputEl.value.length;
        const before = inputEl.value.slice(0, start);
        const after = inputEl.value.slice(end);
        inputEl.value = before + snippet + after;

        const newPos = Math.max(0, start + snippet.length + offset);
        inputEl.focus();
        inputEl.setSelectionRange(newPos, newPos);
        updateLivePreview();
    }

    document.querySelectorAll(".m-key").forEach((keyBtn) => {
        keyBtn.addEventListener("click", () => {
            const targetInp = activeMathInput || integrandInput;
            if (keyBtn.dataset.action === "backspace") {
                const start = targetInp.selectionStart ?? targetInp.value.length;
                const end = targetInp.selectionEnd ?? targetInp.value.length;
                if (start !== end) {
                    targetInp.value = targetInp.value.slice(0, start) + targetInp.value.slice(end);
                    targetInp.setSelectionRange(start, start);
                } else if (start > 0) {
                    targetInp.value = targetInp.value.slice(0, start - 1) + targetInp.value.slice(start);
                    targetInp.setSelectionRange(start - 1, start - 1);
                }
                targetInp.focus();
                updateLivePreview();
                return;
            }
            const snippet = keyBtn.dataset.insert || "";
            const offset = parseInt(keyBtn.dataset.offset || "0", 10);
            insertAtCursor(targetInp, snippet, offset);
        });
    });

    document.querySelectorAll(".example-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
            const mode = chip.dataset.mode || "indefinite";
            if (chip.dataset.v1) varPrimary.value = chip.dataset.v1;
            if (chip.dataset.v2) varSecondary.value = chip.dataset.v2;
            if (chip.dataset.v3) varTertiary.value = chip.dataset.v3;
            if (chip.dataset.a !== undefined) limitA.value = chip.dataset.a;
            if (chip.dataset.b !== undefined) limitB.value = chip.dataset.b;
            if (chip.dataset.c !== undefined) limitC.value = chip.dataset.c;
            if (chip.dataset.d !== undefined) limitD.value = chip.dataset.d;
            if (chip.dataset.e !== undefined) limitE.value = chip.dataset.e;
            if (chip.dataset.f !== undefined) limitF.value = chip.dataset.f;
            if (chip.dataset.g !== undefined) integrandGInput.value = chip.dataset.g;

            integrandInput.value = chip.dataset.expr || "";
            presetsDrawer.classList.add("is-hidden");
            togglePresetsBtn.classList.remove("is-open");
            applyModeUI(mode);
            solveIntegral();
        });
    });

    // -------------------------------------------------------
    // 5. Single & Dual-Curve Area SVG Visualizer
    // -------------------------------------------------------
    function renderAreaPlot(plot) {
        if (!plot || !plot.points || plot.points.length < 5) {
            areaPlotCard.classList.add("is-hidden");
            resultShowcaseGrid.classList.add("single-col");
            return;
        }

        areaPlotCard.classList.remove("is-hidden");
        resultShowcaseGrid.classList.remove("single-col");
        plotDomainLabel.textContent = `[${plot.shade_a}, ${plot.shade_b}]`;

        const W = 360;
        const H = 190;
        const pad = 20;

        const validY = plot.points.flatMap((p) => [p.y, p.yg]).filter((v) => v !== null && v !== undefined);
        let yMin = Math.min(0, ...validY);
        let yMax = Math.max(0, ...validY);
        if (Math.abs(yMax - yMin) < 1e-4) {
            yMin -= 1;
            yMax += 1;
        }
        const yPad = (yMax - yMin) * 0.14;
        yMin -= yPad;
        yMax += yPad;

        const mapX = (x) => pad + ((x - plot.x_min) / (plot.x_max - plot.x_min)) * (W - 2 * pad);
        const mapY = (y) => H - pad - ((y - yMin) / (yMax - yMin)) * (H - 2 * pad);

        const zeroY = mapY(0);
        const zeroX = (plot.x_min <= 0 && plot.x_max >= 0) ? mapX(0) : null;

        function buildCurvePath(key) {
            let d = "";
            let started = false;
            plot.points.forEach((p) => {
                const val = p[key];
                if (val === null || val === undefined) {
                    started = false;
                    return;
                }
                const sx = mapX(p.x).toFixed(1);
                const sy = mapY(val).toFixed(1);
                d += started ? ` L ${sx} ${sy}` : `M ${sx} ${sy}`;
                started = true;
            });
            return d;
        }

        const curveF = buildCurvePath("y");
        const curveG = plot.has_dual ? buildCurvePath("yg") : "";

        const shadedPts = plot.points.filter(
            (p) => p.y !== null && p.x >= plot.shade_a && p.x <= plot.shade_b
        );
        let shadeD = "";
        if (shadedPts.length >= 2) {
            if (plot.has_dual) {
                shadeD = `M ${mapX(shadedPts[0].x).toFixed(1)} ${mapY(shadedPts[0].y).toFixed(1)} `;
                shadedPts.forEach((p) => {
                    shadeD += `L ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)} `;
                });
                for (let i = shadedPts.length - 1; i >= 0; i--) {
                    const p = shadedPts[i];
                    const gy = p.yg !== null && p.yg !== undefined ? mapY(p.yg) : zeroY;
                    shadeD += `L ${mapX(p.x).toFixed(1)} ${gy.toFixed(1)} `;
                }
                shadeD += "Z";
            } else {
                const firstX = mapX(shadedPts[0].x).toFixed(1);
                const lastX = mapX(shadedPts[shadedPts.length - 1].x).toFixed(1);
                shadeD = `M ${firstX} ${zeroY.toFixed(1)} `;
                shadedPts.forEach((p) => {
                    shadeD += `L ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)} `;
                });
                shadeD += `L ${lastX} ${zeroY.toFixed(1)} Z`;
            }
        }

        areaPlotSvg.innerHTML = `
            <defs>
                <linearGradient id="areaShadeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#7c3aed" stop-opacity="0.38"/>
                    <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.09"/>
                </linearGradient>
            </defs>
            <line x1="${pad}" y1="${zeroY.toFixed(1)}" x2="${W - pad}" y2="${zeroY.toFixed(1)}" stroke="#cbd5e1" stroke-width="1.2"/>
            ${zeroX !== null ? `<line x1="${zeroX.toFixed(1)}" y1="${pad}" x2="${zeroX.toFixed(1)}" y2="${H - pad}" stroke="#cbd5e1" stroke-width="1.2"/>` : ""}
            ${shadeD ? `<path d="${shadeD}" fill="url(#areaShadeGrad)"/>` : ""}
            <path d="${curveF}" fill="none" stroke="#6d28d9" stroke-width="2.6" stroke-linecap="round"/>
            ${curveG ? `<path d="${curveG}" fill="none" stroke="#ec4899" stroke-width="2.2" stroke-dasharray="5 3" stroke-linecap="round"/>` : ""}
        `;
    }

    // -------------------------------------------------------
    // 6. Solve Integral via Python SymPy API
    // -------------------------------------------------------
    async function solveIntegral() {
        const exprVal = integrandInput.value.trim();
        if (!exprVal) {
            showError("Please enter a function to integrate first.");
            return;
        }

        hideError();
        solveBtn.disabled = true;
        solveBtnText.textContent = "Computing Exact Integral...";

        try {
            const resp = await fetch("/api/integrate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    mode: currentMode,
                    expr: exprVal,
                    expr_g: integrandGInput.value,
                    var1: varPrimary.value,
                    var2: varSecondary.value,
                    var3: varTertiary.value,
                    a: limitA.value,
                    b: limitB.value,
                    c: limitC.value,
                    d: limitD.value,
                    e: limitE.value,
                    f: limitF.value,
                }),
            });

            const data = await resp.json();
            if (!resp.ok || !data.ok) {
                showError(data.error || "Unable to evaluate this integral.");
                botSay("Check your syntax or parentheses!", "is-error", 2800);
                return;
            }

            lastResultData = data;

            // Save context to sessionStorage for OmniBot & GeoGebra Studio
            try {
                sessionStorage.setItem("omnimath_last_integral", JSON.stringify({
                    mode: data.mode,
                    expr: exprVal,
                    problem_latex: data.problem_latex,
                    result_text: data.result_text,
                    steps_count: (data.steps || []).length
                }));
            } catch (_) {}

            displayResultBlock(data);
            botSay("Solved! Click 'Animate Derivation Steps' to watch the proof.", "is-happy", 3200);
        } catch (err) {
            showError("Network error while connecting to SymPy server.");
        } finally {
            solveBtn.disabled = false;
            solveBtnText.textContent = "Evaluate Integral";
        }
    }

    function displayResultBlock(data) {
        resultBlock.classList.remove("is-hidden");
        verifiedBadge.classList.toggle("is-hidden", !data.verified);

        if (data.convergence) {
            convergenceBadge.classList.remove("is-hidden");
            convergenceBadge.textContent = data.convergence;
            convergenceBadge.classList.toggle("is-divergent", data.convergence === "Divergent");
        } else {
            convergenceBadge.classList.add("is-hidden");
        }

        if (window.katex) {
            window.katex.render(`${data.problem_latex} =`, resultProblemRender, { throwOnError: false });
            window.katex.render(data.result_latex, resultAnswerRender, { throwOnError: false, displayMode: true });
        } else {
            resultProblemRender.textContent = data.problem_latex;
            resultAnswerRender.textContent = data.result_text;
        }

        if (data.approx) {
            resultApproxLine.classList.remove("is-hidden");
            resultApproxVal.textContent = data.approx;
        } else {
            resultApproxLine.classList.add("is-hidden");
        }

        renderAreaPlot(data.plot);

        currentSteps = Array.isArray(data.steps) ? data.steps : [];
        stepsCountPill.textContent = `${currentSteps.length} ${currentSteps.length === 1 ? "Step" : "Steps"}`;

        stopAutoPlay();
        derivationTheatre.classList.add("is-hidden");
        resultBlock.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function showError(msg) {
        errorBanner.textContent = msg;
        errorBanner.classList.remove("is-hidden");
    }

    function hideError() {
        errorBanner.classList.add("is-hidden");
    }

    solveBtn.addEventListener("click", solveIntegral);
    integrandInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            solveIntegral();
        }
    });

    // Open in GeoGebra Studio bridge
    openGeogebraBtn.addEventListener("click", () => {
        try {
            sessionStorage.setItem("omnimath_geogebra_payload", JSON.stringify({
                source: "integration",
                expr: integrandInput.value.trim(),
                expr_g: currentMode === "area_between" ? integrandGInput.value.trim() : "",
                var1: varPrimary.value,
                a: limitA.value,
                b: limitB.value
            }));
        } catch (_) {}
        window.location.href = "/calculator/geogebra";
    });

    copyLatexBtn.addEventListener("click", async () => {
        if (!lastResultData) return;
        try {
            await navigator.clipboard.writeText(lastResultData.result_latex);
            copyLatexBtn.textContent = "Copied LaTeX ✓";
            setTimeout(() => { copyLatexBtn.textContent = "Copy LaTeX"; }, 1400);
        } catch (_) {}
    });

    copyTextBtn.addEventListener("click", async () => {
        if (!lastResultData) return;
        try {
            await navigator.clipboard.writeText(lastResultData.result_text);
            copyTextBtn.textContent = "Copied Text ✓";
            setTimeout(() => { copyTextBtn.textContent = "Copy Text"; }, 1400);
        } catch (_) {}
    });

    // -------------------------------------------------------
    // 7. Kinetic Derivation Theatre (Live Equation Morphing)
    // -------------------------------------------------------
    function buildDerivationCards() {
        derivationTimeline.innerHTML = "";
        currentSteps.forEach((step, index) => {
            const card = document.createElement("article");
            card.className = "step-card";
            card.dataset.stepIdx = index;

            let highlightsHtml = "";
            if (Array.isArray(step.highlights) && step.highlights.length > 0) {
                const items = step.highlights
                    .map((h) => `<div class="highlight-pill"><span class="hl-lbl">${h.label}</span><span class="katex-inline" data-latex="${encodeURIComponent(h.latex || "")}"></span></div>`)
                    .join("");
                highlightsHtml = `<div class="step-highlights-grid">${items}</div>`;
            }

            card.innerHTML = `
                <div class="step-card-header">
                    <div class="step-num-title">
                        <span class="step-circle">${index + 1}</span>
                        <h3>${step.title}</h3>
                    </div>
                    <span class="step-rule-badge">${step.badge || "STEP"}</span>
                </div>
                <p class="step-desc">${step.description}</p>
                ${highlightsHtml}
                <div class="step-formula-box katex-display-slot" data-latex="${encodeURIComponent(step.formula_latex || "")}"></div>
            `;

            card.addEventListener("click", () => {
                stopAutoPlay();
                revealedCount = index + 1;
                syncStepVisibility(false);
            });

            derivationTimeline.appendChild(card);

            if (window.katex) {
                card.querySelectorAll(".katex-inline").forEach((el) => {
                    const lx = decodeURIComponent(el.dataset.latex || "");
                    window.katex.render(lx, el, { throwOnError: false, displayMode: false });
                });
                const formulaSlot = card.querySelector(".katex-display-slot");
                if (formulaSlot) {
                    const lx = decodeURIComponent(formulaSlot.dataset.latex || "");
                    window.katex.render(lx, formulaSlot, { throwOnError: false, displayMode: true });
                }
            }
        });
    }

    function updateKineticMorphStage(stepObj) {
        if (!stepObj) return;
        morphRuleBadge.textContent = stepObj.badge || "DERIVATION STEP";
        morphStepTitle.textContent = stepObj.title || "";

        morphMathCanvas.style.animation = "none";
        void morphMathCanvas.offsetWidth;
        morphMathCanvas.style.animation = "";

        const displayLx = stepObj.formula_latex || stepObj.before_latex || "";
        if (window.katex) {
            window.katex.render(displayLx, morphMathCanvas, { throwOnError: false, displayMode: true });
        } else {
            morphMathCanvas.textContent = displayLx;
        }
    }

    function syncStepVisibility(autoScroll = true) {
        const total = currentSteps.length;
        const cards = derivationTimeline.querySelectorAll(".step-card");

        cards.forEach((card, idx) => {
            const isShown = idx < revealedCount;
            const isFocus = idx === revealedCount - 1;
            card.classList.toggle("is-revealed", isShown);
            card.classList.toggle("is-current-focus", isFocus);
        });

        const activeIdx = Math.max(0, Math.min(revealedCount - 1, total - 1));
        if (currentSteps[activeIdx]) {
            updateKineticMorphStage(currentSteps[activeIdx]);
        }

        const pct = total > 0 ? Math.round((revealedCount / total) * 100) : 0;
        stepProgressFill.style.width = `${pct}%`;
        stepCounter.textContent = `Step ${Math.min(revealedCount, total)} of ${total}`;

        if (autoScroll && revealedCount > 0 && cards[revealedCount - 1]) {
            cards[revealedCount - 1].scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
    }

    function stopAutoPlay() {
        if (playTimer) {
            clearInterval(playTimer);
            playTimer = null;
        }
        stepPlayBtn.textContent = "▶ Replay";
    }

    function startAutoPlay() {
        stopAutoPlay();
        if (currentSteps.length === 0) return;

        revealedCount = 1;
        syncStepVisibility(false);

        if (currentSteps.length === 1) return;

        stepPlayBtn.textContent = "⏸ Playing...";
        playTimer = setInterval(() => {
            if (revealedCount < currentSteps.length) {
                revealedCount++;
                syncStepVisibility(true);
            } else {
                stopAutoPlay();
            }
        }, 950);
    }

    animateStepsBtn.addEventListener("click", () => {
        if (!currentSteps.length) return;
        derivationTheatre.classList.remove("is-hidden");
        buildDerivationCards();
        derivationTheatre.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => startAutoPlay(), 200);
    });

    stepPlayBtn.addEventListener("click", () => {
        if (playTimer) {
            stopAutoPlay();
        } else {
            startAutoPlay();
        }
    });

    stepNextBtn.addEventListener("click", () => {
        stopAutoPlay();
        if (revealedCount < currentSteps.length) {
            revealedCount++;
            syncStepVisibility(true);
        }
    });

    stepPrevBtn.addEventListener("click", () => {
        stopAutoPlay();
        if (revealedCount > 1) {
            revealedCount--;
            syncStepVisibility(true);
        }
    });

    closeTheatreBtn.addEventListener("click", () => {
        stopAutoPlay();
        derivationTheatre.classList.add("is-hidden");
    });

    // -------------------------------------------------------
    // 8. Side-Portal Entrance, OmniBot Gaze & Tips
    // -------------------------------------------------------
    const INT_TIPS = [
        "Tip: Click 'Applications ▾' for Area Between Curves, Arc Length & Volumes!",
        "Tip: Click 'More Symbols ▾' for inverse trig, hyperbolics & Calc 3 Jacobians!",
        "Try e^(-y) or 1/sqrt(9 - x^2) and watch the Kinetic Derivation Theatre!",
        "Click any step card inside the Derivation Theatre to jump right to it!"
    ];

    function clearIntroTimers() {
        introTimers.forEach((id) => clearTimeout(id));
        introTimers = [];
    }

    function scheduleStep(fn, delay) {
        const id = setTimeout(fn, delay);
        introTimers.push(id);
    }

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

        const eyeX = Math.cos(angle) * (1.8 * reach);
        const eyeY = Math.sin(angle) * (1.4 * reach);
        botEyesEl.style.transform = `translate(${eyeX.toFixed(2)}px, ${eyeY.toFixed(2)}px)`;

        const pupilX = Math.cos(angle) * (2.2 * reach);
        const pupilY = Math.sin(angle) * (1.9 * reach);
        const pupilTransform = `translate(${pupilX.toFixed(2)}px, ${pupilY.toFixed(2)}px)`;

        if (pupilLeftEl) pupilLeftEl.style.transform = pupilTransform;
        if (pupilRightEl) pupilRightEl.style.transform = pupilTransform;
    }

    function botSay(text, stateOrDuration = "", maybeDuration = 2600) {
        if (!botEl || !botSpeechEl) return;
        clearTimeout(speechTimer);

        let state = "";
        let duration = 2600;
        if (typeof stateOrDuration === "number") {
            duration = stateOrDuration;
        } else {
            state = stateOrDuration || "";
            duration = typeof maybeDuration === "number" ? maybeDuration : 2600;
        }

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

    function runSidePortalEntrance() {
        clearIntroTimers();
        if (!portalEl || !botEl || !chatBtn) return;

        portalEl.classList.remove("is-visible", "is-open");
        if (botSpeechEl) botSpeechEl.classList.remove("is-shown");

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

        scheduleStep(() => portalEl.classList.add("is-visible"), 200);
        scheduleStep(() => portalEl.classList.add("is-open"), 480);
        scheduleStep(() => botEl.classList.add("step-emerge"), 760);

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

        scheduleStep(() => portalEl.classList.remove("is-open"), 2600);
        scheduleStep(() => portalEl.classList.remove("is-visible"), 3000);
        scheduleStep(() => botSay("Integration Lab ready!", "is-happy", 2600), 3100);
    }

    if (botEl) {
        botEl.addEventListener("click", () => {
            if (!botEl.classList.contains("is-interactive")) return;
            botSay(INT_TIPS[intTipIdx % INT_TIPS.length], "is-happy", 3200);
            intTipIdx++;
        });
        botEl.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                botEl.click();
            }
        });
    }

    window.addEventListener("mousemove", (e) => {
        gravityState.mouseX = e.clientX;
        gravityState.mouseY = e.clientY;
        gravityState.targetActive = 1;
        updateOmniBotGaze(e.clientX, e.clientY);
    });

    document.addEventListener("mouseleave", () => {
        gravityState.targetActive = 0;
        if (botEyesEl) botEyesEl.style.transform = "";
        if (pupilLeftEl) pupilLeftEl.style.transform = "";
        if (pupilRightEl) pupilRightEl.style.transform = "";
    });

    if (chatBtn && chatPanel) {
        chatBtn.addEventListener("click", () => {
            const before = getComputedStyle(chatPanel).display + "|" + chatPanel.className;
            setTimeout(() => {
                const after = getComputedStyle(chatPanel).display + "|" + chatPanel.className;
                if (before === after) chatPanel.classList.toggle("open");
            }, 25);
        });
    }

    if (chatCloseBtn && chatPanel) {
        chatCloseBtn.addEventListener("click", () => {
            chatPanel.classList.remove("open", "active");
        });
    }

    setTimeout(updateLivePreview, 80);
    window.addEventListener("load", updateLivePreview);
    runSidePortalEntrance();
});