/* =========================================================
   OmniMath Studio — Hub 2.5D Lighting, Card Tilt & OmniBot
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const root = document.documentElement;
    const cards = Array.from(document.querySelectorAll(".hub-card"));
    const bot = document.getElementById("omni-bot-actor");
    const botSpeech = document.getElementById("bot-speech");
    const botEyes = document.getElementById("bot-eyes");
    const portalOverlay = document.getElementById("portal-overlay");

    let isNavigating = false;
    let activeRunAnim = null;

    // -------------------------------------------------------
    // 1. Tight Ambient Cursor Light, Dot-Grid Reveal & Floor Shadows
    // -------------------------------------------------------
    window.addEventListener("mousemove", (e) => {
        root.style.setProperty("--cursor-x", `${e.clientX}px`);
        root.style.setProperty("--cursor-y", `${e.clientY}px`);
        root.style.setProperty("--cursor-active", "1");

        // Shift each card's floor shadow gently away from the cursor light
        cards.forEach((card) => {
            const slot = card.closest(".card-slot");
            const shadow = slot ? slot.querySelector(".card-floor-shadow") : null;
            if (!shadow) return;

            const rect = card.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;

            const dx = Math.max(-1, Math.min(1, (cx - e.clientX) / 420));
            const dy = Math.max(-1, Math.min(1, (cy - e.clientY) / 420));

            shadow.style.setProperty("--shadow-x", `${(dx * 16).toFixed(1)}px`);
            shadow.style.setProperty("--shadow-y", `${(dy * 9).toFixed(1)}px`);
        });

        // OmniBot eyes gently track cursor when idle
        if (!isNavigating && bot && botEyes) {
            const bRect = bot.getBoundingClientRect();
            const bx = bRect.left + bRect.width / 2;
            const by = bRect.top + bRect.height / 2;
            const angle = Math.atan2(e.clientY - by, e.clientX - bx);
            const ex = Math.cos(angle) * 3.2;
            const ey = Math.sin(angle) * 2.2;
            botEyes.style.transform = `translate(${ex.toFixed(1)}px, ${ey.toFixed(1)}px)`;
        }
    });

    document.addEventListener("mouseleave", () => {
        root.style.setProperty("--cursor-active", "0");
    });

    // -------------------------------------------------------
    // 2. 2.5D Card Tilt, Specular Sheen & Bot Hover Reaction
    // -------------------------------------------------------
    cards.forEach((card) => {
        card.addEventListener("mouseenter", () => {
            if (isNavigating) return;
            const line = card.dataset.botLine || "Let's calculate!";
            if (botSpeech) botSpeech.textContent = line;
            if (bot) bot.classList.add("show-speech");
        });

        card.addEventListener("mousemove", (e) => {
            if (isNavigating) return;
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            // Specular highlight position
            card.style.setProperty("--mx", `${x}px`);
            card.style.setProperty("--my", `${y}px`);

            // Subtle 2.5D tilt
            const rx = ((y / rect.height) - 0.5) * -9;
            const ry = ((x / rect.width) - 0.5) * 9;
            card.style.transform = `translateY(-5px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
        });

        card.addEventListener("mouseleave", () => {
            if (isNavigating) return;
            card.style.transform = "";
            if (bot) bot.classList.remove("show-speech");
        });

        // ---------------------------------------------------
        // 3. Click Sequence: Run -> Jump & Press -> Portal Dive
        // ---------------------------------------------------
        card.addEventListener("click", () => {
            if (isNavigating) return;
            const targetUrl = card.dataset.href;
            if (!targetUrl) return;

            isNavigating = true;
            runBotEnterSequence(card, targetUrl);
        });
    });

    function runBotEnterSequence(card, targetUrl) {
        const cardRect = card.getBoundingClientRect();
        const targetX = cardRect.left + cardRect.width / 2;
        const targetY = cardRect.top + cardRect.height / 2;

        if (!bot) {
            window.location.href = targetUrl;
            return;
        }

        const botRect = bot.getBoundingClientRect();
        const startX = botRect.left + botRect.width / 2;
        const startY = botRect.top + botRect.height / 2;

        const deltaX = targetX - startX;
        const deltaY = targetY - startY - 12;

        // Show excited line & start running
        if (botSpeech) botSpeech.textContent = "Entering!";
        bot.classList.add("show-speech", "state-running");

        // Arc path from resting corner onto the chosen card
        const midX = deltaX * 0.5;
        const midY = Math.min(deltaY, 0) - 55;

        activeRunAnim = bot.animate(
            [
                { transform: "translate3d(0px, 0px, 0)" },
                { transform: `translate3d(${midX}px, ${midY}px, 0) scale(1.06)` },
                { transform: `translate3d(${deltaX}px, ${deltaY}px, 0) scale(1)` }
            ],
            {
                duration: 420,
                easing: "cubic-bezier(0.25, 0.85, 0.35, 1)",
                fill: "forwards"
            }
        );

        activeRunAnim.onfinish = () => {
            // Step 2: Jump & physically press the card down
            bot.classList.remove("state-running", "show-speech");
            bot.classList.add("state-stomping");
            card.classList.add("is-pressed");

            setTimeout(() => {
                // Step 3: Open card portal & dive inside
                card.classList.remove("is-pressed");
                card.classList.add("is-portal");
                bot.classList.remove("state-stomping");
                bot.classList.add("state-diving");

                setTimeout(() => {
                    // Step 4: Expand full-screen portal from exact card center
                    if (portalOverlay) {
                        portalOverlay.style.setProperty("--px", `${targetX}px`);
                        portalOverlay.style.setProperty("--py", `${targetY}px`);
                        portalOverlay.classList.add("active");
                    }

                    setTimeout(() => {
                        window.location.href = targetUrl;
                    }, 360);
                }, 220);
            }, 220);
        };
    }

    // -------------------------------------------------------
    // 4. Reset state cleanly if user uses browser Back button
    // -------------------------------------------------------
    window.addEventListener("pageshow", () => {
        isNavigating = false;
        if (activeRunAnim) {
            activeRunAnim.cancel();
            activeRunAnim = null;
        }
        if (bot) {
            bot.classList.remove("show-speech", "state-running", "state-stomping", "state-diving");
            bot.style.transform = "";
        }
        cards.forEach((c) => {
            c.classList.remove("is-pressed", "is-portal");
            c.style.transform = "";
        });
        if (portalOverlay) {
            portalOverlay.classList.remove("active");
        }
    });
});