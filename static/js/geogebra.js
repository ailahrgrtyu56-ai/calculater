/* =========================================================
   OmniMath Studio — GeoGebra 2D & 3D Studio + Traces Engine
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    // Backdrop & Dimension Controls
    const spacetimeCanvas = document.getElementById("spacetime-canvas");
    const btnMode2d = document.getElementById("btn-mode-2d");
    const btnMode3d = document.getElementById("btn-mode-3d");
    const dimBtns = document.querySelectorAll(".dim-btn");
    const cameraControlsBar = document.getElementById("camera-controls-bar");

    // Camera Buttons
    const viewIsoBtn = document.getElementById("view-iso-btn");
    const viewXyBtn = document.getElementById("view-xy-btn");
    const viewXzBtn = document.getElementById("view-xz-btn");
    const viewYzBtn = document.getElementById("view-yz-btn");
    const toggleOrbitBtn = document.getElementById("toggle-orbit-btn");

    // Viewport Elements
    const ggbLoader = document.getElementById("ggb-loader");
    const ggbElement = document.getElementById("ggb-element");
    const fallbackCanvas = document.getElementById("ggb-fallback-canvas");
    const gestureHintText = document.getElementById("gesture-hint-text");
    const resetViewBtn = document.getElementById("ggb-reset-view-btn");
    const exportPngBtn = document.getElementById("export-png-btn");

    // Composer & Equation Plotter
    const composerSubtitle = document.getElementById("composer-subtitle");
    const dimStatusBadge = document.getElementById("dim-status-badge");
    const liveKatexEl = document.getElementById("ggb-live-katex");
    const exprInput = document.getElementById("ggb-expr-input");
    const clearInputBtn = document.getElementById("ggb-clear-input-btn");
    const plotBtn = document.getElementById("ggb-plot-btn");
    const plotBtnText = document.getElementById("ggb-plot-btn-text");
    const addLayerBtn = document.getElementById("ggb-add-layer-btn");
    const clearAllBtn = document.getElementById("ggb-clear-all-btn");

    // Presets
    const presets3dList = document.getElementById("presets-3d-list");
    const presets2dList = document.getElementById("presets-2d-list");

    // Sections & Traces Lab
    const tracesLabCard = document.getElementById("traces-lab-card");
    const printTracesBtn = document.getElementById("print-traces-btn");
    const traceXyType = document.getElementById("trace-xy-type");
    const traceXzType = document.getElementById("trace-xz-type");
    const traceYzType = document.getElementById("trace-yz-type");
    const traceXyMath = document.getElementById("trace-xy-math");
    const traceXzMath = document.getElementById("trace-xz-math");
    const traceYzMath = document.getElementById("trace-yz-math");
    const toggleTraceXyBtn = document.getElementById("toggle-trace-xy");
    const toggleTraceXzBtn = document.getElementById("toggle-trace-xz");
    const toggleTraceYzBtn = document.getElementById("toggle-trace-yz");

    // Interactive Cross-Section Slicer
    const sliceAxisBtns = document.querySelectorAll(".slice-axis-btn");
    const sliceAxisPrefix = document.getElementById("slice-axis-prefix");
    const sectionKInput = document.getElementById("section-k-input");
    const applySliceBtn = document.getElementById("apply-slice-btn");
    const sectionKSlider = document.getElementById("section-k-slider");
    const toggleSectionPlaneChk = document.getElementById("toggle-section-plane");
    const liveSectionType = document.getElementById("live-section-type");
    const liveSectionMath = document.getElementById("live-section-math");
    const section2dCanvas = document.getElementById("section-2d-canvas");

    // OmniBot & Portal
    const portalEl = document.getElementById("omni-portal");
    const botEl = document.getElementById("omnibot-actor");
    const botSpeechEl = document.getElementById("omnibot-speech");
    const pupilLeftEl = document.getElementById("omni-pupil-left");
    const pupilRightEl = document.getElementById("omni-pupil-right");

    // -------------------------------------------------------
    // State Management
    // -------------------------------------------------------
    let currentDim = "3d";
    let ggbAppletApi = null;
    let useNativeEngine = false;
    let speechTimer = null;

    const LAYER_PALETTE = ["#6d28d9", "#ec4899", "#059669", "#d97706", "#2563eb"];
    let plottedLayers = [];

    // Traces & Slicer State
    const traceVisibility = { xy: true, xz: true, yz: true };
    let sliceAxis = "z";
    let sliceK = 0;
    let sliceActive = false;
    let showCuttingPlane = true;

    // 3D Camera & 2D Viewport State
    const cam3D = {
        yaw: -0.68,
        pitch: 0.44,
        zoom: 36,
        panX: 0,
        panY: 0,
        autoOrbit: false,
        dragging: false,
        panning: false,
        lastX: 0,
        lastY: 0
    };

    const view2D = {
        scale: 38,
        offsetX: 0,
        offsetY: 0,
        dragging: false,
        lastX: 0,
        lastY: 0
    };

    function botSay(text, moodClass = "is-happy", duration = 3200) {
        if (!botSpeechEl) return;
        botSpeechEl.textContent = text;
        botSpeechEl.classList.remove("is-happy", "is-error");
        if (moodClass) botSpeechEl.classList.add(moodClass);
        botSpeechEl.classList.add("is-visible");
        clearTimeout(speechTimer);
        speechTimer = setTimeout(() => {
            botSpeechEl.classList.remove("is-visible");
        }, duration);
    }

    // -------------------------------------------------------
    // 1. Spacetime Gravity Lattice Background
    // -------------------------------------------------------
    const gravityState = {
        mouseX: window.innerWidth * 0.5,
        mouseY: window.innerHeight * 0.35,
        smoothX: window.innerWidth * 0.5,
        smoothY: window.innerHeight * 0.35,
        active: 0,
        targetActive: 0
    };

    function initSpacetimeCanvas() {
        if (!spacetimeCanvas) return;
        const ctx = spacetimeCanvas.getContext("2d");
        let width = 0;
        let height = 0;

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    // 2. Math Parser & Safe Evaluator
    // -------------------------------------------------------
    function sanitizeMathJsExpr(raw) {
        if (!raw) return "0";
        let s = raw.trim();
        s = s.replace(/\^/g, "**");
        s = s.replace(/\bpi\b/gi, "Math.PI");
        s = s.replace(/\be\b/g, "Math.E");
        s = s.replace(/\bsqrt\b/gi, "Math.sqrt");
        s = s.replace(/\babs\b/gi, "Math.abs");
        s = s.replace(/\bsin\b/gi, "Math.sin");
        s = s.replace(/\bcos\b/gi, "Math.cos");
        s = s.replace(/\btan\b/gi, "Math.tan");
        s = s.replace(/\bexp\b/gi, "Math.exp");
        s = s.replace(/\bln\b/gi, "Math.log");
        s = s.replace(/\blog\b/gi, "Math.log10");
        s = s.replace(/(\d)([a-zA-Z(])/g, "$1*$2");
        s = s.replace(/(\))([a-zA-Z0-9(])/g, "$1*$2");
        return s;
    }

    function compileEquation(rawExpr) {
        const trimmed = (rawExpr || "").trim();
        if (!trimmed) return null;

        const parts = trimmed.split("=");
        if (parts.length === 1) {
            const body = sanitizeMathJsExpr(parts[0]);
            try {
                const fn = new Function("x", "y", "z", `try { return (${body}); } catch(e) { return NaN; }`);
                if (currentDim === "3d") {
                    return {
                        type: "explicit_z",
                        raw: trimmed,
                        evalZ: (x, y) => fn(x, y, 0),
                        evalF: (x, y, z) => fn(x, y, 0) - z
                    };
                }
                return {
                    type: "explicit_y",
                    raw: trimmed,
                    evalY: (x) => fn(x, 0, 0),
                    evalF: (x, y) => fn(x, 0, 0) - y
                };
            } catch (_) {
                return null;
            }
        }

        const lhsRaw = parts[0].trim();
        const rhsRaw = parts.slice(1).join("=").trim();
        const lhsJs = sanitizeMathJsExpr(lhsRaw);
        const rhsJs = sanitizeMathJsExpr(rhsRaw);

        try {
            const lhsFn = new Function("x", "y", "z", `try { return (${lhsJs}); } catch(e) { return NaN; }`);
            const rhsFn = new Function("x", "y", "z", `try { return (${rhsJs}); } catch(e) { return NaN; }`);

            if (currentDim === "3d" && lhsRaw === "z" && !/\bz\b/.test(rhsRaw)) {
                return {
                    type: "explicit_z",
                    raw: trimmed,
                    evalZ: (x, y) => rhsFn(x, y, 0),
                    evalF: (x, y, z) => rhsFn(x, y, 0) - z
                };
            }

            if (currentDim === "2d" && lhsRaw === "y" && !/\by\b/.test(rhsRaw)) {
                return {
                    type: "explicit_y",
                    raw: trimmed,
                    evalY: (x) => rhsFn(x, 0, 0),
                    evalF: (x, y) => rhsFn(x, 0, 0) - y
                };
            }

            return {
                type: "implicit",
                raw: trimmed,
                evalF: (x, y, z = 0) => lhsFn(x, y, z) - rhsFn(x, y, z)
            };
        } catch (_) {
            return null;
        }
    }

    // -------------------------------------------------------
    // 3. KaTeX Formatting & Live Preview
    // -------------------------------------------------------
    function exprToPrettyLatex(raw) {
        if (!raw || !raw.trim()) return "\\square";
        let s = raw.trim();
        s = s.replace(/\bpi\b/gi, "\\pi");
        s = s.replace(/([a-zA-Z0-9)]+)\^2\s*\/\s*(\d+(?:\.\d+)?)/g, "\\frac{$1^{2}}{$2}");
        s = s.replace(/sqrt\(([^()]+)\)/gi, "\\sqrt{$1}");
        s = s.replace(/\b(sin|cos|tan|ln|log)\b/gi, "\\$1");
        s = s.replace(/\^\(([^()]+)\)/g, "^{$1}");
        s = s.replace(/\^([a-zA-Z0-9-]+)/g, "^{$1}");
        s = s.replace(/\*/g, " \\cdot ");
        return s;
    }

    function updateLiveKatex() {
        if (!exprInput || !liveKatexEl) return;
        const lx = exprToPrettyLatex(exprInput.value);
        if (window.katex) {
            try {
                window.katex.render(lx, liveKatexEl, { throwOnError: false, displayMode: false });
            } catch (_) {
                liveKatexEl.textContent = exprInput.value;
            }
        } else {
            liveKatexEl.textContent = exprInput.value;
        }
    }

    // -------------------------------------------------------
    // 4. Calc 3 Coordinate Traces & Section Slicer Engine
    // -------------------------------------------------------
    function substituteVarInEquation(rawExpr, varName, numVal) {
        let eq = (rawExpr || "").trim();
        if (!eq.includes("=")) {
            eq = (currentDim === "3d" ? "z = " : "y = ") + eq;
        }

        const valStr = Number.isInteger(numVal) ? String(numVal) : numVal.toFixed(2).replace(/\.00$/, "");
        const reVar = new RegExp(`\\b${varName}\\b`, "g");

        if (numVal === 0) {
            let sub = eq.replace(reVar, "0");
            sub = sub.replace(/[+-]?\s*0\^2\s*\/\s*\d+(?:\.\d+)?/g, "");
            sub = sub.replace(/[+-]?\s*0\s*\/\s*\d+(?:\.\d+)?/g, "");
            sub = sub.replace(/[+-]?\s*\d*\s*\*?\s*0\^2/g, "");
            sub = sub.replace(/[+-]?\s*\d*\s*\*?\s*0(?!\.\d)/g, "");
            sub = sub.replace(/=\s*\+/g, "= ");
            sub = sub.replace(/^\s*\+\s*/g, "");
            sub = sub.replace(/\s+/g, " ").trim();
            if (sub.startsWith("=")) sub = "0 " + sub;
            if (sub.endsWith("=")) sub = sub + " 0";
            return sub;
        }
        return eq.replace(reVar, `(${valStr})`);
    }

    function classifyConicFrom2DFunc(f2d) {
        const f00 = f2d(0, 0);
        const f10 = f2d(1, 0);
        const fm10 = f2d(-1, 0);
        const f01 = f2d(0, 1);
        const f0m1 = f2d(0, -1);
        const f11 = f2d(1, 1);

        if (![f00, f10, fm10, f01, f0m1, f11].every(Number.isFinite)) {
            return "2D Curve";
        }

        const A = 0.5 * (f10 + fm10 - 2 * f00);
        const C = 0.5 * (f01 + f0m1 - 2 * f00);
        const D = 0.5 * (f10 - fm10);
        const E = 0.5 * (f01 - f0m1);
        const B = f11 - A - C - D - E - f00;

        const eps = 1e-4;
        if (Math.abs(A) < eps && Math.abs(B) < eps && Math.abs(C) < eps) {
            if (Math.abs(D) < eps && Math.abs(E) < eps) {
                return Math.abs(f00) < eps ? "Entire Plane" : "No Intersection (∅)";
            }
            return "Line";
        }

        const disc = B * B - 4 * A * C;
        if (Math.abs(disc) < eps) {
            return "Parabola";
        }
        if (disc > eps) {
            const det3 =
                A * (C * f00 - (E * E) / 4) -
                (B / 2) * ((B / 2) * f00 - (D * E) / 4) +
                (D / 2) * ((B / 2) * (E / 2) - C * (D / 2));
            return Math.abs(det3) < 1e-3 ? "Intersecting Lines" : "Hyperbola";
        }
        const u0 = -D / (2 * A || 1);
        const v0 = -E / (2 * C || 1);
        const fCenter = f2d(u0, v0);
        if (A * fCenter > 1e-3) {
            return "No Intersection (∅)";
        }
        if (Math.abs(fCenter) <= 1e-3) {
            return "Single Point";
        }
        return Math.abs(A - C) < eps && Math.abs(B) < eps ? "Circle" : "Ellipse";
    }

    function renderMathSlot(el, latexStr) {
        if (!el) return;
        if (window.katex) {
            try {
                window.katex.render(latexStr, el, { throwOnError: false, displayMode: false });
            } catch (_) {
                el.textContent = latexStr;
            }
        } else {
            el.textContent = latexStr;
        }
    }

    function draw2DSectionProfile(f2d, uLabel, vLabel, colorHex) {
        if (!section2dCanvas) return;
        const ctx = section2dCanvas.getContext("2d");
        const rect = section2dCanvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const W = Math.max(240, Math.floor(rect.width || 280));
        const H = 150;
        if (section2dCanvas.width !== Math.floor(W * dpr) || section2dCanvas.height !== Math.floor(H * dpr)) {
            section2dCanvas.width = Math.floor(W * dpr);
            section2dCanvas.height = Math.floor(H * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);

        const cx = W * 0.5;
        const cy = H * 0.5;
        const range = 5.0;
        const scaleX = (W - 28) / (2 * range);
        const scaleY = (H - 24) / (2 * range);
        const sc = Math.min(scaleX, scaleY);

        ctx.strokeStyle = "rgba(221, 214, 254, 0.12)";
        ctx.lineWidth = 1;
        for (let g = -5; g <= 5; g++) {
            ctx.beginPath();
            ctx.moveTo(cx + g * sc, 6);
            ctx.lineTo(cx + g * sc, H - 6);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(10, cy - g * sc);
            ctx.lineTo(W - 10, cy - g * sc);
            ctx.stroke();
        }

        ctx.strokeStyle = "rgba(221, 214, 254, 0.42)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(10, cy);
        ctx.lineTo(W - 10, cy);
        ctx.moveTo(cx, 6);
        ctx.lineTo(cx, H - 6);
        ctx.stroke();

        ctx.fillStyle = "#ddd6fe";
        ctx.font = "bold 11px Consolas, monospace";
        ctx.fillText(uLabel, W - 18, cy - 5);
        ctx.fillText(vLabel, cx + 6, 15);

        if (!f2d) {
            ctx.fillStyle = "rgba(221, 214, 254, 0.55)";
            ctx.font = "600 11.5px Segoe UI, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("2D Cross-Section Preview will appear here", cx, cy + 4);
            ctx.textAlign = "start";
            return;
        }

        const N = 56;
        const step = (2 * range) / N;
        const grid = Array.from({ length: N + 1 }, (_, i) =>
            Array.from({ length: N + 1 }, (_, j) => {
                const u = -range + i * step;
                const v = -range + j * step;
                return f2d(u, v);
            })
        );

        const toPxX = (u) => cx + u * sc;
        const toPxY = (v) => cy - v * sc;

        ctx.strokeStyle = colorHex || "#f472b6";
        ctx.lineWidth = 2.6;
        ctx.beginPath();

        for (let i = 0; i < N; i++) {
            for (let j = 0; j < N; j++) {
                const u0 = -range + i * step;
                const v0 = -range + j * step;
                const v00 = grid[i][j];
                const v10 = grid[i + 1][j];
                const v11 = grid[i + 1][j + 1];
                const v01 = grid[i][j + 1];

                if (![v00, v10, v11, v01].every(Number.isFinite)) continue;

                const pts = [];
                if ((v00 <= 0 && v10 > 0) || (v00 > 0 && v10 <= 0)) {
                    const t = v00 / (v00 - v10);
                    pts.push([u0 + t * step, v0]);
                }
                if ((v10 <= 0 && v11 > 0) || (v10 > 0 && v11 <= 0)) {
                    const t = v10 / (v10 - v11);
                    pts.push([u0 + step, v0 + t * step]);
                }
                if ((v01 <= 0 && v11 > 0) || (v01 > 0 && v11 <= 0)) {
                    const t = v01 / (v01 - v11);
                    pts.push([u0 + t * step, v0 + step]);
                }
                if ((v00 <= 0 && v01 > 0) || (v00 > 0 && v01 <= 0)) {
                    const t = v00 / (v00 - v01);
                    pts.push([u0, v0 + t * step]);
                }

                if (pts.length >= 2) {
                    ctx.moveTo(toPxX(pts[0][0]), toPxY(pts[0][1]));
                    ctx.lineTo(toPxX(pts[1][0]), toPxY(pts[1][1]));
                }
            }
        }
        ctx.stroke();
    }

    function updateTracesAndSectionsInspector() {
        if (!tracesLabCard) return;
        if (currentDim !== "3d") {
            tracesLabCard.classList.add("is-hidden");
            return;
        }
        tracesLabCard.classList.remove("is-hidden");
        if (sliceAxisPrefix) sliceAxisPrefix.textContent = `${sliceAxis} =`;

        const activeLayer = plottedLayers[plottedLayers.length - 1];
        if (!activeLayer || !activeLayer.expr) {
            if (traceXyType) traceXyType.textContent = "—";
            if (traceXzType) traceXzType.textContent = "—";
            if (traceYzType) traceYzType.textContent = "—";
            if (traceXyMath) traceXyMath.textContent = "Plot a 3D surface above to inspect trace";
            if (traceXzMath) traceXzMath.textContent = "Plot a 3D surface above to inspect trace";
            if (traceYzMath) traceYzMath.textContent = "Plot a 3D surface above to inspect trace";

            if (liveSectionType) liveSectionType.textContent = "Waiting for Surface & k";
            if (liveSectionMath) liveSectionMath.textContent = "";
            draw2DSectionProfile(null, sliceAxis === "x" ? "y" : "x", sliceAxis === "z" ? "y" : "z");
            return;
        }

        const raw = activeLayer.expr;
        const compiled = compileEquation(raw);

        const xyEq = substituteVarInEquation(raw, "z", 0);
        const xzEq = substituteVarInEquation(raw, "y", 0);
        const yzEq = substituteVarInEquation(raw, "x", 0);

        renderMathSlot(traceXyMath, exprToPrettyLatex(xyEq));
        renderMathSlot(traceXzMath, exprToPrettyLatex(xzEq));
        renderMathSlot(traceYzMath, exprToPrettyLatex(yzEq));

        if (compiled) {
            if (traceXyType) traceXyType.textContent = classifyConicFrom2DFunc((x, y) => compiled.evalF(x, y, 0));
            if (traceXzType) traceXzType.textContent = classifyConicFrom2DFunc((x, z) => compiled.evalF(x, 0, z));
            if (traceYzType) traceYzType.textContent = classifyConicFrom2DFunc((y, z) => compiled.evalF(0, y, z));
        }

        const rawKStr = sectionKInput ? (sectionKInput.value || "").trim() : "";
        const hasValidK = rawKStr !== "" && Number.isFinite(parseFloat(rawKStr));
        const uLbl = sliceAxis === "x" ? "y" : "x";
        const vLbl = sliceAxis === "z" ? "y" : "z";

        if (!hasValidK) {
            sliceActive = false;
            if (liveSectionType) liveSectionType.textContent = `Enter a value for ${sliceAxis} above to slice`;
            if (liveSectionMath) liveSectionMath.textContent = "";
            draw2DSectionProfile(null, uLbl, vLbl);
            syncTracesToGeoGebraApplet();
            return;
        }

        sliceActive = true;
        sliceK = parseFloat(rawKStr);
        const kFormatted = Number.isInteger(sliceK) ? String(sliceK) : sliceK.toFixed(2).replace(/0$/, "");

        const sliceEq = substituteVarInEquation(raw, sliceAxis, sliceK);
        renderMathSlot(liveSectionMath, exprToPrettyLatex(sliceEq));

        if (compiled) {
            let f2d = null;
            if (sliceAxis === "z") {
                f2d = (x, y) => compiled.evalF(x, y, sliceK);
            } else if (sliceAxis === "y") {
                f2d = (x, z) => compiled.evalF(x, sliceK, z);
            } else {
                f2d = (y, z) => compiled.evalF(sliceK, y, z);
            }
            const conicLabel = classifyConicFrom2DFunc(f2d);
            if (liveSectionType) liveSectionType.textContent = `${conicLabel} at ${sliceAxis} = ${kFormatted}`;
            draw2DSectionProfile(f2d, uLbl, vLbl, "#f472b6");
        }

        syncTracesToGeoGebraApplet();
    }

    // -------------------------------------------------------
    // 5. Native 2D/3D Engine + GeoGebra Applet Integration
    // -------------------------------------------------------
    function project3D(x, y, z, cx, cy) {
        const cosY = Math.cos(cam3D.yaw);
        const sinY = Math.sin(cam3D.yaw);
        const rx = x * cosY - y * sinY;
        const ry = x * sinY + y * cosY;

        const cosP = Math.cos(cam3D.pitch);
        const sinP = Math.sin(cam3D.pitch);
        const py = ry * cosP - z * sinP;
        const pz = ry * sinP + z * cosP;

        const perspective = 18 / (18 + py * 0.22);
        const sx = cx + cam3D.panX + rx * cam3D.zoom * perspective;
        const sy = cy + cam3D.panY - pz * cam3D.zoom * perspective;
        return { sx, sy, depth: py };
    }

    function drawContourSliceIn3D(ctx, cx, cy, f2d, mapTo3D, color, lineWidth = 2.6, dash = []) {
        const range = 4.6;
        const N = 42;
        const step = (2 * range) / N;

        const vals = Array.from({ length: N + 1 }, (_, i) =>
            Array.from({ length: N + 1 }, (_, j) => f2d(-range + i * step, -range + j * step))
        );

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.setLineDash(dash);
        ctx.beginPath();

        for (let i = 0; i < N; i++) {
            for (let j = 0; j < N; j++) {
                const u0 = -range + i * step;
                const v0 = -range + j * step;
                const v00 = vals[i][j];
                const v10 = vals[i + 1][j];
                const v11 = vals[i + 1][j + 1];
                const v01 = vals[i][j + 1];
                if (![v00, v10, v11, v01].every(Number.isFinite)) continue;

                const pts = [];
                if ((v00 <= 0 && v10 > 0) || (v00 > 0 && v10 <= 0)) {
                    const t = v00 / (v00 - v10);
                    pts.push(mapTo3D(u0 + t * step, v0));
                }
                if ((v10 <= 0 && v11 > 0) || (v10 > 0 && v11 <= 0)) {
                    const t = v10 / (v10 - v11);
                    pts.push(mapTo3D(u0 + step, v0 + t * step));
                }
                if ((v01 <= 0 && v11 > 0) || (v01 > 0 && v11 <= 0)) {
                    const t = v01 / (v01 - v11);
                    pts.push(mapTo3D(u0 + t * step, v0 + step));
                }
                if ((v00 <= 0 && v01 > 0) || (v00 > 0 && v01 <= 0)) {
                    const t = v00 / (v00 - v01);
                    pts.push(mapTo3D(u0, v0 + t * step));
                }

                if (pts.length >= 2) {
                    const p0 = project3D(pts[0][0], pts[0][1], pts[0][2], cx, cy);
                    const p1 = project3D(pts[1][0], pts[1][1], pts[1][2], cx, cy);
                    ctx.moveTo(p0.sx, p0.sy);
                    ctx.lineTo(p1.sx, p1.sy);
                }
            }
        }
        ctx.stroke();
        ctx.restore();
    }

    function renderNative3DScene(ctx, W, H) {
        const cx = W * 0.5;
        const cy = H * 0.53;

        ctx.strokeStyle = "rgba(109, 40, 217, 0.11)";
        ctx.lineWidth = 1;
        for (let g = -4; g <= 4; g++) {
            const a1 = project3D(g, -4, 0, cx, cy);
            const a2 = project3D(g, 4, 0, cx, cy);
            ctx.beginPath();
            ctx.moveTo(a1.sx, a1.sy);
            ctx.lineTo(a2.sx, a2.sy);
            ctx.stroke();

            const b1 = project3D(-4, g, 0, cx, cy);
            const b2 = project3D(4, g, 0, cx, cy);
            ctx.beginPath();
            ctx.moveTo(b1.sx, b1.sy);
            ctx.lineTo(b2.sx, b2.sy);
            ctx.stroke();
        }

        const axes = [
            { from: [-4.6, 0, 0], to: [4.8, 0, 0], color: "#ef4444", label: "x" },
            { from: [0, -4.6, 0], to: [0, 4.8, 0], color: "#10b981", label: "y" },
            { from: [0, 0, -4.6], to: [0, 0, 4.8], color: "#3b82f6", label: "z" }
        ];
        axes.forEach((ax) => {
            const p0 = project3D(ax.from[0], ax.from[1], ax.from[2], cx, cy);
            const p1 = project3D(ax.to[0], ax.to[1], ax.to[2], cx, cy);
            ctx.strokeStyle = ax.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(p0.sx, p0.sy);
            ctx.lineTo(p1.sx, p1.sy);
            ctx.stroke();

            ctx.fillStyle = ax.color;
            ctx.font = "bold 13px Consolas, monospace";
            ctx.fillText(ax.label, p1.sx + 6, p1.sy + 4);
        });

        if (plottedLayers.length === 0) {
            ctx.fillStyle = "rgba(93, 78, 120, 0.72)";
            ctx.font = "700 13px Segoe UI, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("Empty 3D Space — Enter an equation on the right and click Plot Surface", cx, H - 22);
            ctx.textAlign = "start";
            return;
        }

        plottedLayers.forEach((layer) => {
            if (!layer.visible) return;
            const compiled = compileEquation(layer.expr);
            if (!compiled) return;

            if (compiled.type === "explicit_z") {
                const R = 4.0;
                const steps = 26;
                const d = (2 * R) / steps;
                const pts = Array.from({ length: steps + 1 }, (_, i) =>
                    Array.from({ length: steps + 1 }, (_, j) => {
                        const x = -R + i * d;
                        const y = -R + j * d;
                        const z = compiled.evalZ(x, y);
                        if (!Number.isFinite(z) || Math.abs(z) > 6.5) return null;
                        return project3D(x, y, z, cx, cy);
                    })
                );

                ctx.fillStyle = "rgba(124, 58, 237, 0.14)";
                ctx.strokeStyle = layer.color;
                ctx.lineWidth = 1.05;

                for (let i = 0; i < steps; i++) {
                    for (let j = 0; j < steps; j++) {
                        const p00 = pts[i][j];
                        const p10 = pts[i + 1][j];
                        const p11 = pts[i + 1][j + 1];
                        const p01 = pts[i][j + 1];
                        if (!p00 || !p10 || !p11 || !p01) continue;

                        ctx.beginPath();
                        ctx.moveTo(p00.sx, p00.sy);
                        ctx.lineTo(p10.sx, p10.sy);
                        ctx.lineTo(p11.sx, p11.sy);
                        ctx.lineTo(p01.sx, p01.sy);
                        ctx.closePath();
                        ctx.fill();
                        ctx.stroke();
                    }
                }
            } else {
                const levels = [-3.6, -2.8, -2.0, -1.2, -0.5, 0.5, 1.2, 2.0, 2.8, 3.6];
                levels.forEach((lvl) => {
                    drawContourSliceIn3D(
                        ctx,
                        cx,
                        cy,
                        (x, y) => compiled.evalF(x, y, lvl),
                        (x, y) => [x, y, lvl],
                        "rgba(124, 58, 237, 0.42)",
                        1.4
                    );
                    drawContourSliceIn3D(
                        ctx,
                        cx,
                        cy,
                        (x, z) => compiled.evalF(x, lvl, z),
                        (x, z) => [x, lvl, z],
                        "rgba(139, 92, 246, 0.32)",
                        1.2
                    );
                    drawContourSliceIn3D(
                        ctx,
                        cx,
                        cy,
                        (y, z) => compiled.evalF(lvl, y, z),
                        (y, z) => [lvl, y, z],
                        "rgba(167, 139, 250, 0.28)",
                        1.1
                    );
                });
            }
        });

        // Coordinate Traces (xy, xz, yz) on the Primary Surface
        const primaryLayer = plottedLayers[plottedLayers.length - 1];
        const primaryCompiled = primaryLayer ? compileEquation(primaryLayer.expr) : null;

        if (primaryCompiled) {
            if (traceVisibility.xy) {
                drawContourSliceIn3D(ctx, cx, cy, (x, y) => primaryCompiled.evalF(x, y, 0), (x, y) => [x, y, 0], "#6d28d9", 2.8);
            }
            if (traceVisibility.xz) {
                drawContourSliceIn3D(ctx, cx, cy, (x, z) => primaryCompiled.evalF(x, 0, z), (x, z) => [x, 0, z], "#ec4899", 2.8);
            }
            if (traceVisibility.yz) {
                drawContourSliceIn3D(ctx, cx, cy, (y, z) => primaryCompiled.evalF(0, y, z), (y, z) => [0, y, z], "#059669", 2.8);
            }

            // Interactive Slicing Plane & Cross-Section Loop
            if (sliceActive) {
                if (showCuttingPlane) {
                    const R = 4.2;
                    let corners = [];
                    if (sliceAxis === "z") {
                        corners = [[-R, -R, sliceK], [R, -R, sliceK], [R, R, sliceK], [-R, R, sliceK]];
                    } else if (sliceAxis === "y") {
                        corners = [[-R, sliceK, -R], [R, sliceK, -R], [R, sliceK, R], [-R, sliceK, R]];
                    } else {
                        corners = [[sliceK, -R, -R], [sliceK, R, -R], [sliceK, R, R], [sliceK, -R, R]];
                    }

                    const projCorners = corners.map((c) => project3D(c[0], c[1], c[2], cx, cy));
                    ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
                    ctx.strokeStyle = "rgba(245, 158, 11, 0.72)";
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    projCorners.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                }

                if (sliceAxis === "z") {
                    drawContourSliceIn3D(ctx, cx, cy, (x, y) => primaryCompiled.evalF(x, y, sliceK), (x, y) => [x, y, sliceK], "#f59e0b", 3.5);
                } else if (sliceAxis === "y") {
                    drawContourSliceIn3D(ctx, cx, cy, (x, z) => primaryCompiled.evalF(x, sliceK, z), (x, z) => [x, sliceK, z], "#f59e0b", 3.5);
                } else {
                    drawContourSliceIn3D(ctx, cx, cy, (y, z) => primaryCompiled.evalF(sliceK, y, z), (y, z) => [sliceK, y, z], "#f59e0b", 3.5);
                }
            }
        }
    }

    function renderNative2DScene(ctx, W, H) {
        const cx = W * 0.5 + view2D.offsetX;
        const cy = H * 0.5 + view2D.offsetY;
        const sc = view2D.scale;

        const xMin = Math.floor(-cx / sc) - 1;
        const xMax = Math.ceil((W - cx) / sc) + 1;
        const yMin = Math.floor(-(H - cy) / sc) - 1;
        const yMax = Math.ceil(cy / sc) + 1;

        ctx.strokeStyle = "rgba(109, 40, 217, 0.11)";
        ctx.lineWidth = 1;
        for (let gx = xMin; gx <= xMax; gx++) {
            const sx = cx + gx * sc;
            ctx.beginPath();
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx, H);
            ctx.stroke();
        }
        for (let gy = yMin; gy <= yMax; gy++) {
            const sy = cy - gy * sc;
            ctx.beginPath();
            ctx.moveTo(0, sy);
            ctx.lineTo(W, sy);
            ctx.stroke();
        }

        ctx.strokeStyle = "#4c1d95";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(W, cy);
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, H);
        ctx.stroke();

        ctx.fillStyle = "#5d4e78";
        ctx.font = "bold 11px Consolas, monospace";
        for (let gx = xMin; gx <= xMax; gx++) {
            if (gx === 0) continue;
            ctx.fillText(String(gx), cx + gx * sc - 4, cy + 14);
        }
        for (let gy = yMin; gy <= yMax; gy++) {
            if (gy === 0) continue;
            ctx.fillText(String(gy), cx + 6, cy - gy * sc + 4);
        }

        if (plottedLayers.length === 0) {
            ctx.fillStyle = "rgba(93, 78, 120, 0.72)";
            ctx.font = "700 13px Segoe UI, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("Empty 2D Plane — Enter an equation on the right and click Plot Curve", W * 0.5, H - 22);
            ctx.textAlign = "start";
            return;
        }

        plottedLayers.forEach((layer) => {
            if (!layer.visible) return;
            const compiled = compileEquation(layer.expr);
            if (!compiled) return;

            ctx.strokeStyle = layer.color;
            ctx.lineWidth = 2.8;

            if (compiled.type === "explicit_y") {
                ctx.beginPath();
                let started = false;
                for (let px = 0; px <= W; px += 2) {
                    const x = (px - cx) / sc;
                    const y = compiled.evalY(x);
                    if (!Number.isFinite(y) || Math.abs(y) > 40) {
                        started = false;
                        continue;
                    }
                    const py = cy - y * sc;
                    if (!started) {
                        ctx.moveTo(px, py);
                        started = true;
                    } else {
                        ctx.lineTo(px, py);
                    }
                }
                ctx.stroke();
            } else {
                const stepPx = 8;
                const cols = Math.ceil(W / stepPx) + 1;
                const rows = Math.ceil(H / stepPx) + 1;
                const grid = Array.from({ length: cols }, (_, i) =>
                    Array.from({ length: rows }, (_, j) => {
                        const x = (i * stepPx - cx) / sc;
                        const y = (cy - j * stepPx) / sc;
                        return compiled.evalF(x, y, 0);
                    })
                );

                ctx.beginPath();
                for (let i = 0; i < cols - 1; i++) {
                    for (let j = 0; j < rows - 1; j++) {
                        const px0 = i * stepPx;
                        const py0 = j * stepPx;
                        const v00 = grid[i][j];
                        const v10 = grid[i + 1][j];
                        const v11 = grid[i + 1][j + 1];
                        const v01 = grid[i][j + 1];
                        if (![v00, v10, v11, v01].every(Number.isFinite)) continue;

                        const pts = [];
                        if ((v00 <= 0 && v10 > 0) || (v00 > 0 && v10 <= 0)) {
                            const t = v00 / (v00 - v10);
                            pts.push([px0 + t * stepPx, py0]);
                        }
                        if ((v10 <= 0 && v11 > 0) || (v10 > 0 && v11 <= 0)) {
                            const t = v10 / (v10 - v11);
                            pts.push([px0 + stepPx, py0 + t * stepPx]);
                        }
                        if ((v01 <= 0 && v11 > 0) || (v01 > 0 && v11 <= 0)) {
                            const t = v01 / (v01 - v11);
                            pts.push([px0 + t * stepPx, py0 + stepPx]);
                        }
                        if ((v00 <= 0 && v01 > 0) || (v00 > 0 && v01 <= 0)) {
                            const t = v00 / (v00 - v01);
                            pts.push([px0, py0 + t * stepPx]);
                        }
                        if (pts.length >= 2) {
                            ctx.moveTo(pts[0][0], pts[0][1]);
                            ctx.lineTo(pts[1][0], pts[1][1]);
                        }
                    }
                }
                ctx.stroke();
            }
        });
    }

    function startNativeViewportLoop() {
        if (!fallbackCanvas) return;
        const ctx = fallbackCanvas.getContext("2d");

        function frame() {
            if (useNativeEngine) {
                const rect = fallbackCanvas.getBoundingClientRect();
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const targetW = Math.max(1, Math.floor(rect.width * dpr));
                const targetH = Math.max(1, Math.floor(rect.height * dpr));
                if (fallbackCanvas.width !== targetW || fallbackCanvas.height !== targetH) {
                    fallbackCanvas.width = targetW;
                    fallbackCanvas.height = targetH;
                }
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                ctx.clearRect(0, 0, rect.width, rect.height);

                if (currentDim === "3d") {
                    if (cam3D.autoOrbit && !cam3D.dragging) {
                        cam3D.yaw += 0.008;
                    }
                    renderNative3DScene(ctx, rect.width, rect.height);
                } else {
                    renderNative2DScene(ctx, rect.width, rect.height);
                }
            }
            requestAnimationFrame(frame);
        }

        requestAnimationFrame(frame);
    }

    startNativeViewportLoop();

    // Mouse & Touch Gestures
    if (fallbackCanvas) {
        fallbackCanvas.addEventListener("contextmenu", (e) => e.preventDefault());

        fallbackCanvas.addEventListener("mousedown", (e) => {
            if (currentDim === "3d") {
                if (e.button === 2 || e.shiftKey) {
                    cam3D.panning = true;
                } else {
                    cam3D.dragging = true;
                }
                cam3D.lastX = e.clientX;
                cam3D.lastY = e.clientY;
            } else {
                view2D.dragging = true;
                view2D.lastX = e.clientX;
                view2D.lastY = e.clientY;
            }
        });

        window.addEventListener("mousemove", (e) => {
            if (currentDim === "3d") {
                if (cam3D.dragging) {
                    const dx = e.clientX - cam3D.lastX;
                    const dy = e.clientY - cam3D.lastY;
                    cam3D.yaw += dx * 0.009;
                    cam3D.pitch = Math.max(-1.45, Math.min(1.45, cam3D.pitch + dy * 0.009));
                    cam3D.lastX = e.clientX;
                    cam3D.lastY = e.clientY;
                } else if (cam3D.panning) {
                    cam3D.panX += e.clientX - cam3D.lastX;
                    cam3D.panY += e.clientY - cam3D.lastY;
                    cam3D.lastX = e.clientX;
                    cam3D.lastY = e.clientY;
                }
            } else if (view2D.dragging) {
                view2D.offsetX += e.clientX - view2D.lastX;
                view2D.offsetY += e.clientY - view2D.lastY;
                view2D.lastX = e.clientX;
                view2D.lastY = e.clientY;
            }
        });

        window.addEventListener("mouseup", () => {
            cam3D.dragging = false;
            cam3D.panning = false;
            view2D.dragging = false;
        });

        fallbackCanvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.09 : 0.91;
            if (currentDim === "3d") {
                cam3D.zoom = Math.max(14, Math.min(110, cam3D.zoom * factor));
            } else {
                view2D.scale = Math.max(12, Math.min(150, view2D.scale * factor));
            }
        }, { passive: false });

        let lastTouchDist = null;
        fallbackCanvas.addEventListener("touchstart", (e) => {
            if (e.touches.length === 1) {
                const t = e.touches[0];
                cam3D.dragging = true;
                cam3D.lastX = t.clientX;
                cam3D.lastY = t.clientY;
                view2D.dragging = true;
                view2D.lastX = t.clientX;
                view2D.lastY = t.clientY;
            } else if (e.touches.length === 2) {
                lastTouchDist = Math.hypot(
                    e.touches[0].clientX - e.touches[1].clientX,
                    e.touches[0].clientY - e.touches[1].clientY
                );
            }
        }, { passive: true });

        fallbackCanvas.addEventListener("touchmove", (e) => {
            e.preventDefault();
            if (e.touches.length === 1) {
                const t = e.touches[0];
                if (currentDim === "3d" && cam3D.dragging) {
                    cam3D.yaw += (t.clientX - cam3D.lastX) * 0.01;
                    cam3D.pitch = Math.max(-1.45, Math.min(1.45, cam3D.pitch + (t.clientY - cam3D.lastY) * 0.01));
                    cam3D.lastX = t.clientX;
                    cam3D.lastY = t.clientY;
                } else if (currentDim === "2d" && view2D.dragging) {
                    view2D.offsetX += t.clientX - view2D.lastX;
                    view2D.offsetY += t.clientY - view2D.lastY;
                    view2D.lastX = t.clientX;
                    view2D.lastY = t.clientY;
                }
            } else if (e.touches.length === 2 && lastTouchDist) {
                const newDist = Math.hypot(
                    e.touches[0].clientX - e.touches[1].clientX,
                    e.touches[0].clientY - e.touches[1].clientY
                );
                const ratio = newDist / lastTouchDist;
                if (currentDim === "3d") {
                    cam3D.zoom = Math.max(14, Math.min(110, cam3D.zoom * ratio));
                } else {
                    view2D.scale = Math.max(12, Math.min(150, view2D.scale * ratio));
                }
                lastTouchDist = newDist;
            }
        }, { passive: false });

        fallbackCanvas.addEventListener("touchend", () => {
            cam3D.dragging = false;
            view2D.dragging = false;
            lastTouchDist = null;
        });
    }

    // -------------------------------------------------------
    // 6. Official GeoGebra Applet Integration
    // -------------------------------------------------------
    function activateNativeEngineImmediately() {
        useNativeEngine = true;
        if (fallbackCanvas) fallbackCanvas.classList.remove("is-hidden");
        if (ggbElement) ggbElement.classList.add("is-hidden");
        if (ggbLoader) ggbLoader.classList.add("is-hidden");
    }

    function syncLayersToGeoGebraApplet() {
        if (!ggbAppletApi || useNativeEngine) return;
        try {
            ggbAppletApi.reset();
            if (plottedLayers.length === 0) return;

            plottedLayers.forEach((layer, idx) => {
                if (!layer.visible) return;
                const name = `S${idx + 1}`;
                ggbAppletApi.evalCommand(`${name}: ${layer.expr}`);
                if (ggbAppletApi.exists(name)) {
                    ggbAppletApi.setColor(name, 109, 40, 217);
                }
            });
            syncTracesToGeoGebraApplet();
        } catch (_) {}
    }

    function syncTracesToGeoGebraApplet() {
        if (!ggbAppletApi || useNativeEngine || currentDim !== "3d") return;
        try {
            const primary = plottedLayers[plottedLayers.length - 1];
            if (!primary || !ggbAppletApi.exists("S1")) return;

            const objType = (ggbAppletApi.getObjectType("S1") || "").toLowerCase();
            if (objType !== "quadric" && objType !== "polyhedron") {
                return;
            }

            ggbAppletApi.evalCommand("PlaneXY: z = 0");
            ggbAppletApi.setVisible("PlaneXY", false);
            ggbAppletApi.evalCommand("TraceXY = IntersectPath(PlaneXY, S1)");
            if (ggbAppletApi.exists("TraceXY")) {
                ggbAppletApi.setColor("TraceXY", 109, 40, 217);
                ggbAppletApi.setVisible("TraceXY", traceVisibility.xy);
            }

            ggbAppletApi.evalCommand("PlaneXZ: y = 0");
            ggbAppletApi.setVisible("PlaneXZ", false);
            ggbAppletApi.evalCommand("TraceXZ = IntersectPath(PlaneXZ, S1)");
            if (ggbAppletApi.exists("TraceXZ")) {
                ggbAppletApi.setColor("TraceXZ", 236, 72, 153);
                ggbAppletApi.setVisible("TraceXZ", traceVisibility.xz);
            }

            ggbAppletApi.evalCommand("PlaneYZ: x = 0");
            ggbAppletApi.setVisible("PlaneYZ", false);
            ggbAppletApi.evalCommand("TraceYZ = IntersectPath(PlaneYZ, S1)");
            if (ggbAppletApi.exists("TraceYZ")) {
                ggbAppletApi.setColor("TraceYZ", 5, 150, 105);
                ggbAppletApi.setVisible("TraceYZ", traceVisibility.yz);
            }

            if (sliceActive) {
                ggbAppletApi.evalCommand(`SlicePlane: ${sliceAxis} = ${sliceK}`);
                if (ggbAppletApi.exists("SlicePlane")) {
                    ggbAppletApi.setVisible("SlicePlane", showCuttingPlane);
                }
                ggbAppletApi.evalCommand("LiveSection = IntersectPath(SlicePlane, S1)");
                if (ggbAppletApi.exists("LiveSection")) {
                    ggbAppletApi.setColor("LiveSection", 245, 158, 11);
                    ggbAppletApi.setVisible("LiveSection", true);
                }
            } else {
                if (ggbAppletApi.exists("SlicePlane")) ggbAppletApi.setVisible("SlicePlane", false);
                if (ggbAppletApi.exists("LiveSection")) ggbAppletApi.setVisible("LiveSection", false);
            }
        } catch (_) {}
    }

    function initGeoGebraEngine(dim) {
        activateNativeEngineImmediately();

        if (typeof window.GGBApplet === "function" && navigator.onLine && ggbElement) {
            const params = {
                appName: dim === "3d" ? "3d" : "graphing",
                width: ggbElement.clientWidth || 720,
                height: ggbElement.clientHeight || 520,
                showToolBar: false,
                showAlgebraInput: false,
                showMenuBar: false,
                enableRightClick: true,
                enableShiftDragZoom: true,
                showResetIcon: false,
                language: "en",
                appletOnLoad: function (api) {
                    ggbAppletApi = api;
                    window.ggbApplet = api;
                    useNativeEngine = false;
                    ggbElement.classList.remove("is-hidden");
                    if (fallbackCanvas) fallbackCanvas.classList.add("is-hidden");
                    if (ggbLoader) ggbLoader.classList.add("is-hidden");
                    syncLayersToGeoGebraApplet();
                }
            };
            try {
                const applet = new window.GGBApplet(params, true);
                applet.inject("ggb-element");
            } catch (_) {
                activateNativeEngineImmediately();
            }
        }
    }

    // -------------------------------------------------------
    // 7. Dimension Switcher (2D vs 3D) & Camera / Reset / PNG
    // -------------------------------------------------------
    function switchDimension(dim) {
        currentDim = dim;
        dimBtns.forEach((btn) => btn.classList.toggle("is-active", btn.dataset.dim === dim));

        if (dim === "3d") {
            if (cameraControlsBar) cameraControlsBar.classList.remove("is-hidden");
            if (dimStatusBadge) dimStatusBadge.textContent = "3D SURFACE";
            if (composerSubtitle) composerSubtitle.textContent = "Enter any 3D surface z = f(x,y) or implicit F(x,y,z) = c";
            if (exprInput) exprInput.placeholder = "Type 3D equation, e.g. x^2/9 + y^2/4 + z^2/16 = 1";
            if (plotBtnText) plotBtnText.textContent = "✦ Plot Surface";
            if (presets3dList) presets3dList.classList.remove("is-hidden");
            if (presets2dList) presets2dList.classList.add("is-hidden");
            if (gestureHintText) gestureHintText.textContent = "Drag: Rotate 360° · Scroll: Zoom · Right-Drag / 2-Finger: Pan";
            if (tracesLabCard) tracesLabCard.classList.remove("is-hidden");
        } else {
            if (cameraControlsBar) cameraControlsBar.classList.add("is-hidden");
            cam3D.autoOrbit = false;
            if (toggleOrbitBtn) toggleOrbitBtn.classList.remove("is-orbiting");
            if (dimStatusBadge) dimStatusBadge.textContent = "2D CURVE";
            if (composerSubtitle) composerSubtitle.textContent = "Enter any 2D function y = f(x) or implicit curve F(x,y) = c";
            if (exprInput) exprInput.placeholder = "Type 2D equation, e.g. x^2/25 + y^2/9 = 1 or y = sin(x)";
            if (plotBtnText) plotBtnText.textContent = "✦ Plot Curve";
            if (presets3dList) presets3dList.classList.add("is-hidden");
            if (presets2dList) presets2dList.classList.remove("is-hidden");
            if (gestureHintText) gestureHintText.textContent = "Drag: Pan Canvas · Scroll / Pinch: Zoom In & Out";
            if (tracesLabCard) tracesLabCard.classList.add("is-hidden");
        }

        plottedLayers = [];
        if (exprInput) exprInput.value = "";
        if (sectionKInput) sectionKInput.value = "";
        sliceActive = false;
        document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("is-active"));

        updateLiveKatex();
        updateTracesAndSectionsInspector();
        initGeoGebraEngine(dim);
    }

    if (btnMode2d) btnMode2d.addEventListener("click", () => switchDimension("2d"));
    if (btnMode3d) btnMode3d.addEventListener("click", () => switchDimension("3d"));

    function setGeoGebra3DCamera(vx, vy, vz) {
        if (!ggbAppletApi || useNativeEngine) return;
        try {
            ggbAppletApi.evalCommand(`SetViewDirection((${vx}, ${vy}, ${vz}))`);
        } catch (_) {}
    }

    if (viewIsoBtn) {
        viewIsoBtn.addEventListener("click", () => {
            cam3D.yaw = -0.68;
            cam3D.pitch = 0.44;
            cam3D.panX = 0;
            cam3D.panY = 0;
            setGeoGebra3DCamera(-1, -1, -0.7);
        });
    }
    if (viewXyBtn) {
        viewXyBtn.addEventListener("click", () => {
            cam3D.yaw = 0;
            cam3D.pitch = 1.44;
            setGeoGebra3DCamera(0, 0, -1);
        });
    }
    if (viewXzBtn) {
        viewXzBtn.addEventListener("click", () => {
            cam3D.yaw = 0;
            cam3D.pitch = 0.02;
            setGeoGebra3DCamera(0, 1, 0);
        });
    }
    if (viewYzBtn) {
        viewYzBtn.addEventListener("click", () => {
            cam3D.yaw = -Math.PI / 2;
            cam3D.pitch = 0.02;
            setGeoGebra3DCamera(-1, 0, 0);
        });
    }
    if (toggleOrbitBtn) {
        toggleOrbitBtn.addEventListener("click", () => {
            cam3D.autoOrbit = !cam3D.autoOrbit;
            toggleOrbitBtn.classList.toggle("is-orbiting", cam3D.autoOrbit);
            if (ggbAppletApi && !useNativeEngine) {
                try {
                    ggbAppletApi.evalCommand(`SetSpinSpeed(${cam3D.autoOrbit ? 4 : 0})`);
                } catch (_) {}
            }
        });
    }

    if (resetViewBtn) {
        resetViewBtn.addEventListener("click", () => {
            cam3D.yaw = -0.68;
            cam3D.pitch = 0.44;
            cam3D.zoom = 36;
            cam3D.panX = 0;
            cam3D.panY = 0;
            cam3D.autoOrbit = false;
            if (toggleOrbitBtn) toggleOrbitBtn.classList.remove("is-orbiting");

            view2D.scale = 38;
            view2D.offsetX = 0;
            view2D.offsetY = 0;

            if (ggbAppletApi && !useNativeEngine) {
                try {
                    ggbAppletApi.evalCommand("SetSpinSpeed(0)");
                    if (currentDim === "3d") {
                        ggbAppletApi.setCoordSystem(-5, 5, -5, 5, -5, 5);
                        setGeoGebra3DCamera(-1, -1, -0.7);
                    } else {
                        ggbAppletApi.setCoordSystem(-6, 6, -5, 5);
                    }
                } catch (_) {}
            }
            botSay("Axes reset to origin (0, 0)!", "is-happy", 2000);
        });
    }

    function triggerPngDownload(dataUrl) {
        const link = document.createElement("a");
        link.download = `omnimath-${currentDim}-${Date.now()}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        botSay("Saved high-res PNG snapshot!", "is-happy", 2400);
    }

    if (exportPngBtn) {
        exportPngBtn.addEventListener("click", () => {
            if (useNativeEngine && fallbackCanvas) {
                triggerPngDownload(fallbackCanvas.toDataURL("image/png"));
                return;
            }

            if (ggbAppletApi) {
                try {
                    if (typeof ggbAppletApi.getScreenshotBase64 === "function") {
                        ggbAppletApi.getScreenshotBase64((b64) => {
                            if (b64) {
                                triggerPngDownload("data:image/png;base64," + b64);
                            }
                        });
                        return;
                    }
                    if (typeof ggbAppletApi.getPNGBase64 === "function") {
                        const syncB64 = ggbAppletApi.getPNGBase64(2, true);
                        if (typeof syncB64 === "string" && syncB64.length > 20) {
                            triggerPngDownload("data:image/png;base64," + syncB64);
                            return;
                        }
                    }
                } catch (_) {}
            }

            const innerCanvas = ggbElement ? ggbElement.querySelector("canvas") : null;
            if (innerCanvas) {
                try {
                    triggerPngDownload(innerCanvas.toDataURL("image/png"));
                    return;
                } catch (_) {}
            }

            if (fallbackCanvas) {
                triggerPngDownload(fallbackCanvas.toDataURL("image/png"));
            }
        });
    }

    // -------------------------------------------------------
    // 8. Equation Plotter, Keypad & Presets Events
    // -------------------------------------------------------
    function plotCurrentExpression(addAsLayer = false) {
        if (!exprInput) return;
        const raw = exprInput.value.trim();
        if (!raw) {
            botSay("Type an equation first, then click Plot!", "is-error", 2400);
            exprInput.focus();
            return;
        }

        if (/\bz\b/i.test(raw) && currentDim === "2d") {
            currentDim = "3d";
            dimBtns.forEach((btn) => btn.classList.toggle("is-active", btn.dataset.dim === "3d"));
            if (cameraControlsBar) cameraControlsBar.classList.remove("is-hidden");
            if (dimStatusBadge) dimStatusBadge.textContent = "3D SURFACE";
            if (plotBtnText) plotBtnText.textContent = "✦ Plot Surface";
            if (presets3dList) presets3dList.classList.remove("is-hidden");
            if (presets2dList) presets2dList.classList.add("is-hidden");
            if (tracesLabCard) tracesLabCard.classList.remove("is-hidden");
            initGeoGebraEngine("3d");
        }

        if (addAsLayer) {
            const color = LAYER_PALETTE[plottedLayers.length % LAYER_PALETTE.length];
            plottedLayers.push({ expr: raw, color, label: `S${plottedLayers.length + 1}`, visible: true });
        } else {
            plottedLayers = [{ expr: raw, color: LAYER_PALETTE[0], label: "S1", visible: true }];
        }

        updateLiveKatex();
        syncLayersToGeoGebraApplet();
        updateTracesAndSectionsInspector();

        try {
            sessionStorage.setItem("omnimath_last_geogebra", JSON.stringify({
                dim: currentDim,
                expr: raw,
                sliceAxis,
                sliceK: sliceActive ? sliceK : null
            }));
        } catch (_) {}

        botSay(
            currentDim === "3d"
                ? "3D Surface plotted! Enter k below to slice a cross-section."
                : "2D Curve plotted! Scroll to zoom or drag to pan.",
            "is-happy",
            2800
        );
    }

    if (plotBtn) plotBtn.addEventListener("click", () => plotCurrentExpression(false));
    if (addLayerBtn) addLayerBtn.addEventListener("click", () => plotCurrentExpression(true));
    if (clearAllBtn) {
        clearAllBtn.addEventListener("click", () => {
            plottedLayers = [];
            if (exprInput) exprInput.value = "";
            if (sectionKInput) sectionKInput.value = "";
            sliceActive = false;
            document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("is-active"));
            updateLiveKatex();
            updateTracesAndSectionsInspector();
            if (ggbAppletApi && !useNativeEngine) {
                try { ggbAppletApi.reset(); } catch (_) {}
            }
        });
    }

    if (clearInputBtn) {
        clearInputBtn.addEventListener("click", () => {
            if (!exprInput) return;
            exprInput.value = "";
            exprInput.focus();
            updateLiveKatex();
        });
    }

    if (exprInput) {
        exprInput.addEventListener("input", updateLiveKatex);
        exprInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                plotCurrentExpression(false);
            }
        });
    }

    document.querySelectorAll(".m-key").forEach((btn) => {
        btn.addEventListener("click", () => {
            if (!exprInput) return;
            const snippet = btn.dataset.insert || "";
            const offset = parseInt(btn.dataset.offset || "0", 10);
            const start = exprInput.selectionStart ?? exprInput.value.length;
            const end = exprInput.selectionEnd ?? exprInput.value.length;
            exprInput.value = exprInput.value.slice(0, start) + snippet + exprInput.value.slice(end);
            const pos = Math.max(0, start + snippet.length + offset);
            exprInput.focus();
            exprInput.setSelectionRange(pos, pos);
            updateLiveKatex();
        });
    });

    document.querySelectorAll(".preset-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
            const targetDim = chip.dataset.dim || "3d";
            if (targetDim !== currentDim) {
                switchDimension(targetDim);
            }
            document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("is-active"));
            chip.classList.add("is-active");
            if (exprInput) exprInput.value = chip.dataset.expr || "";
            plotCurrentExpression(false);
        });
    });

    // -------------------------------------------------------
    // 9. Traces Visibility Toggles, Direct Slicer Input & Print
    // -------------------------------------------------------
    [
        [toggleTraceXyBtn, "xy"],
        [toggleTraceXzBtn, "xz"],
        [toggleTraceYzBtn, "yz"]
    ].forEach(([btn, key]) => {
        if (!btn) return;
        btn.addEventListener("click", () => {
            traceVisibility[key] = !traceVisibility[key];
            btn.classList.toggle("is-on", traceVisibility[key]);
            syncTracesToGeoGebraApplet();
        });
    });

    sliceAxisBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            sliceAxisBtns.forEach((b) => b.classList.remove("is-active"));
            btn.classList.add("is-active");
            sliceAxis = btn.dataset.axis || "z";
            updateTracesAndSectionsInspector();
        });
    });

    if (sectionKInput) {
        sectionKInput.addEventListener("input", () => {
            const val = parseFloat(sectionKInput.value);
            if (Number.isFinite(val) && sectionKSlider) {
                sectionKSlider.value = Math.max(-5, Math.min(5, val));
            }
            updateTracesAndSectionsInspector();
        });

        sectionKInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                updateTracesAndSectionsInspector();
            }
        });
    }

    if (applySliceBtn) {
        applySliceBtn.addEventListener("click", () => {
            if (sectionKInput && sectionKInput.value.trim() === "" && sectionKSlider) {
                sectionKInput.value = sectionKSlider.value || "0";
            }
            updateTracesAndSectionsInspector();
        });
    }

    if (sectionKSlider) {
        sectionKSlider.addEventListener("input", () => {
            if (sectionKInput) sectionKInput.value = sectionKSlider.value;
            updateTracesAndSectionsInspector();
        });
    }

    if (toggleSectionPlaneChk) {
        toggleSectionPlaneChk.addEventListener("change", () => {
            showCuttingPlane = toggleSectionPlaneChk.checked;
            if (ggbAppletApi && !useNativeEngine && ggbAppletApi.exists("SlicePlane")) {
                ggbAppletApi.setVisible("SlicePlane", showCuttingPlane);
            }
        });
    }

    if (printTracesBtn) {
        printTracesBtn.addEventListener("click", () => window.print());
    }

    // -------------------------------------------------------
    // 10. Spacetime Gravity, OmniBot Eye Tracking & Studio Boot
    // -------------------------------------------------------
    if (portalEl) {
        setTimeout(() => portalEl.classList.add("is-collapsed"), 900);
    }

    if (botEl) {
        botEl.addEventListener("click", () => {
            botSay("Pick any 3D quadric preset or enter an equation to inspect its traces!", "is-happy", 3200);
        });
    }

    window.addEventListener("mousemove", (e) => {
        gravityState.mouseX = e.clientX;
        gravityState.mouseY = e.clientY;
        gravityState.targetActive = 1;

        if (botEl && pupilLeftEl && pupilRightEl) {
            const rect = botEl.getBoundingClientRect();
            const bx = rect.left + rect.width * 0.5;
            const by = rect.top + rect.height * 0.45;
            const angle = Math.atan2(e.clientY - by, e.clientX - bx);
            const ox = Math.cos(angle) * 2.2;
            const oy = Math.sin(angle) * 2.2;
            pupilLeftEl.setAttribute("transform", `translate(${ox.toFixed(2)}, ${oy.toFixed(2)})`);
            pupilRightEl.setAttribute("transform", `translate(${ox.toFixed(2)}, ${oy.toFixed(2)})`);
        }
    });

    window.addEventListener("mouseleave", () => {
        gravityState.targetActive = 0;
    });

    // Global helper hook for Chatbot integration
    window.plotInOmniMath = (expr, dim = "3d") => {
        if (dim && dim !== currentDim) {
            switchDimension(dim);
        }
        if (exprInput) {
            exprInput.value = expr;
            plotCurrentExpression(false);
        }
    };

    updateLiveKatex();
    updateTracesAndSectionsInspector();
    initGeoGebraEngine("3d");
});