      // ============================================================
      // 03_physics_and_hazards.js — Pure Deterministic Zero-Damage Physics Engine
      // ============================================================

      const FIXED_DT = 1 / 60;
      const SUBSTEPS = 4;
      const RACER_RADIUS = 23;
      const GRAVITY = 560;
      const MAX_RACER_SPEED = 1180;
      const STUCK_TIMEOUT_SEC = 1.8;
      const MACRO_STALL_SEC = 4.8;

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
      ];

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

      function createMatchWorld(track, lineup, seed) {
        const physSeed = (Number(seed) >>> 0) || 1;
        const physRng = createRng(physSeed);
        const worldW = track.worldW || 720;
        const spawnY = track.spawnY || 118;
        const laneCount = lineup.length;
        const usableW = worldW - 140;

        const racers = lineup.map((entry, idx) => {
          const frac = laneCount <= 1 ? 0.5 : idx / (laneCount - 1);
          const x = 70 + usableW * frac + (physRng() - 0.5) * 14;
          const y = spawnY + (physRng() - 0.5) * 10;
          return {
            id: idx + 1,
            charId: entry.char.id,
            char: entry.char,
            isOshi: !!entry.isOshi,
            laneIdx: idx,
            x,
            y,
            vx: (physRng() - 0.5) * 80,
            vy: 40 + physRng() * 50,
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
            boostTimer: 0,
            carriedByBubbleId: null,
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
            // Visual-only state (NEVER read by physics!)
            tapFxTimer: 0,
            tapFxDir: 1,
            tapCount: 0,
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
          }
          return h;
        });

        const hazardHits = {};
        for (const t of HAZARD_TYPES) hazardHits[t] = 0;

        return {
          track,
          seed: physSeed,
          physRng,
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

      function collideRacerWithSegment(r, ax, ay, bx, by, halfThick, surfVx, surfVy, restitution, onBounce) {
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
          const j = -(1 + restitution) * vn;
          r.vx += j * nx + surfVx * 0.28;
          r.vy += j * ny + surfVy * 0.28;
          r.angVel = Math.max(-9, Math.min(9, r.angVel + (nx * surfVy - ny * surfVx) * 0.006));
          r.squash = Math.min(0.28, Math.abs(vn) / 1900);
          clampRacerSpeed(r);
          if (typeof onBounce === "function") onBounce(cx, cy, nx, ny, Math.abs(vn));
          return { cx, cy, nx, ny, impact: Math.abs(vn) };
        }
        return null;
      }

      function popSoapBubble(world, bubbleId, source = "tap", onEvent = null) {
        const bubble = world.hazards.find((h) => h.type === "soap_bubble" && h.id === bubbleId);
        if (!bubble || bubble.state === "popped") return false;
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
            r.vx = (world.physRng() - 0.5) * 160;
            r.vy = 290 + (source === "tap" ? 70 : 0);
            r.stuckAnchorX = r.x;
            r.stuckAnchorY = r.y;
            r.stuckTimer = 0;
          }
        }
        emitEvent(onEvent, "bubble_pop", { bubbleId, x: bx, y: by, source, carrierId });
        return true;
      }

      function stepRacerUnstuck(world, r, dt, onEvent) {
        if (r.finished || r.carriedByBubbleId !== null) {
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

        if (r.stuckTimer >= STUCK_TIMEOUT_SEC) {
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
        if (world.simTime - r.lastBestYTime >= MACRO_STALL_SEC) {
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
          if (r.portalCooldown > 0) r.portalCooldown = Math.max(0, r.portalCooldown - dt);
          if (r.bubbleCooldown > 0) r.bubbleCooldown = Math.max(0, r.bubbleCooldown - dt);
          if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);
          if (r.slimeCoatTimer > 0) r.slimeCoatTimer = Math.max(0, r.slimeCoatTimer - dt);
          if (r.unstuckTimer > 0) r.unstuckTimer = Math.max(0, r.unstuckTimer - dt);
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
              h.curX = h.baseX + Math.sin(world.simTime * (h.swayFreq || 2) + (h.phase || 0)) * (h.swayAmp || 20);
              h.curY = h.baseY + Math.cos(world.simTime * 1.4 + (h.phase || 0)) * 12;
            } else if (h.state === "carrying") {
              h.holdTimer += dt;
              h.curX += Math.sin(world.simTime * 3.2 + (h.phase || 0)) * 32 * dt;
              h.curY += (Number(h.floatVy) || -50) * dt;
              h.curX = Math.max(h.radius + 20, Math.min(worldW - h.radius - 20, h.curX));
              const carrier = world.racers.find((x) => x.id === h.carrierId);
              if (carrier) {
                carrier.x = h.curX;
                carrier.y = h.curY;
                carrier.vx = 0;
                carrier.vy = Number(h.floatVy) || -50;
              }
              if (h.holdTimer >= (Number(h.maxHold) || 1.25)) {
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
            if (r.carriedByBubbleId !== null) continue;
            if (r.finished) {
              r.vy += GRAVITY * 0.45 * subDt;
              r.x += r.vx * subDt;
              r.y += r.vy * subDt;
              if (r.x - r.r < 24) { r.x = 24 + r.r; r.vx = Math.abs(r.vx) * 0.5; }
              if (r.x + r.r > worldW - 24) { r.x = worldW - 24 - r.r; r.vx = -Math.abs(r.vx) * 0.5; }
              if (r.y - r.r < finishY + 26) { r.y = finishY + 26 + r.r; r.vy = Math.abs(r.vy) * 0.3; }
              if (r.y + r.r > corralBottom) { r.y = corralBottom - r.r; r.vy = -Math.abs(r.vy) * 0.25; r.vx *= 0.94; }
              continue;
            }
            r.vy += GRAVITY * subDt;
            const air = Math.exp(-0.68 * subDt);
            r.vx *= air;
            r.vy *= air;
            if (r.boostTimer <= 0 && r.vy > 280) {
              r.vy = 280 + (r.vy - 280) * Math.exp(-6.0 * subDt);
            }
            r.x += r.vx * subDt;
            r.y += r.vy * subDt;
            r.angle += r.angVel * subDt;
            r.angVel *= 0.994;

            // Side rails & ceiling bounds
            if (r.x - r.r < 16) {
              r.x = 16 + r.r;
              if (r.vx < 0) r.vx = Math.abs(r.vx) * 0.78;
            } else if (r.x + r.r > worldW - 16) {
              r.x = worldW - 16 - r.r;
              if (r.vx > 0) r.vx = -Math.abs(r.vx) * 0.78;
            }
            if (r.y - r.r < 24) {
              r.y = 24 + r.r;
              if (r.vy < 0) r.vy = Math.abs(r.vy) * 0.6;
            }
            clampRacerSpeed(r);
          }

          // Static guide walls
          for (const w of world.walls) {
            const ht = Math.max(4, (Number(w.thick) || 16) * 0.5);
            for (const r of world.racers) {
              if (r.finished || r.carriedByBubbleId !== null) continue;
              collideRacerWithSegment(r, w.ax, w.ay, w.bx, w.by, ht, 0, 0, 0.68);
            }
          }

          // All 10 Hazard physics handlers
          for (const h of world.hazards) {
            if (h.type === "pachinko") {
              const pegs = h.pegs || [];
              for (const peg of pegs) {
                for (const r of world.racers) {
                  if (r.finished || r.carriedByBubbleId !== null) continue;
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
                    const j = -1.72 * vn;
                    r.vx += j * nx;
                    r.vy += j * ny;
                    // Break exact top-dead-center balancing deterministically
                    if (Math.abs(dx) < 3) {
                      r.vx += (world.physRng() < 0.5 ? -1 : 1) * (42 + world.physRng() * 26);
                    }
                    r.angVel = Math.max(-8, Math.min(8, r.angVel + nx * 2.2));
                    world.hazardHits.pachinko += 1;
                    emitEvent(onEvent, "hazard", { type: "pachinko", racer: r, x: peg.x, y: peg.y });
                  }
                }
              }
            } else if (h.type === "mushroom") {
              const rad = Number(h.radius) || 42;
              const spd = Number(h.bounceSpeed) || 560;
              for (const r of world.racers) {
                if (r.finished || r.carriedByBubbleId !== null) continue;
                const dx = r.x - h.x;
                const dy = r.y - h.y;
                const minD = r.r + rad;
                if (dx >= minD || dx <= -minD || dy >= minD || dy <= -minD) continue;
                const d2 = dx * dx + dy * dy;
                if (d2 >= minD * minD) continue;
                const d = Math.max(0.01, Math.sqrt(d2));
                const nx = dx / d;
                const ny = dy / d;
                r.x = h.x + nx * (minD + 2);
                r.y = h.y + ny * (minD + 2);
                // Sideways-lively bounce so balls pop off mushrooms instead of bouncing straight up endlessly
                let bx = nx * spd;
                if (Math.abs(nx) < 0.42) {
                  bx += (nx >= 0 ? 1 : -1) * 260;
                }
                r.vx = bx;
                r.vy = Math.max(-240, ny < -0.45 ? ny * spd * 0.38 : ny * spd * 0.75);
                clampRacerSpeed(r);
                h.pulseTimer = 1.0;
                r.squash = 0.28;
                world.hazardHits.mushroom += 1;
                emitEvent(onEvent, "hazard", { type: "mushroom", racer: r, x: h.x, y: h.y });
              }
            } else if (h.type === "windmill") {
              const rad = Number(h.radius) || 126;
              const bc = Math.max(2, Number(h.bladeCount) || 3);
              const ht = Math.max(5, (Number(h.thickness) || 18) * 0.5);
              const omega = ((Number(h.speedDeg) || 85) * Math.PI) / 180;
              const baseAng = omega * curT;
              for (let k = 0; k < bc; k++) {
                const a = baseAng + (k * Math.PI * 2) / bc;
                const ex = h.x + Math.cos(a) * rad;
                const ey = h.y + Math.sin(a) * rad;
                const svx = -Math.sin(a) * omega * rad * 0.68;
                const svy = Math.cos(a) * omega * rad * 0.68;
                for (const r of world.racers) {
                  if (r.finished || r.carriedByBubbleId !== null) continue;
                  const hit = collideRacerWithSegment(r, h.x, h.y, ex, ey, ht, svx, svy, 0.78);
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
              h.curX = px;
              h.curY = py;
              for (const r of world.racers) {
                if (r.finished || r.carriedByBubbleId !== null) continue;
                const hit = collideRacerWithSegment(r, px - hw, py, px + hw, py, hh, svx, svy, 0.85);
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
                if (r.finished || r.carriedByBubbleId !== null) continue;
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
                if (r.finished || r.carriedByBubbleId !== null) continue;
                if (Math.abs(r.x - h.x) <= hw && Math.abs(r.y - h.y) <= hh) {
                  r.inSlime = true;
                  r.slimeCoatTimer = 1.45;
                  // Jelly drag slows racers gracefully while maintaining forward progress
                  const damp = Math.exp(-3.0 * subDt);
                  r.vx *= damp;
                  if (r.vy > targetVy) {
                    r.vy = targetVy + (r.vy - targetVy) * Math.exp(-4.5 * subDt);
                  } else if (r.vy < 135) {
                    r.vy += 360 * subDt;
                  }
                  if (step === 0) {
                    world.hazardHits.slime_pool += 1;
                    emitEvent(onEvent, "hazard", { type: "slime_pool", racer: r, x: r.x, y: r.y });
                  }
                }
              }
            } else if (h.type === "seesaw") {
              const hl = Number(h.halfLen) || 120;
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
              const ax = h.x - cos * hl;
              const ay = h.y - sin * hl;
              const bx = h.x + cos * hl;
              const by = h.y + sin * hl;
              for (const r of world.racers) {
                if (r.finished || r.carriedByBubbleId !== null) continue;
                const hit = collideRacerWithSegment(r, ax, ay, bx, by, ht, 0, 0, 0.58);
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
              const rad = Number(h.radius) || 146;
              const ht = Math.max(6, (Number(h.thickness) || 18) * 0.5);
              const omega = ((Number(h.speedDeg) || 62) * Math.PI) / 180;
              const gapCount = Math.max(2, Number(h.gapCount) || 2);
              const gapHalf = (((Number(h.gapAngleDeg) || 92) * Math.PI) / 180) * 0.5;
              h.ang = omega * curT;

              for (const r of world.racers) {
                if (r.finished || r.carriedByBubbleId !== null) continue;
                const dx = r.x - h.x;
                const dy = r.y - h.y;
                const dist = Math.hypot(dx, dy);
                if (dist > rad + ht + r.r || dist < rad - ht - r.r) continue;
                if (dist < 0.001) continue;
                const ang = Math.atan2(dy, dx);
                const diff = minGapAngleDiff(ang, h.ang, gapCount);
                if (diff < gapHalf) continue; // Passes through gap cleanly

                const nx = dx / dist;
                const ny = dy / dist;
                const inside = dist < rad;
                const targetDist = inside ? rad - ht - r.r : rad + ht + r.r;
                r.x = h.x + nx * targetDist;
                r.y = h.y + ny * targetDist;
                const outNx = inside ? -nx : nx;
                const outNy = inside ? -ny : ny;
                const svx = -ny * omega * rad * 0.45;
                const svy = nx * omega * rad * 0.45;
                const vn = (r.vx - svx) * outNx + (r.vy - svy) * outNy;
                if (vn < 0) {
                  const j = -1.72 * vn;
                  r.vx += j * outNx + svx * 0.35;
                  r.vy += j * outNy + svy * 0.35;
                  r.angVel = Math.max(-9, Math.min(9, r.angVel + omega * 0.45));
                  clampRacerSpeed(r);
                  world.hazardHits.roller_cage += 1;
                  emitEvent(onEvent, "hazard", { type: "roller_cage", racer: r, x: r.x, y: r.y });
                }
              }
            } else if (h.type === "portal") {
              if (h.exitOnly) continue;
              const rad = Number(h.radius) || 44;
              const peers = world.portalPairs.get(Number(h.channel) || 1) || [];
              const other = peers.find((p) => p.id !== h.id);
              if (!other) continue;
              for (const r of world.racers) {
                if (r.finished || r.carriedByBubbleId !== null || r.portalCooldown > 0) continue;
                if (Math.hypot(r.x - h.x, r.y - h.y) <= rad + r.r * 0.4) {
                  r.x = other.x;
                  r.y = other.y + 8;
                  r.vx = r.vx * 0.5 + (other.x < worldW * 0.5 ? 60 : -60);
                  r.vy = Math.max(240, Math.abs(r.vy) * 0.85);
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
                if (r.finished || r.carriedByBubbleId !== null || r.bubbleCooldown > 0) continue;
                if (Math.hypot(r.x - h.curX, r.y - h.curY) <= rad * 0.85 + r.r * 0.35) {
                  h.state = "carrying";
                  h.carrierId = r.id;
                  h.holdTimer = 0;
                  r.carriedByBubbleId = h.id;
                  r.x = h.curX;
                  r.y = h.curY;
                  r.vx = 0;
                  r.vy = Number(h.floatVy) || -50;
                  world.hazardHits.soap_bubble += 1;
                  emitEvent(onEvent, "hazard", { type: "soap_bubble", racer: r, x: h.curX, y: h.curY, bubbleId: h.id });
                  break;
                }
              }
            }
          }

          // Racer-to-racer gentle elastic collisions (only among active racers)
          const active = world.racers.filter((r) => !r.finished && r.carriedByBubbleId === null);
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
                const imp = -0.84 * vn;
                a.vx -= imp * nx;
                a.vy -= imp * ny;
                b.vx += imp * nx;
                b.vy += imp * ny;
                clampRacerSpeed(a);
                clampRacerSpeed(b);
              }
            }
          }

          // Check finish line crossings
          for (const r of world.racers) {
            if (r.finished || r.carriedByBubbleId !== null) continue;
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
