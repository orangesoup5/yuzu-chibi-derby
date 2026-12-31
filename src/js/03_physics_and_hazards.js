      // ============================================================
      // 03_physics_and_hazards.js — Pure Deterministic Zero-Damage Physics Engine
      // ============================================================

      const FIXED_DT = 1 / 60;
      const SUBSTEPS = 4;
      const RACER_RADIUS = 23;
      const GRAVITY = 560;
      const MAX_RACER_SPEED = 1180;
      const MAX_ANG_VEL = 22;
      const RESTITUTION_VEL_THRESHOLD = 48;
      const STUCK_TIMEOUT_SEC = 1.8;
      const MACRO_STALL_SEC = 4.8;
      const OSHI_CHEER_COOLDOWN_SEC = 4.0;
      const OSHI_PASSIVE_ESCORT = {
        cruiseCapBonus: 10,          // Subtle +3.6% downward cruise cap for Oshi (290 vs 280)
        slimeTargetMul: 1.12,        // Gentle +12% slime cruise speed for Oshi
        slimeMinVy: 156,             // Gentle slime crawl floor (normal: 135)
        bubbleHoldMul: 0.80,         // 20% quicker auto-escape from soap bubble
        mushroomUpDamp: 0.80,        // 20% softer upward knockback from mushroom cap
        stuckTimeoutMul: 0.82,       // Slightly quicker 1.8s stuck rescue (~1.48s)
        macroStallMul: 0.84,         // Slightly quicker 4.8s macro stall guard (~4.03s)
      };
      const OSHI_CHEER_BASE_CONFIG = {
        cooldownSec: OSHI_CHEER_COOLDOWN_SEC,
        dashDurationSec: 0.68,       // Short dash window breaking 280 cruise cap
        dashImpulseVy: 190,          // Immediate downward speed push
        dashAccelVy: 380,            // Sustained downward accel during dash
        dashCruiseCap: 520,          // Cruise cap during dash (normal: 280)
        slimeBreakVy: 200,           // Extra surge when breaking out of slime
        slimeClearSec: 0.80,         // Window of reduced slime drag after cheer
        unstuckNudgeX: 140,          // Lateral nudge velocity when impeded/stalled
        unstuckNudgeY: 210,          // Downward rescue boost when impeded/stalled
        unstuckPosShift: 11,         // Gentle position nudge out of stall
        maxSpeedCap: 780,            // Safe upper cap for cheer boost alone
      };
      const OSHI_CHEER_MAX_LEVEL = 50;
      const OSHI_CHEER_MAX_DASH_MUL = 1.98;
      const OSHI_CHEER_MAX_RESCUE_MUL = 1.85;

      // P2 level-coefficient resolver (single-track or dual-track Lv.1..50)
      function resolveOshiCheerParams(levelOrSpec = 1) {
        const spec = (levelOrSpec && typeof levelOrSpec === "object")
          ? levelOrSpec
          : { dashLevel: levelOrSpec, rescueLevel: levelOrSpec };
        const clampLv = (v) => Math.max(1, Math.min(OSHI_CHEER_MAX_LEVEL, Math.floor(Number(v) || 1)));
        const dashLevel = clampLv(spec.dashLevel !== undefined ? spec.dashLevel : 1);
        const rescueLevel = clampLv(spec.rescueLevel !== undefined ? spec.rescueLevel : 1);
        const dashT = (dashLevel - 1) / (OSHI_CHEER_MAX_LEVEL - 1);
        const rescueT = (rescueLevel - 1) / (OSHI_CHEER_MAX_LEVEL - 1);
        const dashMul = (Number.isFinite(Number(spec.dashMul)) && Number(spec.dashMul) > 0)
          ? Number(spec.dashMul)
          : (1 + dashT * (OSHI_CHEER_MAX_DASH_MUL - 1));
        const rescueMul = (Number.isFinite(Number(spec.rescueMul)) && Number(spec.rescueMul) > 0)
          ? Number(spec.rescueMul)
          : (1 + rescueT * (OSHI_CHEER_MAX_RESCUE_MUL - 1));
        const cooldownSec = (Number.isFinite(Number(spec.cooldownSec)) && Number(spec.cooldownSec) > 0)
          ? Number(spec.cooldownSec)
          : OSHI_CHEER_BASE_CONFIG.cooldownSec;
        const BASE = OSHI_CHEER_BASE_CONFIG;
        return {
          dashLevel,
          rescueLevel,
          dashMul,
          rescueMul,
          cooldownSec,
          dashDurationSec: BASE.dashDurationSec * (1 + (dashMul - 1) * 1.12),
          dashImpulseVy: BASE.dashImpulseVy * dashMul,
          dashAccelVy: BASE.dashAccelVy * dashMul,
          dashCruiseCap: Math.min(BASE.maxSpeedCap, 280 + (BASE.dashCruiseCap - 280) * dashMul),
          slimeBreakVy: BASE.slimeBreakVy * rescueMul,
          slimeClearSec: BASE.slimeClearSec * (1 + (rescueMul - 1) * 1.02),
          unstuckNudgeX: BASE.unstuckNudgeX * rescueMul,
          unstuckNudgeY: BASE.unstuckNudgeY * rescueMul,
          unstuckPosShift: Math.min(18, BASE.unstuckPosShift * (1 + (rescueMul - 1) * 0.55)),
          maxSpeedCap: BASE.maxSpeedCap,
        };
      }

      // Pure deterministic geometric escape direction (never touches RNG)
      function computeCheerEscapeDirX(world, r) {
        const worldW = (world && world.track && world.track.worldW) || 720;
        if (r.x < 96) return 1;
        if (r.x > worldW - 96) return -1;
        const hazards = (world && Array.isArray(world.hazards)) ? world.hazards : [];
        let bestH = null;
        let bestD2 = 140 * 140;
        for (const h of hazards) {
          if (
            h.type !== "mushroom" &&
            h.type !== "windmill" &&
            h.type !== "piston" &&
            h.type !== "seesaw" &&
            h.type !== "roller_cage" &&
            h.type !== "timed_gate" &&
            h.type !== "pendulum" &&
            h.type !== "flipper"
          ) continue;
          const hx = Number.isFinite(h.curX) ? h.curX : Number(h.x);
          const hy = Number.isFinite(h.curY) ? h.curY : Number(h.y);
          if (!Number.isFinite(hx) || !Number.isFinite(hy) || hy < r.y - 40) continue;
          const dx = r.x - hx;
          const dy = r.y - hy;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestH = { hx, hy };
          }
        }
        if (bestH && Math.abs(r.x - bestH.hx) > 8) {
          return r.x >= bestH.hx ? 1 : -1;
        }
        return r.x < worldW * 0.5 ? 1 : -1;
      }

      function applyOshiCheerBoost(world, r, cheerSpec = 1, onEvent = null) {
        const emptyRes = {
          boosted: false,
          cooldownLeft: 0,
          cooldownMax: OSHI_CHEER_COOLDOWN_SEC,
          effects: { dash: false, slimeBreak: false, microUnstuck: false },
          dirX: 0,
        };
        if (!world || !r || !r.isOshi || r.finished || r.carriedByBubbleId !== null || r.capturedByCannonId !== null) {
          return emptyRes;
        }
        if ((r.cheerCooldown || 0) > 0) {
          return {
            ...emptyRes,
            cooldownLeft: r.cheerCooldown,
            cooldownMax: r.cheerCooldownMax || OSHI_CHEER_COOLDOWN_SEC,
          };
        }
        const cfg = resolveOshiCheerParams(cheerSpec);
        r.cheerCooldown = cfg.cooldownSec;
        r.cheerCooldownMax = cfg.cooldownSec;
        r.cheerBoostTimer = Math.max(r.cheerBoostTimer || 0, cfg.dashDurationSec);
        r.cheerDashCap = cfg.dashCruiseCap;
        r.cheerDashAccel = cfg.dashAccelVy;
        r.cheerCount = (r.cheerCount || 0) + 1;

        // Effect 1: Short dash impulse
        if (r.vy < cfg.maxSpeedCap) {
          const targetVy = r.vy < 180 ? Math.max(r.vy + cfg.dashImpulseVy, 240) : (r.vy + cfg.dashImpulseVy);
          r.vy = Math.min(cfg.maxSpeedCap, targetVy);
        }

        // Effect 2A: Slime break
        let slimeBreak = false;
        if (r.inSlime || r.slimeCoatTimer > 0.25) {
          slimeBreak = true;
          r.cheerSlimeEscapeTimer = Math.max(r.cheerSlimeEscapeTimer || 0, cfg.slimeClearSec);
          r.slimeCoatTimer = Math.min(r.slimeCoatTimer || 0, 0.2);
          if (r.vy < cfg.maxSpeedCap) {
            r.vy = Math.min(cfg.maxSpeedCap, Math.max(r.vy + cfg.slimeBreakVy * 0.65, 320));
          }
        }

        // Effect 2B: Impeded / micro-unstuck
        let microUnstuck = false;
        let dirX = 0;
        const impeded = (r.stuckTimer >= 0.35) || (r.vy < 95) || (Math.hypot(r.vx, r.vy) < 110);
        if (impeded) {
          microUnstuck = true;
          dirX = computeCheerEscapeDirX(world, r);
          const worldW = (world.track && world.track.worldW) || 720;
          const finishY = (world.track && world.track.finishY) || 4240;
          r.x = Math.max(16 + r.r, Math.min(worldW - 16 - r.r, r.x + dirX * cfg.unstuckPosShift));
          r.y = Math.min(finishY - 4, r.y + cfg.unstuckPosShift * 0.6);
          r.vx += dirX * cfg.unstuckNudgeX;
          if (r.vy < cfg.maxSpeedCap) {
            r.vy = Math.min(cfg.maxSpeedCap, Math.max(r.vy, 160) + cfg.unstuckNudgeY * 0.55);
          }
          r.stuckTimer = Math.max(0, r.stuckTimer - 0.5);
        }

        clampRacerSpeed(r);
        const effects = { dash: true, slimeBreak, microUnstuck };
        emitEvent(onEvent, "oshi_cheer", { racer: r, x: r.x, y: r.y, effects, dirX });
        return {
          boosted: true,
          cooldownLeft: r.cheerCooldown,
          cooldownMax: r.cheerCooldownMax,
          effects,
          dirX,
        };
      }

      const HAZARD_TYPES = [
        "mushroom",
        "windmill",
        "piston",
        "boost_pad",
        "portal",
        "slime_pool",
        "seesaw",
        "roller_cage",
        "soap_bubble",
        "pachinko",
        "timed_gate",
        "cannon",
        "pendulum",
        "flipper",
        "conveyor",
        "vortex",
      ];

      function isRacerCaptured(r) {
        return r.carriedByBubbleId !== null || r.capturedByCannonId !== null;
      }

      function normalizeRad(a) {
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        return a;
      }

      function minGapAngleDiff(ang, gapCenter, gapCount) {
        if (gapCount <= 1) return Math.abs(normalizeRad(ang - gapCenter));
        const step = (Math.PI * 2) / gapCount;
        let best = Math.PI;
        for (let g = 0; g < gapCount; g++) {
          const d = Math.abs(normalizeRad(ang - (gapCenter + g * step)));
          if (d < best) best = d;
        }
        return best;
      }

      function clampRacerSpeed(r, maxSpd = MAX_RACER_SPEED) {
        const s = Math.hypot(r.vx, r.vy);
        if (s > maxSpd) {
          const k = maxSpd / s;
          r.vx *= k;
          r.vy *= k;
        }
      }

      function applySurfaceRolling(r, nx, ny, rvx, rvy, contactDt, gripRate = 20) {
        // Canvas 2D (+x right, +y down, +angle clockwise): tangential relative speed vt
        const vt = nx * rvy - ny * rvx;
        const targetAngVel = vt / Math.max(1, r.r);
        const blend = 1 - Math.exp(-gripRate * Math.max(0, contactDt));
        r.angVel = Math.max(-MAX_ANG_VEL, Math.min(MAX_ANG_VEL, r.angVel + (targetAngVel - r.angVel) * blend));
      }

      function applyCollisionSpinAndSquash(r, nx, ny, rvx, rvy, normalImpulse, impactSpeed, minImpactForSquash = 65, friction = 0.85, contactDt = 0) {
        // Exact 1:1 no-slip rolling target: omega = vt / R
        const rad = Math.max(1, r.r);
        const vt = nx * rvy - ny * rvx;
        const targetAngVel = vt / rad;
        // 2D solid-disk Coulomb impulse limit: |delta_omega| <= (2 * mu / R) * j
        const maxDelta = Math.max(0, normalImpulse) * ((2 * friction) / rad);
        const diff = targetAngVel - r.angVel;
        const delta = Math.max(-maxDelta, Math.min(maxDelta, diff));
        let nextAngVel = r.angVel + delta;
        if (contactDt > 0) {
          // Sustained rolling grip keeps circumference speed locked to surface travel on slopes
          const blend = 1 - Math.exp(-20 * contactDt);
          nextAngVel += (targetAngVel - nextAngVel) * blend;
        }
        r.angVel = Math.max(-MAX_ANG_VEL, Math.min(MAX_ANG_VEL, nextAngVel));
        if (impactSpeed > minImpactForSquash) {
          r.squash = Math.max(r.squash, Math.min(0.26, (impactSpeed - minImpactForSquash) / 1850));
        }
      }

      function createMatchWorld(track, lineup, seed, worldOpts = null) {
        const physSeed = (Number(seed) >>> 0) || 1;
        const physRng = createRng(physSeed);
        const worldW = track.worldW || 720;
        const spawnY = track.spawnY || 118;
        const laneCount = lineup.length;
        const usableW = worldW - 140;
        const tutorialMode = !!(track.isTutorial || (worldOpts && worldOpts.tutorialMode));
        const orderedLineup = lineup.slice();
        if (tutorialMode && laneCount > 1) {
          const oshiIdx = orderedLineup.findIndex((entry) => entry && entry.isOshi);
          const centerIdx = Math.floor(laneCount / 2);
          if (oshiIdx >= 0 && oshiIdx !== centerIdx) {
            const tmp = orderedLineup[oshiIdx];
            orderedLineup[oshiIdx] = orderedLineup[centerIdx];
            orderedLineup[centerIdx] = tmp;
          }
        }

        const racers = orderedLineup.map((entry, idx) => {
          const frac = laneCount <= 1 ? 0.5 : idx / (laneCount - 1);
          const x = (tutorialMode && entry.isOshi)
            ? worldW * 0.5
            : (70 + usableW * frac + (physRng() - 0.5) * 14);
          const y = (tutorialMode && entry.isOshi)
            ? spawnY
            : (spawnY + (physRng() - 0.5) * 10);
          return {
            id: idx + 1,
            charId: entry.char.id,
            char: entry.char,
            isOshi: !!entry.isOshi,
            laneIdx: idx,
            x,
            y,
            vx: (tutorialMode && entry.isOshi) ? 0 : (physRng() - 0.5) * 80,
            vy: (tutorialMode && entry.isOshi) ? 70 : (40 + physRng() * 50),
            r: RACER_RADIUS,
            angle: 0,
            angVel: 0,
            squash: 0,
            squashVel: 0,
            finished: false,
            finishTime: null,
            finishRank: 0,
            // Zero damage: NO hp, NO elimination!
            portalCooldown: 0,
            bubbleCooldown: 0,
            cannonCooldown: 0,
            vortexCooldown: 0,
            flipperCooldown: 0,
            boostTimer: 0,
            carriedByBubbleId: null,
            capturedByCannonId: null,
            vortexId: null,
            vortexTimer: 0,
            inVortex: false,
            inSlime: false,
            slimeCoatTimer: 0,
            // 1.8s Anti-Stuck Rescue state
            stuckAnchorX: x,
            stuckAnchorY: y,
            stuckTimer: 0,
            unstuckCount: 0,
            unstuckTimer: 0,
            bestY: y,
            lastBestYTime: 0,
            // P1 Oshi cheer boost & cooldown state
            cheerCooldown: 0,
            cheerCooldownMax: OSHI_CHEER_COOLDOWN_SEC,
            cheerBoostTimer: 0,
            cheerDashCap: OSHI_CHEER_BASE_CONFIG.dashCruiseCap,
            cheerDashAccel: OSHI_CHEER_BASE_CONFIG.dashAccelVy,
            cheerSlimeEscapeTimer: 0,
            cheerCount: 0,
            // Visual-only state (NEVER read by physics!)
            tapFxTimer: 0,
            tapFxDir: 1,
            tapCount: 0,
            exprKey: "normal",
            trapVoiceCount: 0,
            trapExprProtectUntilMs: 0,
          };
        });

        const hazards = (track.hazards || []).map((src) => {
          const h = { ...src };
          if (h.type === "pachinko") {
            h.pegs = expandPachinkoPegs(h);
          } else if (h.type === "mushroom") {
            h.pulseTimer = 0;
          } else if (h.type === "seesaw") {
            h.ang = Number(h.initAng) || 0;
            h.angVel = 0;
          } else if (h.type === "roller_cage") {
            h.ang = 0;
          } else if (h.type === "soap_bubble") {
            h.baseX = h.x;
            h.baseY = h.y;
            h.curX = h.x;
            h.curY = h.y;
            h.state = "ready"; // "ready" | "carrying" | "popped"
            h.carrierId = null;
            h.holdTimer = 0;
            h.respawnTimer = 0;
          } else if (h.type === "timed_gate") {
            h.closedFrac = 0;
            h.isClosed = false;
            h.warningOpen = false;
            h.curGap = (Number(h.width) || 190) * 0.5 - 14;
          } else if (h.type === "cannon") {
            h.aimAngle = Math.PI * 0.5;
            h.occupantId = null;
            h.holdTimer = 0;
            h.recoilTimer = 0;
          } else if (h.type === "pendulum") {
            h.curAngle = 0;
            h.bobX = h.x;
            h.bobY = h.y + (Number(h.armLen) || 190);
          } else if (h.type === "flipper") {
            const side = h.side === "right" ? "right" : "left";
            const restDeg = Number.isFinite(Number(h.restAngleDeg))
              ? Number(h.restAngleDeg)
              : (side === "right" ? 158 : 22);
            h.cooldownTimer = 0;
            h.kickAnimTimer = 0;
            h.curAngle = (restDeg * Math.PI) / 180;
          } else if (h.type === "conveyor") {
            h.scrollPhase = 0;
          } else if (h.type === "vortex") {
            h.spinPhase = 0;
          }
          return h;
        });

        const hazardHits = {};
        for (const t of HAZARD_TYPES) hazardHits[t] = 0;

        return {
          track,
          seed: physSeed,
          physRng,
          tutorialMode,
          tutorialBubblePopped: false,
          simTime: 0,
          stepCount: 0,
          racers,
          hazards,
          walls: (track.walls || []).map((w) => ({ ...w })),
          finishedOrder: [],
          allFinished: false,
          totalUnstucks: 0,
          hazardHits,
          portalPairs: buildPortalMap(hazards),
        };
      }

      function buildPortalMap(hazards) {
        const map = new Map();
        for (const h of hazards) {
          if (h.type !== "portal") continue;
          const ch = Number(h.channel) || 1;
          let arr = map.get(ch);
          if (!arr) { arr = []; map.set(ch, arr); }
          arr.push(h);
        }
        return map;
      }

      function emitEvent(onEvent, type, payload) {
        if (typeof onEvent === "function") onEvent(type, payload);
      }

      function collideRacerWithSegment(r, ax, ay, bx, by, halfThick, surfVx, surfVy, restitution, onBounce, subDt = FIXED_DT / SUBSTEPS) {
        const sx = bx - ax;
        const sy = by - ay;
        const lenSq = sx * sx + sy * sy;
        const t = lenSq > 0.0001
          ? Math.max(0, Math.min(1, ((r.x - ax) * sx + (r.y - ay) * sy) / lenSq))
          : 0;
        const cx = ax + sx * t;
        const cy = ay + sy * t;
        const dx = r.x - cx;
        const dy = r.y - cy;
        const minD = r.r + halfThick;
        if (dx >= minD || dx <= -minD || dy >= minD || dy <= -minD) return null;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD) return null;

        let nx = 0;
        let ny = -1;
        let dist = 0;
        if (d2 > 0.0001) {
          dist = Math.sqrt(d2);
          nx = dx / dist;
          ny = dy / dist;
        } else {
          const len = Math.max(0.001, Math.sqrt(lenSq));
          nx = -sy / len;
          ny = sx / len;
        }
        const push = minD - dist;
        r.x += nx * push;
        r.y += ny * push;

        const rvx = r.vx - surfVx;
        const rvy = r.vy - surfVy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const impact = Math.abs(vn);
          const effRest = impact < RESTITUTION_VEL_THRESHOLD ? 0 : restitution;
          const j = -(1 + effRest) * vn;
          r.vx += j * nx + surfVx * 0.28;
          r.vy += j * ny + surfVy * 0.28;
          applyCollisionSpinAndSquash(r, nx, ny, rvx, rvy, j, impact, 65, 0.85, subDt);
          clampRacerSpeed(r);
          if (typeof onBounce === "function") onBounce(cx, cy, nx, ny, impact);
          return { cx, cy, nx, ny, impact };
        } else if (vn < 30) {
          applySurfaceRolling(r, nx, ny, rvx, rvy, subDt, 20);
        }
        return null;
      }

      function popSoapBubble(world, bubbleId, source = "tap", onEvent = null) {
        const bubble = world.hazards.find((h) => h.type === "soap_bubble" && h.id === bubbleId);
        if (!bubble || bubble.state === "popped") return false;
        if (bubble.tutorialOshiOnly && bubble.state !== "carrying" && source === "tap") {
          return false;
        }
        const bx = bubble.curX;
        const by = bubble.curY;
        const carrierId = bubble.carrierId;
        bubble.state = "popped";
        bubble.carrierId = null;
        bubble.holdTimer = 0;
        bubble.respawnTimer = Number(bubble.respawnSec) || 2.5;
        if (carrierId !== null) {
          const r = world.racers.find((x) => x.id === carrierId);
          if (r) {
            r.carriedByBubbleId = null;
            r.bubbleCooldown = 3.0;
            if (bubble.tutorialOshiOnly) {
              world.tutorialBubblePopped = true;
              r.vx = r.vx * 0.4;
              r.vy = 430;
              r.boostTimer = 0.72;
            } else {
              r.vx = (world.physRng() - 0.5) * 160;
              r.vy = 290 + (source === "tap" ? 70 : 0);
            }
            r.angVel = 0;
            r.squash = 0;
            r.stuckAnchorX = r.x;
            r.stuckAnchorY = r.y;
            r.stuckTimer = 0;
          }
        }
        emitEvent(onEvent, "bubble_pop", { bubbleId, x: bx, y: by, source, carrierId });
        return true;
      }

      function stepRacerUnstuck(world, r, dt, onEvent) {
        if (r.finished || isRacerCaptured(r)) {
          r.stuckTimer = 0;
          return;
        }
        const worldW = world.track.worldW || 720;
        const moved = Math.hypot(r.x - r.stuckAnchorX, r.y - r.stuckAnchorY);
        if (moved > r.r * 1.1) {
          r.stuckAnchorX = r.x;
          r.stuckAnchorY = r.y;
          r.stuckTimer = 0;
        } else {
          r.stuckTimer += dt;
        }

        if (r.y > r.bestY + 18) {
          r.bestY = r.y;
          r.lastBestYTime = world.simTime;
        }

        const stuckLimit = r.isOshi ? STUCK_TIMEOUT_SEC * OSHI_PASSIVE_ESCORT.stuckTimeoutMul : STUCK_TIMEOUT_SEC;
        if (r.stuckTimer >= stuckLimit) {
          // 1.8s Anti-Stuck Rescue: deterministic hop & nudge toward track center
          const centerX = worldW * 0.5;
          const dirX = r.x < centerX ? 1 : -1;
          r.x = Math.max(24 + r.r, Math.min(worldW - 24 - r.r, r.x + dirX * (22 + world.physRng() * 18)));
          r.y = Math.min(world.track.finishY - 8, r.y + 18);
          r.vx = dirX * (150 + world.physRng() * 130);
          r.vy = 280 + world.physRng() * 130;
          r.portalCooldown = Math.max(r.portalCooldown, 0.8);
          r.bubbleCooldown = Math.max(r.bubbleCooldown, 0.8);
          r.stuckAnchorX = r.x;
          r.stuckAnchorY = r.y;
          r.stuckTimer = 0;
          r.unstuckCount += 1;
          r.unstuckTimer = 0.45;
          world.totalUnstucks += 1;
          emitEvent(onEvent, "unstuck", { racer: r, x: r.x, y: r.y, reason: "1.8s_stuck" });
          return;
        }

        // Macro progress guard prevents orbital/oscillation loops inside wide rings
        const macroLimit = r.isOshi ? MACRO_STALL_SEC * OSHI_PASSIVE_ESCORT.macroStallMul : MACRO_STALL_SEC;
        if (world.simTime - r.lastBestYTime >= macroLimit) {
          const centerX = worldW * 0.5;
          const dirX = r.x < centerX ? 1 : -1;
          r.x = Math.max(32 + r.r, Math.min(worldW - 32 - r.r, r.x + dirX * 26));
          r.y = Math.min(world.track.finishY - 12, Math.max(r.y, r.bestY) + 115);
          r.vx = dirX * 160;
          r.vy = 340;
          r.portalCooldown = Math.max(r.portalCooldown, 1.2);
          r.bestY = r.y;
          r.lastBestYTime = world.simTime;
          r.stuckAnchorX = r.x;
          r.stuckAnchorY = r.y;
          r.stuckTimer = 0;
          r.unstuckCount += 1;
          r.unstuckTimer = 0.45;
          world.totalUnstucks += 1;
          emitEvent(onEvent, "unstuck", { racer: r, x: r.x, y: r.y, reason: "macro_stall" });
        }
      }

      function stepMatchWorld(world, dt = FIXED_DT, opts = {}) {
        const onEvent = opts.onEvent || null;
        const worldW = world.track.worldW || 720;
        const finishY = world.track.finishY || 4240;
        const corralBottom = (world.track.worldH || finishY + 260) - 24;
        const subDt = dt / SUBSTEPS;

        world.simTime += dt;
        world.stepCount += 1;

        for (const r of world.racers) {
          r.inSlime = false;
          r.inVortex = false;
          if (r.portalCooldown > 0) r.portalCooldown = Math.max(0, r.portalCooldown - dt);
          if (r.bubbleCooldown > 0) r.bubbleCooldown = Math.max(0, r.bubbleCooldown - dt);
          if (r.cannonCooldown > 0) r.cannonCooldown = Math.max(0, r.cannonCooldown - dt);
          if (r.vortexCooldown > 0) r.vortexCooldown = Math.max(0, r.vortexCooldown - dt);
          if (r.flipperCooldown > 0) r.flipperCooldown = Math.max(0, r.flipperCooldown - dt);
          if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);
          if (r.slimeCoatTimer > 0) r.slimeCoatTimer = Math.max(0, r.slimeCoatTimer - dt);
          if (r.unstuckTimer > 0) r.unstuckTimer = Math.max(0, r.unstuckTimer - dt);
          if (r.cheerCooldown > 0) r.cheerCooldown = Math.max(0, r.cheerCooldown - dt);
          if (r.cheerBoostTimer > 0) r.cheerBoostTimer = Math.max(0, r.cheerBoostTimer - dt);
          if (r.cheerSlimeEscapeTimer > 0) r.cheerSlimeEscapeTimer = Math.max(0, r.cheerSlimeEscapeTimer - dt);
          if (r.squash > 0) r.squash = Math.max(0, r.squash - dt * 1.4);
        }

        // Update visual/timed hazard states once per frame
        for (const h of world.hazards) {
          if (h.type === "mushroom" && h.pulseTimer > 0) {
            h.pulseTimer = Math.max(0, h.pulseTimer - dt * 3.5);
          } else if (h.type === "soap_bubble") {
            if (h.state === "popped") {
              h.respawnTimer -= dt;
              if (h.respawnTimer <= 0) {
                h.state = "ready";
                h.curX = h.baseX;
                h.curY = h.baseY;
                h.carrierId = null;
                h.holdTimer = 0;
              }
            } else if (h.state === "ready") {
              const tutOshi = (h.tutorialSeekOshi && world.tutorialMode)
                ? world.racers.find((x) => x.isOshi && !x.finished && !isRacerCaptured(x))
                : null;
              if (tutOshi && tutOshi.y >= h.baseY - 320 && tutOshi.y <= h.baseY + 240) {
                const maxStepX = 260 * dt;
                const dx = tutOshi.x - h.curX;
                h.curX += Math.max(-maxStepX, Math.min(maxStepX, dx));
                h.curX = Math.max(h.radius + 20, Math.min(worldW - h.radius - 20, h.curX));
                const targetY = tutOshi.y + 36;
                const dy = targetY - h.curY;
                const maxStepY = 220 * dt;
                h.curY += Math.max(-maxStepY, Math.min(maxStepY, dy));
              } else {
                h.curX = h.baseX + Math.sin(world.simTime * (h.swayFreq || 2) + (h.phase || 0)) * (h.swayAmp || 20);
                h.curY = h.baseY + Math.cos(world.simTime * 1.4 + (h.phase || 0)) * 12;
              }
            } else if (h.state === "carrying") {
              h.holdTimer += dt;
              const holdTutorialHover = !!(h.tutorialOshiOnly && world.tutorialMode && !world.tutorialBubblePopped);
              const floatVy = Number(h.floatVy) || -50;
              const curHoverVy = (holdTutorialHover && h.curY <= h.baseY - 85)
                ? Math.sin(world.simTime * 2.8) * 14
                : floatVy;
              h.curX += Math.sin(world.simTime * 3.2 + (h.phase || 0)) * (holdTutorialHover ? 16 : 32) * dt;
              h.curY += curHoverVy * dt;
              h.curX = Math.max(h.radius + 20, Math.min(worldW - h.radius - 20, h.curX));
              const carrier = world.racers.find((x) => x.id === h.carrierId);
              if (carrier) {
                carrier.x = h.curX;
                carrier.y = h.curY;
                carrier.vx = 0;
                carrier.vy = curHoverVy;
                carrier.angVel = 0;
                carrier.squash = 0;
              }
              const baseHold = Number(h.maxHold) || 1.25;
              const effHold = holdTutorialHover
                ? 999
                : ((carrier && carrier.isOshi) ? baseHold * OSHI_PASSIVE_ESCORT.bubbleHoldMul : baseHold);
              if (h.holdTimer >= effHold) {
                popSoapBubble(world, h.id, "auto", onEvent);
              }
            }
          }
        }

        // Physics substeps
        for (let step = 0; step < SUBSTEPS; step++) {
          const curT = world.simTime - dt + step * subDt;

          // Integrate racers
          for (const r of world.racers) {
            if (isRacerCaptured(r)) continue;
            if (r.finished) {
              r.vy += GRAVITY * 0.45 * subDt;
              r.x += r.vx * subDt;
              r.y += r.vy * subDt;
              if (r.angVel !== 0) {
                r.angle += r.angVel * subDt;
                r.angVel *= Math.exp(-0.95 * subDt);
                if (Math.abs(r.angVel) < 0.06) r.angVel = 0;
              }
              if (r.x - r.r < 24) {
                r.x = 24 + r.r;
                if (r.vx < 0) {
                  const preVx = r.vx, preVy = r.vy;
                  const impact = -preVx;
                  const effRest = impact < RESTITUTION_VEL_THRESHOLD ? 0 : 0.5;
                  const j = (1 + effRest) * impact;
                  r.vx = effRest * impact;
                  applyCollisionSpinAndSquash(r, 1, 0, preVx, preVy, j, impact, 85, 0.75, subDt);
                }
              }
              if (r.x + r.r > worldW - 24) {
                r.x = worldW - 24 - r.r;
                if (r.vx > 0) {
                  const preVx = r.vx, preVy = r.vy;
                  const impact = preVx;
                  const effRest = impact < RESTITUTION_VEL_THRESHOLD ? 0 : 0.5;
                  const j = (1 + effRest) * impact;
                  r.vx = -effRest * impact;
                  applyCollisionSpinAndSquash(r, -1, 0, preVx, preVy, j, impact, 85, 0.75, subDt);
                }
              }
              if (r.y - r.r < finishY + 26) { r.y = finishY + 26 + r.r; r.vy = Math.abs(r.vy) * 0.3; }
              if (r.y + r.r >= corralBottom) {
                r.y = corralBottom - r.r;
                if (r.vy > 0) r.vy = Math.abs(r.vy) < 40 ? 0 : -Math.abs(r.vy) * 0.25;
                r.vx *= Math.exp(-3.8 * subDt);
                applySurfaceRolling(r, 0, -1, r.vx, 0, subDt, 28);
                if (Math.abs(r.vx) < 2 && Math.abs(r.angVel) < 0.08) {
                  r.vx = 0;
                  r.angVel = 0;
                }
              }
              continue;
            }
            r.vy += GRAVITY * subDt;
            const air = Math.exp(-0.68 * subDt);
            r.vx *= air;
            r.vy *= air;
            if (r.cheerBoostTimer > 0) {
              r.vy += (r.cheerDashAccel || OSHI_CHEER_BASE_CONFIG.dashAccelVy) * subDt;
            }
            let baseCruiseCap = r.isOshi ? 280 + OSHI_PASSIVE_ESCORT.cruiseCapBonus : 280;
            if (world.tutorialMode) {
              const tutOshi = world.racers.find((x) => x.isOshi);
              if (r.isOshi) {
                baseCruiseCap = world.tutorialBubblePopped ? 385 : 325;
                if (r.y >= 2400 && tutOshi) {
                  let ahead = false;
                  for (const other of world.racers) {
                    if (!other.isOshi && other.y >= r.y - 20) { ahead = true; break; }
                  }
                  if (ahead) {
                    baseCruiseCap = 450;
                    if (r.vy < 360) r.vy += 420 * subDt;
                  }
                }
              } else {
                baseCruiseCap = 248;
                if (tutOshi && !tutOshi.finished) {
                  const lead = r.y - tutOshi.y;
                  if (lead > 140) {
                    baseCruiseCap = Math.max(110, 248 - (lead - 140) * 0.6);
                  }
                  if (r.y >= finishY - 420) {
                    baseCruiseCap = Math.min(baseCruiseCap, Math.max(110, 220 - (r.y - (finishY - 420)) * 0.35));
                  }
                  if (r.y >= finishY - 120) {
                    baseCruiseCap = 35;
                    if (r.y > finishY - 38) {
                      r.y = finishY - 38;
                      if (r.vy > 0) r.vy = 0;
                    }
                  }
                }
              }
            }
            const cruiseCap = r.cheerBoostTimer > 0
              ? Math.max(baseCruiseCap, r.cheerDashCap || OSHI_CHEER_BASE_CONFIG.dashCruiseCap)
              : baseCruiseCap;
            if (r.boostTimer <= 0 && r.vy > cruiseCap) {
              r.vy = cruiseCap + (r.vy - cruiseCap) * Math.exp(-6.0 * subDt);
            }
            r.x += r.vx * subDt;
            r.y += r.vy * subDt;
            r.angle += r.angVel * subDt;
            if (r.angVel !== 0) {
              r.angVel *= Math.exp(-0.95 * subDt);
              if (Math.abs(r.angVel) < 0.06) r.angVel = 0;
            }

            // Side rails & ceiling bounds
            if (r.x - r.r < 16) {
              r.x = 16 + r.r;
              if (r.vx < 0) {
                const preVx = r.vx, preVy = r.vy;
                const impact = -preVx;
                const effRest = impact < RESTITUTION_VEL_THRESHOLD ? 0 : 0.78;
                const j = (1 + effRest) * impact;
                r.vx = effRest * impact;
                applyCollisionSpinAndSquash(r, 1, 0, preVx, preVy, j, impact, 85, 0.75, subDt);
                if (impact >= 65) {
                  emitEvent(onEvent, "wall", { type: "side_wall", racer: r, x: 16, y: r.y, impact });
                }
              } else if (r.vx < 30) {
                applySurfaceRolling(r, 1, 0, r.vx, r.vy, subDt, 16);
              }
            } else if (r.x + r.r > worldW - 16) {
              r.x = worldW - 16 - r.r;
              if (r.vx > 0) {
                const preVx = r.vx, preVy = r.vy;
                const impact = preVx;
                const effRest = impact < RESTITUTION_VEL_THRESHOLD ? 0 : 0.78;
                const j = (1 + effRest) * impact;
                r.vx = -effRest * impact;
                applyCollisionSpinAndSquash(r, -1, 0, preVx, preVy, j, impact, 85, 0.75, subDt);
                if (impact >= 65) {
                  emitEvent(onEvent, "wall", { type: "side_wall", racer: r, x: worldW - 16, y: r.y, impact });
                }
              } else if (r.vx > -30) {
                applySurfaceRolling(r, -1, 0, r.vx, r.vy, subDt, 16);
              }
            }
            if (r.y - r.r < 24) {
              r.y = 24 + r.r;
              if (r.vy < 0) {
                const preVx = r.vx, preVy = r.vy;
                const impact = -preVy;
                const effRest = impact < RESTITUTION_VEL_THRESHOLD ? 0 : 0.6;
                const j = (1 + effRest) * impact;
                r.vy = effRest * impact;
                applyCollisionSpinAndSquash(r, 0, 1, preVx, preVy, j, impact, 85, 0.75, subDt);
                if (impact >= 65) {
                  emitEvent(onEvent, "wall", { type: "ceiling_wall", racer: r, x: r.x, y: 24, impact });
                }
              }
            }
            clampRacerSpeed(r);
          }

          // Static guide walls
          for (const w of world.walls) {
            const ht = Math.max(4, (Number(w.thick) || 16) * 0.5);
            for (const r of world.racers) {
              if (r.finished || isRacerCaptured(r)) continue;
              const hit = collideRacerWithSegment(r, w.ax, w.ay, w.bx, w.by, ht, 0, 0, 0.52, null, subDt);
              if (hit && hit.impact >= RESTITUTION_VEL_THRESHOLD) {
                emitEvent(onEvent, "wall", { type: "slope_wall", racer: r, x: hit.cx, y: hit.cy, impact: hit.impact });
              }
            }
          }

          // All 16 Hazard physics handlers
          for (const h of world.hazards) {
            if (h.type === "pachinko") {
              const pegs = h.pegs || [];
              for (const peg of pegs) {
                for (const r of world.racers) {
                  if (r.finished || isRacerCaptured(r)) continue;
                  const dx = r.x - peg.x;
                  const dy = r.y - peg.y;
                  const minD = r.r + peg.r;
                  if (dx >= minD || dx <= -minD || dy >= minD || dy <= -minD) continue;
                  const d2 = dx * dx + dy * dy;
                  if (d2 >= minD * minD) continue;
                  let nx = 0;
                  let ny = -1;
                  if (d2 > 0.0001) {
                    const d = Math.sqrt(d2);
                    nx = dx / d;
                    ny = dy / d;
                  }
                  r.x = peg.x + nx * (minD + 0.5);
                  r.y = peg.y + ny * (minD + 0.5);
                  const vn = r.vx * nx + r.vy * ny;
                  if (vn < 0) {
                    const preVx = r.vx;
                    const preVy = r.vy;
                    const j = -1.72 * vn;
                    r.vx += j * nx;
                    r.vy += j * ny;
                    // Break exact top-dead-center balancing deterministically
                    if (Math.abs(dx) < 3) {
                      r.vx += (world.physRng() < 0.5 ? -1 : 1) * (42 + world.physRng() * 26);
                    }
                    applyCollisionSpinAndSquash(r, nx, ny, preVx, preVy, j, Math.abs(vn), 85, 0.65, 0);
                    world.hazardHits.pachinko += 1;
                    emitEvent(onEvent, "hazard", { type: "pachinko", racer: r, x: peg.x, y: peg.y });
                  }
                }
              }
            } else if (h.type === "mushroom") {
              const rad = Number(h.radius) || 42;
              const spd = Number(h.bounceSpeed) || 560;
              const skirtH = 8;
              const stemEnd = Math.max(10, rad * 0.72 - 9);
              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r)) continue;
                const dx = r.x - h.x;
                const dy = r.y - h.y;
                if (Math.abs(dx) >= rad + r.r || dy <= -(rad + r.r) || dy >= rad * 0.72 + r.r + 4) continue;

                // 1) Exact closest-point test against filled upper-dome cap: UpperHalfDisk(rad, y<=0) U [-rad, rad]x[0, skirtH]
                let nx = 0;
                let ny = -1;
                let pen = 0;
                if (dy <= 0) {
                  const d0 = Math.hypot(dx, dy);
                  if (d0 <= rad) {
                    if (d0 > 0.001) { nx = dx / d0; ny = dy / d0; }
                    pen = r.r + (rad - d0);
                  } else if (d0 < rad + r.r) {
                    nx = dx / d0;
                    ny = dy / d0;
                    pen = rad + r.r - d0;
                  }
                } else if (dy <= skirtH && Math.abs(dx) <= rad) {
                  const penSide = rad - Math.abs(dx);
                  const penBot = skirtH - dy;
                  if (penBot <= penSide) {
                    nx = 0; ny = 1; pen = r.r + penBot;
                  } else {
                    nx = dx >= 0 ? 1 : -1; ny = 0; pen = r.r + penSide;
                  }
                } else {
                  const qx = Math.max(-rad, Math.min(rad, dx));
                  const qy = Math.min(skirtH, dy);
                  const rx = dx - qx;
                  const ry = dy - qy;
                  const d2 = rx * rx + ry * ry;
                  if (d2 < r.r * r.r) {
                    const dist = Math.sqrt(d2);
                    if (dist > 0.0001) { nx = rx / dist; ny = ry / dist; }
                    else { nx = 0; ny = 1; }
                    pen = r.r - dist;
                  }
                }

                if (pen > 0) {
                  r.x += nx * (pen + 0.5);
                  r.y += ny * (pen + 0.5);
                  const vn = r.vx * nx + r.vy * ny;
                  if (vn < 0) {
                    const preVx = r.vx;
                    const preVy = r.vy;
                    const impact = Math.abs(vn);
                    if (ny <= 0.35) {
                      // Bouncy top/side mushroom cap
                      let bx = nx * spd;
                      if (Math.abs(nx) < 0.42) {
                        bx += (nx >= 0 ? 1 : -1) * 260;
                      }
                      r.vx = bx;
                      r.vy = Math.max(-240, ny < -0.45 ? ny * spd * 0.38 : ny * spd * 0.75);
                      if (r.isOshi && r.vy < -50) r.vy *= OSHI_PASSIVE_ESCORT.mushroomUpDamp;
                      applyCollisionSpinAndSquash(r, nx, ny, preVx, preVy, spd * 0.9, Math.max(160, impact), 50, 0.45, 0);
                      r.squash = Math.max(r.squash, Math.min(0.26, 0.14 + impact / 2200));
                      clampRacerSpeed(r);
                      h.pulseTimer = 1.0;
                      world.hazardHits.mushroom += 1;
                      emitEvent(onEvent, "hazard", { type: "mushroom", racer: r, x: h.x, y: h.y });
                    } else {
                      // Underside rim of cap: passive elastic rebound (no downward trampoline snap)
                      const j = -1.62 * vn;
                      r.vx += j * nx;
                      r.vy += j * ny;
                      applyCollisionSpinAndSquash(r, nx, ny, preVx, preVy, j, impact, 65, 0.65, 0);
                      clampRacerSpeed(r);
                      if (impact >= RESTITUTION_VEL_THRESHOLD) {
                        emitEvent(onEvent, "wall", { type: "mushroom_body", racer: r, x: r.x - nx * r.r, y: r.y - ny * r.r, impact });
                      }
                    }
                  }
                  continue;
                }

                // 2) Thin mushroom stem capsule: [-10, +10] x [8, rad * 0.72]
                const stemHit = collideRacerWithSegment(r, h.x, h.y + skirtH, h.x, h.y + stemEnd, 10, 0, 0, 0.58, null, subDt);
                if (stemHit && stemHit.impact >= RESTITUTION_VEL_THRESHOLD) {
                  emitEvent(onEvent, "wall", { type: "mushroom_stem", racer: r, x: stemHit.cx, y: stemHit.cy, impact: stemHit.impact });
                }
              }
            } else if (h.type === "windmill") {
              const rad = Number(h.radius) || 126;
              const bc = Math.max(2, Number(h.bladeCount) || 3);
              const ht = Math.max(5, (Number(h.thickness) || 16) * 0.5);
              const omega = ((Number(h.speedDeg) || 85) * Math.PI) / 180;
              const baseAng = omega * curT;
              for (let k = 0; k < bc; k++) {
                const a = baseAng + (k * Math.PI * 2) / bc;
                const ca = Math.cos(a);
                const sa = Math.sin(a);
                const ex = h.x + ca * rad;
                const ey = h.y + sa * rad;
                for (const r of world.racers) {
                  if (r.finished || isRacerCaptured(r)) continue;
                  const proj = Math.max(0, Math.min(rad, (r.x - h.x) * ca + (r.y - h.y) * sa));
                  const svx = -sa * omega * proj * 0.82;
                  const svy = ca * omega * proj * 0.82;
                  const hit = collideRacerWithSegment(r, h.x, h.y, ex, ey, ht, svx, svy, 0.78, null, subDt);
                  if (hit) {
                    world.hazardHits.windmill += 1;
                    emitEvent(onEvent, "hazard", { type: "windmill", racer: r, x: hit.cx, y: hit.cy });
                  }
                }
              }
            } else if (h.type === "piston") {
              const mx = Number(h.moveX) || 0;
              const my = Number(h.moveY) || 0;
              const freq = Math.max(0.1, Number(h.freq) || 0.7);
              const ph = Number(h.phase) || 0;
              const wAng = Math.PI * 2 * freq;
              const px = h.x + mx * Math.sin(curT * wAng + ph);
              const py = h.y + my * Math.sin(curT * wAng + ph);
              const svx = mx * wAng * Math.cos(curT * wAng + ph);
              const svy = my * wAng * Math.cos(curT * wAng + ph);
              const hw = Math.max(20, (Number(h.w) || 180) * 0.5);
              const hh = Math.max(8, (Number(h.h) || 28) * 0.5);
              const segHw = Math.max(0, hw - hh);
              h.curX = px;
              h.curY = py;
              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r)) continue;
                const hit = collideRacerWithSegment(r, px - segHw, py, px + segHw, py, hh, svx, svy, 0.85, null, subDt);
                if (hit) {
                  world.hazardHits.piston += 1;
                  emitEvent(onEvent, "hazard", { type: "piston", racer: r, x: hit.cx, y: hit.cy });
                }
              }
            } else if (h.type === "boost_pad") {
              const hw = (Number(h.w) || 100) * 0.5;
              const hh = (Number(h.h) || 120) * 0.5;
              const ang = ((Number(h.angleDeg) || 90) * Math.PI) / 180;
              const dirX = Math.cos(ang);
              const dirY = Math.sin(ang);
              const force = Number(h.force) || 1000;
              const maxS = Number(h.maxSpeed) || 1020;
              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r)) continue;
                if (Math.abs(r.x - h.x) <= hw + r.r * 0.3 && Math.abs(r.y - h.y) <= hh + r.r * 0.3) {
                  r.vx += dirX * force * subDt * 2.2;
                  r.vy += dirY * force * subDt * 2.2;
                  r.boostTimer = 0.55;
                  clampRacerSpeed(r, maxS);
                  if (step === 0) {
                    world.hazardHits.boost_pad += 1;
                    emitEvent(onEvent, "hazard", { type: "boost_pad", racer: r, x: r.x, y: r.y });
                  }
                }
              }
            } else if (h.type === "slime_pool") {
              const hw = (Number(h.w) || 520) * 0.5;
              const hh = (Number(h.h) || 260) * 0.5;
              const targetVy = Number(h.slowVy) || 225;
              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r)) continue;
                if (Math.abs(r.x - h.x) <= hw && Math.abs(r.y - h.y) <= hh) {
                  r.inSlime = true;
                  r.slimeCoatTimer = 1.45;
                  // Jelly drag slows racers gracefully while maintaining forward progress
                  let effTargetVy = r.isOshi ? targetVy * OSHI_PASSIVE_ESCORT.slimeTargetMul : targetVy;
                  let crawlFloor = r.isOshi ? OSHI_PASSIVE_ESCORT.slimeMinVy : 135;
                  let dampRate = 3.0;
                  if (r.cheerSlimeEscapeTimer > 0) {
                    effTargetVy += 145;
                    crawlFloor = Math.max(crawlFloor, 260);
                    dampRate = 1.4;
                  }
                  const damp = Math.exp(-dampRate * subDt);
                  r.vx *= damp;
                  if (r.angVel !== 0) {
                    r.angVel *= Math.exp(-5.0 * subDt);
                    if (Math.abs(r.angVel) < 0.06) r.angVel = 0;
                  }
                  if (r.vy > effTargetVy) {
                    r.vy = effTargetVy + (r.vy - effTargetVy) * Math.exp(-(r.cheerSlimeEscapeTimer > 0 ? 2.0 : 4.5) * subDt);
                  } else if (r.vy < crawlFloor) {
                    r.vy += (r.cheerSlimeEscapeTimer > 0 ? 440 : 360) * subDt;
                  }
                  if (step === 0) {
                    world.hazardHits.slime_pool += 1;
                    emitEvent(onEvent, "hazard", { type: "slime_pool", racer: r, x: r.x, y: r.y });
                  }
                }
              }
            } else if (h.type === "seesaw") {
              const hl = Number(h.halfLen) || 94;
              const ht = Math.max(5, (Number(h.thickness) || 18) * 0.5);
              const maxT = Number(h.maxTilt) || 0.56;
              const stiff = Number(h.stiffness) || 5.5;
              const damp = Number(h.damping) || 2.6;
              // Spring-damper torque back toward gentle rest tilt
              const restAng = Number(h.initAng) || 0;
              h.angVel += (-stiff * (h.ang - restAng) - damp * h.angVel) * subDt;
              h.ang += h.angVel * subDt;
              if (h.ang > maxT) { h.ang = maxT; h.angVel = Math.min(0, h.angVel); }
              if (h.ang < -maxT) { h.ang = -maxT; h.angVel = Math.max(0, h.angVel); }

              const cos = Math.cos(h.ang);
              const sin = Math.sin(h.ang);
              const segHl = Math.max(0, hl - ht);
              const ax = h.x - cos * segHl;
              const ay = h.y - sin * segHl;
              const bx = h.x + cos * segHl;
              const by = h.y + sin * segHl;
              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r)) continue;
                const proj = Math.max(-hl, Math.min(hl, (r.x - h.x) * cos + (r.y - h.y) * sin));
                const svx = -sin * h.angVel * proj;
                const svy = cos * h.angVel * proj;
                const hit = collideRacerWithSegment(r, ax, ay, bx, by, ht, svx, svy, 0.58, null, subDt);
                if (hit) {
                  const lever = (hit.cx - h.x) * cos + (hit.cy - h.y) * sin;
                  h.angVel += (lever / hl) * 2.6;
                  // Keep seesaw lively so racers slide off
                  r.vx += Math.sin(h.ang) * 140 * subDt;
                  world.hazardHits.seesaw += 1;
                  emitEvent(onEvent, "hazard", { type: "seesaw", racer: r, x: hit.cx, y: hit.cy });
                }
              }
            } else if (h.type === "roller_cage") {
              const rad = Number(h.radius) || 140;
              const ht = Math.max(6, (Number(h.thickness) || 18) * 0.5);
              const omega = ((Number(h.speedDeg) || 62) * Math.PI) / 180;
              const gapCount = Math.max(2, Number(h.gapCount) || 2);
              const gapHalf = (((Number(h.gapAngleDeg) || 100) * Math.PI) / 180) * 0.5;
              const stepAng = (Math.PI * 2) / gapCount;
              const arcHalf = Math.max(0.05, stepAng * 0.5 - gapHalf);
              h.ang = omega * curT;

              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r)) continue;
                const dx = r.x - h.x;
                const dy = r.y - h.y;
                const minD = r.r + ht;
                const distCenter = Math.hypot(dx, dy);
                if (distCenter > rad + minD || distCenter < Math.max(0, rad - minD)) continue;

                const ang = distCenter > 0.0001 ? Math.atan2(dy, dx) : 0;
                let bestCx = 0;
                let bestCy = 0;
                let bestA = ang;
                let bestD2 = Infinity;

                for (let g = 0; g < gapCount; g++) {
                  const startA = h.ang + g * stepAng + gapHalf;
                  const endA = h.ang + (g + 1) * stepAng - gapHalf;
                  const midA = (startA + endA) * 0.5;
                  const rel = normalizeRad(ang - midA);
                  const clampedA = rel < -arcHalf ? startA : (rel > arcHalf ? endA : ang);
                  const cx = h.x + Math.cos(clampedA) * rad;
                  const cy = h.y + Math.sin(clampedA) * rad;
                  const rx = r.x - cx;
                  const ry = r.y - cy;
                  const d2 = rx * rx + ry * ry;
                  if (d2 < bestD2) {
                    bestD2 = d2;
                    bestCx = cx;
                    bestCy = cy;
                    bestA = clampedA;
                  }
                }

                if (bestD2 >= minD * minD) continue;
                const d = Math.sqrt(bestD2);
                let outNx;
                let outNy;
                if (d > 0.0001) {
                  outNx = (r.x - bestCx) / d;
                  outNy = (r.y - bestCy) / d;
                } else {
                  const sign = distCenter < rad ? -1 : 1;
                  outNx = Math.cos(bestA) * sign;
                  outNy = Math.sin(bestA) * sign;
                }
                const push = minD - d;
                r.x += outNx * push;
                r.y += outNy * push;

                const svx = -(bestCy - h.y) * omega * 0.45;
                const svy = (bestCx - h.x) * omega * 0.45;
                const rvx = r.vx - svx;
                const rvy = r.vy - svy;
                const vn = rvx * outNx + rvy * outNy;
                if (vn < 0) {
                  const impact = Math.abs(vn);
                  const effRest = impact < RESTITUTION_VEL_THRESHOLD ? 0 : 0.72;
                  const j = -(1 + effRest) * vn;
                  r.vx += j * outNx + svx * 0.35;
                  r.vy += j * outNy + svy * 0.35;
                  applyCollisionSpinAndSquash(r, outNx, outNy, rvx, rvy, j, impact, 65, 0.85, subDt);
                  clampRacerSpeed(r);
                  world.hazardHits.roller_cage += 1;
                  emitEvent(onEvent, "hazard", { type: "roller_cage", racer: r, x: bestCx, y: bestCy });
                } else if (vn < 30) {
                  applySurfaceRolling(r, outNx, outNy, rvx, rvy, subDt, 20);
                }
              }
            } else if (h.type === "portal") {
              if (h.exitOnly) continue;
              const rad = Number(h.radius) || 44;
              const peers = world.portalPairs.get(Number(h.channel) || 1) || [];
              const other = peers.find((p) => p.id !== h.id);
              if (!other) continue;
              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r) || r.portalCooldown > 0) continue;
                if (Math.hypot(r.x - h.x, r.y - h.y) <= rad + r.r * 0.4) {
                  r.x = other.x;
                  r.y = other.y + 8;
                  r.vx = r.vx * 0.5 + (other.x < worldW * 0.5 ? 60 : -60);
                  r.vy = Math.max(240, Math.abs(r.vy) * 0.85);
                  r.angVel *= 0.35;
                  if (Math.abs(r.angVel) < 0.08) r.angVel = 0;
                  r.portalCooldown = 1.0;
                  r.stuckAnchorX = r.x;
                  r.stuckAnchorY = r.y;
                  r.stuckTimer = 0;
                  world.hazardHits.portal += 1;
                  emitEvent(onEvent, "hazard", {
                    type: "portal",
                    racer: r,
                    x: h.x,
                    y: h.y,
                    toX: other.x,
                    toY: other.y,
                  });
                }
              }
            } else if (h.type === "soap_bubble") {
              if (h.state !== "ready") continue;
              const rad = Number(h.radius) || 52;
              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r) || r.bubbleCooldown > 0) continue;
                if (h.tutorialOshiOnly && !r.isOshi) continue;
                if (Math.hypot(r.x - h.curX, r.y - h.curY) <= rad * 0.85 + r.r * 0.35) {
                  h.state = "carrying";
                  h.carrierId = r.id;
                  h.holdTimer = 0;
                  r.carriedByBubbleId = h.id;
                  r.x = h.curX;
                  r.y = h.curY;
                  r.vx = 0;
                  r.vy = Number(h.floatVy) || -50;
                  r.angVel = 0;
                  r.squash = 0;
                  world.hazardHits.soap_bubble += 1;
                  emitEvent(onEvent, "hazard", { type: "soap_bubble", racer: r, x: h.curX, y: h.curY, bubbleId: h.id });
                  break;
                }
              }
            } else if (h.type === "timed_gate") {
              const halfW = (Number(h.width) || 190) * 0.5;
              const ht = Math.max(6, (Number(h.thickness) || 20) * 0.5);
              const openSec = Math.max(0.8, Number(h.openSec) || 2.2);
              const closeSec = Math.max(0.6, Number(h.closeSec) || 1.3);
              const transSec = Math.max(0.08, Number(h.transSec) || 0.22);
              const phaseSec = Number(h.phaseSec) || 0;
              const period = openSec + closeSec;
              const rawT = (curT + phaseSec) % period;
              const localT = rawT < 0 ? rawT + period : rawT;
              let closedFrac = 0;
              let warningOpen = false;
              if (localT < openSec) {
                closedFrac = Math.max(0, 1 - localT / transSec);
              } else {
                const closeElapsed = localT - openSec;
                closedFrac = Math.min(1, closeElapsed / transSec);
                warningOpen = (closeSec - closeElapsed) <= 0.48;
              }
              const openHalf = Math.max(24, Number(h.gapOpenHalf) || (halfW - 14));
              const innerGap = (1 - closedFrac) * openHalf;
              h.closedFrac = closedFrac;
              h.isClosed = closedFrac > 0.55;
              h.warningOpen = warningOpen;
              h.curGap = innerGap;
              if (closedFrac > 0.12) {
                const leftAx = h.x - halfW;
                const leftBx = h.x - innerGap;
                const rightAx = h.x + innerGap;
                const rightBx = h.x + halfW;
                for (const r of world.racers) {
                  if (r.finished || isRacerCaptured(r)) continue;
                  // Anti-pinch protection if racer is right inside the closing seam
                  if (closedFrac > 0.42 && Math.abs(r.y - h.y) < ht + r.r && Math.abs(r.x - h.x) < Math.max(38, innerGap + 12)) {
                    if (innerGap < r.r + 4) {
                      const pushDir = r.y >= h.y ? 1 : -1;
                      r.y = h.y + pushDir * (ht + r.r + 2);
                      if (pushDir > 0) r.vy = Math.max(r.vy, 90);
                      else r.vy = Math.min(r.vy, -45);
                      world.hazardHits.timed_gate += 1;
                      emitEvent(onEvent, "hazard", { type: "timed_gate", racer: r, x: h.x, y: h.y, color: h.color });
                      continue;
                    }
                  }
                  const hitL = leftBx > leftAx
                    ? collideRacerWithSegment(r, leftAx, h.y, leftBx, h.y, ht, 0, 0, 0.38, null, subDt)
                    : null;
                  const hitR = (!hitL && rightBx > rightAx)
                    ? collideRacerWithSegment(r, rightAx, h.y, rightBx, h.y, ht, 0, 0, 0.38, null, subDt)
                    : null;
                  const hit = hitL || hitR;
                  if (hit) {
                    world.hazardHits.timed_gate += 1;
                    emitEvent(onEvent, "hazard", { type: "timed_gate", racer: r, x: hit.cx, y: hit.cy, color: h.color });
                  }
                }
              }
            } else if (h.type === "cannon") {
              const rad = Number(h.radius) || 38;
              const minA = ((Number.isFinite(Number(h.minAngleDeg)) ? Number(h.minAngleDeg) : 48) * Math.PI) / 180;
              const maxA = ((Number.isFinite(Number(h.maxAngleDeg)) ? Number(h.maxAngleDeg) : 132) * Math.PI) / 180;
              const midA = (minA + maxA) * 0.5;
              const ampA = (maxA - minA) * 0.5;
              const freq = Math.max(0.15, Number(h.sweepFreq) || 0.58);
              const ph = Number(h.phase) || 0;
              h.aimAngle = midA + ampA * Math.sin(curT * Math.PI * 2 * freq + ph);
              if (h.recoilTimer > 0) h.recoilTimer = Math.max(0, h.recoilTimer - subDt);

              if (h.occupantId !== null) {
                const occ = world.racers.find((x) => x.id === h.occupantId);
                if (!occ || occ.finished) {
                  h.occupantId = null;
                  h.holdTimer = 0;
                } else {
                  occ.x = h.x;
                  occ.y = h.y;
                  occ.vx = 0;
                  occ.vy = 0;
                  occ.angVel = 0;
                  h.holdTimer += subDt;
                  const holdLimit = Number(h.holdSec) || 0.45;
                  if (h.holdTimer >= holdLimit) {
                    const ca = Math.cos(h.aimAngle);
                    const sa = Math.sin(h.aimAngle);
                    const muzzleDist = rad + occ.r + 6;
                    const launchSpd = Number(h.launchSpeed) || 760;
                    occ.x = Math.max(16 + occ.r, Math.min(worldW - 16 - occ.r, h.x + ca * muzzleDist));
                    occ.y = Math.min(finishY - 8, h.y + sa * muzzleDist);
                    occ.vx = ca * launchSpd;
                    occ.vy = Math.max(260, sa * launchSpd);
                    occ.capturedByCannonId = null;
                    occ.cannonCooldown = Number(h.cooldownSec) || 1.2;
                    occ.boostTimer = 0.50;
                    occ.stuckAnchorX = occ.x;
                    occ.stuckAnchorY = occ.y;
                    occ.stuckTimer = 0;
                    occ.squash = 0.22;
                    h.occupantId = null;
                    h.holdTimer = 0;
                    h.recoilTimer = 0.35;
                    world.hazardHits.cannon += 1;
                    emitEvent(onEvent, "hazard", {
                      type: "cannon_fire",
                      racer: occ,
                      x: occ.x,
                      y: occ.y,
                      angle: h.aimAngle,
                      color: h.color,
                    });
                  }
                }
              } else {
                for (const r of world.racers) {
                  if (r.finished || isRacerCaptured(r) || r.cannonCooldown > 0) continue;
                  if (Math.hypot(r.x - h.x, r.y - h.y) <= rad + r.r * 0.35) {
                    h.occupantId = r.id;
                    h.holdTimer = 0;
                    r.capturedByCannonId = h.id;
                    r.x = h.x;
                    r.y = h.y;
                    r.vx = 0;
                    r.vy = 0;
                    r.angVel = 0;
                    r.squash = 0;
                    world.hazardHits.cannon += 1;
                    emitEvent(onEvent, "hazard", { type: "cannon", racer: r, x: h.x, y: h.y, color: h.color });
                    break;
                  }
                }
              }
            } else if (h.type === "pendulum") {
              const armLen = Number(h.armLen) || 190;
              const bobR = Number(h.bobRadius) || 40;
              const maxRad = ((Number(h.maxAngleDeg) || 52) * Math.PI) / 180;
              const wAng = Math.PI * 2 * (Number(h.freq) || 0.48);
              const ph = Number(h.phase) || 0;
              const theta = maxRad * Math.sin(curT * wAng + ph);
              const dTheta = maxRad * wAng * Math.cos(curT * wAng + ph);
              const sinT = Math.sin(theta);
              const cosT = Math.cos(theta);
              const bobX = h.x + sinT * armLen;
              const bobY = h.y + cosT * armLen;
              const bobVx = cosT * armLen * dTheta;
              const bobVy = -sinT * armLen * dTheta;
              h.curAngle = theta;
              h.bobX = bobX;
              h.bobY = bobY;

              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r)) continue;
                // Arm collision
                const armHit = collideRacerWithSegment(r, h.x, h.y, bobX, bobY, 7, bobVx * 0.45, bobVy * 0.45, 0.72, null, subDt);
                if (armHit) {
                  world.hazardHits.pendulum += 1;
                  emitEvent(onEvent, "hazard", { type: "pendulum", racer: r, x: armHit.cx, y: armHit.cy, color: h.color });
                }
                // Heavy bob circle collision
                const dx = r.x - bobX;
                const dy = r.y - bobY;
                const minD = r.r + bobR;
                if (dx < minD && dx > -minD && dy < minD && dy > -minD) {
                  const d2 = dx * dx + dy * dy;
                  if (d2 < minD * minD) {
                    let nx = 0;
                    let ny = 1;
                    let dist = 0;
                    if (d2 > 0.0001) {
                      dist = Math.sqrt(d2);
                      nx = dx / dist;
                      ny = dy / dist;
                    }
                    const push = minD - dist;
                    r.x += nx * (push + 0.5);
                    r.y += ny * (push + 0.5);
                    const rvx = r.vx - bobVx;
                    const rvy = r.vy - bobVy;
                    const vn = rvx * nx + rvy * ny;
                    if (vn < 0) {
                      const impact = Math.abs(vn);
                      const j = -1.86 * vn;
                      r.vx += j * nx + bobVx * 0.35;
                      r.vy += j * ny + bobVy * 0.25;
                      if (r.vy < -280) r.vy = -280;
                      applyCollisionSpinAndSquash(r, nx, ny, rvx, rvy, j, impact, 55, 0.75, 0);
                      clampRacerSpeed(r);
                      world.hazardHits.pendulum += 1;
                      emitEvent(onEvent, "hazard", { type: "pendulum", racer: r, x: bobX + nx * bobR, y: bobY + ny * bobR, color: h.color });
                    }
                  }
                }
              }
            } else if (h.type === "flipper") {
              const side = h.side === "right" ? "right" : "left";
              const len = Number(h.length) || 108;
              const ht = Math.max(8, (Number(h.thickness) || 22) * 0.5);
              const restDeg = Number.isFinite(Number(h.restAngleDeg))
                ? Number(h.restAngleDeg)
                : (side === "right" ? 158 : 22);
              const kickDeg = Number.isFinite(Number(h.kickAngleDeg))
                ? Number(h.kickAngleDeg)
                : (side === "right" ? 208 : -28);
              if (h.cooldownTimer > 0) h.cooldownTimer = Math.max(0, h.cooldownTimer - subDt);
              if (h.kickAnimTimer > 0) h.kickAnimTimer = Math.max(0, h.kickAnimTimer - subDt);
              const kickFrac = Math.min(1, h.kickAnimTimer / 0.18);
              const angDeg = restDeg + (kickDeg - restDeg) * kickFrac;
              const ang = (angDeg * Math.PI) / 180;
              h.curAngle = ang;
              const ex = h.x + Math.cos(ang) * len;
              const ey = h.y + Math.sin(ang) * len;

              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r)) continue;
                const charged = h.cooldownTimer <= 0;
                const canKick = charged && r.flipperCooldown <= 0;
                const hit = collideRacerWithSegment(r, h.x, h.y, ex, ey, ht, 0, 0, canKick ? 0.85 : 0.35, null, subDt);
                if (hit) {
                  if (canKick) {
                    const kickSpd = Number(h.launchSpeed) || 560;
                    const acrossDir = side === "left" ? 1 : -1;
                    r.vx = acrossDir * (kickSpd * 0.68) + (world.physRng() - 0.5) * 50;
                    r.vy = Math.max(-245, Math.min(-155, -kickSpd * 0.38));
                    r.flipperCooldown = 1.25;
                    r.squash = 0.24;
                    r.angVel = acrossDir * 11;
                    clampRacerSpeed(r);
                    h.cooldownTimer = Number(h.cooldownSec) || 0.65;
                    h.kickAnimTimer = 0.18;
                    world.hazardHits.flipper += 1;
                    emitEvent(onEvent, "hazard", { type: "flipper", racer: r, x: hit.cx, y: hit.cy, charged: true, color: h.color });
                  } else {
                    emitEvent(onEvent, "wall", { type: "flipper_idle", racer: r, x: hit.cx, y: hit.cy, impact: hit.impact });
                  }
                }
              }
            } else if (h.type === "conveyor") {
              const hw = (Number(h.w) || 560) * 0.5;
              const hh = (Number(h.h) || 160) * 0.5;
              const dirX = (Number(h.dirX) || 1) >= 0 ? 1 : -1;
              const pushAccel = Number(h.pushAccel) || 680;
              const maxPushVx = Number(h.maxPushVx) || 320;
              const pushVy = Number(h.pushVy) || 95;
              h.scrollPhase = curT * dirX;

              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r)) continue;
                if (Math.abs(r.x - h.x) <= hw && Math.abs(r.y - h.y) <= hh) {
                  const resist = (r.isOshi && r.cheerBoostTimer > 0) ? 0.35 : 1.0;
                  const targetVx = dirX * maxPushVx * resist;
                  if ((dirX > 0 && r.vx < targetVx) || (dirX < 0 && r.vx > targetVx)) {
                    r.vx += dirX * pushAccel * resist * subDt;
                  }
                  r.vy += pushVy * subDt;
                  r.angVel = Math.max(-MAX_ANG_VEL, Math.min(MAX_ANG_VEL, r.angVel + dirX * 5.0 * resist * subDt));
                  clampRacerSpeed(r);
                  if (step === 0) {
                    world.hazardHits.conveyor += 1;
                    emitEvent(onEvent, "hazard", { type: "conveyor", racer: r, x: r.x, y: r.y, dirX });
                  }
                }
              }
            } else if (h.type === "vortex") {
              const rad = Number(h.radius) || 138;
              const spinDir = (Number(h.spinDir) || 1) >= 0 ? 1 : -1;
              const pullForce = Number(h.pullForce) || 620;
              const swirlForce = Number(h.swirlForce) || 880;
              const maxHoldSec = Math.min(0.95, Number(h.maxHoldSec) || 0.90);
              const ejectSpeed = Number(h.ejectSpeed) || 480;
              h.spinPhase = curT * spinDir;

              for (const r of world.racers) {
                if (r.finished || isRacerCaptured(r) || r.vortexCooldown > 0) continue;
                const dx = h.x - r.x;
                const dy = h.y - r.y;
                const dist = Math.hypot(dx, dy);
                if (dist <= rad + r.r * 0.2) {
                  r.inVortex = true;
                  if (r.vortexId !== h.id) {
                    r.vortexId = h.id;
                    r.vortexTimer = 0;
                  }
                  r.vortexTimer += subDt;
                  const inv = dist > 0.001 ? 1 / dist : 0;
                  const rx = dist > 0.001 ? dx * inv : 0;
                  const ry = dist > 0.001 ? dy * inv : 1;
                  const tx = -ry * spinDir;
                  const ty = rx * spinDir;

                  if (r.vortexTimer >= maxHoldSec) {
                    let ex = tx * 0.72 + (r.x >= h.x ? 0.22 : -0.22);
                    let ey = Math.max(0.75, Math.abs(ty) * 0.55 + 0.55);
                    const elen = Math.hypot(ex, ey) || 1;
                    ex /= elen;
                    ey /= elen;
                    r.vx = ex * ejectSpeed;
                    r.vy = Math.max(330, ey * ejectSpeed);
                    r.angVel = spinDir * 12;
                    r.vortexId = null;
                    r.vortexTimer = 0;
                    r.inVortex = false;
                    r.vortexCooldown = 1.35;
                    r.boostTimer = 0.32;
                    r.stuckAnchorX = r.x;
                    r.stuckAnchorY = r.y;
                    r.stuckTimer = 0;
                    clampRacerSpeed(r);
                    world.hazardHits.vortex += 1;
                    emitEvent(onEvent, "hazard", { type: "vortex_eject", racer: r, x: r.x, y: r.y, color: h.color });
                    continue;
                  }

                  const radialAccel = dist < 28 ? -260 : pullForce * (1 - 0.32 * (dist / rad));
                  r.vx += (rx * radialAccel + tx * swirlForce) * subDt;
                  r.vy += (ry * radialAccel + ty * swirlForce * 0.62 + 115) * subDt;
                  r.vx *= Math.exp(-1.1 * subDt);
                  r.vy *= Math.exp(-0.9 * subDt);
                  r.angVel = Math.max(-MAX_ANG_VEL, Math.min(MAX_ANG_VEL, r.angVel + spinDir * 6.5 * subDt));
                  clampRacerSpeed(r, 640);
                  if (step === 0) {
                    world.hazardHits.vortex += 1;
                    emitEvent(onEvent, "hazard", { type: "vortex", racer: r, x: r.x, y: r.y, color: h.color });
                  }
                }
              }
            }
          }

          // Racer-to-racer gentle elastic collisions (only among active racers)
          const active = world.racers.filter((r) => !r.finished && !isRacerCaptured(r));
          for (let i = 0; i < active.length; i++) {
            const a = active[i];
            for (let j = i + 1; j < active.length; j++) {
              const b = active[j];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const minD = a.r + b.r;
              if (dx >= minD || dx <= -minD || dy >= minD || dy <= -minD) continue;
              const d2 = dx * dx + dy * dy;
              if (d2 <= 0.0001 || d2 >= minD * minD) continue;
              const d = Math.sqrt(d2);
              const nx = dx / d;
              const ny = dy / d;
              const ov = (minD - d) * 0.5;
              a.x -= nx * ov;
              a.y -= ny * ov;
              b.x += nx * ov;
              b.y += ny * ov;
              const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (vn < 0) {
                const rvxA = a.vx - b.vx;
                const rvyA = a.vy - b.vy;
                const impact = Math.abs(vn);
                const imp = -0.84 * vn;
                a.vx -= imp * nx;
                a.vy -= imp * ny;
                b.vx += imp * nx;
                b.vy += imp * ny;
                applyCollisionSpinAndSquash(a, -nx, -ny, rvxA, rvyA, imp, impact, 135, 0.45, 0);
                applyCollisionSpinAndSquash(b, nx, ny, -rvxA, -rvyA, imp, impact, 135, 0.45, 0);
                clampRacerSpeed(a);
                clampRacerSpeed(b);
              }
            }
          }

          // Check finish line crossings
          for (const r of world.racers) {
            if (r.finished || isRacerCaptured(r)) continue;
            if (r.y >= finishY) {
              r.finished = true;
              r.finishTime = world.simTime;
              r.finishRank = world.finishedOrder.length + 1;
              world.finishedOrder.push(r.id);
              r.vx *= 0.35;
              r.vy = Math.min(260, Math.max(90, r.vy * 0.45));
              emitEvent(onEvent, "finish", { racer: r, rank: r.finishRank, time: r.finishTime });
              if (world.finishedOrder.length === world.racers.length) {
                world.allFinished = true;
                emitEvent(onEvent, "all_finished", { world });
              }
            }
          }
        }

        // Reset vortex timer when racer has exited all vortex fields
        for (const r of world.racers) {
          if (!r.inVortex && r.vortexId !== null) {
            r.vortexId = null;
            r.vortexTimer = 0;
          }
        }

        // 1.8s Anti-Stuck Rescue check (once per frame)
        for (const r of world.racers) {
          stepRacerUnstuck(world, r, dt, onEvent);
        }
      }

      function getSortedStandings(world) {
        return world.racers.slice().sort((a, b) => {
          if (a.finished && b.finished) return a.finishRank - b.finishRank;
          if (a.finished) return -1;
          if (b.finished) return 1;
          return b.y - a.y;
        });
      }
