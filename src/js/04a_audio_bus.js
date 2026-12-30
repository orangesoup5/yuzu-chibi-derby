      // ============================================================
      // 04a_audio_bus.js — Zero-Cooldown Chaos Overlapping Voice Bus (-1.5dB Limiter + BGM Ducking)
      // Supports real imported AudioBuffers, M4 AudioSprite slices & expressive synth fallbacks
      // ============================================================

      const VOICE_CHANNELS = ["tap", "hazard", "tick", "win", "touch"];
      const VOICE_CHANNEL_LABELS = {
        tap: "点角色",
        hazard: "踩机关",
        tick: "随机刻",
        win: "夺冠",
        touch: "摸摸台词",
      };

      const AudioBus = (() => {
        let ctx = null;
        let masterBus = null;
        let voiceBus = null;
        let seBus = null;
        let bgmBus = null;
        let limiter = null;

        let muted = false;
        let bgmMuted = false;
        let masterVol = 0.9;
        let bgmVol = 0.42;
        let voiceVol = 0.92;

        // Overlapping chaos telemetry (NO cooldown blocking!)
        let activeVoices = 0;
        let peakOverlap = 0;
        let bgmDuckLevel = 1.0; // 1.0 = full BGM, 0.28 = ducked
        let duckReleaseTimer = null;
        const maxPolyphony = 20;
        const activeNodes = [];
        const decodedCache = new Map(); // clipKey -> AudioBuffer

        let customBgmMeta = null; // { id, label, dataUrl }
        let customBgmBuffer = null;
        let bgmSource = null;
        let bgmPlaying = false;
        let synthBgmTimer = null;
        let synthBgmStep = 0;
        let listenerCb = null;

        const stats = {
          totalVoicesFired: 0,
          channelCounts: { tap: 0, hazard: 0, tick: 0, win: 0, touch: 0 },
          seCounts: { bubble_pop: 0, mushroom: 0, portal: 0, unstuck: 0, cheer_boost: 0 },
          lastEvent: null,
          lastEvents: [],
          limiterThresholdDb: -1.5,
          duckTargetRatio: 0.28,
        };

        function emitUpdate() {
          if (typeof listenerCb === "function") {
            try { listenerCb(getTelemetry()); } catch (_) {}
          }
        }

        function ensureCtx() {
          if (typeof window === "undefined") return null;
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          if (!ctx) {
            ctx = new AC();
            masterBus = ctx.createGain();
            voiceBus = ctx.createGain();
            seBus = ctx.createGain();
            bgmBus = ctx.createGain();

            // Hard peak limiter at -1.5 dB to guarantee zero clipping during chaos overlap
            limiter = ctx.createDynamicsCompressor();
            limiter.threshold.value = -1.5;
            limiter.knee.value = 3;
            limiter.ratio.value = 18;
            limiter.attack.value = 0.002;
            limiter.release.value = 0.075;

            voiceBus.connect(masterBus);
            seBus.connect(masterBus);
            bgmBus.connect(masterBus);
            masterBus.connect(limiter);
            limiter.connect(ctx.destination);
            syncGainNodes();
          }
          if (ctx.state === "suspended") {
            try { ctx.resume(); } catch (_) {}
          }
          return ctx;
        }

        function syncGainNodes() {
          if (!ctx || !masterBus || !voiceBus || !seBus || !bgmBus) return;
          const now = ctx.currentTime;
          masterBus.gain.setTargetAtTime(muted ? 0.0001 : masterVol, now, 0.02);
          voiceBus.gain.setTargetAtTime(voiceVol, now, 0.02);
          seBus.gain.setTargetAtTime(voiceVol * 0.72, now, 0.02);
          const effectiveBgm = bgmMuted ? 0.0001 : bgmVol * bgmDuckLevel;
          bgmBus.gain.setTargetAtTime(effectiveBgm, now, 0.05);
        }

        function applyDuckState() {
          const target = activeVoices > 0 ? stats.duckTargetRatio : 1.0;
          bgmDuckLevel = target;
          if (ctx && bgmBus) {
            const now = ctx.currentTime;
            const effectiveBgm = bgmMuted ? 0.0001 : bgmVol * bgmDuckLevel;
            bgmBus.gain.setTargetAtTime(effectiveBgm, now, activeVoices > 0 ? 0.035 : 0.16);
          }
          emitUpdate();
        }

        function registerVoiceLifecycle(durSec, nodeRef = null) {
          if (duckReleaseTimer) {
            clearTimeout(duckReleaseTimer);
            duckReleaseTimer = null;
          }
          activeVoices += 1;
          if (activeVoices > peakOverlap) peakOverlap = activeVoices;
          if (nodeRef) {
            activeNodes.push(nodeRef);
            if (activeNodes.length > maxPolyphony) {
              const oldest = activeNodes.shift();
              try { oldest.stop(); } catch (_) {}
            }
          }
          applyDuckState();

          const ms = Math.max(80, Math.min(8000, Math.round(durSec * 1000)));
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            if (nodeRef) {
              const idx = activeNodes.indexOf(nodeRef);
              if (idx >= 0) activeNodes.splice(idx, 1);
            }
            activeVoices = Math.max(0, activeVoices - 1);
            if (activeVoices === 0) {
              if (duckReleaseTimer) clearTimeout(duckReleaseTimer);
              duckReleaseTimer = setTimeout(() => {
                duckReleaseTimer = null;
                if (activeVoices === 0) applyDuckState();
              }, 220);
            } else {
              emitUpdate();
            }
          };

          if (nodeRef && "onended" in nodeRef) {
            nodeRef.onended = done;
            // Fallback timer in case onended is skipped when ctx suspended
            setTimeout(done, ms + 250);
          } else {
            setTimeout(done, ms);
          }
        }

        function base64DataUrlToArrayBuffer(dataUrl) {
          const comma = String(dataUrl || "").indexOf(",");
          if (comma < 0) return null;
          const b64 = dataUrl.slice(comma + 1);
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return bytes.buffer;
        }

        function encodeAssetUrl(u) {
          return String(u || "").split("/").map(encodeURIComponent).join("/");
        }

        async function decodeClip(clip) {
          if (!clip || (!clip.dataUrl && !clip.url)) return null;
          const key = clip.id || clip.label || (clip.dataUrl || clip.url).slice(0, 64);
          if (decodedCache.has(key)) return decodedCache.get(key);
          const ac = ensureCtx();
          if (!ac) return null;
          try {
            let buf = null;
            if (clip.dataUrl) {
              buf = base64DataUrlToArrayBuffer(clip.dataUrl);
            } else if (clip.url && typeof fetch === "function") {
              const resp = await fetch(encodeAssetUrl(clip.url));
              if (!resp.ok) return null;
              buf = await resp.arrayBuffer();
            }
            if (!buf) return null;
            const decoded = await ac.decodeAudioData(buf);
            decodedCache.set(key, decoded);
            return decoded;
          } catch (_) {
            return null;
          }
        }

        function charBaseFreq(charId) {
          let sum = 0;
          const s = String(charId || "yuzu");
          for (let i = 0; i < s.length; i++) sum += s.charCodeAt(i) * (i + 1);
          const scale = [523.25, 554.37, 587.33, 622.25, 659.25, 698.46, 739.99, 783.99, 830.61, 880.0];
          return scale[sum % scale.length];
        }

        function playSynthVoiceFallback(charId, channel) {
          const ac = ensureCtx();
          const f0 = charBaseFreq(charId);
          // Scale individual voice down gracefully during heavy overlap so mix stays crisp
          const polyScale = 1 / Math.sqrt(Math.max(1, activeVoices));
          const baseDur = channel === "win" ? 0.56 : channel === "touch" ? 0.44 : channel === "tick" ? 0.30 : channel === "hazard" ? 0.24 : 0.22;

          if (!ac || !voiceBus || muted) {
            registerVoiceLifecycle(baseDur, null);
            return baseDur;
          }
          const now = ac.currentTime;
          const notes =
            channel === "win"    ? [[f0, 0, 0.14], [f0 * 1.25, 0.12, 0.14], [f0 * 1.5, 0.24, 0.30]] :
            channel === "touch"  ? [[f0 * 0.94, 0, 0.16], [f0 * 1.18, 0.14, 0.26]] :
            channel === "tick"   ? [[f0 * 1.06, 0, 0.11], [f0 * 1.33, 0.09, 0.18]] :
            channel === "hazard" ? [[f0 * 1.28, 0, 0.08], [f0 * 0.78, 0.07, 0.15]] :
                                   [[f0, 0, 0.08], [f0 * 1.22, 0.07, 0.12]];
          let lastOsc = null;
          for (const [freq, off, d] of notes) {
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.type = channel === "hazard" ? "sawtooth" : channel === "win" ? "triangle" : "sine";
            osc.frequency.setValueAtTime(freq, now + off);
            if (channel === "hazard") {
              osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + off + d);
            } else {
              osc.frequency.exponentialRampToValueAtTime(freq * 1.05, now + off + d);
            }
            const peak = (channel === "hazard" ? 0.10 : 0.16) * polyScale;
            gain.gain.setValueAtTime(0.0008, now + off);
            gain.gain.linearRampToValueAtTime(peak, now + off + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0008, now + off + d);
            osc.connect(gain);
            gain.connect(voiceBus);
            osc.start(now + off);
            osc.stop(now + off + d + 0.02);
            lastOsc = osc;
          }
          registerVoiceLifecycle(baseDur, lastOsc);
          return baseDur;
        }

        function playBufferClip(buffer, clip, fallbackCharId, channel) {
          const ac = ensureCtx();
          if (!ac || !voiceBus || muted || !buffer) {
            return playSynthVoiceFallback(fallbackCharId, channel);
          }
          const src = ac.createBufferSource();
          const gain = ac.createGain();
          src.buffer = buffer;
          const polyScale = 1 / Math.sqrt(Math.max(1, activeVoices));
          gain.gain.value = 0.88 * polyScale;
          src.connect(gain);
          gain.connect(voiceBus);

          // Supports both full clip & M4 AudioSprite slice ({ start, duration })
          const offset = Math.max(0, Number(clip && clip.start) || 0);
          const dur = Number(clip && clip.duration) > 0
            ? Math.min(Number(clip.duration), Math.max(0.05, buffer.duration - offset))
            : Math.max(0.05, buffer.duration - offset);
          src.start(0, offset, dur);
          registerVoiceLifecycle(dur, src);
          return dur;
        }

        function playVoice(charId, channel, rng = null, explicitClip = null) {
          const ch = VOICE_CHANNELS.includes(channel) ? channel : "tap";
          const char = typeof getCharacterById === "function" ? getCharacterById(charId) : null;
          const pool = char && char.voices && Array.isArray(char.voices[ch]) ? char.voices[ch] : [];
          let clip = explicitClip || null;
          if (!clip && pool.length > 0) {
            const pick = typeof rng === "function" ? rng() : Math.random();
            clip = pool[Math.floor(pick * pool.length) % pool.length];
          }

          stats.totalVoicesFired += 1;
          stats.channelCounts[ch] = (stats.channelCounts[ch] || 0) + 1;
          const rec = {
            seq: stats.totalVoicesFired,
            charId: String(charId),
            charName: char ? char.shortName : String(charId),
            channel: ch,
            label: clip ? (clip.label || clip.transcript || ch) : `占位音·${VOICE_CHANNEL_LABELS[ch]}`,
            isRealClip: !!clip,
            activeAfter: activeVoices + 1,
            time: Date.now(),
          };
          stats.lastEvent = rec;
          stats.lastEvents.unshift(rec);
          if (stats.lastEvents.length > 24) stats.lastEvents.length = 24;

          if (clip && (clip.dataUrl || clip.url)) {
            const key = clip.id || clip.label || (clip.dataUrl || clip.url).slice(0, 64);
            if (decodedCache.has(key)) {
              playBufferClip(decodedCache.get(key), clip, charId, ch);
            } else {
              // Immediately duck & play synth only if decode takes time? No, decode fast and play real clip!
              decodeClip(clip).then((buf) => {
                if (buf) playBufferClip(buf, clip, charId, ch);
                else playSynthVoiceFallback(charId, ch);
              });
            }
          } else if (clip && clip.spriteBuffer) {
            playBufferClip(clip.spriteBuffer, clip, charId, ch);
          } else {
            playSynthVoiceFallback(charId, ch);
          }
          emitUpdate();
          return rec;
        }

        function playSe(type) {
          if (stats.seCounts[type] !== undefined) stats.seCounts[type] += 1;
          const ac = ensureCtx();
          if (!ac || !seBus || muted) return;
          const now = ac.currentTime;
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          if (type === "bubble_pop") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(760, now);
            osc.frequency.exponentialRampToValueAtTime(1280, now + 0.08);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
            osc.connect(gain); gain.connect(seBus);
            osc.start(now); osc.stop(now + 0.11);
          } else if (type === "portal") {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(420, now);
            osc.frequency.exponentialRampToValueAtTime(980, now + 0.16);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.12, now + 0.018);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            osc.connect(gain); gain.connect(seBus);
            osc.start(now); osc.stop(now + 0.2);
          } else if (type === "cheer_boost") {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(660, now);
            osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.13);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.connect(gain); gain.connect(seBus);
            osc.start(now); osc.stop(now + 0.18);
          } else if (type === "unstuck") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            osc.connect(gain); gain.connect(seBus);
            osc.start(now); osc.stop(now + 0.15);
          } else {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(340, now);
            osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.1, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
            osc.connect(gain); gain.connect(seBus);
            osc.start(now); osc.stop(now + 0.11);
          }
        }

        function stopBgm() {
          if (bgmSource) {
            try { bgmSource.stop(); } catch (_) {}
            bgmSource = null;
          }
          if (synthBgmTimer) {
            clearInterval(synthBgmTimer);
            synthBgmTimer = null;
          }
          bgmPlaying = false;
          emitUpdate();
        }

        function startSynthBgm() {
          stopBgm();
          const ac = ensureCtx();
          if (!ac || !bgmBus) return;
          bgmPlaying = true;
          const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];
          const playBeat = () => {
            if (!bgmPlaying || bgmMuted || muted || !ctx || !bgmBus) return;
            const now = ctx.currentTime;
            const freq = melody[synthBgmStep % melody.length];
            synthBgmStep += 1;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.0005, now);
            gain.gain.linearRampToValueAtTime(0.09, now + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.44);
            osc.connect(gain);
            gain.connect(bgmBus);
            osc.start(now);
            osc.stop(now + 0.48);
          };
          playBeat();
          synthBgmTimer = setInterval(playBeat, 420);
          emitUpdate();
        }

        async function startBgm() {
          if (bgmPlaying) return;
          if (bgmMuted || muted) return;
          const ac = ensureCtx();
          if (!ac || !bgmBus) {
            bgmPlaying = true;
            emitUpdate();
            return;
          }
          if (customBgmMeta && (customBgmMeta.dataUrl || customBgmMeta.url)) {
            if (!customBgmBuffer) {
              customBgmBuffer = await decodeClip(customBgmMeta);
            }
            if (customBgmBuffer) {
              stopBgm();
              const src = ac.createBufferSource();
              src.buffer = customBgmBuffer;
              src.loop = true;
              src.connect(bgmBus);
              src.start(0);
              bgmSource = src;
              bgmPlaying = true;
              emitUpdate();
              return;
            }
          }
          startSynthBgm();
        }

        function setCustomBgm(meta) {
          const wasPlaying = bgmPlaying;
          stopBgm();
          customBgmMeta = meta || null;
          customBgmBuffer = null;
          if (wasPlaying && !bgmMuted && !muted) startBgm();
          emitUpdate();
        }

        function fireChaosBurst(charIds) {
          const ids = Array.isArray(charIds) && charIds.length > 0
            ? charIds
            : (typeof ROSTER !== "undefined" ? ROSTER.slice(0, 5).map((c) => c.id) : ["murasame", "yoshino", "nene", "amane", "meguru"]);
          const channels = ["tap", "hazard", "tick", "win", "touch"];
          ids.forEach((cid, i) => {
            setTimeout(() => {
              playVoice(cid, channels[i % channels.length]);
            }, i * 55);
          });
        }

        function configureFromSave(save) {
          if (!save) return;
          muted = !!save.audioMuted;
          bgmMuted = !!save.bgmMuted;
          masterVol = Number.isFinite(Number(save.masterVol)) ? Math.max(0, Math.min(1, Number(save.masterVol))) : 0.9;
          bgmVol = Number.isFinite(Number(save.bgmVol)) ? Math.max(0, Math.min(1, Number(save.bgmVol))) : 0.42;
          voiceVol = Number.isFinite(Number(save.voiceVol)) ? Math.max(0, Math.min(1, Number(save.voiceVol))) : 0.92;
          syncGainNodes();
          if (muted || bgmMuted) stopBgm();
        }

        function getTelemetry() {
          return {
            muted,
            bgmMuted,
            masterVol,
            bgmVol,
            voiceVol,
            activeVoices,
            peakOverlap,
            bgmDuckLevel,
            bgmPlaying,
            hasCustomBgm: !!customBgmMeta,
            customBgmLabel: customBgmMeta ? customBgmMeta.label : "内置八音盒占位BGM",
            limiterThresholdDb: stats.limiterThresholdDb,
            totalVoicesFired: stats.totalVoicesFired,
            channelCounts: { ...stats.channelCounts },
            seCounts: { ...stats.seCounts },
            lastEvent: stats.lastEvent,
            lastEvents: stats.lastEvents.slice(0, 10),
          };
        }

        function clearDecodedCache(keyPrefix = null) {
          if (!keyPrefix) {
            decodedCache.clear();
            return;
          }
          for (const k of Array.from(decodedCache.keys())) {
            if (String(k).startsWith(keyPrefix)) decodedCache.delete(k);
          }
        }

        return {
          playVoice,
          playSe,
          startBgm,
          stopBgm,
          setCustomBgm,
          fireChaosBurst,
          configureFromSave,
          setMuted: (m) => { muted = !!m; syncGainNodes(); if (muted) stopBgm(); emitUpdate(); },
          setBgmMuted: (m) => { bgmMuted = !!m; syncGainNodes(); if (bgmMuted) stopBgm(); emitUpdate(); },
          setVolumes: ({ master, bgm, voice }) => {
            if (Number.isFinite(master)) masterVol = Math.max(0, Math.min(1, master));
            if (Number.isFinite(bgm)) bgmVol = Math.max(0, Math.min(1, bgm));
            if (Number.isFinite(voice)) voiceVol = Math.max(0, Math.min(1, voice));
            syncGainNodes();
            emitUpdate();
          },
          onTelemetry: (cb) => { listenerCb = cb; },
          getTelemetry,
          clearDecodedCache,
          preloadClip: decodeClip,
        };
      })();
