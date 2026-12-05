(() => {
    const canvas = document.getElementById("lighting-canvas");
    const ctx = canvas.getContext("2d");
    const pressBtn = document.getElementById("press-me-btn");
    const rootStyle = document.documentElement.style;

    let W = window.innerWidth;
    let H = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Offscreen darkness mask for crisp room lighting + bot headlamp
    const darkCanvas = document.createElement("canvas");
    const darkCtx = darkCanvas.getContext("2d");

    // Fixed-timestep physics (120Hz)
    const FIXED_DT = 1 / 120;
    const SEGMENTS = 18;
    const GRAVITY_ACCEL = 1520;
    const FREE_AIR_DAMPING = 0.9965;
    const HELD_CORD_DAMPING = 0.965;
    const CONSTRAINT_ITERATIONS = 18;

    // 75% bulb scale + exact pixel-perfect collision envelope
    const BULB_SCALE = 0.75;
    const WALL_PAD = 3;
    const SOCKET_OFFSET = 7 * BULB_SCALE;
    const SOCKET_R = 14 * BULB_SCALE;
    const GLASS_OFFSET = 39 * BULB_SCALE;
    const GLASS_R = 24 * BULB_SCALE;

    // Wall impact thresholds
    const SOFT_BUMP_SPEED = 200;
    const HARD_SLAM_SPEED = 620;

    function getRestCordLength() {
        return Math.max(78, Math.min(132, H * 0.135));
    }

    let restCordLength = getRestCordLength();
    let currentCordLength = restCordLength;
    let anchor = { x: W / 2, y: 0 };
    let nodes = [];

    // Rotational state for bulb head
    let bulbAngle = 0;
    let bulbAngularVel = 0;

    // Hand interaction & velocity tracking
    let isDragging = false;
    let pointer = { x: W / 2, y: restCordLength };
    let prevPointer = { x: W / 2, y: restCordLength };
    let grabOffset = { x: 0, y: 0 };
    let handVel = { x: 0, y: 0 };

    // Single-hit wall locks (prevents repeated animations/jitter while pressed on a wall)
    const wallLocked = { left: false, right: false, top: false, bottom: false };
    let damageCooldown = 0;

    // Bulb health & illumination state (3 hard slams = shatter)
    let bulbDamage = 0; // 0 = intact, 1 = cracked, 2 = heavily cracked, 3 = broken
    let isBroken = false;
    let lightPower = 1; // 1 = full light, 0 = room dark while broken
    let filamentShake = 0;
    let bulbFlicker = 0;

    const shockwaves = [];
    const impactSparks = [];
    const glassShards = [];

    // =========================================================
    // PEEKING CHATBOT & LADDER REPAIR STATE MACHINE
    // =========================================================
    const bot = {
        state: "peeking", // peeking | shatter_pause | walk_to_center | setup_ladder | climb_up | swap_bulb | climb_down | return_home
        timer: 0,
        x: 0,
        y: 0,
        facing: -1,
        bobPhase: 0,
        blinkTimer: 2.5,
        isBlinking: false,
        mood: "normal", // normal | shocked | worried | working | happy
        bubbleText: "",
        bubbleTimer: 0,
        headlampOn: false,
        headlampAngle: -Math.PI * 0.75,
        holdingBulb: false,
        carryingLadder: false,
        ladderVisible: false,
        ladderOpen: 0, // 0 = folded, 1 = unfolded
        ladderX: 0,
        ladderTopY: 160,
        ladderBottomY: 600,
        startX: 0,
        startY: 0,
        screwProgress: 0,
        replacedNow: false
    };

    // Launch transition state
    let isLaunching = false;
    let launchProgress = 0;

    // Timing state
    let lastTime = performance.now();
    let accumulator = 0;
    let elapsed = 0;

    // Ambient dust motes
    const DUST_COUNT = 34;
    const dustMotes = [];

    function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function getBotHome() {
        const chatBtn = document.getElementById("chat-toggle-btn");
        if (chatBtn) {
            const rect = chatBtn.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                return {
                    x: rect.left + rect.width / 2,
                    y: rect.top + 8,
                    floorY: Math.min(H - 18, rect.bottom - 2)
                };
            }
        }
        return { x: W - 54, y: H - 78, floorY: H - 22 };
    }

    function setBotBubble(text, duration = 1.6) {
        bot.bubbleText = text;
        bot.bubbleTimer = duration;
    }

    function initDust() {
        dustMotes.length = 0;
        for (let i = 0; i < DUST_COUNT; i++) {
            dustMotes.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: 0.7 + Math.random() * 1.5,
                vx: (Math.random() - 0.5) * 14,
                vy: -5 - Math.random() * 12,
                phase: Math.random() * Math.PI * 2
            });
        }
    }

    function initRope() {
        restCordLength = getRestCordLength();
        currentCordLength = restCordLength;
        const segLen = currentCordLength / SEGMENTS;
        nodes = [];

        for (let i = 0; i <= SEGMENTS; i++) {
            const sway = (i / SEGMENTS) * 18;
            nodes.push({
                x: anchor.x + sway,
                y: i * segLen,
                oldX: anchor.x + sway - 0.08,
                oldY: i * segLen
            });
        }
        bulbAngle = -0.12;
        bulbAngularVel = 0;
    }

    function resize() {
        const oldAnchorX = anchor.x;
        W = window.innerWidth;
        H = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(W * dpr);
        canvas.height = Math.floor(H * dpr);
        canvas.style.width = `${W}px`;
        canvas.style.height = `${H}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        darkCanvas.width = Math.floor(W * dpr);
        darkCanvas.height = Math.floor(H * dpr);
        darkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        anchor.x = W / 2;
        anchor.y = 0;
        restCordLength = getRestCordLength();

        if (nodes.length > 0) {
            const dx = anchor.x - oldAnchorX;
            for (const p of nodes) {
                p.x += dx;
                p.oldX += dx;
            }
            nodes[0].x = anchor.x;
            nodes[0].y = anchor.y;
            nodes[0].oldX = anchor.x;
            nodes[0].oldY = anchor.y;
            clampBulbPosition(getBulb(), bulbAngle);
        }

        const home = getBotHome();
        if (bot.state === "peeking") {
            bot.x = home.x;
            bot.y = home.y;
        }
        bot.ladderX = anchor.x;
        bot.ladderBottomY = H - 8;
        bot.ladderTopY = clamp(restCordLength + 54, 72, Math.max(85, H - 90));

        initDust();
    }

    resize();
    initRope();
    window.addEventListener("resize", resize);

    function getBulb() {
        return nodes[SEGMENTS];
    }

    function getBulbCircles(bulb, angle) {
        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        return {
            gx: bulb.x - sinA * GLASS_OFFSET,
            gy: bulb.y + cosA * GLASS_OFFSET,
            sx: bulb.x - sinA * SOCKET_OFFSET,
            sy: bulb.y + cosA * SOCKET_OFFSET
        };
    }

    // Exact allowable bounds for bulb.x and bulb.y at a given rotation angle
    function getSafeBounds(angle) {
        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        const gOffX = -sinA * GLASS_OFFSET;
        const gOffY = cosA * GLASS_OFFSET;
        const sOffX = -sinA * SOCKET_OFFSET;
        const sOffY = cosA * SOCKET_OFFSET;

        const minX = Math.max(WALL_PAD + GLASS_R - gOffX, WALL_PAD + SOCKET_R - sOffX);
        const maxX = Math.min(W - WALL_PAD - GLASS_R - gOffX, W - WALL_PAD - SOCKET_R - sOffX);
        const minY = Math.max(WALL_PAD + GLASS_R - gOffY, WALL_PAD + SOCKET_R - sOffY);
        const maxY = Math.min(H - WALL_PAD - GLASS_R - gOffY, H - WALL_PAD - SOCKET_R - sOffY);

        return { minX, maxX, minY, maxY };
    }

    function clampBulbPosition(bulb, angle) {
        const b = getSafeBounds(angle);
        bulb.x = clamp(bulb.x, b.minX, b.maxX);
        bulb.y = clamp(bulb.y, b.minY, b.maxY);
    }

    function spawnSimpleWallBump(contactX, contactY, nx, ny, speed, isHard) {
        const intensity = clamp((speed - SOFT_BUMP_SPEED) / 850, 0.25, 1.0);

        // One single clean ripple ring
        shockwaves.push({
            x: contactX,
            y: contactY,
            radius: 6,
            maxRadius: isHard ? 58 + intensity * 46 : 34 + intensity * 26,
            life: 1,
            decay: isHard ? 2.6 : 3.2,
            intensity: isHard ? intensity : intensity * 0.65
        });

        // Crisp small sparks
        const count = isHard ? 10 : 5;
        const tx = -ny;
        const ty = nx;
        for (let i = 0; i < count; i++) {
            const out = (55 + Math.random() * 140) * (isHard ? 1.15 : 0.75);
            const tan = (Math.random() - 0.5) * 160;
            impactSparks.push({
                x: contactX + nx * 2,
                y: contactY + ny * 2,
                vx: nx * out + tx * tan,
                vy: ny * out + ty * tan,
                r: 1.0 + Math.random() * (isHard ? 1.7 : 1.1),
                life: 1,
                decay: 2.6 + Math.random() * 1.4
            });
        }

        filamentShake = Math.min(1, Math.max(filamentShake, isHard ? 0.85 : 0.4));
        bulbFlicker = Math.min(1, Math.max(bulbFlicker, isHard ? 0.75 : 0.28));
    }

    function shatterBulb(bulb, nx, ny) {
        isBroken = true;
        isDragging = false;
        document.body.style.cursor = "default";
        lightPower = 0;
        bulbDamage = 3;

        const { gx, gy } = getBulbCircles(bulb, bulbAngle);

        // Burst of glass shards falling with gravity
        for (let i = 0; i < 18; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 85 + Math.random() * 240;
            glassShards.push({
                x: gx + (Math.random() - 0.5) * 14,
                y: gy + (Math.random() - 0.5) * 14,
                vx: Math.cos(ang) * spd + nx * 130,
                vy: Math.sin(ang) * spd - 60 + ny * 80,
                rot: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 16,
                size: 3.5 + Math.random() * 6.5,
                life: 1,
                bounces: 0
            });
        }

        // Electric pop sparks
        for (let i = 0; i < 18; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 90 + Math.random() * 260;
            impactSparks.push({
                x: gx,
                y: gy,
                vx: Math.cos(ang) * spd + nx * 90,
                vy: Math.sin(ang) * spd - 40,
                r: 1.2 + Math.random() * 2.0,
                life: 1,
                decay: 1.8 + Math.random() * 1.2
            });
        }

        // Kick off the chatbot ladder repair sequence!
        const home = getBotHome();
        bot.state = "shatter_pause";
        bot.timer = 0;
        bot.x = home.x;
        bot.y = home.y;
        bot.mood = "shocked";
        bot.replacedNow = false;
        bot.screwProgress = 0;
        bot.ladderX = anchor.x;
        bot.ladderBottomY = H - 8;
        bot.ladderTopY = clamp(restCordLength + 54, 72, Math.max(85, H - 90));
        setBotBubble("اتكسرت! 😅", 1.3);
    }

    function handleWallImpact(bulb, wall, cx, cy, nx, ny, intoSpeed) {
        if (wallLocked[wall] || intoSpeed <= SOFT_BUMP_SPEED) return;

        // Lock this wall until the bulb genuinely pulls away from it
        wallLocked[wall] = true;

        const isHard = !isBroken && intoSpeed >= HARD_SLAM_SPEED && damageCooldown <= 0;
        spawnSimpleWallBump(cx, cy, nx, ny, intoSpeed, isHard);

        if (isHard) {
            damageCooldown = 0.42;
            bulbDamage += 1;

            if (bulbDamage === 1) {
                bot.mood = "shocked";
                setBotBubble("براحة! 😟", 1.45);
            } else if (bulbDamage === 2) {
                bot.mood = "worried";
                setBotBubble("هتتكسر! 😰", 1.45);
            } else if (bulbDamage >= 3) {
                shatterBulb(bulb, nx, ny);
            }
        }
    }

    function updateWallLocks(bulb) {
        const b = getSafeBounds(bulbAngle);
        const UNLOCK_GAP = 20;
        if (bulb.x > b.minX + UNLOCK_GAP) wallLocked.left = false;
        if (bulb.x < b.maxX - UNLOCK_GAP) wallLocked.right = false;
        if (bulb.y > b.minY + UNLOCK_GAP) wallLocked.top = false;
        if (bulb.y < b.maxY - UNLOCK_GAP) wallLocked.bottom = false;
    }

    function updateBotRepair(dt) {
        bot.bobPhase += dt * 7;

        // Natural eye blinking
        bot.blinkTimer -= dt;
        if (bot.blinkTimer <= 0) {
            if (!bot.isBlinking) {
                bot.isBlinking = true;
                bot.blinkTimer = 0.12;
            } else {
                bot.isBlinking = false;
                bot.blinkTimer = 2.2 + Math.random() * 2.8;
            }
        }

        if (bot.bubbleTimer > 0) {
            bot.bubbleTimer = Math.max(0, bot.bubbleTimer - dt);
            if (bot.bubbleTimer === 0) {
                bot.bubbleText = "";
                if (bot.state === "peeking") bot.mood = "normal";
            }
        }

        const home = getBotHome();
        const floorY = H - 26;
        bot.ladderX = anchor.x;
        bot.ladderBottomY = H - 8;
        bot.ladderTopY = clamp(restCordLength + 54, 72, Math.max(85, H - 90));

        if (bot.state === "peeking") {
            bot.x = home.x;
            bot.y = home.y + Math.sin(elapsed * 2.6) * 1.6;
            bot.headlampOn = false;
            bot.carryingLadder = false;
            bot.ladderVisible = false;
            bot.holdingBulb = false;
            return;
        }

        bot.timer += dt;

        if (bot.state === "shatter_pause") {
            // Brief beat in the dark, bot pops out & turns on headlamp
            const t = clamp(bot.timer / 0.65, 0, 1);
            bot.x = home.x;
            bot.y = lerp(home.y, home.y - 16, easeInOutCubic(t));
            if (bot.timer > 0.28) {
                bot.headlampOn = true;
                bot.headlampAngle = Math.atan2(restCordLength - bot.y, anchor.x - bot.x);
            }
            if (bot.timer >= 0.65) {
                bot.state = "walk_to_center";
                bot.timer = 0;
                bot.startX = bot.x;
                bot.startY = bot.y;
                bot.carryingLadder = true;
                bot.holdingBulb = true;
                bot.mood = "working";
                setBotBubble("هغيرها حالاً 🛠️", 1.35);
            }
        } else if (bot.state === "walk_to_center") {
            const dur = 1.05;
            const t = clamp(bot.timer / dur, 0, 1);
            const e = easeInOutCubic(t);
            const targetX = bot.ladderX + 38;
            bot.facing = targetX < bot.startX ? -1 : 1;
            bot.x = lerp(bot.startX, targetX, e);
            bot.y = lerp(bot.startY, floorY, Math.min(1, t * 2.4)) - Math.abs(Math.sin(t * Math.PI * 8)) * 5;
            bot.headlampAngle = Math.atan2((restCordLength + 40) - bot.y, anchor.x - bot.x);

            if (t >= 1) {
                bot.state = "setup_ladder";
                bot.timer = 0;
                bot.carryingLadder = false;
                bot.ladderVisible = true;
                bot.ladderOpen = 0;
                bot.facing = -1;
            }
        } else if (bot.state === "setup_ladder") {
            const dur = 0.45;
            const t = clamp(bot.timer / dur, 0, 1);
            bot.ladderOpen = easeInOutCubic(t);
            bot.x = lerp(bot.ladderX + 38, bot.ladderX, easeInOutCubic(t));
            bot.y = floorY;
            bot.headlampAngle = -Math.PI / 2;

            if (t >= 1) {
                bot.state = "climb_up";
                bot.timer = 0;
            }
        } else if (bot.state === "climb_up") {
            const dur = 1.1;
            const t = clamp(bot.timer / dur, 0, 1);
            const e = easeInOutCubic(t);
            const topStandY = bot.ladderTopY + 12;
            bot.x = bot.ladderX + Math.sin(t * Math.PI * 10) * 3.5;
            bot.y = lerp(floorY, topStandY, e);
            bot.headlampAngle = -Math.PI / 2 + Math.sin(t * Math.PI * 6) * 0.1;

            if (t >= 1) {
                bot.state = "swap_bulb";
                bot.timer = 0;
                bot.screwProgress = 0;
                bot.replacedNow = false;
                setBotBubble("تركيب الجديد...", 1.0);
            }
        } else if (bot.state === "swap_bulb") {
            const dur = 1.25;
            const t = clamp(bot.timer / dur, 0, 1);
            bot.x = bot.ladderX;
            bot.y = bot.ladderTopY + 12;
            bot.screwProgress = t;
            bot.headlampAngle = -Math.PI / 2;

            // At 62% of swap, screw in the new bulb and restore room lighting!
            if (t >= 0.62 && !bot.replacedNow) {
                bot.replacedNow = true;
                bot.holdingBulb = false;
                isBroken = false;
                bulbDamage = 0;
                bot.mood = "happy";
                bot.headlampOn = false;
                setBotBubble("تم! ✨", 1.35);

                const bulb = getBulb();
                const { gx, gy } = getBulbCircles(bulb, bulbAngle);
                shockwaves.push({
                    x: gx,
                    y: gy,
                    radius: 8,
                    maxRadius: 74,
                    life: 1,
                    decay: 2.2,
                    intensity: 0.9
                });
            }

            if (bot.replacedNow) {
                lightPower = Math.min(1, lightPower + dt * 4.5);
            }

            if (t >= 1) {
                lightPower = 1;
                bot.state = "climb_down";
                bot.timer = 0;
            }
        } else if (bot.state === "climb_down") {
            const dur = 0.88;
            const t = clamp(bot.timer / dur, 0, 1);
            const e = easeInOutCubic(t);
            const topStandY = bot.ladderTopY + 12;
            bot.x = bot.ladderX + Math.sin(t * Math.PI * 8) * 3;
            bot.y = lerp(topStandY, floorY, e);

            if (t >= 1) {
                bot.state = "return_home";
                bot.timer = 0;
                bot.startX = bot.x;
                bot.startY = floorY;
                bot.ladderVisible = false;
                bot.carryingLadder = true;
            }
        } else if (bot.state === "return_home") {
            const dur = 0.95;
            const t = clamp(bot.timer / dur, 0, 1);
            const e = easeInOutCubic(t);
            bot.facing = home.x > bot.startX ? 1 : -1;
            bot.x = lerp(bot.startX, home.x, e);
            const yTravel = lerp(bot.startY, home.y, easeInOutCubic(Math.max(0, (t - 0.55) / 0.45)));
            bot.y = yTravel - Math.abs(Math.sin(t * Math.PI * 7)) * (1 - t) * 5;

            if (t > 0.78) bot.carryingLadder = false;

            if (t >= 1) {
                bot.state = "peeking";
                bot.timer = 0;
                bot.x = home.x;
                bot.y = home.y;
                bot.mood = "normal";
            }
        }
    }

    function stepPhysics(dt) {
        elapsed += dt;
        const bulb = getBulb();
        const gStep = GRAVITY_ACCEL * dt * dt;

        if (damageCooldown > 0) damageCooldown = Math.max(0, damageCooldown - dt);
        filamentShake *= Math.exp(-8.5 * dt);
        bulbFlicker *= Math.exp(-11 * dt);
        if (filamentShake < 0.004) filamentShake = 0;
        if (bulbFlicker < 0.004) bulbFlicker = 0;

        // Smooth hand velocity
        const instHandVx = (pointer.x - prevPointer.x) / dt;
        const instHandVy = (pointer.y - prevPointer.y) / dt;
        handVel.x += (instHandVx - handVel.x) * 0.28;
        handVel.y += (instHandVy - handVel.y) * 0.28;
        prevPointer.x = pointer.x;
        prevPointer.y = pointer.y;

        // 1. Dynamic cord length
        if (isDragging && !isBroken) {
            const distFromAnchor = Math.hypot(bulb.x - anchor.x, bulb.y - anchor.y);
            const targetLen = Math.max(restCordLength, distFromAnchor * 1.005);
            currentCordLength += (targetLen - currentCordLength) * 0.28;
        } else {
            const diff = restCordLength - currentCordLength;
            const speedCap = isBroken ? 6.5 : 4.0;
            const retractStep = clamp(diff * (isBroken ? 0.04 : 0.015), -speedCap, speedCap);
            currentCordLength += retractStep;
        }

        // 2. Verlet integration for rope nodes
        const cordDamping = isDragging ? HELD_CORD_DAMPING : FREE_AIR_DAMPING;
        for (let i = 1; i <= SEGMENTS; i++) {
            if (isDragging && i === SEGMENTS) continue;

            const p = nodes[i];
            const vx = (p.x - p.oldX) * cordDamping;
            const vy = (p.y - p.oldY) * cordDamping;

            p.oldX = p.x;
            p.oldY = p.y;

            const gravityFactor = i === SEGMENTS ? 1.55 : 0.85;
            p.x += vx;
            p.y += vy + gStep * gravityFactor;
        }

        // Keep broken socket calm at center while bot climbs to repair it
        if (isBroken && bot.state !== "peeking") {
            bulb.x += (anchor.x - bulb.x) * 0.035;
            bulb.oldX = lerp(bulb.oldX, bulb.x, 0.08);
        }

        // 3. Rock-steady hand tracking (0 jitter on walls, instant smooth release away from wall)
        if (isDragging && !isBroken) {
            const bounds = getSafeBounds(bulbAngle);
            let desiredX = pointer.x + grabOffset.x;
            let desiredY = pointer.y + grabOffset.y;

            // Gently prevent grabOffset drift past walls so moving back away from a wall responds immediately
            if (desiredX < bounds.minX) {
                desiredX = bounds.minX;
                grabOffset.x = clamp(bounds.minX - pointer.x, -45, 45);
            } else if (desiredX > bounds.maxX) {
                desiredX = bounds.maxX;
                grabOffset.x = clamp(bounds.maxX - pointer.x, -45, 45);
            }
            if (desiredY < bounds.minY) {
                desiredY = bounds.minY;
                grabOffset.y = clamp(bounds.minY - pointer.y, -45, 45);
            } else if (desiredY > bounds.maxY) {
                desiredY = bounds.maxY;
                grabOffset.y = clamp(bounds.maxY - pointer.y, -45, 45);
            }

            const prevX = bulb.x;
            const prevY = bulb.y;

            bulb.x += (desiredX - bulb.x) * 0.36;
            bulb.y += (desiredY - bulb.y) * 0.36;

            // Single-hit wall impact detection when reaching a boundary
            const { gx, gy } = getBulbCircles(bulb, bulbAngle);
            const effVx = Math.abs(handVel.x) > Math.abs((bulb.x - prevX) / dt) ? handVel.x : (bulb.x - prevX) / dt;
            const effVy = Math.abs(handVel.y) > Math.abs((bulb.y - prevY) / dt) ? handVel.y : (bulb.y - prevY) / dt;

            if (bulb.x <= bounds.minX + 1.5 && effVx < -SOFT_BUMP_SPEED) {
                handleWallImpact(bulb, "left", WALL_PAD, clamp(gy, 14, H - 14), 1, 0, -effVx);
            } else if (bulb.x >= bounds.maxX - 1.5 && effVx > SOFT_BUMP_SPEED) {
                handleWallImpact(bulb, "right", W - WALL_PAD, clamp(gy, 14, H - 14), -1, 0, effVx);
            }
            if (bulb.y <= bounds.minY + 1.5 && effVy < -SOFT_BUMP_SPEED) {
                handleWallImpact(bulb, "top", clamp(gx, 14, W - 14), WALL_PAD, 0, 1, -effVy);
            } else if (bulb.y >= bounds.maxY - 1.5 && effVy > SOFT_BUMP_SPEED) {
                handleWallImpact(bulb, "bottom", clamp(gx, 14, W - 14), H - WALL_PAD, 0, -1, effVy);
            }

            // Store clean throw momentum
            const throwVx = clamp(bulb.x - prevX, -11, 11);
            const throwVy = clamp(bulb.y - prevY, -11, 11);
            bulb.oldX = bulb.x - throwVx;
            bulb.oldY = bulb.y - throwVy;
        }

        // 4. Tension-only cord distance constraints
        const segLen = currentCordLength / SEGMENTS;
        for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter++) {
            nodes[0].x = anchor.x;
            nodes[0].y = anchor.y;

            for (let i = 0; i < SEGMENTS; i++) {
                const p1 = nodes[i];
                const p2 = nodes[i + 1];

                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const dist = Math.hypot(dx, dy) || 0.0001;

                if (dist <= segLen) continue;

                const diff = (dist - segLen) / dist;
                let w1 = 0.5;
                let w2 = 0.5;

                if (i === 0) {
                    w1 = 0;
                    w2 = 1;
                } else if (i + 1 === SEGMENTS) {
                    if (isDragging) {
                        w1 = 1;
                        w2 = 0;
                    } else {
                        w1 = 0.68;
                        w2 = 0.32;
                    }
                }

                p1.x += dx * diff * w1;
                p1.y += dy * diff * w1;
                p2.x -= dx * diff * w2;
                p2.y -= dy * diff * w2;
            }

            for (let i = 1; i < SEGMENTS; i++) {
                nodes[i].x = clamp(nodes[i].x, 4, W - 4);
                nodes[i].y = clamp(nodes[i].y, 2, H - 4);
            }
        }

        // 5. Free-swing wall bounce & single-hit check
        if (!isDragging) {
            const bounds = getSafeBounds(bulbAngle);
            const vxStep = bulb.x - bulb.oldX;
            const vyStep = bulb.y - bulb.oldY;
            const { gx, gy } = getBulbCircles(bulb, bulbAngle);

            if (bulb.x < bounds.minX) {
                const speed = -vxStep / dt;
                bulb.x = bounds.minX;
                bulb.oldX = bulb.x + vxStep * 0.52;
                handleWallImpact(bulb, "left", WALL_PAD, clamp(gy, 14, H - 14), 1, 0, speed);
            } else if (bulb.x > bounds.maxX) {
                const speed = vxStep / dt;
                bulb.x = bounds.maxX;
                bulb.oldX = bulb.x + vxStep * 0.52;
                handleWallImpact(bulb, "right", W - WALL_PAD, clamp(gy, 14, H - 14), -1, 0, speed);
            }

            if (bulb.y < bounds.minY) {
                const speed = -vyStep / dt;
                bulb.y = bounds.minY;
                bulb.oldY = bulb.y + vyStep * 0.52;
                handleWallImpact(bulb, "top", clamp(gx, 14, W - 14), WALL_PAD, 0, 1, speed);
            } else if (bulb.y > bounds.maxY) {
                const speed = vyStep / dt;
                bulb.y = bounds.maxY;
                bulb.oldY = bulb.y + vyStep * 0.52;
                handleWallImpact(bulb, "bottom", clamp(gx, 14, W - 14), H - WALL_PAD, 0, -1, speed);
            }
        }

        // 6. Bulb head rotation (completely steady while held, natural swing when free)
        if (isDragging) {
            const nearSideWall = wallLocked.left || wallLocked.right;
            const effVx = nearSideWall || Math.abs(handVel.x) < 14 ? 0 : handVel.x;
            const targetAngle = clamp(effVx * 0.00045, -0.38, 0.38);
            const angleDiff = Math.atan2(
                Math.sin(targetAngle - bulbAngle),
                Math.cos(targetAngle - bulbAngle)
            );

            const omega = 18;
            const zeta = 1.1;
            const accel = angleDiff * (omega * omega) - 2 * zeta * omega * bulbAngularVel;
            bulbAngularVel += accel * dt;
            bulbAngle += bulbAngularVel * dt;

            if (Math.abs(angleDiff) < 0.0015 && Math.abs(bulbAngularVel) < 0.01) {
                bulbAngle = targetAngle;
                bulbAngularVel = 0;
            }
        } else {
            const prevNode = nodes[SEGMENTS - 1];
            const cordAngle = Math.atan2(bulb.y - prevNode.y, bulb.x - prevNode.x) - Math.PI / 2;
            const angleDiff = Math.atan2(
                Math.sin(cordAngle - bulbAngle),
                Math.cos(cordAngle - bulbAngle)
            );
            bulbAngularVel += angleDiff * 19 * dt;
            bulbAngularVel *= Math.exp(-3.8 * dt);
            bulbAngle += bulbAngularVel * dt;
        }

        // Strict final 0-pixel-overflow boundary clamp & unlock check
        clampBulbPosition(bulb, bulbAngle);
        updateWallLocks(bulb);

        // Occasional tiny spark if heavily cracked (damage === 2)
        if (bulbDamage === 2 && !isBroken && Math.random() < dt * 2.2) {
            const { gx, gy } = getBulbCircles(bulb, bulbAngle);
            impactSparks.push({
                x: gx + (Math.random() - 0.5) * 10,
                y: gy + (Math.random() - 0.5) * 10,
                vx: (Math.random() - 0.5) * 80,
                vy: 20 + Math.random() * 60,
                r: 1.0,
                life: 0.7,
                decay: 3.5
            });
        }

        // 7. Update shockwaves, sparks & shattering glass shards
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            const s = shockwaves[i];
            s.life -= s.decay * dt;
            s.radius += (s.maxRadius - s.radius) * Math.min(1, 10 * dt);
            if (s.life <= 0) shockwaves.splice(i, 1);
        }

        for (let i = impactSparks.length - 1; i >= 0; i--) {
            const sp = impactSparks[i];
            sp.vy += 420 * dt;
            sp.vx *= Math.exp(-3.0 * dt);
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.life -= sp.decay * dt;
            if (sp.life <= 0) impactSparks.splice(i, 1);
        }

        for (let i = glassShards.length - 1; i >= 0; i--) {
            const sh = glassShards[i];
            sh.vy += 1350 * dt;
            sh.x += sh.vx * dt;
            sh.y += sh.vy * dt;
            sh.rot += sh.vRot * dt;

            if (sh.y > H - 5) {
                sh.y = H - 5;
                sh.vy = -sh.vy * 0.34;
                sh.vx *= 0.72;
                sh.vRot *= 0.65;
                sh.bounces++;
            }
            if (sh.x < 4 || sh.x > W - 4) {
                sh.vx = -sh.vx * 0.5;
                sh.x = clamp(sh.x, 4, W - 4);
            }
            if (sh.bounces > 0) sh.life -= dt * 0.55;
            else sh.life -= dt * 0.25;

            if (sh.life <= 0) glassShards.splice(i, 1);
        }

        // 8. Update peeking chatbot & ladder repair animation
        updateBotRepair(dt);

        // 9. Ambient dust motes
        for (const d of dustMotes) {
            d.x += (d.vx + Math.sin(elapsed * 1.4 + d.phase) * 7) * dt;
            d.y += d.vy * dt;
            if (d.y < -10) {
                d.y = H + 10;
                d.x = Math.random() * W;
            }
            if (d.x < -10) d.x = W + 10;
            if (d.x > W + 10) d.x = -10;
        }

        // 10. Launch flash transition
        if (isLaunching) {
            launchProgress += dt * 1.85;
            if (launchProgress >= 1) {
                window.location.href = "/calculator";
            }
        }
    }

    function updateButtonLighting(lightX, lightY) {
        if (!pressBtn) return;

        const rect = pressBtn.getBoundingClientRect();
        const btnCx = rect.left + rect.width / 2;
        const btnCy = rect.top + rect.height / 2;

        const dx = btnCx - lightX;
        const dy = btnCy - lightY;
        const dist = Math.hypot(dx, dy);

        // Stronger baseline drop so shadow stays clearly visible even when bulb is right in front
        const shadowX = clamp(dx * 0.105, -38, 38);
        const shadowY = clamp(dy * 0.1 + 7, -24, 38);

        const relX = ((lightX - rect.left) / rect.width) * 100;
        const relY = ((lightY - rect.top) / rect.height) * 100;
        const intensity = clamp(1 - dist / (Math.max(W, H) * 0.85), 0.18, 1) * lightPower;

        rootStyle.setProperty("--btn-shadow-x", `${shadowX.toFixed(1)}px`);
        rootStyle.setProperty("--btn-shadow-y", `${shadowY.toFixed(1)}px`);
        rootStyle.setProperty("--btn-glow-x", `${clamp(relX, -30, 130).toFixed(1)}%`);
        rootStyle.setProperty("--btn-glow-y", `${clamp(relY, -60, 160).toFixed(1)}%`);
        rootStyle.setProperty("--btn-light-alpha", intensity.toFixed(2));
    }

    function renderDarknessMask(lightX, lightY, angle, flickerMult) {
        darkCtx.clearRect(0, 0, W, H);

        darkCtx.globalCompositeOperation = "source-over";
        darkCtx.fillStyle = lightPower < 0.1 ? "rgba(4, 1, 10, 0.96)" : "rgba(6, 2, 15, 0.94)";
        darkCtx.fillRect(0, 0, W, H);

        if (lightPower > 0.02) {
            const cornerReach = Math.max(W, H) * 0.48;
            const distTopLeft = Math.hypot(lightX, lightY);
            const distTopRight = Math.hypot(W - lightX, lightY);

            const tlOpacity = clamp((distTopLeft - 110) / (W * 0.45), 0, 0.98);
            const trOpacity = clamp((distTopRight - 110) / (W * 0.45), 0, 0.98);

            const tlGrad = darkCtx.createRadialGradient(0, 0, 10, 0, 0, cornerReach);
            tlGrad.addColorStop(0, `rgba(2, 0, 6, ${tlOpacity})`);
            tlGrad.addColorStop(0.55, `rgba(4, 1, 10, ${tlOpacity * 0.72})`);
            tlGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
            darkCtx.fillStyle = tlGrad;
            darkCtx.fillRect(0, 0, W, H);

            const trGrad = darkCtx.createRadialGradient(W, 0, 10, W, 0, cornerReach);
            trGrad.addColorStop(0, `rgba(2, 0, 6, ${trOpacity})`);
            trGrad.addColorStop(0.55, `rgba(4, 1, 10, ${trOpacity * 0.72})`);
            trGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
            darkCtx.fillStyle = trGrad;
            darkCtx.fillRect(0, 0, W, H);
        }

        darkCtx.globalCompositeOperation = "destination-out";

        // 1. Main lightbulb illumination
        if (lightPower > 0.01) {
            const baseRadius = Math.max(390, Math.min(W, H) * 0.62) * flickerMult * (0.25 + 0.75 * lightPower);
            const radius = isLaunching
                ? baseRadius + launchProgress * launchProgress * Math.hypot(W, H) * 1.65
                : baseRadius;

            const coneOffsetX = Math.sin(-angle) * 65;
            const coneOffsetY = Math.cos(angle) * 48;

            const mainLight = darkCtx.createRadialGradient(
                lightX,
                lightY,
                10,
                lightX + coneOffsetX,
                lightY + coneOffsetY,
                radius
            );
            mainLight.addColorStop(0, `rgba(0, 0, 0, ${lightPower.toFixed(3)})`);
            mainLight.addColorStop(0.32, `rgba(0, 0, 0, ${(0.94 * lightPower).toFixed(3)})`);
            mainLight.addColorStop(0.65, `rgba(0, 0, 0, ${(0.56 * lightPower).toFixed(3)})`);
            mainLight.addColorStop(0.88, `rgba(0, 0, 0, ${(0.22 * lightPower).toFixed(3)})`);
            mainLight.addColorStop(1, `rgba(0, 0, 0, ${(0.07 * lightPower).toFixed(3)})`);

            darkCtx.fillStyle = mainLight;
            darkCtx.fillRect(0, 0, W, H);

            const roomSpill = darkCtx.createRadialGradient(
                lightX,
                lightY + H * 0.18,
                40,
                lightX,
                lightY + H * 0.22,
                Math.max(W, H) * 0.85
            );
            roomSpill.addColorStop(0, `rgba(0, 0, 0, ${(0.15 * lightPower).toFixed(3)})`);
            roomSpill.addColorStop(0.65, `rgba(0, 0, 0, ${(0.07 * lightPower).toFixed(3)})`);
            roomSpill.addColorStop(1, "rgba(0, 0, 0, 0)");
            darkCtx.fillStyle = roomSpill;
            darkCtx.fillRect(0, 0, W, H);
        }

        // 2. Chatbot headlamp cone cutting through the darkness during repair!
        if (bot.headlampOn) {
            const beamLen = 280;
            const bx = bot.x;
            const by = bot.y - 16;
            const tx = bx + Math.cos(bot.headlampAngle) * beamLen;
            const ty = by + Math.sin(bot.headlampAngle) * beamLen;

            // Soft glow around the bot itself
            const selfGlow = darkCtx.createRadialGradient(bx, by, 8, bx, by, 130);
            selfGlow.addColorStop(0, "rgba(0, 0, 0, 0.85)");
            selfGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
            darkCtx.fillStyle = selfGlow;
            darkCtx.beginPath();
            darkCtx.arc(bx, by, 130, 0, Math.PI * 2);
            darkCtx.fill();

            // Directional flashlight cone
            const coneGrad = darkCtx.createLinearGradient(bx, by, tx, ty);
            coneGrad.addColorStop(0, "rgba(0, 0, 0, 0.92)");
            coneGrad.addColorStop(0.6, "rgba(0, 0, 0, 0.52)");
            coneGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

            darkCtx.save();
            darkCtx.translate(bx, by);
            darkCtx.rotate(bot.headlampAngle);
            darkCtx.fillStyle = coneGrad;
            darkCtx.beginPath();
            darkCtx.moveTo(0, 0);
            darkCtx.lineTo(beamLen, -88);
            darkCtx.lineTo(beamLen, 88);
            darkCtx.closePath();
            darkCtx.fill();
            darkCtx.restore();
        }
    }

    function renderWallProximityGlow(lightX, lightY) {
        if (lightPower < 0.05) return;
        const reach = 85;
        const walls = [
            { dist: lightX - WALL_PAD - GLASS_R, x: 0, y: lightY },
            { dist: W - WALL_PAD - GLASS_R - lightX, x: W, y: lightY },
            { dist: lightY - WALL_PAD - GLASS_R, x: lightX, y: 0 },
            { dist: H - WALL_PAD - GLASS_R - lightY, x: lightX, y: H }
        ];

        for (const w of walls) {
            if (w.dist < reach) {
                const t = clamp(1 - w.dist / reach, 0, 1) * lightPower;
                const r = 38 + t * 72;
                const g = ctx.createRadialGradient(w.x, w.y, 2, w.x, w.y, r);
                g.addColorStop(0, `rgba(255, 248, 210, ${(0.3 * t * t).toFixed(3)})`);
                g.addColorStop(0.45, `rgba(253, 224, 71, ${(0.12 * t * t).toFixed(3)})`);
                g.addColorStop(1, "rgba(253, 224, 71, 0)");
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    function renderEffects() {
        for (const s of shockwaves) {
            const a = clamp(s.life, 0, 1);
            ctx.save();
            ctx.strokeStyle = `rgba(254, 243, 199, ${(a * 0.68 * s.intensity).toFixed(3)})`;
            ctx.lineWidth = 1.2 + a * 1.8;
            ctx.shadowColor = "rgba(253, 224, 71, 0.8)";
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        for (const sp of impactSparks) {
            const a = clamp(sp.life, 0, 1);
            ctx.fillStyle = `rgba(255, 244, 196, ${(a * 0.92).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.r * (0.45 + 0.55 * a), 0, Math.PI * 2);
            ctx.fill();
        }

        // Shattered glass shards
        for (const sh of glassShards) {
            const a = clamp(sh.life, 0, 1);
            ctx.save();
            ctx.translate(sh.x, sh.y);
            ctx.rotate(sh.rot);
            ctx.fillStyle = `rgba(226, 232, 240, ${(a * 0.72).toFixed(3)})`;
            ctx.strokeStyle = `rgba(255, 255, 255, ${(a * 0.85).toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(0, -sh.size);
            ctx.lineTo(sh.size * 0.75, sh.size * 0.6);
            ctx.lineTo(-sh.size * 0.65, sh.size * 0.45);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    }

    function renderLadder() {
        if (!bot.ladderVisible) return;

        const x = bot.ladderX;
        const topY = bot.ladderTopY;
        const botY = bot.ladderBottomY;
        const h = Math.max(70, botY - topY);
        const spread = 24 * bot.ladderOpen;
        const topHalfW = 14;
        const botHalfW = 14 + spread * 0.55;

        ctx.save();

        // Back support legs (A-frame depth)
        if (bot.ladderOpen > 0.15) {
            ctx.strokeStyle = "#475569";
            ctx.lineWidth = 3.2;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(x - topHalfW + 2, topY + 2);
            ctx.lineTo(x - botHalfW - spread * 0.45, botY);
            ctx.moveTo(x + topHalfW - 2, topY + 2);
            ctx.lineTo(x + botHalfW + spread * 0.45, botY);
            ctx.stroke();

            // Safety spreader bar
            const midY = lerp(topY, botY, 0.55);
            ctx.strokeStyle = "#64748b";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - botHalfW * 0.75, midY);
            ctx.lineTo(x + botHalfW * 0.75, midY);
            ctx.stroke();
        }

        // Front rails
        const railGrad = ctx.createLinearGradient(x - botHalfW, 0, x + botHalfW, 0);
        railGrad.addColorStop(0, "#94a3b8");
        railGrad.addColorStop(0.5, "#e2e8f0");
        railGrad.addColorStop(1, "#64748b");
        ctx.strokeStyle = railGrad;
        ctx.lineWidth = 4.2;
        ctx.lineCap = "round";

        ctx.beginPath();
        ctx.moveTo(x - topHalfW, topY);
        ctx.lineTo(x - botHalfW, botY);
        ctx.moveTo(x + topHalfW, topY);
        ctx.lineTo(x + botHalfW, botY);
        ctx.stroke();

        // Rungs
        const rungCount = Math.max(4, Math.floor(h / 34));
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 3;
        for (let i = 1; i < rungCount; i++) {
            const frac = i / rungCount;
            const ry = lerp(topY, botY, frac);
            const hw = lerp(topHalfW, botHalfW, frac) - 2;
            ctx.beginPath();
            ctx.moveTo(x - hw, ry);
            ctx.lineTo(x + hw, ry);
            ctx.stroke();
        }

        // Top tray cap
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.roundRect(x - topHalfW - 4, topY - 4, (topHalfW + 4) * 2, 7, 3);
        ctx.fill();

        ctx.restore();
    }

    function renderMiniBot(lightX, lightY) {
        const bx = bot.x;
        const by = bot.y;
        const isPeeking = bot.state === "peeking";

        ctx.save();
        ctx.translate(bx, by);

        // Visible soft headlamp beam tint
        if (bot.headlampOn) {
            ctx.save();
            ctx.translate(0, -16);
            ctx.rotate(bot.headlampAngle);
            const g = ctx.createLinearGradient(0, 0, 220, 0);
            g.addColorStop(0, "rgba(186, 230, 253, 0.34)");
            g.addColorStop(0.55, "rgba(125, 211, 252, 0.1)");
            g.addColorStop(1, "rgba(125, 211, 252, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(220, -64);
            ctx.lineTo(220, 64);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // Carried folded ladder on shoulder while walking
        if (bot.carryingLadder) {
            ctx.save();
            ctx.translate(bot.facing * 4, -8);
            ctx.rotate(bot.facing * -0.32);
            ctx.strokeStyle = "#cbd5e1";
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(-42, -4);
            ctx.lineTo(42, -4);
            ctx.moveTo(-42, 4);
            ctx.lineTo(42, 4);
            ctx.stroke();
            ctx.lineWidth = 2;
            for (let rx = -34; rx <= 34; rx += 13) {
                ctx.beginPath();
                ctx.moveTo(rx, -4);
                ctx.lineTo(rx, 4);
                ctx.stroke();
            }
            ctx.restore();
        }

        // Full torso & little feet when walking/climbing (hidden behind chat button when peeking)
        if (!isPeeking) {
            const legSwing = (bot.state === "walk_to_center" || bot.state === "return_home" || bot.state === "climb_up" || bot.state === "climb_down")
                ? Math.sin(bot.bobPhase * 2) * 3.5
                : 0;

            // Little boots
            ctx.fillStyle = "#334155";
            ctx.beginPath();
            ctx.roundRect(-10, 12 + legSwing, 8, 7, 3);
            ctx.roundRect(2, 12 - legSwing, 8, 7, 3);
            ctx.fill();

            // Compact metallic body
            const bodyGrad = ctx.createLinearGradient(-13, -4, 13, 14);
            bodyGrad.addColorStop(0, "#e2e8f0");
            bodyGrad.addColorStop(1, "#64748b");
            ctx.fillStyle = bodyGrad;
            ctx.beginPath();
            ctx.roundRect(-12, -4, 24, 18, 7);
            ctx.fill();

            // Glowing chest core
            ctx.fillStyle = "#38bdf8";
            ctx.beginPath();
            ctx.arc(0, 5, 3.2, 0, Math.PI * 2);
            ctx.fill();

            // Arms (raise upward while screwing in the new bulb!)
            ctx.strokeStyle = "#94a3b8";
            ctx.lineWidth = 3.6;
            ctx.lineCap = "round";
            if (bot.state === "swap_bulb") {
                const twist = Math.sin(elapsed * 22) * 3;
                ctx.beginPath();
                ctx.moveTo(-11, 0);
                ctx.lineTo(-10 + twist, -24);
                ctx.moveTo(11, 0);
                ctx.lineTo(10 + twist, -24);
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.moveTo(-11, 0);
                ctx.lineTo(-16, 7 - legSwing * 0.5);
                ctx.moveTo(11, 0);
                ctx.lineTo(16, 7 + legSwing * 0.5);
                ctx.stroke();
            }

            // Spare miniature bulb carried in hand before installation
            if (bot.holdingBulb) {
                const holdX = bot.state === "swap_bulb" ? 0 : bot.facing * 18;
                const holdY = bot.state === "swap_bulb" ? -28 : -4;
                ctx.fillStyle = "#fef08a";
                ctx.shadowColor = "rgba(253, 224, 71, 0.85)";
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.arc(holdX, holdY, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.fillStyle = "#64748b";
                ctx.fillRect(holdX - 3, holdY + 4, 6, 4);
            }
        }

        // Cute Antenna
        const antTilt = Math.sin(elapsed * 3.4) * 2.2;
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -25);
        ctx.lineTo(antTilt, -34);
        ctx.stroke();

        ctx.fillStyle = bot.mood === "worried" || bot.mood === "shocked" ? "#fb7185" : "#38bdf8";
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(antTilt, -35, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Rounded Cyber Head
        const headGrad = ctx.createLinearGradient(-18, -26, 18, 0);
        headGrad.addColorStop(0, "#f8fafc");
        headGrad.addColorStop(0.55, "#cbd5e1");
        headGrad.addColorStop(1, "#64748b");
        ctx.fillStyle = headGrad;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-18, -26, 36, 25, 11);
        ctx.fill();
        ctx.stroke();

        // Ear pods
        ctx.fillStyle = "#475569";
        ctx.beginPath();
        ctx.roundRect(-21, -18, 4, 10, 2);
        ctx.roundRect(17, -18, 4, 10, 2);
        ctx.fill();

        // Dark Glass Visor
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.roundRect(-13.5, -21.5, 27, 15, 6);
        ctx.fill();

        // Expressive Glowing Eyes tracking the lightbulb!
        const lookAng = Math.atan2(lightY - (by - 14), lightX - bx);
        const eyeOffX = clamp(Math.cos(lookAng) * 2.6, -2.6, 2.6);
        const eyeOffY = clamp(Math.sin(lookAng) * 2.0, -2.0, 2.0);

        const eyeColor = bot.mood === "shocked" || bot.mood === "worried"
            ? "#fbbf24"
            : bot.mood === "happy"
                ? "#4ade80"
                : "#38bdf8";

        ctx.fillStyle = eyeColor;
        ctx.strokeStyle = eyeColor;
        ctx.shadowColor = eyeColor;
        ctx.shadowBlur = 6;

        if (bot.isBlinking) {
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-8 + eyeOffX * 0.5, -14);
            ctx.lineTo(-3 + eyeOffX * 0.5, -14);
            ctx.moveTo(3 + eyeOffX * 0.5, -14);
            ctx.lineTo(8 + eyeOffX * 0.5, -14);
            ctx.stroke();
        } else if (bot.mood === "happy") {
            ctx.lineWidth = 2.2;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.arc(-5.5, -13, 3.2, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(5.5, -13, 3.2, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
        } else if (bot.mood === "shocked") {
            ctx.beginPath();
            ctx.arc(-5.5 + eyeOffX * 0.5, -14 + eyeOffY * 0.5, 3.1, 0, Math.PI * 2);
            ctx.arc(5.5 + eyeOffX * 0.5, -14 + eyeOffY * 0.5, 3.1, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.beginPath();
            ctx.roundRect(-8 + eyeOffX, -17 + eyeOffY, 4.6, 6.2, 2.2);
            ctx.roundRect(3.4 + eyeOffX, -17 + eyeOffY, 4.6, 6.2, 2.2);
            ctx.fill();
        }
        ctx.shadowBlur = 0;

        // Little hands gripping the top edge of the chat button when peeking
        if (isPeeking) {
            ctx.fillStyle = "#cbd5e1";
            ctx.beginPath();
            ctx.roundRect(-16, -2, 8, 5, 2.5);
            ctx.roundRect(8, -2, 8, 5, 2.5);
            ctx.fill();
        }

        // Speech bubble
        if (bot.bubbleText && bot.bubbleTimer > 0) {
            const alpha = clamp(bot.bubbleTimer * 2.5, 0, 1);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = "600 12px system-ui, -apple-system, sans-serif";
            const textW = ctx.measureText(bot.bubbleText).width;
            const bw = textW + 18;
            const bh = 25;
            // Keep bubble neatly inside viewport horizontally
            const bubbleOffsetX = clamp(0, -(bx - bw / 2 - 10), W - bx - bw / 2 - 10);
            const bubX = bubbleOffsetX - bw / 2;
            const bubY = -66;

            ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
            ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(bubX, bubY, bw, bh, 8);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#f8fafc";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(bot.bubbleText, bubX + bw / 2, bubY + bh / 2 + 0.5);
            ctx.restore();
        }

        ctx.restore();
    }

    function renderBulbAndCord(bulb, angle, flickerMult) {
        // 1. Ceiling mount canopy
        const mountGrad = ctx.createLinearGradient(anchor.x - 22, 0, anchor.x + 22, 0);
        mountGrad.addColorStop(0, "#1e1b4b");
        mountGrad.addColorStop(0.5, "#64748b");
        mountGrad.addColorStop(1, "#0f172a");
        ctx.fillStyle = mountGrad;
        ctx.beginPath();
        ctx.roundRect(anchor.x - 20, -4, 40, 13, [0, 0, 8, 8]);
        ctx.fill();

        // 2. Smooth flexible cord
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(nodes[0].x, nodes[0].y);
        for (let i = 1; i < nodes.length - 1; i++) {
            const midX = (nodes[i].x + nodes[i + 1].x) / 2;
            const midY = (nodes[i].y + nodes[i + 1].y) / 2;
            ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, midX, midY);
        }
        ctx.lineTo(bulb.x, bulb.y);

        ctx.strokeStyle = "#182032";
        ctx.lineWidth = 3.8;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        // 3. Edison Lightbulb scaled to 75%
        ctx.save();
        ctx.translate(bulb.x, bulb.y);
        ctx.rotate(angle);
        ctx.scale(BULB_SCALE, BULB_SCALE);

        // Strain-relief collar
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.roundRect(-5, -5, 10, 8, 3);
        ctx.fill();

        // Brushed metallic socket cap
        const capGrad = ctx.createLinearGradient(-11, 0, 11, 0);
        capGrad.addColorStop(0, "#1e293b");
        capGrad.addColorStop(0.35, "#64748b");
        capGrad.addColorStop(0.7, "#334155");
        capGrad.addColorStop(1, "#0f172a");
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.roundRect(-10.5, 1, 21, 17, [4, 4, 2, 2]);
        ctx.fill();

        // Socket grooves
        ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
        ctx.lineWidth = 1.2;
        for (const y of [5.5, 9.5, 13.5]) {
            ctx.beginPath();
            ctx.moveTo(-9.5, y);
            ctx.lineTo(9.5, y);
            ctx.stroke();
        }

        if (isBroken) {
            // Jagged broken glass collar & exposed snapped filament wires
            ctx.fillStyle = "rgba(203, 213, 225, 0.45)";
            ctx.strokeStyle = "rgba(248, 250, 252, 0.7)";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(-10, 17);
            ctx.lineTo(-11, 25);
            ctx.lineTo(-6, 21);
            ctx.lineTo(-2, 28);
            ctx.lineTo(3, 22);
            ctx.lineTo(8, 27);
            ctx.lineTo(10, 17);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = "#94a3b8";
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(-4, 18);
            ctx.lineTo(-7, 31);
            ctx.moveTo(4, 18);
            ctx.lineTo(6, 29);
            ctx.stroke();
        } else {
            // Intact or Cracked Glass bulb body
            ctx.save();
            ctx.shadowColor = `rgba(253, 224, 71, ${(0.95 * flickerMult * lightPower).toFixed(2)})`;
            ctx.shadowBlur = isLaunching ? 65 : 34 * flickerMult * lightPower;

            const glassGrad = ctx.createRadialGradient(0, 36, 2, 0, 36, 28);
            glassGrad.addColorStop(0, "#ffffff");
            glassGrad.addColorStop(0.35, "#fef9c3");
            glassGrad.addColorStop(0.72, `rgba(253, 224, 71, ${(0.88 * flickerMult).toFixed(2)})`);
            glassGrad.addColorStop(1, `rgba(251, 191, 36, ${(0.42 * flickerMult).toFixed(2)})`);

            ctx.fillStyle = glassGrad;
            ctx.beginPath();
            ctx.moveTo(-10, 17);
            ctx.bezierCurveTo(-11, 24, -23, 29, -22, 41);
            ctx.bezierCurveTo(-21, 55, -11, 61, 0, 61);
            ctx.bezierCurveTo(11, 61, 21, 55, 22, 41);
            ctx.bezierCurveTo(23, 29, 11, 24, 10, 17);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Glass rim outline
            ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(-10, 17);
            ctx.bezierCurveTo(-11, 24, -23, 29, -22, 41);
            ctx.bezierCurveTo(-21, 55, -11, 61, 0, 61);
            ctx.bezierCurveTo(11, 61, 21, 55, 22, 41);
            ctx.bezierCurveTo(23, 29, 11, 24, 10, 17);
            ctx.stroke();

            // Internal stem & tungsten filament
            const rattleX = filamentShake > 0 ? Math.sin(elapsed * 95) * filamentShake * 3.0 : 0;
            const rattleY = filamentShake > 0 ? Math.cos(elapsed * 82) * filamentShake * 1.5 : 0;

            ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-4, 18);
            ctx.lineTo(-6 + rattleX * 0.4, 36 + rattleY * 0.4);
            ctx.moveTo(4, 18);
            ctx.lineTo(6 + rattleX * 0.4, 36 + rattleY * 0.4);
            ctx.stroke();

            ctx.save();
            ctx.shadowColor = "#ffedd5";
            ctx.shadowBlur = 12 * flickerMult;
            ctx.strokeStyle = filamentShake > 0.2 ? "#fff7ed" : "#f97316";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(-6 + rattleX * 0.4, 36 + rattleY * 0.4);
            ctx.lineTo(-3.5 + rattleX, 42 + rattleY);
            ctx.lineTo(0 - rattleX * 0.8, 35 - rattleY);
            ctx.lineTo(3.5 + rattleX, 42 + rattleY);
            ctx.lineTo(6 + rattleX * 0.4, 36 + rattleY * 0.4);
            ctx.stroke();
            ctx.restore();

            // Visible glass cracks after 1st & 2nd hard slams!
            if (bulbDamage >= 1) {
                ctx.strokeStyle = "rgba(30, 41, 59, 0.72)";
                ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.moveTo(16, 36);
                ctx.lineTo(8, 41);
                ctx.lineTo(11, 47);
                ctx.lineTo(3, 53);
                ctx.stroke();
            }
            if (bulbDamage >= 2) {
                ctx.strokeStyle = "rgba(15, 23, 42, 0.82)";
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(-17, 38);
                ctx.lineTo(-8, 43);
                ctx.lineTo(-12, 50);
                ctx.lineTo(-3, 56);
                ctx.moveTo(-8, 43);
                ctx.lineTo(2, 42);
                ctx.lineTo(8, 41);
                ctx.stroke();
            }

            // Specular highlight
            ctx.strokeStyle = "rgba(255, 255, 255, 0.68)";
            ctx.lineWidth = 2;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.arc(-6, 38, 11, Math.PI * 0.92, Math.PI * 1.28);
            ctx.stroke();
        }

        ctx.restore();
    }

    function render() {
        ctx.clearRect(0, 0, W, H);
        const bulb = getBulb();

        const lightX = bulb.x + Math.sin(-bulbAngle) * GLASS_OFFSET;
        const lightY = bulb.y + Math.cos(bulbAngle) * GLASS_OFFSET;

        const crackFlicker = bulbDamage === 2 && !isBroken && Math.sin(elapsed * 42) > 0.88 ? 0.84 : 1;
        const impactFlicker = bulbFlicker > 0
            ? 1 - Math.abs(Math.sin(elapsed * 65)) * bulbFlicker * 0.22
            : 1;
        const flickerMult =
            (1 + Math.sin(elapsed * 9.5) * 0.007 + Math.cos(elapsed * 16) * 0.004) *
            impactFlicker *
            crackFlicker;

        updateButtonLighting(lightX, lightY);

        // 1. Darkness mask (with bulb light + bot headlamp)
        renderDarknessMask(lightX, lightY, bulbAngle, flickerMult);
        ctx.drawImage(darkCanvas, 0, 0, W, H);

        // 2. Warm volumetric halo around intact bulb
        if (lightPower > 0.02) {
            const haloRadius = isLaunching ? 240 + launchProgress * 900 : 230 * flickerMult * lightPower;
            const halo = ctx.createRadialGradient(lightX, lightY, 5, lightX, lightY, haloRadius);
            halo.addColorStop(0, `rgba(255, 251, 220, ${(0.42 * flickerMult * lightPower).toFixed(3)})`);
            halo.addColorStop(0.28, `rgba(253, 224, 71, ${(0.15 * flickerMult * lightPower).toFixed(3)})`);
            halo.addColorStop(0.62, `rgba(196, 181, 253, ${(0.05 * lightPower).toFixed(3)})`);
            halo.addColorStop(1, "rgba(255, 255, 255, 0)");

            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(lightX, lightY, haloRadius, 0, Math.PI * 2);
            ctx.fill();
        }

        // 3. Wall reflection glow
        renderWallProximityGlow(lightX, lightY);

        // 4. Dust motes visible inside the light
        if (lightPower > 0.05) {
            const dustVisibilityRadius = 300;
            for (const d of dustMotes) {
                const dist = Math.hypot(d.x - lightX, d.y - lightY);
                if (dist < dustVisibilityRadius) {
                    const alpha = (1 - dist / dustVisibilityRadius) * 0.4 * lightPower;
                    ctx.fillStyle = `rgba(255, 248, 215, ${alpha.toFixed(3)})`;
                    ctx.beginPath();
                    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // 5. Shockwaves, sparks & falling glass shards
        renderEffects();

        // 6. Ladder (when deployed)
        renderLadder();

        // 7. Ceiling mount, cord, and bulb
        renderBulbAndCord(bulb, bulbAngle, flickerMult);

        // 8. Peeking / Repairing Mini Chatbot
        renderMiniBot(lightX, lightY);

        // 9. Launch flash transition
        if (isLaunching) {
            ctx.fillStyle = `rgba(255, 252, 240, ${Math.min(1, launchProgress * 1.15)})`;
            ctx.fillRect(0, 0, W, H);
        }
    }

    function loop(now) {
        const frameDt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        accumulator += frameDt;

        while (accumulator >= FIXED_DT) {
            stepPhysics(FIXED_DT);
            accumulator -= FIXED_DT;
        }

        render();
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    // =========================================================
    // MOUSE & TOUCH CONTROLS
    // =========================================================
    function isPointOnBulb(mx, my) {
        if (isBroken) return false;
        const bulb = getBulb();
        const { gx, gy, sx, sy } = getBulbCircles(bulb, bulbAngle);
        return Math.hypot(mx - gx, my - gy) <= 44 || Math.hypot(mx - sx, my - sy) <= 28;
    }

    function isInsideUI(target) {
        return Boolean(
            target.closest("#chatbot-panel") ||
            target.closest("#chat-toggle-btn")
        );
    }

    function startDrag(x, y) {
        if (isBroken) return;
        const bulb = getBulb();
        isDragging = true;
        pointer.x = x;
        pointer.y = y;
        prevPointer.x = x;
        prevPointer.y = y;
        handVel.x = 0;
        handVel.y = 0;
        grabOffset.x = bulb.x - x;
        grabOffset.y = bulb.y - y;
        document.body.style.cursor = "grabbing";
    }

    function moveDrag(x, y) {
        pointer.x = x;
        pointer.y = y;
    }

    function endDrag() {
        if (isDragging) {
            isDragging = false;
            document.body.style.cursor = "default";
        }
    }

    window.addEventListener("contextmenu", (e) => {
        if (isPointOnBulb(e.clientX, e.clientY) || isDragging) {
            e.preventDefault();
        }
    });

    window.addEventListener("mousedown", (e) => {
        if (isInsideUI(e.target) || isLaunching || isBroken) return;
        if (isPointOnBulb(e.clientX, e.clientY)) {
            e.preventDefault();
            startDrag(e.clientX, e.clientY);
        }
    });

    window.addEventListener("mousemove", (e) => {
        if (isDragging) {
            moveDrag(e.clientX, e.clientY);
        } else if (!isInsideUI(e.target) && isPointOnBulb(e.clientX, e.clientY)) {
            document.body.style.cursor = "grab";
        } else if (!isInsideUI(e.target)) {
            document.body.style.cursor = "default";
        }
    });

    window.addEventListener("mouseup", endDrag);
    window.addEventListener("blur", endDrag);

    window.addEventListener("touchstart", (e) => {
        if (isInsideUI(e.target) || isLaunching || isBroken) return;
        const touch = e.touches[0];
        if (touch && isPointOnBulb(touch.clientX, touch.clientY)) {
            e.preventDefault();
            startDrag(touch.clientX, touch.clientY);
        }
    }, { passive: false });

    window.addEventListener("touchmove", (e) => {
        if (!isDragging) return;
        const touch = e.touches[0];
        if (touch) {
            e.preventDefault();
            moveDrag(touch.clientX, touch.clientY);
        }
    }, { passive: false });

    window.addEventListener("touchend", endDrag);
    window.addEventListener("touchcancel", endDrag);

    if (pressBtn) {
        pressBtn.addEventListener("click", () => {
            if (!isLaunching) {
                isLaunching = true;
                isDragging = false;
            }
        });
    }
})();