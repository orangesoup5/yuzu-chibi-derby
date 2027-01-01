      // ============================================================
      // 04a_audio_bus.js — Dual-Bus Voice Mixer (Q10: per-char 0.3s CD + win interrupt; Q11: other-char ducking)
      // Supports real imported AudioBuffers, M4 AudioSprite slices & expressive synth fallbacks
      // ============================================================

      const VOICE_CHANNELS = ["tap", "hazard", "tick", "win", "touch", "start"];
      const VOICE_CHANNEL_LABELS = {
        tap: "点角色",
        hazard: "踩陷阱",
        tick: "撞障碍",
        win: "夺冠",
        touch: "选主推音效",
        start: "赛前开跑",
      };

      const AudioBus = (() => {
        const CHAR_VOICE_COOLDOWN_MS = 300;
        const DEFAULT_OTHER_VOICE_VOL = 0.38;
        const OTHER_VOICE_DUCK_CAP = 0.20;

        let ctx = null;
        let masterBus = null;
        let voiceBus = null;
        let oshiVoiceBus = null;
        let otherVoiceBus = null;
        let seBus = null;
        let bgmBus = null;
        let limiter = null;

        let muted = false;
        let bgmMuted = false;
        let masterVol = 0.9;
        let bgmVol = 0.42;
        let voiceVol = 0.92;

        // Q11 dual-bus state
        let currentOshiId = "murasame";
        let otherVoiceEnabled = true;
        let otherVoiceVol = DEFAULT_OTHER_VOICE_VOL;
        let otherDuckLevel = DEFAULT_OTHER_VOICE_VOL;
        let otherDuckReleaseTimer = null;

        // Q10 per-char speaking mutex + cooldown & interrupt generation
        let activeVoices = 0;
        let activeOshiVoices = 0;
        let activeOtherVoices = 0;
        let peakOverlap = 0;
        let bgmDuckLevel = 1.0; // 1.0 = full BGM, 0.28 = ducked
        let duckReleaseTimer = null;
        const maxPolyphony = 20;
        const charVoiceState = new Map(); // charId -> { speaking, cooldownUntilMs, activeEntries: Set }
        const activeEntries = new Set();
        let nextEntryId = 0;
        let interruptGen = 0;
        const decodedCache = new Map(); // clipKey -> AudioBuffer
        const decodingInFlight = new Map(); // clipKey -> Promise<AudioBuffer|null>
        const fileAudioPreloaded = new Set(); // clipKey -> warmed up on file://
        const poolDecks = new Map(); // `${cid}:${ch}` -> { queue: [], lastKey: null, poolSig: "" }

        let customBgmMeta = null; // { id, label, dataUrl }
        let customBgmBuffer = null;
        let bgmSource = null;
        let bgmPlaying = false;
        let synthBgmTimer = null;
        let synthBgmStep = 0;
        let listenerCb = null;

        const stats = {
          totalVoicesFired: 0,
          ignoredCooldown: 0,
          ignoredOtherMuted: 0,
          winInterrupts: 0,
          channelCounts: { tap: 0, hazard: 0, tick: 0, win: 0, touch: 0, start: 0 },
          seCounts: {
            bubble_pop: 0, mushroom: 0, portal: 0, unstuck: 0,
            cheer_boost: 0, countdown_tick: 0, countdown_go: 0,
            cannon: 0, flipper: 0, pendulum: 0, vortex: 0,
          },
          lastEvent: null,
          lastEvents: [],
          limiterThresholdDb: -1.5,
          duckTargetRatio: 0.28,
        };

        function unrefTimer(t) {
          if (t && typeof t.unref === "function") {
            try { t.unref(); } catch (_) {}
          }
          return t;
        }

        function emitUpdate() {
          if (typeof listenerCb === "function") {
            try { listenerCb(getTelemetry()); } catch (_) {}
          }
        }

        function getCharState(charId) {
          const cid = String(charId || "");
          let st = charVoiceState.get(cid);
          if (!st) {
            st = { speaking: false, cooldownUntilMs: 0, activeEntries: new Set() };
            charVoiceState.set(cid, st);
          }
          return st;
        }

        function computeOtherTargetGain() {
          if (!otherVoiceEnabled) return 0;
          if (activeOshiVoices > 0) return Math.min(otherVoiceVol, OTHER_VOICE_DUCK_CAP);
          return otherVoiceVol;
        }

        function isFileProtocol() {
          return typeof location !== "undefined" && location.protocol === "file:";
        }

        function canUseHtmlAudio() {
          return typeof Audio === "function";
        }

        function computeHtmlAudioVolume(entry) {
          if (muted || !entry) return 0;
          const roleGain = entry.role === "oshi" ? 1.0 : computeOtherTargetGain();
          const polyScale = Number.isFinite(entry.polyScale) ? entry.polyScale : 1;
          return Math.max(0, Math.min(1, masterVol * voiceVol * roleGain * 0.88 * polyScale));
        }

        function syncHtmlAudioVolumes() {
          for (const entry of activeEntries) {
            if (!entry || !Array.isArray(entry.audioEls) || entry.audioEls.length === 0) continue;
            const vol = computeHtmlAudioVolume(entry);
            for (const a of entry.audioEls) {
              if (!a) continue;
              try { a.volume = vol; } catch (_) {}
            }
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
            oshiVoiceBus = ctx.createGain();
            otherVoiceBus = ctx.createGain();
            seBus = ctx.createGain();
            bgmBus = ctx.createGain();

            // Hard peak limiter at -1.5 dB to guarantee zero clipping during overlap
            limiter = ctx.createDynamicsCompressor();
            limiter.threshold.value = -1.5;
            limiter.knee.value = 3;
            limiter.ratio.value = 18;
            limiter.attack.value = 0.002;
            limiter.release.value = 0.075;

            oshiVoiceBus.gain.value = 1.0;
            otherVoiceBus.gain.value = computeOtherTargetGain();
            oshiVoiceBus.connect(voiceBus);
            otherVoiceBus.connect(voiceBus);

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
          otherDuckLevel = computeOtherTargetGain();
          syncHtmlAudioVolumes();
          if (!ctx || !masterBus || !voiceBus || !seBus || !bgmBus) return;
          const now = ctx.currentTime;
          masterBus.gain.setTargetAtTime(muted ? 0.0001 : masterVol, now, 0.02);
          voiceBus.gain.setTargetAtTime(voiceVol, now, 0.02);
          seBus.gain.setTargetAtTime(voiceVol * 0.72, now, 0.02);
          if (oshiVoiceBus) oshiVoiceBus.gain.setTargetAtTime(1.0, now, 0.015);
          if (otherVoiceBus) otherVoiceBus.gain.setTargetAtTime(otherDuckLevel, now, 0.015);
          const effectiveBgm = bgmMuted ? 0.0001 : bgmVol * bgmDuckLevel;
          bgmBus.gain.setTargetAtTime(effectiveBgm, now, 0.05);
        }

        function applyDuckState(immediate = false) {
          const targetBgm = activeVoices > 0 ? stats.duckTargetRatio : 1.0;
          bgmDuckLevel = targetBgm;
          otherDuckLevel = computeOtherTargetGain();
          syncHtmlAudioVolumes();
          if (ctx) {
            const now = ctx.currentTime;
            if (bgmBus) {
              const effectiveBgm = bgmMuted ? 0.0001 : bgmVol * bgmDuckLevel;
              bgmBus.gain.setTargetAtTime(effectiveBgm, now, activeVoices > 0 ? 0.035 : 0.16);
            }
            if (otherVoiceBus) {
              const tc = immediate ? 0.015 : (activeOshiVoices > 0 ? 0.025 : 0.14);
              otherVoiceBus.gain.setTargetAtTime(otherDuckLevel, now, tc);
            }
          }
          emitUpdate();
        }

        function settleEntry(entry, { interrupted = false, applyCooldown = true } = {}) {
          if (!entry || entry.settled) return false;
          entry.settled = true;

          if (entry.fallbackTimer) {
            clearTimeout(entry.fallbackTimer);
            entry.fallbackTimer = null;
          }
          if (interrupted && Array.isArray(entry.nodes)) {
            for (const n of entry.nodes) {
              if (!n) continue;
              if ("onended" in n) {
                try { n.onended = null; } catch (_) {}
              }
              try { n.stop(); } catch (_) {}
            }
          }
          entry.nodes = [];
          if (Array.isArray(entry.audioEls) && entry.audioEls.length > 0) {
            for (const a of entry.audioEls) {
              if (!a) continue;
              try { a.onended = null; } catch (_) {}
              try { a.onerror = null; } catch (_) {}
              try { a.onloadedmetadata = null; } catch (_) {}
              try { a.ontimeupdate = null; } catch (_) {}
              try { a.pause(); } catch (_) {}
              if (interrupted) {
                try { a.currentTime = 0; } catch (_) {}
              }
              try { a.src = ""; } catch (_) {}
            }
          }
          entry.audioEls = [];

          activeEntries.delete(entry);
          const st = getCharState(entry.charId);
          st.activeEntries.delete(entry);
          if (st.activeEntries.size === 0) {
            st.speaking = false;
            if (applyCooldown) {
              st.cooldownUntilMs = Date.now() + CHAR_VOICE_COOLDOWN_MS;
            }
          }

          activeVoices = Math.max(0, activeVoices - 1);
          if (entry.role === "oshi") {
            activeOshiVoices = Math.max(0, activeOshiVoices - 1);
            if (activeOshiVoices === 0) {
              if (otherDuckReleaseTimer) {
                clearTimeout(otherDuckReleaseTimer);
                otherDuckReleaseTimer = null;
              }
              if (interrupted) {
                applyDuckState(true);
              } else {
                otherDuckReleaseTimer = unrefTimer(setTimeout(() => {
                  otherDuckReleaseTimer = null;
                  if (activeOshiVoices === 0) applyDuckState(false);
                }, 160));
              }
            }
          } else {
            activeOtherVoices = Math.max(0, activeOtherVoices - 1);
          }

          if (activeVoices === 0) {
            if (duckReleaseTimer) clearTimeout(duckReleaseTimer);
            duckReleaseTimer = unrefTimer(setTimeout(() => {
              duckReleaseTimer = null;
              if (activeVoices === 0) applyDuckState(false);
            }, 220));
          } else if (!interrupted) {
            emitUpdate();
          }
          return true;
        }

        function stopCharVoices(charId, applyCooldown = false) {
          const st = getCharState(charId);
          const list = Array.from(st.activeEntries);
          let count = 0;
          for (const entry of list) {
            if (settleEntry(entry, { interrupted: true, applyCooldown })) count += 1;
          }
          if (!applyCooldown) st.cooldownUntilMs = 0;
          return count;
        }

        function stopOtherVoices() {
          const list = Array.from(activeEntries).filter((e) => e.role === "other");
          let count = 0;
          for (const entry of list) {
            if (settleEntry(entry, { interrupted: true, applyCooldown: false })) count += 1;
          }
          applyDuckState(true);
          return count;
        }

        function stopAllVoices({ reason = "manual", keepNoCooldownFor = null } = {}) {
          interruptGen += 1;
          const list = Array.from(activeEntries);
          let count = 0;
          for (const entry of list) {
            const isWin = reason === "win_interrupt";
            const isKept = keepNoCooldownFor !== null && String(entry.charId) === String(keepNoCooldownFor);
            const applyCd = isWin && !isKept;
            if (settleEntry(entry, { interrupted: true, applyCooldown: applyCd })) count += 1;
          }
          if (keepNoCooldownFor !== null) {
            const keptSt = getCharState(keepNoCooldownFor);
            keptSt.cooldownUntilMs = 0;
          }
          applyDuckState(true);
          return count;
        }

        function resetCharCooldowns() {
          for (const st of charVoiceState.values()) {
            st.cooldownUntilMs = 0;
          }
        }

        function createVoiceEntry(charId, channel, role) {
          if (duckReleaseTimer) {
            clearTimeout(duckReleaseTimer);
            duckReleaseTimer = null;
          }
          if (role === "oshi" && otherDuckReleaseTimer) {
            clearTimeout(otherDuckReleaseTimer);
            otherDuckReleaseTimer = null;
          }

          if (activeEntries.size >= maxPolyphony) {
            let victim = null;
            for (const e of activeEntries) {
              if (e.role === "other") { victim = e; break; }
            }
            if (!victim) victim = activeEntries.values().next().value || null;
            if (victim) settleEntry(victim, { interrupted: true, applyCooldown: false });
          }

          const entry = {
            id: ++nextEntryId,
            gen: interruptGen,
            charId: String(charId),
            channel,
            role,
            nodes: [],
            audioEls: [],
            polyScale: 1,
            settled: false,
            fallbackTimer: null,
          };
          activeEntries.add(entry);
          const st = getCharState(entry.charId);
          st.activeEntries.add(entry);
          st.speaking = true;
          st.cooldownUntilMs = 0;

          activeVoices += 1;
          if (role === "oshi") activeOshiVoices += 1;
          else activeOtherVoices += 1;
          if (activeVoices > peakOverlap) peakOverlap = activeVoices;

          applyDuckState(false);
          return entry;
        }

        function scheduleEntryFallbackEnd(entry, durSec, endNode = null) {
          if (!entry || entry.settled) return;
          if (entry.fallbackTimer) {
            clearTimeout(entry.fallbackTimer);
            entry.fallbackTimer = null;
          }
          const ms = Math.max(80, Math.min(8000, Math.round(durSec * 1000)));
          const onFinish = () => settleEntry(entry, { interrupted: false, applyCooldown: true });
          if (endNode && "onended" in endNode) {
            endNode.onended = onFinish;
            entry.fallbackTimer = unrefTimer(setTimeout(onFinish, ms + 250));
          } else {
            entry.fallbackTimer = unrefTimer(setTimeout(onFinish, ms));
          }
        }

        function getTargetBusForRole(role) {
          if (role === "oshi") return oshiVoiceBus || voiceBus;
          return otherVoiceBus || voiceBus;
        }

        function getPolyScaleForRole(role) {
          const laneCount = role === "oshi" ? activeOshiVoices : activeOtherVoices;
          return 1 / Math.sqrt(Math.max(1, laneCount));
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

        function getDecodeKey(clip) {
          if (!clip) return "";
          if (!clip.dataUrl && clip.url) return `url:${clip.url}`;
          return clip.id || clip.label || (clip.dataUrl || "").slice(0, 64);
        }

        function isClipDecoded(clip) {
          if (!clip || (!clip.dataUrl && !clip.url)) return true;
          const key = getDecodeKey(clip);
          if (!key) return false;
          if (!clip.dataUrl && clip.url && isFileProtocol()) {
            return fileAudioPreloaded.has(key);
          }
          return decodedCache.has(key);
        }

        function getClipKey(clip, idx) {
          if (!clip) return `idx_${idx}`;
          const base = clip.id || clip.url || clip.label || (clip.dataUrl ? clip.dataUrl.slice(0, 64) : "");
          return base || `idx_${idx}`;
        }

        function buildPoolIndex(pool) {
          const keys = [];
          const byKey = new Map();
          const seen = new Set();
          for (let i = 0; i < pool.length; i++) {
            let k = getClipKey(pool[i], i);
            if (seen.has(k)) {
              k = `${k}#${i}`;
            }
            seen.add(k);
            keys.push(k);
            byKey.set(k, pool[i]);
          }
          return { keys, byKey, sig: keys.join("\0") };
        }

        function sampleUnitRng(rng) {
          const raw = typeof rng === "function" ? rng() : Math.random();
          if (!Number.isFinite(raw)) return 0;
          return Math.max(0, Math.min(0.999999999, raw));
        }

        function getPoolDeck(cid, ch) {
          const deckKey = `${String(cid)}:${String(ch)}`;
          let deck = poolDecks.get(deckKey);
          if (!deck) {
            deck = { queue: [], lastKey: null, poolSig: "" };
            poolDecks.set(deckKey, deck);
          }
          return deck;
        }

        function ensureDeckPopulated(cid, ch, pool, rng) {
          if (!Array.isArray(pool) || pool.length === 0) {
            const deck = getPoolDeck(cid, ch);
            deck.queue = [];
            deck.poolSig = "";
            return null;
          }
          const deck = getPoolDeck(cid, ch);
          const index = buildPoolIndex(pool);
          if (deck.poolSig !== index.sig) {
            deck.queue = [];
            deck.poolSig = index.sig;
          } else if (deck.queue.length > 0) {
            deck.queue = deck.queue.filter((k) => index.byKey.has(k));
          }
          if (deck.queue.length === 0) {
            const nextQueue = index.keys.slice();
            for (let i = nextQueue.length - 1; i > 0; i--) {
              const j = Math.floor(sampleUnitRng(rng) * (i + 1));
              const tmp = nextQueue[i];
              nextQueue[i] = nextQueue[j];
              nextQueue[j] = tmp;
            }
            if (nextQueue.length > 1 && deck.lastKey !== null && nextQueue[nextQueue.length - 1] === deck.lastKey) {
              const swapIdx = Math.floor(sampleUnitRng(rng) * (nextQueue.length - 1));
              const lastIdx = nextQueue.length - 1;
              const tmp = nextQueue[lastIdx];
              nextQueue[lastIdx] = nextQueue[swapIdx];
              nextQueue[swapIdx] = tmp;
            }
            deck.queue = nextQueue;
          }
          return { deck, index };
        }

        function pickNextPoolClip(cid, ch, pool, rng) {
          if (!Array.isArray(pool) || pool.length === 0) return null;
          if (pool.length === 1) {
            const deck = getPoolDeck(cid, ch);
            const k0 = getClipKey(pool[0], 0);
            deck.poolSig = k0;
            deck.queue = [];
            deck.lastKey = k0;
            return pool[0];
          }
          const state = ensureDeckPopulated(cid, ch, pool, rng);
          if (!state || state.deck.queue.length === 0) return pool[0];
          const nextKey = state.deck.queue.pop();
          state.deck.lastKey = nextKey;
          return state.index.byKey.get(nextKey) || pool[0];
        }

        function peekNextPoolClip(cid, ch, rng = null) {
          const char = typeof getCharacterById === "function" ? getCharacterById(String(cid)) : null;
          const pool = char && char.voices && Array.isArray(char.voices[ch]) ? char.voices[ch] : [];
          if (pool.length === 0) return null;
          if (pool.length === 1) return pool[0];
          const state = ensureDeckPopulated(cid, ch, pool, rng);
          if (!state || state.deck.queue.length === 0) return pool[0];
          const nextKey = state.deck.queue[state.deck.queue.length - 1];
          return state.index.byKey.get(nextKey) || pool[0];
        }

        function resetVoiceDecks(charId = null) {
          if (charId === null || charId === undefined) {
            poolDecks.clear();
            return;
          }
          const prefix = `${String(charId)}:`;
          for (const k of Array.from(poolDecks.keys())) {
            if (k.startsWith(prefix)) poolDecks.delete(k);
          }
        }

        function decodeClip(clip) {
          if (!clip || (!clip.dataUrl && !clip.url)) return Promise.resolve(null);
          const key = getDecodeKey(clip);
          if (!clip.dataUrl && clip.url && isFileProtocol()) {
            if (fileAudioPreloaded.has(key)) return Promise.resolve(null);
            if (decodingInFlight.has(key)) return decodingInFlight.get(key);
            if (!canUseHtmlAudio()) {
              fileAudioPreloaded.add(key);
              return Promise.resolve(null);
            }
            const p = new Promise((resolve) => {
              let done = false;
              let timer = null;
              let tmp = null;
              const finish = () => {
                if (done) return;
                done = true;
                if (timer) {
                  clearTimeout(timer);
                  timer = null;
                }
                if (tmp) {
                  try { tmp.oncanplaythrough = null; } catch (_) {}
                  try { tmp.onloadeddata = null; } catch (_) {}
                  try { tmp.onerror = null; } catch (_) {}
                  try { tmp.src = ""; } catch (_) {}
                  tmp = null;
                }
                fileAudioPreloaded.add(key);
                resolve(null);
              };
              try {
                tmp = new Audio(encodeAssetUrl(clip.url));
                tmp.preload = "auto";
                tmp.oncanplaythrough = finish;
                tmp.onloadeddata = finish;
                tmp.onerror = finish;
                timer = unrefTimer(setTimeout(finish, 900));
                if (typeof tmp.load === "function") tmp.load();
              } catch (_) {
                finish();
              }
            }).finally(() => {
              decodingInFlight.delete(key);
            });
            decodingInFlight.set(key, p);
            return p;
          }
          if (decodedCache.has(key)) return Promise.resolve(decodedCache.get(key));
          if (decodingInFlight.has(key)) return decodingInFlight.get(key);
          const ac = ensureCtx();
          if (!ac) return Promise.resolve(null);
          const promise = (async () => {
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
            } finally {
              decodingInFlight.delete(key);
            }
          })();
          decodingInFlight.set(key, promise);
          return promise;
        }

        function charBaseFreq(charId) {
          let sum = 0;
          const s = String(charId || "yuzu");
          for (let i = 0; i < s.length; i++) sum += s.charCodeAt(i) * (i + 1);
          const scale = [523.25, 554.37, 587.33, 622.25, 659.25, 698.46, 739.99, 783.99, 830.61, 880.0];
          return scale[sum % scale.length];
        }

        function playSynthVoiceFallback(charId, channel, entry) {
          if (!entry || entry.settled || entry.gen !== interruptGen) return 0;
          const ac = ensureCtx();
          const targetBus = getTargetBusForRole(entry.role);
          const f0 = charBaseFreq(charId);
          const polyScale = getPolyScaleForRole(entry.role);
          const baseDur = channel === "win" ? 0.56 : channel === "touch" ? 0.44 : channel === "start" ? 0.38 : channel === "tick" ? 0.30 : channel === "hazard" ? 0.24 : 0.22;

          if (!ac || !targetBus || muted) {
            scheduleEntryFallbackEnd(entry, baseDur, null);
            return baseDur;
          }
          const now = ac.currentTime;
          const notes =
            channel === "win"    ? [[f0, 0, 0.14], [f0 * 1.25, 0.12, 0.14], [f0 * 1.5, 0.24, 0.30]] :
            channel === "touch"  ? [[f0 * 0.94, 0, 0.16], [f0 * 1.18, 0.14, 0.26]] :
            channel === "start"  ? [[f0 * 1.0, 0, 0.14], [f0 * 1.33, 0.12, 0.22]] :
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
            gain.connect(targetBus);
            osc.start(now + off);
            osc.stop(now + off + d + 0.02);
            entry.nodes.push(osc);
            lastOsc = osc;
          }
          scheduleEntryFallbackEnd(entry, baseDur, lastOsc);
          return baseDur;
        }

        function playHtmlAudioClip(clip, fallbackCharId, channel, entry) {
          if (!entry || entry.settled || entry.gen !== interruptGen) return 0;
          if (!clip || !clip.url || !canUseHtmlAudio() || muted) {
            return playSynthVoiceFallback(fallbackCharId, channel, entry);
          }
          entry.polyScale = getPolyScaleForRole(entry.role);
          const audio = new Audio(encodeAssetUrl(clip.url));
          audio.preload = "auto";
          audio.volume = computeHtmlAudioVolume(entry);
          entry.audioEls.push(audio);

          const offset = Math.max(0, Number(clip && clip.start) || 0);
          const sliceDur = Number(clip && clip.duration) > 0 ? Number(clip.duration) : 0;
          const isSliced = offset > 0 || sliceDur > 0;
          let startedPlayback = false;

          const onFinish = () => settleEntry(entry, { interrupted: false, applyCooldown: true });
          const fallbackToSynth = () => {
            if (entry.settled || entry.gen !== interruptGen) return;
            if (entry.fallbackTimer) {
              clearTimeout(entry.fallbackTimer);
              entry.fallbackTimer = null;
            }
            if (Array.isArray(entry.audioEls)) {
              for (const a of entry.audioEls) {
                if (!a) continue;
                try { a.onended = null; } catch (_) {}
                try { a.onerror = null; } catch (_) {}
                try { a.onloadedmetadata = null; } catch (_) {}
                try { a.ontimeupdate = null; } catch (_) {}
                try { a.pause(); } catch (_) {}
                try { a.src = ""; } catch (_) {}
              }
            }
            entry.audioEls = [];
            playSynthVoiceFallback(fallbackCharId, channel, entry);
          };

          const beginSlicePlayback = () => {
            if (startedPlayback || entry.settled || entry.gen !== interruptGen) return;
            startedPlayback = true;
            if (offset > 0) {
              try {
                const maxSeek = Number.isFinite(audio.duration) && audio.duration > 0
                  ? Math.max(0, audio.duration - 0.01)
                  : offset;
                audio.currentTime = Math.min(offset, maxSeek);
              } catch (_) {}
            }
            if (entry.fallbackTimer) clearTimeout(entry.fallbackTimer);
            if (sliceDur > 0) {
              const ms = Math.max(80, Math.min(10000, Math.round(sliceDur * 1000)));
              entry.fallbackTimer = unrefTimer(setTimeout(onFinish, ms));
            } else if (Number.isFinite(audio.duration) && audio.duration > 0) {
              const ms = Math.max(150, Math.min(10000, Math.round((audio.duration - offset) * 1000) + 350));
              entry.fallbackTimer = unrefTimer(setTimeout(onFinish, ms));
            } else {
              entry.fallbackTimer = unrefTimer(setTimeout(onFinish, 8000));
            }
            try {
              const playPromise = audio.play();
              if (playPromise && typeof playPromise.catch === "function") {
                playPromise.catch(fallbackToSynth);
              }
            } catch (_) {
              fallbackToSynth();
            }
          };

          audio.onended = onFinish;
          audio.onerror = fallbackToSynth;
          if (sliceDur > 0) {
            audio.ontimeupdate = () => {
              if (entry.settled || entry.gen !== interruptGen) return;
              if (audio.currentTime >= offset + sliceDur - 0.02) {
                onFinish();
              }
            };
          }

          entry.fallbackTimer = unrefTimer(setTimeout(onFinish, 8000));
          if (isSliced) {
            if (audio.readyState >= 1) {
              beginSlicePlayback();
            } else {
              audio.onloadedmetadata = beginSlicePlayback;
              try {
                if (typeof audio.load === "function") audio.load();
              } catch (_) {}
            }
          } else {
            audio.onloadedmetadata = () => {
              if (entry.settled || entry.gen !== interruptGen) return;
              if (Number.isFinite(audio.duration) && audio.duration > 0) {
                if (entry.fallbackTimer) clearTimeout(entry.fallbackTimer);
                const ms = Math.max(150, Math.min(10000, Math.round(audio.duration * 1000) + 350));
                entry.fallbackTimer = unrefTimer(setTimeout(onFinish, ms));
              }
            };
            try {
              const playPromise = audio.play();
              if (playPromise && typeof playPromise.catch === "function") {
                playPromise.catch(fallbackToSynth);
              }
            } catch (_) {
              fallbackToSynth();
            }
          }
          return 0;
        }

        function playBufferClip(buffer, clip, fallbackCharId, channel, entry) {
          if (!entry || entry.settled || entry.gen !== interruptGen) return 0;
          const ac = ensureCtx();
          const targetBus = getTargetBusForRole(entry.role);
          if (!ac || !targetBus || muted || !buffer) {
            return playSynthVoiceFallback(fallbackCharId, channel, entry);
          }
          const src = ac.createBufferSource();
          const gain = ac.createGain();
          src.buffer = buffer;
          const polyScale = getPolyScaleForRole(entry.role);
          gain.gain.value = 0.88 * polyScale;
          src.connect(gain);
          gain.connect(targetBus);

          // Supports both full clip & M4 AudioSprite slice ({ start, duration })
          const offset = Math.max(0, Number(clip && clip.start) || 0);
          const dur = Number(clip && clip.duration) > 0
            ? Math.min(Number(clip.duration), Math.max(0.05, buffer.duration - offset))
            : Math.max(0.05, buffer.duration - offset);
          src.start(0, offset, dur);
          entry.nodes.push(src);
          scheduleEntryFallbackEnd(entry, dur, src);
          return dur;
        }

        function playVoice(charId, channel, rng = null, explicitClip = null, opts = null) {
          const cid = String(charId);
          const ch = VOICE_CHANNELS.includes(channel) ? channel : "tap";
          const isWin = ch === "win";
          const ignoreFilter = !!(opts && (opts.ignoreFilter || opts.force));
          const ignoreCooldown = isWin || !!(opts && (opts.ignoreCooldown || opts.force));
          const interruptAll = isWin || !!(opts && opts.interruptAll);
          const interruptSelf = !!(opts && opts.interruptSelf);

          let role = "other";
          if (opts && (opts.role === "oshi" || opts.role === "other")) {
            role = opts.role;
          } else if (opts && typeof opts.isOshi === "boolean") {
            role = opts.isOshi ? "oshi" : "other";
          } else {
            role = cid === String(currentOshiId) ? "oshi" : "other";
          }

          if (role === "other" && !otherVoiceEnabled && !ignoreFilter) {
            stats.ignoredOtherMuted += 1;
            emitUpdate();
            return { skipped: true, reason: "other_muted", charId: cid, channel: ch, role };
          }

          const st = getCharState(cid);
          const nowMs = Date.now();
          if (!ignoreCooldown) {
            if (st.speaking) {
              stats.ignoredCooldown += 1;
              emitUpdate();
              return { skipped: true, reason: "speaking", charId: cid, channel: ch, role };
            }
            if (nowMs < st.cooldownUntilMs) {
              stats.ignoredCooldown += 1;
              emitUpdate();
              return { skipped: true, reason: "cooldown", remainingMs: st.cooldownUntilMs - nowMs, charId: cid, channel: ch, role };
            }
          }

          if (interruptAll) {
            const interruptedCount = stopAllVoices({
              reason: isWin ? "win_interrupt" : "interrupt_all",
              keepNoCooldownFor: cid,
            });
            if (isWin && interruptedCount > 0) stats.winInterrupts += 1;
          } else if (interruptSelf) {
            stopCharVoices(cid, false);
          }

          const char = typeof getCharacterById === "function" ? getCharacterById(cid) : null;
          const pool = char && char.voices && Array.isArray(char.voices[ch]) ? char.voices[ch] : [];
          let clip = explicitClip || null;
          if (clip) {
            const deck = getPoolDeck(cid, ch);
            if (pool.length > 0) {
              const idx = buildPoolIndex(pool);
              let matchedKey = null;
              for (let i = 0; i < pool.length; i++) {
                if (pool[i] === clip || (clip.id && pool[i] && pool[i].id === clip.id)) {
                  matchedKey = idx.keys[i];
                  break;
                }
              }
              deck.lastKey = matchedKey !== null ? matchedKey : getClipKey(clip, 0);
              if (deck.poolSig === idx.sig && deck.queue.length > 1 && deck.queue[deck.queue.length - 1] === deck.lastKey) {
                const swapIdx = Math.floor(sampleUnitRng(rng) * (deck.queue.length - 1));
                const lastIdx = deck.queue.length - 1;
                const tmp = deck.queue[lastIdx];
                deck.queue[lastIdx] = deck.queue[swapIdx];
                deck.queue[swapIdx] = tmp;
              } else if (deck.poolSig === idx.sig && deck.queue.length === 1 && deck.queue[0] === deck.lastKey) {
                deck.queue = [];
              }
            } else {
              deck.lastKey = getClipKey(clip, 0);
            }
          } else if (pool.length > 0) {
            clip = pickNextPoolClip(cid, ch, pool, rng);
          }

          const entry = createVoiceEntry(cid, ch, role);
          stats.totalVoicesFired += 1;
          stats.channelCounts[ch] = (stats.channelCounts[ch] || 0) + 1;
          const rec = {
            seq: stats.totalVoicesFired,
            charId: cid,
            charName: char ? char.shortName : cid,
            channel: ch,
            role,
            label: clip ? (clip.label || clip.transcript || ch) : `占位音·${VOICE_CHANNEL_LABELS[ch]}`,
            isRealClip: !!clip,
            activeAfter: activeVoices,
            skipped: false,
            time: nowMs,
          };
          stats.lastEvent = rec;
          stats.lastEvents.unshift(rec);
          if (stats.lastEvents.length > 24) stats.lastEvents.length = 24;

          if (clip && !clip.dataUrl && clip.url && isFileProtocol() && canUseHtmlAudio()) {
            playHtmlAudioClip(clip, cid, ch, entry);
          } else if (clip && (clip.dataUrl || clip.url)) {
            const key = getDecodeKey(clip);
            if (decodedCache.has(key)) {
              playBufferClip(decodedCache.get(key), clip, cid, ch, entry);
            } else {
              // Safety cap while async decoding resolves
              entry.fallbackTimer = unrefTimer(setTimeout(() => {
                if (!entry.settled && entry.nodes.length === 0) {
                  settleEntry(entry, { interrupted: false, applyCooldown: false });
                }
              }, 8000));
              decodeClip(clip).then((buf) => {
                if (entry.settled || entry.gen !== interruptGen) return;
                if (buf) playBufferClip(buf, clip, cid, ch, entry);
                else playSynthVoiceFallback(cid, ch, entry);
              });
            }
          } else if (clip && clip.spriteBuffer) {
            playBufferClip(clip.spriteBuffer, clip, cid, ch, entry);
          } else {
            playSynthVoiceFallback(cid, ch, entry);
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
          } else if (type === "cannon") {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(72, now + 0.22);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.20, now + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            osc.connect(gain); gain.connect(seBus);
            osc.start(now); osc.stop(now + 0.26);
          } else if (type === "flipper") {
            osc.type = "square";
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.exponentialRampToValueAtTime(1040, now + 0.06);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.09, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
            osc.connect(gain); gain.connect(seBus);
            osc.start(now); osc.stop(now + 0.10);
          } else if (type === "pendulum") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(185, now);
            osc.frequency.exponentialRampToValueAtTime(98, now + 0.18);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.16, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
            osc.connect(gain); gain.connect(seBus);
            osc.start(now); osc.stop(now + 0.22);
          } else if (type === "vortex") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(920, now + 0.20);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
            osc.connect(gain); gain.connect(seBus);
            osc.start(now); osc.stop(now + 0.24);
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

        // Standalone countdown electronic beep ("嘀-嘀-嘀-嘟！") — easy to tune or remove independently.
        function playCountdownBeep(step) {
          const isGo = step === "GO" || step === "go";
          const seKey = isGo ? "countdown_go" : "countdown_tick";
          if (stats.seCounts[seKey] !== undefined) stats.seCounts[seKey] += 1;
          const ac = ensureCtx();
          if (!ac || !seBus || muted) return;
          const now = ac.currentTime;
          if (isGo) {
            const osc1 = ac.createOscillator();
            const gain1 = ac.createGain();
            osc1.type = "sine";
            osc1.frequency.setValueAtTime(880, now);
            gain1.gain.setValueAtTime(0.0008, now);
            gain1.gain.linearRampToValueAtTime(0.14, now + 0.01);
            gain1.gain.exponentialRampToValueAtTime(0.0008, now + 0.31);
            osc1.connect(gain1);
            gain1.connect(seBus);
            osc1.start(now);
            osc1.stop(now + 0.33);

            const osc2 = ac.createOscillator();
            const gain2 = ac.createGain();
            osc2.type = "triangle";
            osc2.frequency.setValueAtTime(1318.5, now);
            gain2.gain.setValueAtTime(0.0008, now);
            gain2.gain.linearRampToValueAtTime(0.07, now + 0.01);
            gain2.gain.exponentialRampToValueAtTime(0.0008, now + 0.31);
            osc2.connect(gain2);
            gain2.connect(seBus);
            osc2.start(now);
            osc2.stop(now + 0.33);
          } else {
            const osc1 = ac.createOscillator();
            const gain1 = ac.createGain();
            osc1.type = "sine";
            osc1.frequency.setValueAtTime(659.25, now);
            gain1.gain.setValueAtTime(0.0008, now);
            gain1.gain.linearRampToValueAtTime(0.13, now + 0.008);
            gain1.gain.exponentialRampToValueAtTime(0.0008, now + 0.148);
            osc1.connect(gain1);
            gain1.connect(seBus);
            osc1.start(now);
            osc1.stop(now + 0.16);

            const osc2 = ac.createOscillator();
            const gain2 = ac.createGain();
            osc2.type = "triangle";
            osc2.frequency.setValueAtTime(1318.5, now);
            gain2.gain.setValueAtTime(0.0008, now);
            gain2.gain.linearRampToValueAtTime(0.035, now + 0.008);
            gain2.gain.exponentialRampToValueAtTime(0.0008, now + 0.148);
            osc2.connect(gain2);
            gain2.connect(seBus);
            osc2.start(now);
            osc2.stop(now + 0.16);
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
          let ids = Array.isArray(charIds) && charIds.length > 0
            ? charIds.slice()
            : (typeof ROSTER !== "undefined" ? ROSTER.slice(0, 5).map((c) => c.id) : ["murasame", "yoshino", "nene", "amane", "meguru"]);
          // Ensure current oshi appears mid-burst so ducking of other chars is clearly observable
          if (currentOshiId && !ids.includes(currentOshiId)) {
            ids[Math.min(2, ids.length - 1)] = currentOshiId;
          } else if (currentOshiId && ids.indexOf(currentOshiId) === 0 && ids.length > 2) {
            const tmp = ids[2];
            ids[2] = ids[0];
            ids[0] = tmp;
          }
          const channels = ["tap", "hazard", "tick", "tap", "hazard"];
          ids.forEach((cid, i) => {
            unrefTimer(setTimeout(() => {
              playVoice(cid, channels[i % channels.length], null, null, {
                isOshi: String(cid) === String(currentOshiId),
              });
            }, i * 55));
          });
        }

        function configureFromSave(save) {
          if (!save) return;
          muted = !!save.audioMuted;
          bgmMuted = !!save.bgmMuted;
          masterVol = Number.isFinite(Number(save.masterVol)) ? Math.max(0, Math.min(1, Number(save.masterVol))) : 0.9;
          bgmVol = Number.isFinite(Number(save.bgmVol)) ? Math.max(0, Math.min(1, Number(save.bgmVol))) : 0.42;
          voiceVol = Number.isFinite(Number(save.voiceVol)) ? Math.max(0, Math.min(1, Number(save.voiceVol))) : 0.92;
          if (save.oshiId) currentOshiId = String(save.oshiId);
          otherVoiceEnabled = save.otherVoiceEnabled === undefined ? true : !!save.otherVoiceEnabled;
          otherVoiceVol = Number.isFinite(Number(save.otherVoiceVol))
            ? Math.max(0, Math.min(1, Number(save.otherVoiceVol)))
            : DEFAULT_OTHER_VOICE_VOL;
          syncGainNodes();
          applyDuckState(true);
          if (muted || bgmMuted) stopBgm();
        }

        function setOshiId(id) {
          if (!id) return;
          currentOshiId = String(id);
          emitUpdate();
        }

        function setOtherVoiceEnabled(enabled) {
          otherVoiceEnabled = !!enabled;
          if (!otherVoiceEnabled) {
            stopOtherVoices();
          } else {
            applyDuckState(true);
          }
          emitUpdate();
        }

        function getTelemetry() {
          return {
            muted,
            bgmMuted,
            masterVol,
            bgmVol,
            voiceVol,
            currentOshiId,
            otherVoiceEnabled,
            otherVoiceVol,
            otherDuckLevel,
            activeVoices,
            activeOshiVoices,
            activeOtherVoices,
            peakOverlap,
            bgmDuckLevel,
            bgmPlaying,
            hasCustomBgm: !!customBgmMeta,
            customBgmLabel: customBgmMeta ? customBgmMeta.label : "内置八音盒占位BGM",
            limiterThresholdDb: stats.limiterThresholdDb,
            charCooldownMs: CHAR_VOICE_COOLDOWN_MS,
            totalVoicesFired: stats.totalVoicesFired,
            ignoredCounts: {
              cooldown: stats.ignoredCooldown,
              otherMuted: stats.ignoredOtherMuted,
            },
            winInterrupts: stats.winInterrupts,
            channelCounts: { ...stats.channelCounts },
            seCounts: { ...stats.seCounts },
            lastEvent: stats.lastEvent,
            lastEvents: stats.lastEvents.slice(0, 10),
          };
        }

        function clearDecodedCache(keyPrefix = null) {
          if (!keyPrefix) {
            decodedCache.clear();
            fileAudioPreloaded.clear();
            return;
          }
          for (const k of Array.from(decodedCache.keys())) {
            if (String(k).startsWith(keyPrefix)) decodedCache.delete(k);
          }
          for (const k of Array.from(fileAudioPreloaded)) {
            if (String(k).startsWith(keyPrefix)) fileAudioPreloaded.delete(k);
          }
        }

        return {
          playVoice,
          playSe,
          playCountdownBeep,
          startBgm,
          stopBgm,
          setCustomBgm,
          fireChaosBurst,
          configureFromSave,
          setOshiId,
          setOtherVoiceEnabled,
          stopAllVoices,
          resetCharCooldowns,
          setMuted: (m) => { muted = !!m; syncGainNodes(); if (muted) stopBgm(); emitUpdate(); },
          setBgmMuted: (m) => { bgmMuted = !!m; syncGainNodes(); if (bgmMuted) stopBgm(); emitUpdate(); },
          setVolumes: ({ master, bgm, voice, otherVoice }) => {
            if (Number.isFinite(master)) masterVol = Math.max(0, Math.min(1, master));
            if (Number.isFinite(bgm)) bgmVol = Math.max(0, Math.min(1, bgm));
            if (Number.isFinite(voice)) voiceVol = Math.max(0, Math.min(1, voice));
            if (Number.isFinite(otherVoice)) otherVoiceVol = Math.max(0, Math.min(1, otherVoice));
            syncGainNodes();
            emitUpdate();
          },
          onTelemetry: (cb) => { listenerCb = cb; },
          getTelemetry,
          clearDecodedCache,
          preloadClip: decodeClip,
          peekNextPoolClip,
          isClipDecoded,
          resetVoiceDecks,
        };
      })();
