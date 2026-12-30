      // ============================================================
      // 04_fx_and_input.js — 1A Tap Cute-Bounce FX, Bubble Pop Input & 4-Channel AudioBus Hook
      // ============================================================

      function createFxState(seed = 123456) {
        return {
          fxRng: createRng((Number(seed) ^ 0x517cc1b7) >>> 0),
          ripples: [],
          floaters: [],
          sparkles: [],
          confetti: [],
          bubblePopCount: 0,
          tapCount: 0,
          lastAudioHook: null,
          // Random mid-race "tick" voice scheduler (strictly fxRng, NEVER touches physRng!)
          tickTimer: 3.2,
          // Visual/audio edge tracker so continuous slime/boost frames trigger on ENTER, not 60x/s
          activeContactKeys: new Map(), // "racerId:type" -> expiry simTime
        };
      }

      // Thin compatibility alias kept for any legacy caller
      const audioStub = {
        playVoiceHook: (charId, eventType) => {
          if (eventType === "bubble_pop" || eventType === "portal" || eventType === "unstuck" || eventType === "mushroom" || eventType === "cheer_boost") {
            AudioBus.playSe(eventType);
          } else {
            AudioBus.playVoice(charId, eventType);
          }
        },
        setMuted: (m) => AudioBus.setMuted(m),
      };

      // 1A Tap Cute-Bounce FX: STRICTLY ZERO PHYSICS MUTATION!
      // Only sets visual wobble timer, spawns foot soundwave rings + 💗🎵 floaters, triggers voice bus.
      function triggerRacerTap1A(racer, fxState) {
        if (!racer || !fxState) return null;
        racer.tapFxTimer = 0.68;
        racer.tapFxDir = racer.tapFxDir >= 0 ? -1 : 1;
        racer.tapCount = (racer.tapCount || 0) + 1;
        fxState.tapCount += 1;

        const footY = racer.y + racer.r * 0.78;
        fxState.ripples.push({
          x: racer.x,
          y: footY,
          r: racer.r * 0.55,
          maxR: racer.r * 2.55,
          life: 0,
          maxLife: 0.48,
          color: racer.isOshi ? "#f43f5e" : (racer.char && racer.char.color ? racer.char.color : "#ec4899"),
        });
        fxState.ripples.push({
          x: racer.x,
          y: footY,
          r: racer.r * 0.35,
          maxR: racer.r * 3.1,
          life: -0.09,
          maxLife: 0.52,
          color: "#fbbf24",
        });

        const symbols = ["💗", "🎵"];
        for (let i = 0; i < symbols.length; i++) {
          const sym = symbols[i];
          const side = i === 0 ? -1 : 1;
          fxState.floaters.push({
            x: racer.x + side * (12 + fxState.fxRng() * 10),
            y: racer.y - racer.r * 0.6,
            vx: side * (22 + fxState.fxRng() * 24),
            vy: -78 - fxState.fxRng() * 34,
            text: sym,
            size: 20 + Math.floor(fxState.fxRng() * 6),
            life: 0,
            maxLife: 0.85,
          });
        }

        // Zero-cooldown overlapping voice bus ("tap" channel)
        fxState.lastAudioHook = { charId: racer.charId, type: "tap" };
        AudioBus.playVoice(racer.charId, "tap", fxState.fxRng);
        return { kind: "racer_1a", racerId: racer.id, charId: racer.charId };
      }

      function spawnBubblePopFx(fxState, x, y) {
        if (!fxState) return;
        fxState.bubblePopCount += 1;
        fxState.ripples.push({
          x,
          y,
          r: 20,
          maxR: 92,
          life: 0,
          maxLife: 0.36,
          color: "#38bdf8",
        });
        fxState.floaters.push({
          x,
          y: y - 16,
          vx: (fxState.fxRng() - 0.5) * 20,
          vy: -88,
          text: "🫧 啵!",
          size: 18,
          life: 0,
          maxLife: 0.65,
        });
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + fxState.fxRng() * 0.3;
          const sp = 70 + fxState.fxRng() * 110;
          fxState.sparkles.push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            r: 4 + fxState.fxRng() * 4,
            color: i % 2 === 0 ? "#7dd3fc" : "#ffffff",
            life: 0,
            maxLife: 0.42,
          });
        }
        AudioBus.playSe("bubble_pop");
      }

      function spawnVictoryConfetti(fxState, x, y) {
        if (!fxState) return;
        const palette = ["#fb7185", "#f59e0b", "#38bdf8", "#a78bfa", "#34d399", "#facc15"];
        for (let i = 0; i < 42; i++) {
          const a = fxState.fxRng() * Math.PI * 2;
          const sp = 120 + fxState.fxRng() * 340;
          fxState.confetti.push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 180,
            size: 6 + fxState.fxRng() * 7,
            rot: fxState.fxRng() * Math.PI * 2,
            rotSpd: (fxState.fxRng() - 0.5) * 12,
            color: palette[i % palette.length],
            life: 0,
            maxLife: 1.8 + fxState.fxRng() * 0.9,
          });
        }
      }

      function shouldEmitContactEdge(fxState, key, nowMs, gapMs) {
        if (!fxState || !fxState.activeContactKeys) return true;
        const prev = fxState.activeContactKeys.get(key) || 0;
        if (nowMs - prev < gapMs) return false;
        fxState.activeContactKeys.set(key, nowMs);
        return true;
      }

      function handleWorldEventFx(fxState, type, payload) {
        if (!fxState || !payload) return;
        const nowMs = Date.now();
        if (type === "bubble_pop") {
          spawnBubblePopFx(fxState, payload.x, payload.y);
        } else if (type === "unstuck") {
          fxState.floaters.push({
            x: payload.x,
            y: payload.y - 26,
            vx: 0,
            vy: -60,
            text: "✨ 脱困!",
            size: 16,
            life: 0,
            maxLife: 0.72,
          });
          AudioBus.playSe("unstuck");
        } else if (type === "hazard") {
          const r = payload.racer;
          const cid = r ? r.charId : "murasame";
          const rid = r ? r.id : 0;
          const hType = payload.type;

          if (hType === "mushroom") {
            fxState.sparkles.push({
              x: payload.x,
              y: payload.y,
              vx: (fxState.fxRng() - 0.5) * 120,
              vy: -90 - fxState.fxRng() * 70,
              r: 5,
              color: "#fda4af",
              life: 0,
              maxLife: 0.35,
            });
            AudioBus.playSe("mushroom");
            if (shouldEmitContactEdge(fxState, `${rid}:mushroom`, nowMs, 380)) {
              fxState.lastAudioHook = { charId: cid, type: "hazard", hazard: hType };
              AudioBus.playVoice(cid, "hazard", fxState.fxRng);
            }
          } else if (hType === "portal") {
            fxState.ripples.push({ x: payload.x, y: payload.y, r: 16, maxR: 62, life: 0, maxLife: 0.35, color: "#8b5cf6" });
            fxState.ripples.push({ x: payload.toX, y: payload.toY, r: 16, maxR: 62, life: 0, maxLife: 0.35, color: "#06b6d4" });
            AudioBus.playSe("portal");
            fxState.lastAudioHook = { charId: cid, type: "hazard", hazard: hType };
            AudioBus.playVoice(cid, "hazard", fxState.fxRng);
          } else if (hType === "soap_bubble") {
            fxState.lastAudioHook = { charId: cid, type: "hazard", hazard: hType };
            AudioBus.playVoice(cid, "hazard", fxState.fxRng);
          } else if (hType === "slime_pool" || hType === "boost_pad") {
            // Zone-entry edge guard prevents 60x/s identical frame spam while letting all racers overlap freely
            if (shouldEmitContactEdge(fxState, `${rid}:${hType}`, nowMs, 1400)) {
              fxState.lastAudioHook = { charId: cid, type: "hazard", hazard: hType };
              AudioBus.playVoice(cid, "hazard", fxState.fxRng);
            }
          } else {
            // Pachinko, windmill, piston, seesaw, roller_cage — per-racer edge guard so distinct racers overlap freely
            if (shouldEmitContactEdge(fxState, `${rid}:${hType}`, nowMs, 520)) {
              fxState.lastAudioHook = { charId: cid, type: "hazard", hazard: hType };
              AudioBus.playVoice(cid, "hazard", fxState.fxRng);
            }
          }
        } else if (type === "finish" && payload.rank === 1) {
          spawnVictoryConfetti(fxState, payload.racer.x, payload.racer.y);
          fxState.lastAudioHook = { charId: payload.racer.charId, type: "win" };
          AudioBus.playVoice(payload.racer.charId, "win", fxState.fxRng);
        }
      }

      // Random mid-race voice tick channel (strictly visual/audio + fxRng, zero physics touch!)
      function stepAudioTick(world, fxState, dt, isRacing) {
        if (!isRacing || !world || !fxState || world.allFinished) return;
        fxState.tickTimer -= dt;
        if (fxState.tickTimer > 0) return;
        fxState.tickTimer = 3.4 + fxState.fxRng() * 2.6;
        const active = (world.racers || []).filter((r) => !r.finished);
        if (active.length === 0) return;
        const chosen = active[Math.floor(fxState.fxRng() * active.length) % active.length];
        fxState.floaters.push({
          x: chosen.x,
          y: chosen.y - chosen.r - 36,
          vx: (fxState.fxRng() - 0.5) * 14,
          vy: -42,
          text: "💬♪",
          size: 17,
          life: 0,
          maxLife: 0.9,
        });
        fxState.lastAudioHook = { charId: chosen.charId, type: "tick" };
        AudioBus.playVoice(chosen.charId, "tick", fxState.fxRng);
      }

      function spawnOshiCheerFx(fxState, racer, cheerRes) {
        if (!fxState || !racer) return;
        fxState.ripples.push({
          x: racer.x,
          y: racer.y,
          r: racer.r * 0.65,
          maxR: racer.r * 3.05,
          life: 0,
          maxLife: 0.44,
          color: "#fbbf24",
        });
        fxState.ripples.push({
          x: racer.x,
          y: racer.y,
          r: racer.r * 0.42,
          maxR: racer.r * 3.45,
          life: -0.07,
          maxLife: 0.48,
          color: "#f43f5e",
        });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + fxState.fxRng() * 0.25;
          const sp = 80 + fxState.fxRng() * 125;
          fxState.sparkles.push({
            x: racer.x,
            y: racer.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 30,
            r: 4 + fxState.fxRng() * 3.5,
            color: i % 2 === 0 ? "#fde047" : "#fb7185",
            life: 0,
            maxLife: 0.48,
          });
        }
        const eff = (cheerRes && cheerRes.effects) || {};
        const label = eff.slimeBreak
          ? "💨 挣脱加速!"
          : (eff.microUnstuck ? "✨ 应援脱困!" : "💖 应援冲刺!");
        fxState.floaters.push({
          x: racer.x,
          y: racer.y - racer.r - 22,
          vx: 0,
          vy: -86,
          text: label,
          size: 17,
          life: 0,
          maxLife: 0.85,
        });
        AudioBus.playSe("cheer_boost");
      }

      function spawnOshiCooldownHintFx(fxState, racer, cooldownLeft) {
        if (!fxState || !racer) return;
        if (!shouldEmitContactEdge(fxState, "oshi:cd_hint", Date.now(), 360)) return;
        fxState.floaters.push({
          x: racer.x,
          y: racer.y - racer.r - 18,
          vx: (fxState.fxRng() - 0.5) * 14,
          vy: -52,
          text: `⏳ ${cooldownLeft.toFixed(1)}s`,
          size: 13,
          life: 0,
          maxLife: 0.55,
        });
      }

      // Unified stage pointer handler:
      // 1) Tappable soap bubble (ONLY interactive hazard!) -> pop early
      // 2) Scheme A racer selection: overlap priority locks Oshi first;
      //    all racers get zero-cooldown 1A cute bounce + voice;
      //    ONLY Oshi gets 4.0s-cooldown cheer boost physics during active race.
      function handleWorldPointerDown(world, fxState, wx, wy, opts = {}) {
        if (!world || !fxState) return null;

        let bestBubble = null;
        let bestBubbleScore = Infinity;
        for (const h of world.hazards) {
          if (h.type !== "soap_bubble" || h.state === "popped") continue;
          const d = Math.hypot(wx - h.curX, wy - h.curY);
          const hitR = (Number(h.radius) || 52) * 1.35;
          if (d <= hitR) {
            const prio = h.state === "carrying" ? d - 200 : d;
            if (prio < bestBubbleScore) {
              bestBubbleScore = prio;
              bestBubble = h;
            }
          }
        }
        if (bestBubble) {
          const popped = popSoapBubble(world, bestBubble.id, "tap", (type, payload) => {
            handleWorldEventFx(fxState, type, payload);
          });
          if (popped) {
            return { kind: "bubble_pop", bubbleId: bestBubble.id };
          }
        }

        let bestRacer = null;
        // Scheme A overlap priority: check Oshi first within tap radius
        for (const r of world.racers) {
          if (!r.isOshi || r.carriedByBubbleId !== null) continue;
          if (Math.hypot(wx - r.x, wy - r.y) <= r.r * 1.30) {
            bestRacer = r;
            break;
          }
        }
        if (!bestRacer) {
          let bestDist = Infinity;
          for (const r of world.racers) {
            if (r.carriedByBubbleId !== null) continue;
            const d = Math.hypot(wx - r.x, wy - r.y);
            if (d <= r.r * 1.30 && d < bestDist) {
              bestDist = d;
              bestRacer = r;
            }
          }
        }
        if (bestRacer) {
          const res = triggerRacerTap1A(bestRacer, fxState);
          res.isOshi = !!bestRacer.isOshi;
          res.cheerBoosted = false;
          if (bestRacer.isOshi) {
            const isRacing = opts && opts.isRacing !== undefined ? !!opts.isRacing : (world.simTime > 0);
            if (isRacing && !bestRacer.finished && bestRacer.carriedByBubbleId === null && typeof applyOshiCheerBoost === "function") {
              const cheerRes = applyOshiCheerBoost(
                world,
                bestRacer,
                opts && opts.cheerConfig !== undefined ? opts.cheerConfig : 1,
                (type, payload) => handleWorldEventFx(fxState, type, payload)
              );
              res.cheerBoosted = !!cheerRes.boosted;
              res.cheerCooldownLeft = cheerRes.cooldownLeft;
              res.cheerEffects = cheerRes.effects;
              if (cheerRes.boosted) {
                spawnOshiCheerFx(fxState, bestRacer, cheerRes);
              } else if (cheerRes.cooldownLeft > 0) {
                spawnOshiCooldownHintFx(fxState, bestRacer, cheerRes.cooldownLeft);
              }
            }
          }
          return res;
        }
        return null;
      }

      function stepFxState(world, fxState, dt) {
        if (world && Array.isArray(world.racers)) {
          for (const r of world.racers) {
            if (r.tapFxTimer > 0) r.tapFxTimer = Math.max(0, r.tapFxTimer - dt);
          }
        }
        if (!fxState) return;
        for (let i = fxState.ripples.length - 1; i >= 0; i--) {
          const rp = fxState.ripples[i];
          rp.life += dt;
          if (rp.life >= rp.maxLife) fxState.ripples.splice(i, 1);
        }
        for (let i = fxState.floaters.length - 1; i >= 0; i--) {
          const fl = fxState.floaters[i];
          fl.life += dt;
          fl.x += fl.vx * dt;
          fl.y += fl.vy * dt;
          fl.vy *= 0.96;
          if (fl.life >= fl.maxLife) fxState.floaters.splice(i, 1);
        }
        for (let i = fxState.sparkles.length - 1; i >= 0; i--) {
          const sp = fxState.sparkles[i];
          sp.life += dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 120 * dt;
          if (sp.life >= sp.maxLife) fxState.sparkles.splice(i, 1);
        }
        for (let i = fxState.confetti.length - 1; i >= 0; i--) {
          const c = fxState.confetti[i];
          c.life += dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vy += 420 * dt;
          c.rot += c.rotSpd * dt;
          if (c.life >= c.maxLife) fxState.confetti.splice(i, 1);
        }
      }
