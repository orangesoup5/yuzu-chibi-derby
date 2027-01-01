      // ============================================================
      // 06_app_controller.js — State Machine, 18 Tracks, Collect/TouchBox & Dual Ranks
      // ============================================================

      function el(id) {
        return typeof document !== "undefined" ? document.getElementById(id) : null;
      }

      function escHtml(s) {
        return String(s === null || s === undefined ? "" : s)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      const DEMO_LEADERBOARD_PLAYERS = [
        { name: "樱羽团长", charId: "yoshino", collected: 25, total: 29, daily: 4, weekly: 12, monthly: 24 },
        { name: "穗织茶客", charId: "murasame", collected: 19, total: 21, daily: 3, weekly: 9, monthly: 18 },
        { name: "夜宴观察员", charId: "nene", collected: 15, total: 17, daily: 2, weekly: 7, monthly: 14 },
        { name: "甜点应援团", charId: "meguru", collected: 11, total: 12, daily: 2, weekly: 5, monthly: 10 },
        { name: "云端小天使", charId: "noa", collected: 7, total: 8, daily: 1, weekly: 3, monthly: 6 },
      ];

      const appState = {
        save: loadSaveState(),
        phase: "home", // "home" | "countdown" | "racing" | "finished"
        paused: false,
        irisCenter: { xRatio: 0.5, yRatio: 0.41, measured: false },
        transition: {
          active: false,
          phase: "idle", // "idle" | "closing" | "hold" | "opening"
          token: 0,
          elapsedMs: 0,
          closeMs: 460,
          holdMs: 780,
          maxHoldMs: 4500,
          openMs: 520,
          preloadReady: true,
          loadingText: "加载中...",
          midCalled: false,
          onMidpoint: null,
          onPreload: null,
          onBeforeOpen: null,
          onComplete: null,
        },
        countdown: {
          active: false,
          awaitingIris: false,
          stepIndex: -1,
          elapsedSec: 0,
          stepSec: 0.9,
          goBannerSec: 0,
          label: "",
        },
        currentSeed: generateMatchSeed(),
        currentTrack: TRACK_M1_SHOWCASE,
        world: null,
        fxState: createFxState(123456),
        camState: createCameraState(),
        pendingOshiId: null,
        oshiFilterWork: "all",
        collectFilter: "all",
        rankTab: "char", // "char" | "player"
        rankWorkFilter: "all",
        rankPeriod: "total", // "total" | "daily" | "weekly" | "monthly"
        lastTimeMs: 0,
        accumSec: 0,
        rafId: 0,
        progressTick: 0,
        // Pooled DOM state for left vertical race progress rail
        progressNodesById: new Map(),
        pooledWorldSeed: -1,
        // Home screen pseudo-random 4-choice expression swap state
        homeOshiExprKey: "normal",
        homeOshiExprDeck: { charId: null, queue: [], lastKey: "normal" },
        // Live background race updates inside result modal after skipping wait
        resultLive: {
          active: false,
          skippedWait: false,
          tick: 0,
          orderKey: "",
          rowsById: new Map(),
        },
        // First-time onboarding tutorial state (Q15)
        tutorial: {
          active: false,
          isReplay: false,
          onboardingPicker: false,
          stage: "idle", // "idle" | "await_cheer" | "prompt_cheer" | "await_bubble" | "prompt_bubble" | "free_sprint" | "done"
          timeScale: 1,
          targetTimeScale: 1,
          uiTime: 0,
          promptElapsedSec: 0,
          bubbleDelaySec: 0,
          toastTimer: 0,
          nudgePulse: 0,
          cheerDone: false,
          bubblePopped: false,
          lastResultNote: "",
        },
      };

      appState.currentTrack = getTrackById(appState.save.trackId);
      AudioBus.configureFromSave(appState.save);

      function isSpeedToggleUnlocked() {
        if (appState.tutorial && appState.tutorial.active) return false;
        return (Number(appState.save.completedMatches) || 0) >= 2;
      }

      function getEffectiveSpeedMul() {
        if (!isSpeedToggleUnlocked()) return 1;
        return appState.save.speedMul === 2 ? 2 : 1;
      }

      function syncSpeedToggleUI() {
        const btn = el("btnSpeedToggle");
        if (!btn) return;
        const unlocked = isSpeedToggleUnlocked();
        const show = appState.phase === "racing" && unlocked;
        const mul = getEffectiveSpeedMul();
        if (!unlocked) {
          appState.save.speedMul = 1;
        }
        if (!show) {
          btn.hidden = true;
          btn.classList.add("is-hidden");
          btn.classList.toggle("is-2x", unlocked && mul === 2);
          btn.textContent = unlocked && mul === 2 ? "⏩ 2x" : "⏩ 1x";
        } else {
          btn.hidden = false;
          btn.classList.remove("is-hidden");
          btn.classList.toggle("is-2x", mul === 2);
          btn.textContent = mul === 2 ? "⏩ 2x" : "⏩ 1x";
        }
        const rail = el("raceProgressRail");
        if (rail) {
          rail.classList.toggle("has-speed-btn", unlocked);
        }
      }

      function getCharExprDataUrl(char, exprKey = "normal") {
        if (!char) return null;
        const urls = char.exprDataUrls || null;
        return (urls && urls[exprKey]) || (urls && urls.normal) || char.chibiDataUrl || null;
      }

      function resetHomeOshiExpr(charId = null) {
        const targetId = charId || (appState.save && appState.save.oshiId) || null;
        appState.homeOshiExprKey = "normal";
        appState.homeOshiExprDeck = { charId: targetId, queue: [], lastKey: "normal" };
      }

      function pickNextHomeOshiExpr(charId, rng = null) {
        const char = getCharacterById(charId);
        const urls = (char && char.exprDataUrls) || {};
        const keys = EXPR_SLOT_META
          .map((m) => m.exprKey)
          .filter((k) => !!urls[k]);
        if (keys.length === 0) {
          appState.homeOshiExprKey = "normal";
          return "normal";
        }
        if (keys.length === 1) {
          appState.homeOshiExprKey = keys[0];
          return keys[0];
        }
        const deck = appState.homeOshiExprDeck;
        if (!deck || deck.charId !== char.id) {
          appState.homeOshiExprDeck = {
            charId: char.id,
            queue: [],
            lastKey: appState.homeOshiExprKey || "normal",
          };
        }
        const activeDeck = appState.homeOshiExprDeck;
        activeDeck.queue = activeDeck.queue.filter((k) => keys.includes(k));
        if (activeDeck.queue.length === 0) {
          const sample = typeof rng === "function" ? rng : Math.random;
          const nextQueue = keys.slice();
          for (let i = nextQueue.length - 1; i > 0; i--) {
            const r = Math.max(0, Math.min(0.999999999, Number(sample()) || 0));
            const j = Math.floor(r * (i + 1));
            const tmp = nextQueue[i];
            nextQueue[i] = nextQueue[j];
            nextQueue[j] = tmp;
          }
          if (nextQueue.length > 1 && nextQueue[nextQueue.length - 1] === activeDeck.lastKey) {
            const r = Math.max(0, Math.min(0.999999999, Number(sample()) || 0));
            const swapIdx = Math.floor(r * (nextQueue.length - 1));
            const lastIdx = nextQueue.length - 1;
            const tmp = nextQueue[lastIdx];
            nextQueue[lastIdx] = nextQueue[swapIdx];
            nextQueue[swapIdx] = tmp;
          }
          activeDeck.queue = nextQueue;
        }
        const nextKey = activeDeck.queue.pop();
        activeDeck.lastKey = nextKey;
        appState.homeOshiExprKey = nextKey;
        return nextKey;
      }

      function onHomeOshiAvatarClick(rng = null) {
        const oid = appState.save.oshiId;
        playSelectOshiVoice(oid);
        const exprKey = pickNextHomeOshiExpr(oid, rng);
        renderHomeScreen();
        return { charId: oid, exprKey };
      }

      function renderHomeScreen() {
        const oshi = getCharacterById(appState.save.oshiId);
        const wm = getWorkMeta(oshi.workId);
        const collectProg = getCollectionProgress(appState.save);
        const coins = Math.max(0, Math.floor(Number(appState.save.coins) || 0));

        if (appState.homeOshiExprDeck.charId && appState.homeOshiExprDeck.charId !== oshi.id) {
          resetHomeOshiExpr(oshi.id);
        } else if (!appState.homeOshiExprDeck.charId) {
          appState.homeOshiExprDeck.charId = oshi.id;
        }

        const coinsBtn = el("btnHomeCoins");
        if (coinsBtn) {
          coinsBtn.textContent = `🪙 ${coins}`;
        }

        const upgradeBtn = el("btnHomeUpgrade");
        if (upgradeBtn) {
          upgradeBtn.classList.toggle("can-upgrade", canAffordAnyUpgrade(appState.save));
        }

        const collectBtn = el("btnHomeCollect");
        if (collectBtn) {
          collectBtn.textContent = `💝 收集 ${collectProg.currentWins}/${collectProg.targetWins}`;
        }

        const visual = el("homeOshiVisual");
        if (visual) {
          const homeSpriteUrl = getCharExprDataUrl(oshi, appState.homeOshiExprKey);
          if (homeSpriteUrl) {
            visual.innerHTML = `<img src="${escHtml(homeSpriteUrl)}" alt="${escHtml(oshi.name)}" class="home-oshi-img" />`;
          } else {
            visual.innerHTML = `<span class="home-oshi-fallback" style="background:${escHtml(oshi.color)}">${escHtml(oshi.emblem)}</span>`;
          }
        }

        const nameEl = el("homeOshiName");
        if (nameEl) nameEl.textContent = oshi.name;
        const workEl = el("homeOshiWork");
        if (workEl) workEl.textContent = wm.name;
        measureHomeOshiCenter();
      }

      // ============================================================
      // Iris Transition (unified center on #homeOshiVisual) & 3-2-1-GO Countdown
      // ============================================================

      function getAppShellEl() {
        return (typeof document !== "undefined" && typeof document.querySelector === "function")
          ? document.querySelector(".app-shell")
          : null;
      }

      function measureHomeOshiCenter() {
        const homeScreen = el("homeScreen");
        const shell = getAppShellEl();
        const visual = el("homeOshiVisual");
        if (!homeScreen || !shell || !visual) return appState.irisCenter;
        if (homeScreen.classList && homeScreen.classList.contains("is-hidden")) return appState.irisCenter;
        if (typeof shell.getBoundingClientRect !== "function" || typeof visual.getBoundingClientRect !== "function") {
          return appState.irisCenter;
        }
        const sRect = shell.getBoundingClientRect();
        const vRect = visual.getBoundingClientRect();
        if (!sRect || !vRect || sRect.width <= 0 || sRect.height <= 0 || vRect.width <= 0 || vRect.height <= 0) {
          return appState.irisCenter;
        }
        const rawX = ((vRect.left + vRect.width * 0.5) - sRect.left) / sRect.width;
        const rawY = ((vRect.top + vRect.height * 0.5) - sRect.top) / sRect.height;
        appState.irisCenter = {
          xRatio: Math.max(0.1, Math.min(0.9, rawX)),
          yRatio: Math.max(0.1, Math.min(0.9, rawY)),
          measured: true,
        };
        return appState.irisCenter;
      }

      function getIrisGeometry() {
        const shell = getAppShellEl();
        const rect = shell && typeof shell.getBoundingClientRect === "function"
          ? shell.getBoundingClientRect()
          : null;
        const w = (rect && rect.width > 0) ? rect.width : ((shell && shell.clientWidth > 0) ? shell.clientWidth : 440);
        const h = (rect && rect.height > 0) ? rect.height : ((shell && shell.clientHeight > 0) ? shell.clientHeight : 800);
        const cx = w * appState.irisCenter.xRatio;
        const cy = h * appState.irisCenter.yRatio;
        const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + 16;
        return { width: w, height: h, cx, cy, maxR };
      }

      function applyIrisCircle(geom, radius) {
        const svg = el("irisTransitionSvg");
        const circle = el("irisHoleCircle");
        if (svg && typeof svg.setAttribute === "function") {
          svg.setAttribute("viewBox", `0 0 ${geom.width} ${geom.height}`);
        }
        if (circle && typeof circle.setAttribute === "function") {
          const safeR = Math.max(0, Number.isFinite(radius) ? radius : 0);
          circle.setAttribute("cx", `${geom.cx.toFixed(2)}`);
          circle.setAttribute("cy", `${geom.cy.toFixed(2)}`);
          circle.setAttribute("r", `${safeR.toFixed(2)}`);
        }
      }

      const IRIS_DEFAULT_CLOSE_MS = 460;
      const IRIS_DEFAULT_HOLD_MS = 780;
      const IRIS_DEFAULT_MAX_HOLD_MS = 4500;
      const IRIS_DEFAULT_OPEN_MS = 520;

      function setIrisLayerVisible(visible) {
        const layer = el("irisTransitionLayer");
        if (layer) layer.classList.toggle("is-hidden", !visible);
      }

      function setIrisLoadingHintVisible(visible, text) {
        const hint = el("irisLoadingHint");
        const textEl = el("irisLoadingText");
        if (textEl && typeof text === "string") {
          textEl.textContent = text;
        }
        if (hint) hint.classList.toggle("is-hidden", !visible);
      }

      function waitForImageElementReady(img) {
        if (!img || img.complete) return null;
        return new Promise((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            if (typeof img.removeEventListener === "function") {
              img.removeEventListener("load", finish);
              img.removeEventListener("error", finish);
            }
            resolve();
          };
          if (typeof img.addEventListener === "function") {
            img.addEventListener("load", finish, { once: true });
            img.addEventListener("error", finish, { once: true });
          } else {
            const prevLoad = img.onload;
            const prevErr = img.onerror;
            img.onload = (ev) => {
              if (typeof prevLoad === "function") prevLoad(ev);
              finish();
            };
            img.onerror = (ev) => {
              if (typeof prevErr === "function") prevErr(ev);
              finish();
            };
          }
        });
      }

      function canPreloadAudio() {
        if (typeof window === "undefined") return false;
        if (appState.save && appState.save.audioMuted) return false;
        return !!(window.AudioContext || window.webkitAudioContext);
      }

      function preloadMatchResources() {
        const tasks = [];
        const racers = appState.world && Array.isArray(appState.world.racers) ? appState.world.racers : [];
        for (let i = 0; i < racers.length; i++) {
          const ch = racers[i] && racers[i].char;
          if (!ch) continue;
          const t1 = waitForImageElementReady(ch.chibiSprite);
          if (t1) tasks.push(t1);
          const t2 = waitForImageElementReady(ch.slimeDiffSprite);
          if (t2) tasks.push(t2);
          if (ch.exprSprites && typeof ch.exprSprites === "object") {
            for (const m of EXPR_SLOT_META) {
              const tExpr = waitForImageElementReady(ch.exprSprites[m.exprKey]);
              if (tExpr) tasks.push(tExpr);
            }
          }
        }

        if (canPreloadAudio()) {
          const AUDIO_LIMIT = 12;
          let audioCount = 0;
          const queuedKeys = new Set();
          const enqueueClip = (clip) => {
            if (!clip || audioCount >= AUDIO_LIMIT) return;
            if (!clip.dataUrl && !clip.url) return;
            if (typeof AudioBus.isClipDecoded === "function" && AudioBus.isClipDecoded(clip)) return;
            const k = clip.id || clip.url || clip.label || (clip.dataUrl ? clip.dataUrl.slice(0, 64) : "");
            if (k && queuedKeys.has(k)) return;
            if (k) queuedKeys.add(k);
            audioCount += 1;
            const p = AudioBus.preloadClip(clip);
            if (p && typeof p.then === "function") tasks.push(p);
          };

          const oid = appState.save && appState.save.oshiId;
          const oshi = oid ? getCharacterById(oid) : null;
          if (oshi) {
            const startPool = oshi.voices && Array.isArray(oshi.voices.start) ? oshi.voices.start : [];
            for (let i = 0; i < Math.min(2, startPool.length); i++) {
              enqueueClip(startPool[i]);
            }
            for (const ch of ["tap", "hazard", "tick", "win"]) {
              enqueueClip(AudioBus.peekNextPoolClip(oid, ch));
            }
          }

          if (appState.save.otherVoiceEnabled !== false) {
            for (let i = 0; i < racers.length && audioCount < AUDIO_LIMIT; i++) {
              const cid = racers[i] && racers[i].charId;
              if (!cid || String(cid) === String(oid)) continue;
              enqueueClip(AudioBus.peekNextPoolClip(cid, "tick"));
              enqueueClip(AudioBus.peekNextPoolClip(cid, "hazard"));
            }
          }
        }

        return tasks.length > 0 ? Promise.allSettled(tasks) : null;
      }

      function preloadHomeResources() {
        const tasks = [];
        const visual = el("homeOshiVisual");
        if (visual && typeof visual.querySelector === "function") {
          const img = visual.querySelector("img");
          const tImg = waitForImageElementReady(img);
          if (tImg) tasks.push(tImg);
        }
        const oid = appState.save && appState.save.oshiId;
        const oshi = oid ? getCharacterById(oid) : null;
        if (oshi && oshi.exprDataUrls && typeof Image !== "undefined") {
          for (const m of EXPR_SLOT_META) {
            const url = oshi.exprDataUrls[m.exprKey];
            if (!url) continue;
            const img = new Image();
            img.src = url;
            const tExpr = waitForImageElementReady(img);
            if (tExpr) tasks.push(tExpr);
          }
        }
        if (canPreloadAudio()) {
          if (oshi) {
            const hasTouch = !!(oshi.voices && Array.isArray(oshi.voices.touch) && oshi.voices.touch.length > 0);
            const clip = AudioBus.peekNextPoolClip(oid, hasTouch ? "touch" : "tap");
            if (clip && (clip.dataUrl || clip.url) && !AudioBus.isClipDecoded(clip)) {
              const p = AudioBus.preloadClip(clip);
              if (p && typeof p.then === "function") tasks.push(p);
            }
          }
        }
        return tasks.length > 0 ? Promise.allSettled(tasks) : null;
      }

      function finishIrisTransition() {
        const cb = appState.transition.onComplete;
        appState.transition.active = false;
        appState.transition.phase = "idle";
        appState.transition.elapsedMs = 0;
        appState.transition.preloadReady = true;
        appState.transition.midCalled = false;
        appState.transition.onMidpoint = null;
        appState.transition.onPreload = null;
        appState.transition.onBeforeOpen = null;
        appState.transition.onComplete = null;
        setIrisLoadingHintVisible(false);
        setIrisLayerVisible(false);
        if (typeof cb === "function") cb();
      }

      function stepIrisTransition(dtSec) {
        const tr = appState.transition;
        if (!tr.active) return false;
        const dtMs = Math.max(0, Number.isFinite(dtSec) ? dtSec * 1000 : 0);
        tr.elapsedMs += dtMs;
        const geom = getIrisGeometry();

        if (tr.phase === "closing") {
          const p = Math.min(1, tr.elapsedMs / Math.max(1, tr.closeMs));
          const easeIn = p * p * p;
          applyIrisCircle(geom, geom.maxR * (1 - easeIn));
          if (p >= 1) {
            applyIrisCircle(geom, 0);
            tr.phase = "hold";
            tr.elapsedMs = 0;
            if (!tr.midCalled) {
              tr.midCalled = true;
              const midCb = tr.onMidpoint;
              tr.onMidpoint = null;
              if (typeof midCb === "function") midCb();
            }
            setIrisLoadingHintVisible(true, tr.loadingText);
            const preloadFn = tr.onPreload;
            tr.onPreload = null;
            if (typeof preloadFn === "function") {
              const myToken = tr.token;
              let res = null;
              try {
                res = preloadFn();
              } catch (_) {
                res = null;
              }
              if (res && typeof res.then === "function") {
                tr.preloadReady = false;
                const markReady = () => {
                  if (appState.transition.active && appState.transition.token === myToken) {
                    appState.transition.preloadReady = true;
                  }
                };
                res.then(markReady, markReady);
              } else {
                tr.preloadReady = true;
              }
            } else {
              tr.preloadReady = true;
            }
          }
          return true;
        }

        if (tr.phase === "hold") {
          applyIrisCircle(geom, 0);
          const minHoldDone = tr.elapsedMs >= tr.holdMs;
          const canRelease = tr.preloadReady || tr.elapsedMs >= tr.maxHoldMs;
          if (minHoldDone && canRelease) {
            setIrisLoadingHintVisible(false);
            const beforeOpenCb = tr.onBeforeOpen;
            tr.onBeforeOpen = null;
            if (typeof beforeOpenCb === "function") beforeOpenCb();
            tr.phase = "opening";
            tr.elapsedMs = 0;
          }
          return true;
        }

        if (tr.phase === "opening") {
          const p = Math.min(1, tr.elapsedMs / Math.max(1, tr.openMs));
          const inv = 1 - p;
          const easeOut = 1 - inv * inv * inv;
          applyIrisCircle(geom, geom.maxR * easeOut);
          if (p >= 1) {
            applyIrisCircle(geom, geom.maxR);
            finishIrisTransition();
          }
          return true;
        }

        finishIrisTransition();
        return false;
      }

      function runIrisTransition(onMidpoint, onComplete, opts = null) {
        if (appState.transition.active) return false;
        if (appState.phase === "home") {
          measureHomeOshiCenter();
        }
        const instant = !!(opts && opts.instant) || typeof requestAnimationFrame !== "function";
        if (instant) {
          setIrisLoadingHintVisible(false);
          setIrisLayerVisible(false);
          if (typeof onMidpoint === "function") onMidpoint();
          if (opts && typeof opts.onBeforeOpen === "function") opts.onBeforeOpen();
          if (typeof onComplete === "function") onComplete();
          return true;
        }
        const tr = appState.transition;
        tr.token += 1;
        tr.active = true;
        tr.phase = "closing";
        tr.elapsedMs = 0;
        tr.closeMs = (opts && Number.isFinite(opts.closeMs)) ? Math.max(1, opts.closeMs) : IRIS_DEFAULT_CLOSE_MS;
        tr.holdMs = (opts && Number.isFinite(opts.holdMs)) ? Math.max(0, opts.holdMs) : IRIS_DEFAULT_HOLD_MS;
        tr.maxHoldMs = (opts && Number.isFinite(opts.maxHoldMs)) ? Math.max(tr.holdMs, opts.maxHoldMs) : Math.max(tr.holdMs, IRIS_DEFAULT_MAX_HOLD_MS);
        tr.openMs = (opts && Number.isFinite(opts.openMs)) ? Math.max(1, opts.openMs) : IRIS_DEFAULT_OPEN_MS;
        tr.preloadReady = true;
        tr.loadingText = (opts && typeof opts.loadingText === "string") ? opts.loadingText : "加载中...";
        tr.midCalled = false;
        tr.onMidpoint = typeof onMidpoint === "function" ? onMidpoint : null;
        tr.onPreload = (opts && typeof opts.preload === "function") ? opts.preload : null;
        tr.onBeforeOpen = (opts && typeof opts.onBeforeOpen === "function") ? opts.onBeforeOpen : null;
        tr.onComplete = typeof onComplete === "function" ? onComplete : null;
        const geom = getIrisGeometry();
        applyIrisCircle(geom, geom.maxR);
        setIrisLoadingHintVisible(false);
        setIrisLayerVisible(true);
        return true;
      }

      function renderCountdownOverlay(label, isGo = false) {
        const overlay = el("raceCountdownOverlay");
        const textEl = el("raceCountdownText");
        const ringEl = el("raceCountdownRing");
        appState.countdown.label = label || "";
        if (!overlay || !textEl) return;
        if (!label) {
          overlay.classList.add("is-hidden");
          textEl.classList.remove("is-animating", "is-go");
          if (ringEl) ringEl.classList.remove("is-animating", "is-go");
          return;
        }
        overlay.classList.remove("is-hidden");
        textEl.textContent = label;
        textEl.classList.toggle("is-go", !!isGo);
        textEl.classList.remove("is-animating");
        if (ringEl) {
          ringEl.classList.toggle("is-go", !!isGo);
          ringEl.classList.remove("is-animating");
        }
        // Force reflow so keyframe animation replays cleanly each step
        if (typeof textEl.offsetWidth === "number") void textEl.offsetWidth;
        textEl.classList.add("is-animating");
        if (ringEl) ringEl.classList.add("is-animating");
      }

      function cancelRaceCountdown() {
        appState.countdown.active = false;
        appState.countdown.awaitingIris = false;
        appState.countdown.stepIndex = -1;
        appState.countdown.elapsedSec = 0;
        appState.countdown.goBannerSec = 0;
        renderCountdownOverlay("", false);
      }

      function releaseRaceFromCountdown() {
        if (appState.phase !== "countdown") return;
        const oid = appState.save.oshiId;
        AudioBus.setOshiId(oid);
        AudioBus.resetCharCooldowns();
        appState.save.oshiMatchCounts[oid] = (appState.save.oshiMatchCounts[oid] || 0) + 1;
        persistSaveState(appState.save);
        appState.phase = "racing";
        appState.countdown.active = false;
        appState.countdown.awaitingIris = false;
        appState.paused = false;
        appState.accumSec = 0;
        appState.lastTimeMs = 0;
        appState.progressTick = 0;
        if (!appState.save.audioMuted && !appState.save.bgmMuted) {
          AudioBus.startBgm();
        }
        syncHudUI();
        resizeCanvasToStage();
      }

      function triggerCountdownStep(stepIdx) {
        appState.countdown.stepIndex = stepIdx;
        if (stepIdx >= 0 && stepIdx <= 2) {
          const num = 3 - stepIdx;
          renderCountdownOverlay(`${num}`, false);
          AudioBus.playCountdownBeep(num);
          if (stepIdx === 0) {
            const oid = appState.save.oshiId;
            const oshi = getCharacterById(oid);
            const hasStartVoice = !!(oshi && oshi.voices && Array.isArray(oshi.voices.start) && oshi.voices.start.length > 0);
            if (hasStartVoice) {
              AudioBus.playVoice(oid, "start", null, null, {
                role: "oshi",
                ignoreFilter: true,
                ignoreCooldown: true,
                interruptSelf: true,
              });
            }
          }
          return;
        }
        if (stepIdx === 3) {
          renderCountdownOverlay("GO!", true);
          AudioBus.playCountdownBeep("GO");
          appState.countdown.goBannerSec = 0.55;
          releaseRaceFromCountdown();
        }
      }

      function beginRaceCountdown() {
        if (appState.phase !== "countdown") return false;
        appState.countdown.awaitingIris = false;
        appState.countdown.active = true;
        appState.countdown.stepIndex = -1;
        appState.countdown.elapsedSec = 0;
        appState.countdown.goBannerSec = 0;
        triggerCountdownStep(0);
        return true;
      }

      function advanceRaceCountdown(rawDt) {
        const dt = Math.max(0, Number.isFinite(rawDt) ? rawDt : 0);
        if (appState.phase === "countdown" && appState.countdown.active && !appState.countdown.awaitingIris && !appState.paused) {
          appState.countdown.elapsedSec += dt;
          const stepSec = Math.max(0.2, Number(appState.countdown.stepSec) || 0.9);
          const targetIdx = Math.min(3, Math.floor(appState.countdown.elapsedSec / stepSec));
          while (appState.countdown.stepIndex < targetIdx && appState.phase === "countdown") {
            triggerCountdownStep(appState.countdown.stepIndex + 1);
          }
          return;
        }
        if (appState.phase === "racing" && appState.countdown.goBannerSec > 0) {
          appState.countdown.goBannerSec = Math.max(0, appState.countdown.goBannerSec - dt);
          if (appState.countdown.goBannerSec <= 0) {
            renderCountdownOverlay("", false);
          }
        }
      }

      function setTutorialBanner(visible, title = "", sub = "", variant = "") {
        const banner = el("tutorialPromptBanner");
        const titleEl = el("tutorialPromptTitle");
        const subEl = el("tutorialPromptSub");
        if (!banner) return;
        if (!visible) {
          banner.classList.add("is-hidden");
          banner.classList.remove("is-bubble", "is-celebrate", "is-nudge");
          banner.setAttribute("aria-hidden", "true");
          return;
        }
        if (titleEl) titleEl.textContent = title;
        if (subEl) subEl.textContent = sub;
        banner.classList.remove("is-hidden", "is-bubble", "is-celebrate");
        if (variant === "bubble") banner.classList.add("is-bubble");
        else if (variant === "celebrate") banner.classList.add("is-celebrate");
        banner.setAttribute("aria-hidden", "false");
      }

      function triggerTutorialBannerNudge() {
        appState.tutorial.nudgePulse = 1.0;
        const banner = el("tutorialPromptBanner");
        if (!banner || banner.classList.contains("is-hidden")) return;
        banner.classList.remove("is-nudge");
        if (typeof banner.offsetWidth === "number") void banner.offsetWidth;
        banner.classList.add("is-nudge");
      }

      function resetTutorialState() {
        const tut = appState.tutorial;
        tut.active = false;
        tut.isReplay = false;
        tut.onboardingPicker = false;
        tut.stage = "idle";
        tut.timeScale = 1;
        tut.targetTimeScale = 1;
        tut.uiTime = 0;
        tut.promptElapsedSec = 0;
        tut.bubbleDelaySec = 0;
        tut.toastTimer = 0;
        tut.nudgePulse = 0;
        tut.cheerDone = false;
        tut.bubblePopped = false;
        setTutorialBanner(false);
      }

      function getTutorialSpotlightOverlay() {
        const tut = appState.tutorial;
        if (!tut || !tut.active || !appState.world || appState.phase !== "racing") return null;
        if (tut.stage === "prompt_cheer") {
          const oshi = appState.world.racers.find((r) => r.isOshi && !r.finished);
          if (!oshi) return null;
          return {
            active: true,
            mode: "prompt_cheer",
            targetX: oshi.x,
            targetY: oshi.y,
            radius: 68,
            uiTime: tut.uiTime,
            nudgePulse: tut.nudgePulse,
          };
        }
        if (tut.stage === "prompt_bubble") {
          const bubble = appState.world.hazards.find((h) => h.type === "soap_bubble" && h.tutorialOshiOnly && h.state === "carrying");
          if (!bubble) return null;
          return {
            active: true,
            mode: "prompt_bubble",
            targetX: bubble.curX,
            targetY: bubble.curY,
            radius: (Number(bubble.radius) || 56) + 26,
            uiTime: tut.uiTime,
            nudgePulse: tut.nudgePulse,
          };
        }
        return null;
      }

      function stepTutorialFlow(rawDt) {
        const tut = appState.tutorial;
        if (!tut || !tut.active || !appState.world) return;
        const dt = Math.max(0, Number.isFinite(rawDt) ? rawDt : 0);
        tut.uiTime += dt;
        if (tut.nudgePulse > 0) {
          tut.nudgePulse = Math.max(0, tut.nudgePulse - dt * 2.2);
        }

        if (tut.toastTimer > 0) {
          tut.toastTimer = Math.max(0, tut.toastTimer - dt);
          if (tut.toastTimer <= 0 && (tut.stage === "await_bubble" || tut.stage === "free_sprint")) {
            setTutorialBanner(false);
          }
        }

        const oshi = appState.world.racers.find((r) => r.isOshi);
        if (!oshi) return;

        if (tut.stage === "await_cheer") {
          if (appState.world.simTime >= 1.25 && oshi.y >= 460 && !oshi.finished && !isRacerCaptured(oshi)) {
            oshi.cheerCooldown = 0;
            tut.stage = "prompt_cheer";
            tut.promptElapsedSec = 0;
            tut.targetTimeScale = 0.10;
            tut.timeScale = 0.10;
            setTutorialBanner(true, "💖 点击你的主推，发动应援冲刺！", "极慢动作引导 · 点击高亮圈内角色", "cheer");
          }
        } else if (tut.stage === "prompt_cheer") {
          tut.promptElapsedSec += dt;
          if (tut.promptElapsedSec > 3.0 && oshi.y >= 1150) {
            tut.targetTimeScale = 0.02;
          }
        } else if (tut.stage === "await_bubble") {
          if (oshi.carriedByBubbleId === "tut_bubble_main") {
            tut.bubbleDelaySec += dt;
            if (tut.bubbleDelaySec >= 0.22) {
              tut.stage = "prompt_bubble";
              tut.promptElapsedSec = 0;
              tut.targetTimeScale = 0.08;
              tut.timeScale = 0.08;
              setTutorialBanner(true, "🫧 被肥皂泡卷走了！快点击戳破脱困！", "极慢动作引导 · 点击泡泡即可戳破", "bubble");
            }
          }
        }

        // Smoothly lerp timeScale back when exiting slow motion
        if (tut.targetTimeScale > tut.timeScale) {
          tut.timeScale = Math.min(tut.targetTimeScale, tut.timeScale + dt * 5.0);
        } else if (tut.targetTimeScale < tut.timeScale) {
          tut.timeScale = Math.max(tut.targetTimeScale, tut.timeScale - dt * 5.0);
        }
      }

      function renderCurrentCanvasFrame(dt = 0) {
        const canvas = el("derbyCanvas");
        if (canvas && appState.world && appState.phase !== "home") {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            renderDerbyFrame(
              ctx,
              canvas.width,
              canvas.height,
              appState.world,
              appState.fxState,
              appState.camState,
              appState.save.camMode,
              dt,
              getTutorialSpotlightOverlay()
            );
          }
        }
      }

      function syncAudioSettingsUI(t) {
        const snap = t || AudioBus.getTelemetry();
        const chkMuted = el("chkAudioMuted");
        const slM = el("slMasterVol");
        const valM = el("valMasterVol");
        const slB = el("slBgmVol");
        const valB = el("valBgmVol");
        const slV = el("slVoiceVol");
        const valV = el("valVoiceVol");
        const chkO = el("chkOtherVoiceEnabled");
        const slO = el("slOtherVoiceVol");
        const valO = el("valOtherVoiceVol");

        const mPct = Math.round((snap.masterVol !== undefined ? snap.masterVol : 0.9) * 100);
        const bPct = Math.round((snap.bgmVol !== undefined ? snap.bgmVol : 0.42) * 100);
        const vPct = Math.round((snap.voiceVol !== undefined ? snap.voiceVol : 0.92) * 100);
        const oPct = Math.round((snap.otherVoiceVol !== undefined ? snap.otherVoiceVol : 0.38) * 100);

        if (chkMuted) chkMuted.checked = !!snap.muted;
        if (slM) slM.value = mPct;
        if (valM) valM.textContent = `${mPct}%`;
        if (slB) slB.value = bPct;
        if (valB) valB.textContent = `${bPct}%`;
        if (slV) slV.value = vPct;
        if (valV) valV.textContent = `${vPct}%`;
        if (chkO) chkO.checked = !!snap.otherVoiceEnabled;
        if (slO) {
          slO.value = oPct;
          slO.disabled = !snap.otherVoiceEnabled;
          const row = slO.closest(".slider-row");
          if (row) row.classList.toggle("is-disabled", !snap.otherVoiceEnabled);
        }
        if (valO) valO.textContent = `${oPct}%`;
      }

      const FINISH_SKIP_GRACE_SEC = 0.35;

      function resetResultLiveState() {
        appState.resultLive.active = false;
        appState.resultLive.skippedWait = false;
        appState.resultLive.tick = 0;
        appState.resultLive.orderKey = "";
        appState.resultLive.rowsById.clear();
      }

      function canSkipFinishWait(world = appState.world, opts = null) {
        if (!world || world.allFinished || !Array.isArray(world.racers)) return false;
        const ignorePhase = !!(opts && opts.ignorePhase);
        if (!ignorePhase && (appState.phase !== "racing" || appState.paused || appState.transition.active)) {
          return false;
        }
        const oshi = world.racers.find((r) => r.isOshi);
        if (!oshi || !oshi.finished) return false;
        const ignoreGrace = !!(opts && opts.ignoreGrace);
        if (!ignoreGrace) {
          const elapsedSinceFinish = (Number(world.simTime) || 0) - (Number(oshi.finishTime) || 0);
          if (elapsedSinceFinish < FINISH_SKIP_GRACE_SEC) return false;
        }
        return true;
      }

      function syncFinishSkipHintUI() {
        const hint = el("finishSkipHint");
        if (!hint) return;
        const show = canSkipFinishWait(appState.world);
        const wasHidden = hint.classList.contains("is-hidden");
        if (wasHidden === show) {
          hint.classList.toggle("is-hidden", !show);
          hint.setAttribute("aria-hidden", show ? "false" : "true");
        }
      }

      function syncHudUI() {
        const isHome = appState.phase === "home";
        const isRacing = appState.phase === "racing";

        const homeScreen = el("homeScreen");
        const stageWrap = el("stageWrap");
        const pauseBtn = el("btnRacePause");
        const progressRail = el("raceProgressRail");

        if (homeScreen) homeScreen.classList.toggle("is-hidden", !isHome);
        if (stageWrap) stageWrap.classList.toggle("is-hidden", isHome);
        if (pauseBtn) pauseBtn.classList.toggle("is-hidden", !isRacing);
        if (progressRail) progressRail.classList.toggle("is-hidden", isHome);

        renderHomeScreen();
        syncSpeedToggleUI();
        syncAudioSettingsUI();
        syncFinishSkipHintUI();
        if (!isHome) {
          renderProgressRail(true);
        }
      }

      function applyProgressNodeVisual(node, r) {
        const ch = (r && r.char) || {};
        const spriteUrl = ch.chibiDataUrl || "";
        node.innerHTML = "";
        if (spriteUrl) {
          node.classList.add("has-sprite");
          const img = document.createElement("img");
          img.className = "progress-node-img";
          img.src = spriteUrl;
          img.alt = ch.shortName || ch.name || "";
          node.appendChild(img);
        } else {
          node.classList.remove("has-sprite");
          const fb = document.createElement("span");
          fb.className = "progress-node-fallback";
          fb.style.background = ch.color || "#ec4899";
          const label = ch.emblem || (ch.shortName ? String(ch.shortName).slice(0, 1) : "?");
          fb.textContent = label;
          node.appendChild(fb);
        }
        return spriteUrl;
      }

      function rebuildProgressRail() {
        const nodesHost = el("raceProgressNodes");
        const arrow = el("progressOshiArrow");
        if (!nodesHost || !appState.world) return;
        nodesHost.innerHTML = "";
        appState.progressNodesById.clear();
        appState.pooledWorldSeed = appState.currentSeed;

        const racers = appState.world.racers || [];
        let hasOshi = false;
        racers.forEach((r) => {
          const node = document.createElement("div");
          node.className = r.isOshi ? "progress-node is-oshi" : "progress-node";
          node.style.top = "0.00%";
          if (r.isOshi) hasOshi = true;
          const spriteUrl = applyProgressNodeVisual(node, r);
          nodesHost.appendChild(node);
          appState.progressNodesById.set(r.id, { node, spriteUrl });
        });
        if (arrow) {
          arrow.classList.toggle("is-hidden", !hasOshi);
          arrow.style.top = "0.00%";
        }
      }

      function renderProgressRail(force = false) {
        const nodesHost = el("raceProgressNodes");
        const arrow = el("progressOshiArrow");
        if (!nodesHost || !appState.world) return;
        if (force || appState.pooledWorldSeed !== appState.currentSeed || appState.progressNodesById.size !== appState.world.racers.length) {
          rebuildProgressRail();
        }
        const sorted = getSortedStandings(appState.world);
        const startY = appState.world.track.spawnY || 112;
        const finishY = appState.world.track.finishY || 7800;
        const spanY = Math.max(100, finishY - startY);
        let oshiTopPct = null;

        sorted.forEach((r, i) => {
          const rank = i + 1;
          const entry = appState.progressNodesById.get(r.id);
          if (!entry) return;
          const curSpriteUrl = (r.char && r.char.chibiDataUrl) || "";
          if (curSpriteUrl !== entry.spriteUrl) {
            entry.spriteUrl = applyProgressNodeVisual(entry.node, r);
          }
          const frac = r.finished ? 1 : Math.max(0, Math.min(1, (r.y - startY) / spanY));
          const topPct = `${(frac * 100).toFixed(2)}%`;
          entry.node.style.top = topPct;
          entry.node.classList.toggle("is-oshi", !!r.isOshi);
          entry.node.style.zIndex = r.isOshi ? "20" : `${1 + Math.max(0, sorted.length - rank)}`;
          if (r.isOshi) {
            oshiTopPct = topPct;
          }
        });

        if (arrow) {
          if (oshiTopPct !== null) {
            arrow.classList.remove("is-hidden");
            arrow.style.top = oshiTopPct;
          } else {
            arrow.classList.add("is-hidden");
          }
        }
      }

      function syncActiveMatchSprites() {
        const ids = new Set();
        if (appState.save && appState.save.oshiId) ids.add(appState.save.oshiId);
        if (appState.world && Array.isArray(appState.world.racers)) {
          for (const r of appState.world.racers) ids.add(r.charId);
        }
        AssetStore.hydrateMatchSprites(Array.from(ids));
      }

      function prepareMatch(newSeed, trackOverride, worldOpts = null) {
        if (trackOverride) {
          appState.currentTrack = trackOverride;
          if (!trackOverride.isTutorial) {
            appState.save.trackId = trackOverride.id;
            persistSaveState(appState.save);
          }
        }
        if (newSeed !== undefined) appState.currentSeed = newSeed;
        AudioBus.setOshiId(appState.save.oshiId);
        const lineup = buildMatchLineup(ROSTER, appState.save.oshiId, appState.currentSeed);
        appState.world = createMatchWorld(appState.currentTrack, lineup, appState.currentSeed, worldOpts);
        appState.fxState = createFxState(appState.currentSeed);
        appState.camState = createCameraState();
        appState.phase = "home";
        appState.paused = false;
        appState.accumSec = 0;
        resetResultLiveState();
        syncActiveMatchSprites();
        syncHudUI();
      }

      function startTutorialRace(opts = null) {
        if (appState.transition.active) return false;
        const skipCountdown = !!(opts && opts.skipCountdown);
        const isReplay = !!(opts && opts.isReplay);
        return runIrisTransition(() => {
          AudioBus.stopBgm();
          AudioBus.stopAllVoices({ reason: "tutorial_transition" });
          cancelRaceCountdown();
          resetResultLiveState();
          resetTutorialState();
          closeAllOverlays();
          appState.paused = false;
          appState.tutorial.active = true;
          appState.tutorial.isReplay = isReplay;
          appState.tutorial.onboardingPicker = false;
          appState.tutorial.stage = "await_cheer";
          appState.tutorial.timeScale = 1;
          appState.tutorial.targetTimeScale = 1;
          prepareMatch(TUTORIAL_SEED, TRACK_TUTORIAL, { tutorialMode: true });
          if (skipCountdown) {
            startRace();
            renderCurrentCanvasFrame(0);
          } else {
            appState.phase = "countdown";
            appState.countdown.active = true;
            appState.countdown.awaitingIris = true;
            appState.countdown.stepIndex = -1;
            appState.countdown.elapsedSec = 0;
            appState.countdown.goBannerSec = 0;
            renderCountdownOverlay("", false);
            syncHudUI();
            resizeCanvasToStage();
            renderCurrentCanvasFrame(0);
          }
        }, () => {
          if (!skipCountdown) beginRaceCountdown();
        }, Object.assign({
          preload: preloadMatchResources,
          onBeforeOpen: () => renderCurrentCanvasFrame(0),
          loadingText: "正在准备新手赛场...",
        }, opts || {}));
      }

      function startRandomRace(opts = null) {
        if (appState.transition.active) return false;
        const skipCountdown = !!(opts && opts.skipCountdown);
        return runIrisTransition(() => {
          AudioBus.stopBgm();
          AudioBus.stopAllVoices({ reason: "race_transition" });
          cancelRaceCountdown();
          resetResultLiveState();
          resetTutorialState();
          closeAllOverlays();
          appState.paused = false;
          const nextTrack = pickRandomTrack(appState.currentTrack && appState.currentTrack.id);
          prepareMatch(generateMatchSeed(), nextTrack);
          if (skipCountdown) {
            startRace();
            renderCurrentCanvasFrame(0);
          } else {
            appState.phase = "countdown";
            appState.countdown.active = true;
            appState.countdown.awaitingIris = true;
            appState.countdown.stepIndex = -1;
            appState.countdown.elapsedSec = 0;
            appState.countdown.goBannerSec = 0;
            renderCountdownOverlay("", false);
            syncHudUI();
            resizeCanvasToStage();
            renderCurrentCanvasFrame(0);
          }
        }, () => {
          if (!skipCountdown) beginRaceCountdown();
        }, Object.assign({
          preload: preloadMatchResources,
          onBeforeOpen: () => renderCurrentCanvasFrame(0),
          loadingText: "正在准备赛场...",
        }, opts || {}));
      }

      function startRace() {
        if (appState.phase === "racing") return;
        cancelRaceCountdown();
        if (!appState.world || appState.phase === "finished") {
          prepareMatch(generateMatchSeed(), pickRandomTrack(appState.currentTrack && appState.currentTrack.id));
        }
        const oid = appState.save.oshiId;
        AudioBus.setOshiId(oid);
        AudioBus.resetCharCooldowns();
        appState.save.oshiMatchCounts[oid] = (appState.save.oshiMatchCounts[oid] || 0) + 1;
        persistSaveState(appState.save);
        appState.paused = false;
        appState.phase = "racing";
        appState.accumSec = 0;
        appState.lastTimeMs = 0;
        appState.progressTick = 0;
        if (!appState.save.audioMuted && !appState.save.bgmMuted) {
          AudioBus.startBgm();
        }
        syncHudUI();
        resizeCanvasToStage();
      }

      function pauseRace() {
        if (appState.transition.active || appState.phase !== "racing" || appState.paused) return;
        appState.paused = true;
        AudioBus.stopBgm();
        AudioBus.stopAllVoices({ reason: "pause" });
        syncFinishSkipHintUI();
        const modal = el("pauseModal");
        if (modal) modal.classList.remove("is-hidden");
      }

      function resumeRace() {
        closeModal("settingsModal");
        closeModal("pauseModal");
        if (appState.phase !== "racing") return;
        appState.paused = false;
        appState.lastTimeMs = 0;
        syncFinishSkipHintUI();
        if (!appState.save.audioMuted && !appState.save.bgmMuted) {
          AudioBus.startBgm();
        }
      }

      function restartRace(opts = null) {
        if (appState.transition.active) return false;
        AudioBus.stopBgm();
        AudioBus.stopAllVoices({ reason: "restart" });
        cancelRaceCountdown();
        if (appState.tutorial && appState.tutorial.active) {
          return startTutorialRace(Object.assign({ isReplay: appState.tutorial.isReplay }, opts || {}));
        }
        return startRandomRace(opts);
      }

      function returnToHome(opts = null) {
        if (appState.transition.active) return false;
        return runIrisTransition(() => {
          if (appState.tutorial && appState.tutorial.active && !appState.tutorial.isReplay) {
            appState.save.tutorialCompleted = true;
            persistSaveState(appState.save);
          }
          cancelRaceCountdown();
          resetTutorialState();
          resetHomeOshiExpr(appState.save && appState.save.oshiId);
          appState.paused = false;
          appState.phase = "home";
          AudioBus.stopBgm();
          AudioBus.stopAllVoices({ reason: "home" });
          resetResultLiveState();
          closeAllOverlays();
          syncHudUI();
          if (opts && typeof opts.onMidpoint === "function") opts.onMidpoint();
        }, () => {
          measureHomeOshiCenter();
          if (opts && typeof opts.onComplete === "function") opts.onComplete();
        }, Object.assign({
          preload: preloadHomeResources,
          loadingText: "正在返回主页...",
        }, opts || {}));
      }

      function openSettingsModal() {
        syncAudioSettingsUI();
        const modal = el("settingsModal");
        if (modal) modal.classList.remove("is-hidden");
      }

      function closeSettingsModal() {
        closeModal("settingsModal");
      }

      function finalizeMatchResult(opts = null) {
        if (appState.phase === "finished" || !appState.world) return false;
        const skippedWait = !!(opts && opts.skippedWait);
        const wasTutorial = !!(appState.tutorial && appState.tutorial.active);
        const wasReplay = wasTutorial && !!appState.tutorial.isReplay;
        appState.phase = "finished";

        if (wasTutorial) {
          appState.save.tutorialCompleted = true;
          appState.tutorial.lastResultNote = wasReplay
            ? "🎓 教程重温完成（演示模式不计入战绩）"
            : "🎓 新手首战告捷！你已掌握应援与脱困技巧！";
        } else {
          appState.tutorial.lastResultNote = "";
        }

        const sorted = getSortedStandings(appState.world);
        const champ = sorted[0];
        const oshiIdx = sorted.findIndex((r) => r.isOshi);
        const oshiRank = oshiIdx >= 0 ? oshiIdx + 1 : sorted.length;
        let coinInfo = null;

        if (!wasReplay) {
          appState.save.completedMatches = (Number(appState.save.completedMatches) || 0) + 1;
          const coinReward = getRankCoinReward(oshiRank);
          appState.save.coins = Math.max(0, Math.floor(Number(appState.save.coins) || 0)) + coinReward;
          appState.save.totalCoinsEarned = Math.max(0, Math.floor(Number(appState.save.totalCoinsEarned) || 0)) + coinReward;
          coinInfo = {
            rank: oshiRank,
            reward: coinReward,
            balance: appState.save.coins,
            canUpgrade: canAffordAnyUpgrade(appState.save),
          };
          if (champ) {
            const prevCharWins = appState.save.charWins[champ.charId] || 0;
            appState.save.charWins[champ.charId] = prevCharWins + 1;
            if (champ.isOshi) {
              const prevOshiWins = appState.save.oshiWins[champ.charId] || 0;
              appState.save.oshiWins[champ.charId] = prevOshiWins + 1;
              appState.save.totalOshiWins = (appState.save.totalOshiWins || 0) + 1;
              bumpPeriodWins(appState.save, 1);
            }
          }
        }
        persistSaveState(appState.save);

        if (wasTutorial) {
          appState.tutorial.active = false;
          appState.tutorial.stage = "done";
          appState.tutorial.timeScale = 1;
          appState.tutorial.targetTimeScale = 1;
          setTutorialBanner(false);
        }

        const hasUnfinished = !appState.world.allFinished && sorted.some((r) => !r.finished);
        appState.resultLive.active = hasUnfinished;
        appState.resultLive.skippedWait = skippedWait;
        appState.resultLive.tick = 0;
        appState.resultLive.orderKey = "";
        syncHudUI();
        openResultModal(sorted, coinInfo, {
          skippedWait,
          liveRacing: hasUnfinished,
          tutorialNote: appState.tutorial.lastResultNote,
        });
        return true;
      }

      function onAllRacersFinished() {
        return finalizeMatchResult({ skippedWait: false });
      }

      function skipFinishWaitToResult(opts = null) {
        if (!canSkipFinishWait(appState.world, opts)) return false;
        return finalizeMatchResult({ skippedWait: true });
      }

      function computeRacerProgressPct(r, world) {
        const startY = (world && world.track && world.track.spawnY) || 112;
        const finishY = (world && world.track && world.track.finishY) || 7800;
        const spanY = Math.max(100, finishY - startY);
        const raw = (((Number(r && r.y) || startY) - startY) / spanY) * 100;
        return Math.max(0, Math.min(99, Math.floor(raw)));
      }

      function updateResultModalTitle(titleEl, finishedCount, totalCount, isLive) {
        if (!titleEl) return;
        if (finishedCount < totalCount) {
          titleEl.textContent = isLive
            ? `🏁 本局结算（进行中 · ${finishedCount}/${totalCount} 冲线）`
            : `🏁 本局完赛（提前结算 · ${finishedCount}/${totalCount} 冲线）`;
        } else {
          titleEl.textContent = `🏁 本局完赛（${totalCount}/${totalCount} 全员无伤冲线）`;
        }
      }

      function createResultRowEntry(r) {
        const row = document.createElement("div");
        row.className = "result-row";
        if (typeof row.setAttribute === "function") {
          row.setAttribute("data-racer-id", String(r.id));
        }

        const rankEl = document.createElement("span");
        rankEl.className = "result-row-rank";
        row.appendChild(rankEl);

        const ch = r.char || {};
        const avatarEl = document.createElement("span");
        if (ch.chibiDataUrl) {
          avatarEl.className = "result-row-avatar has-sprite";
          const img = document.createElement("img");
          img.src = ch.chibiDataUrl;
          img.alt = ch.shortName || ch.name || "";
          avatarEl.appendChild(img);
        } else {
          avatarEl.className = "result-row-avatar";
          avatarEl.style.background = ch.color || "#ec4899";
          avatarEl.textContent = ch.emblem || (ch.shortName ? String(ch.shortName).slice(0, 1) : "?");
        }
        row.appendChild(avatarEl);

        const nameEl = document.createElement("span");
        nameEl.className = "result-row-name";
        const nameTextEl = document.createElement("span");
        nameTextEl.className = "result-row-name-text";
        nameTextEl.textContent = ch.name || "";
        nameEl.appendChild(nameTextEl);
        if (r.isOshi) {
          const badge = document.createElement("span");
          badge.className = "result-oshi-badge";
          badge.textContent = "💖我推";
          nameEl.appendChild(badge);
        }
        row.appendChild(nameEl);

        const timeEl = document.createElement("span");
        timeEl.className = "result-row-time";
        row.appendChild(timeEl);

        return {
          id: r.id,
          row,
          rankEl,
          timeEl,
          finished: !!(r.finished && r.finishTime !== null),
          justFinished: false,
        };
      }

      function applyResultRowState(entry, r, rankIdx, isLive, world, allowFinishFlash) {
        if (!entry || !r) return;
        const medal = rankIdx === 0 ? "🥇" : rankIdx === 1 ? "🥈" : rankIdx === 2 ? "🥉" : `${rankIdx + 1}`;
        entry.rankEl.textContent = medal;

        const isFinished = !!(r.finished && r.finishTime !== null);
        if (allowFinishFlash && !entry.finished && isFinished) {
          entry.justFinished = true;
        }
        entry.finished = isFinished;

        const rowCls = `result-row${r.isOshi ? " is-oshi" : ""}${rankIdx === 0 ? " is-champ" : ""}${entry.justFinished ? " just-finished" : ""}`;
        if (entry.row.className !== rowCls) entry.row.className = rowCls;

        if (isFinished) {
          const nextText = `${r.finishTime.toFixed(2)}s`;
          if (entry.timeEl.textContent !== nextText) entry.timeEl.textContent = nextText;
          if (entry.timeEl.className !== "result-row-time") entry.timeEl.className = "result-row-time";
        } else if (isLive) {
          const nextText = `比赛中 ${computeRacerProgressPct(r, world)}%`;
          if (entry.timeEl.textContent !== nextText) entry.timeEl.textContent = nextText;
          if (entry.timeEl.className !== "result-row-time is-pending is-live") {
            entry.timeEl.className = "result-row-time is-pending is-live";
          }
        } else {
          if (entry.timeEl.textContent !== "未冲线") entry.timeEl.textContent = "未冲线";
          if (entry.timeEl.className !== "result-row-time is-pending") {
            entry.timeEl.className = "result-row-time is-pending";
          }
        }
      }

      function openResultModal(sorted, coinInfo = null, opts = null) {
        const modal = el("resultModal");
        const titleEl = el("resultModalTitle");
        const banner = el("resultBanner");
        const main = el("resultBannerMain");
        const sub = el("resultBannerSub");
        const coinBanner = el("resultCoinBanner");
        const list = el("resultList");
        if (!modal || !list) return;

        const finishedCount = sorted.filter((r) => r.finished).length;
        const totalCount = sorted.length;
        const isLive = opts && opts.liveRacing !== undefined
          ? !!opts.liveRacing
          : !!(appState.resultLive.active && appState.world && !appState.world.allFinished);
        updateResultModalTitle(titleEl, finishedCount, totalCount, isLive);

        const champ = sorted[0];
        const oshiWon = !!(champ && champ.isOshi);
        if (banner) banner.classList.toggle("oshi-win", oshiWon);
        if (main) {
          main.textContent = champ
            ? (oshiWon ? `🎉 我推「${champ.char.name}」强势夺冠！` : `👑 本局冠军：${champ.char.name}`)
            : "完赛结算";
        }
        if (sub) {
          const collectProg = getCollectionProgress(appState.save);
          const tutorialNote = opts && typeof opts.tutorialNote === "string" ? opts.tutorialNote : "";
          if (tutorialNote) {
            sub.textContent = `${tutorialNote} · 全收集 ${collectProg.currentWins}/${collectProg.targetWins}（${collectProg.pct}%）`;
          } else {
            const unlockNote = isSpeedToggleUnlocked()
              ? "已解锁 2x 倍速"
              : `再完赛 ${Math.max(0, 2 - appState.save.completedMatches)} 局解锁 2x 倍速`;
            sub.textContent = `${appState.currentTrack.name} · ${unlockNote} · 全收集 ${collectProg.currentWins}/${collectProg.targetWins}（${collectProg.pct}%）`;
          }
        }
        if (coinBanner) {
          if (coinInfo) {
            const hint = coinInfo.canUpgrade ? " · 可升级应援！" : "";
            coinBanner.textContent = `🪙 获得 +${coinInfo.reward} 金币（我推第 ${coinInfo.rank} 名）· 余额 ${coinInfo.balance}${hint}`;
            coinBanner.classList.remove("is-hidden");
          } else {
            coinBanner.classList.add("is-hidden");
          }
        }

        list.innerHTML = "";
        appState.resultLive.rowsById.clear();
        sorted.forEach((r, i) => {
          const entry = createResultRowEntry(r);
          applyResultRowState(entry, r, i, isLive, appState.world, false);
          appState.resultLive.rowsById.set(r.id, entry);
          list.appendChild(entry.row);
        });
        appState.resultLive.orderKey = sorted.map((r) => r.id).join(",");

        modal.classList.remove("is-hidden");
      }

      function syncLiveResultModal(force = false) {
        if (appState.phase !== "finished" || !appState.world) return false;
        if (!force && !appState.resultLive.active) return false;
        const modal = el("resultModal");
        const titleEl = el("resultModalTitle");
        const list = el("resultList");
        if (!list) return false;
        if (modal && modal.classList && modal.classList.contains("is-hidden")) return false;

        const sorted = getSortedStandings(appState.world);
        const finishedCount = sorted.filter((r) => r.finished).length;
        const totalCount = sorted.length;
        const isLive = !appState.world.allFinished && finishedCount < totalCount;
        updateResultModalTitle(titleEl, finishedCount, totalCount, isLive);

        sorted.forEach((r, i) => {
          let entry = appState.resultLive.rowsById.get(r.id);
          if (!entry) {
            entry = createResultRowEntry(r);
            appState.resultLive.rowsById.set(r.id, entry);
            list.appendChild(entry.row);
          }
          applyResultRowState(entry, r, i, isLive, appState.world, true);
        });

        const nextOrderKey = sorted.map((r) => r.id).join(",");
        if (nextOrderKey !== appState.resultLive.orderKey) {
          appState.resultLive.orderKey = nextOrderKey;
          sorted.forEach((r, i) => {
            const entry = appState.resultLive.rowsById.get(r.id);
            if (!entry) return;
            if (typeof list.insertBefore === "function" && list.children) {
              const refNode = list.children[i] || null;
              if (refNode !== entry.row) {
                list.insertBefore(entry.row, refNode);
              }
            } else {
              list.appendChild(entry.row);
            }
          });
        }
        return true;
      }

      function stepResultLive(rawDt) {
        if (appState.phase !== "finished" || !appState.resultLive.active || appState.paused || appState.transition.active || !appState.world) {
          return false;
        }
        if (appState.world.allFinished) {
          appState.resultLive.active = false;
          syncLiveResultModal(true);
          return false;
        }
        const safeDt = Math.max(0, Number(rawDt) || 0);
        const speedMul = getEffectiveSpeedMul();
        appState.accumSec += safeDt * speedMul;
        let guard = 0;
        let finishEventFired = false;
        while (appState.accumSec >= FIXED_DT && guard < 8) {
          appState.accumSec -= FIXED_DT;
          stepMatchWorld(appState.world, FIXED_DT, {
            onEvent: (type, payload) => {
              handleWorldEventFx(appState.fxState, type, payload);
              if (type === "finish" || type === "all_finished") finishEventFired = true;
            },
          });
          guard += 1;
          if (appState.world.allFinished) break;
        }
        appState.progressTick += 1;
        if (finishEventFired || appState.progressTick % 2 === 0) {
          renderProgressRail(false);
        }
        appState.resultLive.tick += 1;
        if (appState.world.allFinished) {
          appState.resultLive.active = false;
          syncLiveResultModal(true);
        } else if (finishEventFired || appState.resultLive.tick % 4 === 0) {
          syncLiveResultModal(finishEventFired);
        }
        return true;
      }

      function closeAllOverlays() {
        resetResultLiveState();
        for (const id of ["pauseModal", "settingsModal", "oshiModal", "resultModal", "upgradeModal", "coinLikeModal", "collectModal", "rankModal"]) {
          closeModal(id);
        }
        syncActiveMatchSprites();
      }

      function closeModal(id) {
        const m = el(id);
        if (m) m.classList.add("is-hidden");
      }

      function avatarInnerHtml(char) {
        if (char.chibiDataUrl) {
          return `<img src="${char.chibiDataUrl}" alt="${escHtml(char.shortName)}" class="collect-avatar-img" />`;
        }
        return `<span class="oshi-avatar" style="background:${escHtml(char.color)}">${escHtml(char.emblem)}</span>`;
      }

      function renderOshiGrid() {
        const grid = el("oshiGrid");
        const collectText = el("oshiCollectText");
        const slotText = el("oshiSlotCountText");
        if (!grid) return;

        const collectProg = getCollectionProgress(appState.save);
        if (collectText) collectText.textContent = `👑 全收集进度：${collectProg.currentWins}/${collectProg.targetWins}（${collectProg.pct}%）`;
        if (slotText) slotText.textContent = `已注册 ${ROSTER.length} 槽`;

        const filter = appState.oshiFilterWork;
        const shown = filter === "all" ? ROSTER : ROSTER.filter((c) => c.workId === filter);
        grid.innerHTML = shown.map((c) => {
          const selected = c.id === appState.pendingOshiId;
          const wm = getWorkMeta(c.workId);
          const wins = getCharCollectionWins(appState.save, c.id);
          return `<button type="button" class="oshi-card ${selected ? "selected" : ""}" data-char-id="${escHtml(c.id)}">
            ${wins > 0 ? `<span class="oshi-crown" title="主推夺冠 ${wins} 次">👑${wins}</span>` : ""}
            ${avatarInnerHtml(c)}
            <span class="oshi-name">${escHtml(c.name)}</span>
            <span class="oshi-work">${escHtml(wm.shortName)}</span>
          </button>`;
        }).join("");

        grid.querySelectorAll("[data-char-id]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const cid = btn.getAttribute("data-char-id");
            appState.pendingOshiId = cid;
            const c = getCharacterById(cid);
            const ch = (c && c.voices && Array.isArray(c.voices.touch) && c.voices.touch.length > 0) ? "touch" : "tap";
            AudioBus.playVoice(cid, ch, null, null, {
              role: "oshi",
              ignoreFilter: true,
              ignoreCooldown: true,
              interruptAll: true,
            });
            renderOshiGrid();
          });
        });
      }

      // ============================================================
      // Collection Gallery (click card to set current oshi & play voice)
      // ============================================================

      function playSelectOshiVoice(charId) {
        const c = getCharacterById(charId);
        const hasSelectVoice = c && c.voices && Array.isArray(c.voices.touch) && c.voices.touch.length > 0;
        AudioBus.playVoice(charId, hasSelectVoice ? "touch" : "tap", null, null, {
          role: "oshi",
          ignoreFilter: true,
          ignoreCooldown: true,
          interruptAll: true,
        });
      }

      function renderCollectGrid() {
        const gridView = el("collectGridView");
        const grid = el("collectCardGrid");
        const sumMain = el("collectSummaryMain");
        const sumSub = el("collectSummarySub");
        const fill = el("collectProgressFill");
        const title = el("collectModalTitle");
        if (!grid) return;

        if (gridView) gridView.classList.remove("is-hidden");
        if (title) title.textContent = "💝 全收集图鉴";

        const prog = getCollectionProgress(appState.save);
        const barPct = prog.targetWins > 0 ? Math.min(100, (prog.currentWins / prog.targetWins) * 100) : 0;
        if (sumMain) sumMain.textContent = `全收集进度：${prog.currentWins} / ${prog.targetWins}（${prog.pct}%）`;
        if (sumSub) sumSub.textContent = `各角色夺冠 ${COLLECTION_WINS_TARGET} 次满 · 已满 ${prog.maxedChars}/${prog.totalChars} · 点卡换主推试听`;
        if (fill) fill.style.width = `${barPct.toFixed(1)}%`;

        const f = appState.collectFilter;
        const shown = ROSTER.filter((c) => {
          const wins = getCharCollectionWins(appState.save, c.id);
          if (f === "all") return true;
          if (f === "unlocked") return wins >= COLLECTION_WINS_TARGET;
          if (f === "locked") return wins < COLLECTION_WINS_TARGET;
          return c.workId === f;
        });

        grid.innerHTML = shown.map((c) => {
          const wins = getCharCollectionWins(appState.save, c.id);
          const cappedWins = Math.min(COLLECTION_WINS_TARGET, wins);
          const isMaxed = wins >= COLLECTION_WINS_TARGET;
          const inProgress = wins > 0 && !isMaxed;
          const cardPct = Math.round((cappedWins / COLLECTION_WINS_TARGET) * 100);
          const isCurrentOshi = c.id === appState.save.oshiId;
          const badgeText = isCurrentOshi
            ? (isMaxed ? "💖主推 · 满冠" : `💖主推 ${cappedWins}/${COLLECTION_WINS_TARGET}`)
            : (isMaxed ? `✨满冠 ${COLLECTION_WINS_TARGET}/${COLLECTION_WINS_TARGET}` : `${cappedWins}/${COLLECTION_WINS_TARGET}`);
          return `<button type="button" class="collect-card ${isMaxed ? "unlocked is-maxed" : (inProgress ? "in-progress" : "")} ${isCurrentOshi ? "is-oshi" : ""}" data-collect-char="${escHtml(c.id)}">
            ${wins > 0 ? `<span class="oshi-crown" title="主推夺冠 ${wins} 次">👑${wins}</span>` : ""}
            ${avatarInnerHtml(c)}
            <span class="oshi-name">${escHtml(c.shortName)}</span>
            <div class="collect-card-bar" aria-hidden="true"><div class="collect-card-bar-fill" style="width:${cardPct}%"></div></div>
            <span class="collect-badge-tiny">${escHtml(badgeText)}</span>
          </button>`;
        }).join("");

        grid.querySelectorAll("[data-collect-char]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const cid = btn.getAttribute("data-collect-char");
            if (!cid) return;
            appState.save.oshiId = cid;
            persistSaveState(appState.save);
            resetHomeOshiExpr(cid);
            AudioBus.setOshiId(cid);
            playSelectOshiVoice(cid);
            if (appState.phase !== "racing") {
              prepareMatch(generateMatchSeed());
            } else {
              syncHudUI();
            }
            renderCollectGrid();
          });
        });
      }

      // ============================================================
      // M3: Dual Leaderboard Local Preview UI
      // ============================================================

      function renderRankModal() {
        const charPane = el("rankCharPane");
        const playerPane = el("rankPlayerPane");
        const isChar = appState.rankTab === "char";
        if (charPane) charPane.classList.toggle("is-hidden", !isChar);
        if (playerPane) playerPane.classList.toggle("is-hidden", isChar);
        const tabBar = el("rankSubTabBar");
        if (tabBar) {
          tabBar.querySelectorAll("[data-rank-tab]").forEach((b) => {
            b.classList.toggle("active", b.getAttribute("data-rank-tab") === appState.rankTab);
          });
        }
        if (isChar) renderCharPopularityRank();
        else renderPlayerChampionRank();
      }

      function renderCharPopularityRank() {
        const list = el("rankCharList");
        if (!list) return;
        const wf = appState.rankWorkFilter;
        const sorted = ROSTER
          .filter((c) => wf === "all" || c.workId === wf)
          .slice()
          .sort((a, b) => {
            const wa = getCharCollectionWins(appState.save, a.id);
            const wb = getCharCollectionWins(appState.save, b.id);
            return wb - wa;
          });
        const maxWin = Math.max(1, sorted[0] ? getCharCollectionWins(appState.save, sorted[0].id) : 1);

        list.innerHTML = sorted.map((c, idx) => {
          const wins = getCharCollectionWins(appState.save, c.id);
          const wm = getWorkMeta(c.workId);
          const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`;
          const pct = Math.round((wins / maxWin) * 100);
          const progressLine = wins >= COLLECTION_WINS_TARGET
            ? `图鉴已满冠（${COLLECTION_WINS_TARGET}/${COLLECTION_WINS_TARGET}）`
            : `图鉴进度 ${Math.min(COLLECTION_WINS_TARGET, wins)}/${COLLECTION_WINS_TARGET}`;
          const av = c.chibiDataUrl
            ? `<img src="${c.chibiDataUrl}" alt="${escHtml(c.shortName)}" />`
            : escHtml(c.emblem);
          return `<div class="rank-card-row">
            <span class="rank-medal">${medal}</span>
            <span class="rank-avatar-sm${c.chibiDataUrl ? " has-sprite" : ""}"${c.chibiDataUrl ? "" : ` style="background:${escHtml(c.color)}"`}>${av}</span>
            <div class="rank-info-col">
              <div class="rank-name-line"><span>${escHtml(c.name)}</span><span class="demo-tag">${escHtml(wm.shortName)}</span></div>
              <div class="rank-sub-line">${escHtml(progressLine)}</div>
              <div class="rank-mini-bar"><div class="rank-mini-fill" style="width:${pct}%;background:${escHtml(c.color)}"></div></div>
            </div>
            <div class="rank-score-col">
              <div class="rank-score-num">${wins} 冠</div>
              <div class="rank-score-sub">主推夺冠</div>
            </div>
          </div>`;
        }).join("");
      }

      function renderPlayerChampionRank() {
        const myCard = el("rankMyCard");
        const list = el("rankPlayerList");
        const chk = el("chkShowMockRanks");
        if (!myCard || !list) return;

        const period = appState.rankPeriod;
        const periodLabel = period === "daily" ? "今日" : period === "weekly" ? "本周" : period === "monthly" ? "本月" : "累计";
        const myWins = getPeriodWinCount(appState.save, period);
        const oshi = getCharacterById(appState.save.oshiId);
        const prog = getCollectionProgress(appState.save);
        const myAv = oshi.chibiDataUrl
          ? `<img src="${oshi.chibiDataUrl}" alt="${escHtml(oshi.shortName)}" />`
          : escHtml(oshi.emblem);

        myCard.innerHTML = `<div class="rank-card-row is-me">
          <span class="rank-medal">💖</span>
          <span class="rank-avatar-sm${oshi.chibiDataUrl ? " has-sprite" : ""}"${oshi.chibiDataUrl ? "" : ` style="background:${escHtml(oshi.color)}"`}>${myAv}</span>
          <div class="rank-info-col">
            <div class="rank-name-line"><span>我（本地存档）</span></div>
            <div class="rank-sub-line">代表：${escHtml(oshi.name)} · 全收集 ${prog.currentWins}/${prog.targetWins}（${prog.pct}%）</div>
          </div>
          <div class="rank-score-col">
            <div class="rank-score-num">${myWins} 胜</div>
            <div class="rank-score-sub">${periodLabel}夺冠</div>
          </div>
        </div>`;

        if (chk) chk.checked = !!appState.save.showMockRanks;
        if (!appState.save.showMockRanks) {
          list.innerHTML = `<div class="info-note" style="text-align:center;padding:14px 0;">已隐藏演示占位玩家。M5 接入抖音云数据库后将在此实时显示全服玩家排名。</div>`;
          return;
        }

        const merged = [
          { isMe: true, name: "我（本地存档）", char: oshi, collected: prog.currentWins, score: myWins, isMock: false },
          ...DEMO_LEADERBOARD_PLAYERS.map((p) => ({
            isMe: false,
            name: p.name,
            char: getCharacterById(p.charId),
            collected: p.collected,
            score: p[period] || 0,
            isMock: true,
          })),
        ].sort((a, b) => b.score - a.score);

        list.innerHTML = merged.map((row, idx) => {
          const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`;
          const av = row.char.chibiDataUrl
            ? `<img src="${row.char.chibiDataUrl}" alt="${escHtml(row.char.shortName)}" />`
            : escHtml(row.char.emblem);
          return `<div class="rank-card-row ${row.isMock ? "is-mock" : ""}">
            <span class="rank-medal">${medal}</span>
            <span class="rank-avatar-sm${row.char.chibiDataUrl ? " has-sprite" : ""}"${row.char.chibiDataUrl ? "" : ` style="background:${escHtml(row.char.color)}"`}>${av}</span>
            <div class="rank-info-col">
              <div class="rank-name-line"><span>${escHtml(row.name)}</span>${row.isMock ? `<span class="demo-tag">演示</span>` : `<span class="demo-tag">本人</span>`}</div>
              <div class="rank-sub-line">代表：${escHtml(row.char.shortName)} · 收集 ${row.collected}/${prog.targetWins}</div>
            </div>
            <div class="rank-score-col">
              <div class="rank-score-num">${row.score} 胜</div>
              <div class="rank-score-sub">${periodLabel}</div>
            </div>
          </div>`;
        }).join("");
      }

      function renderUpgradeModal() {
        const balEl = el("upgradeCoinBalance");
        const metaEl = el("upgradeCoinMeta");
        const listEl = el("upgradeTrackList");
        if (!listEl) return;

        const coins = Math.max(0, Math.floor(Number(appState.save.coins) || 0));
        const earned = Math.max(0, Math.floor(Number(appState.save.totalCoinsEarned) || 0));
        const dashLv = Math.max(1, Math.min(CHEER_UPGRADE_MAX_LEVEL, Math.floor(Number(appState.save.cheerDashLevel) || 1)));
        const rescueLv = Math.max(1, Math.min(CHEER_UPGRADE_MAX_LEVEL, Math.floor(Number(appState.save.cheerRescueLevel) || 1)));

        if (balEl) balEl.textContent = `🪙 ${coins}`;
        if (metaEl) metaEl.textContent = `累计获得 ${earned} · 名次奖励：${RANK_COIN_REWARDS.join(" / ")}`;

        const tracks = [
          {
            key: "dash",
            title: "⚡ 冲刺加速",
            css: "is-dash",
            lv: dashLv,
            fillCls: "",
            curStats: (p) => `倍率 x${p.dashMul.toFixed(2)} · 极速 ${Math.round(p.dashCruiseCap)} · 持续 ${p.dashDurationSec.toFixed(2)}s`,
            nextStats: (p) => `→ x${p.dashMul.toFixed(2)} · 极速 ${Math.round(p.dashCruiseCap)} · ${p.dashDurationSec.toFixed(2)}s`,
          },
          {
            key: "rescue",
            title: "🫧 脱困防黏",
            css: "is-rescue",
            lv: rescueLv,
            fillCls: "bg-sky",
            curStats: (p) => `倍率 x${p.rescueMul.toFixed(2)} · 破黏 +${Math.round(p.slimeBreakVy)} · 抗黏 ${p.slimeClearSec.toFixed(2)}s`,
            nextStats: (p) => `→ x${p.rescueMul.toFixed(2)} · 破黏 +${Math.round(p.slimeBreakVy)} · ${p.slimeClearSec.toFixed(2)}s`,
          },
        ];

        listEl.innerHTML = tracks.map((t) => {
          const isMax = t.lv >= CHEER_UPGRADE_MAX_LEVEL;
          const pct = Math.round(((t.lv - 1) / Math.max(1, CHEER_UPGRADE_MAX_LEVEL - 1)) * 100);
          const curP = resolveOshiCheerParams({ dashLevel: dashLv, rescueLevel: rescueLv });
          const nextP = resolveOshiCheerParams({
            dashLevel: t.key === "dash" ? Math.min(CHEER_UPGRADE_MAX_LEVEL, dashLv + 1) : dashLv,
            rescueLevel: t.key === "rescue" ? Math.min(CHEER_UPGRADE_MAX_LEVEL, rescueLv + 1) : rescueLv,
          });
          const cost = getCheerUpgradeCost(t.lv);
          const maxAff = getMaxAffordableUpgrades(coins, t.lv);
          const canBuy = !isMax && cost !== null && coins >= cost;
          const mainLabel = isMax
            ? "已满级 MAX"
            : (canBuy ? `升级至 Lv.${t.lv + 1}（🪙 ${cost}）` : `需要 🪙 ${cost}（差 ${cost - coins}）`);
          const maxBtnHtml = (!isMax && maxAff.count >= 2)
            ? `<button type="button" class="btn-upgrade-max" data-upgrade-track="${t.key}" data-upgrade-steps="${maxAff.count}">连升 +${maxAff.count}（🪙 ${maxAff.totalCost}）</button>`
            : "";

          return `<div class="upgrade-track-card ${t.css}">
            <div class="upgrade-track-head">
              <span class="upgrade-track-title">${t.title}</span>
              <span class="upgrade-lv-pill">Lv.${t.lv} / ${CHEER_UPGRADE_MAX_LEVEL}</span>
            </div>
            <div class="progress-bar-track"><div class="progress-bar-fill ${t.fillCls}" style="width:${pct}%"></div></div>
            <div class="upgrade-stats-row">
              <div>当前：${t.curStats(curP)}</div>
              <div class="upgrade-stats-next">${isMax ? "已达最高等级，应援火力全开！" : `下一级：${t.nextStats(nextP)}`}</div>
            </div>
            <div class="upgrade-btn-row">
              <button type="button" class="btn-upgrade-main" data-upgrade-track="${t.key}" data-upgrade-steps="1" ${canBuy ? "" : "disabled"}>${mainLabel}</button>
              ${maxBtnHtml}
            </div>
          </div>`;
        }).join("");

        listEl.querySelectorAll("[data-upgrade-track]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const trackKey = btn.getAttribute("data-upgrade-track");
            const steps = Number(btn.getAttribute("data-upgrade-steps")) || 1;
            const res = upgradeCheerTrack(appState.save, trackKey, steps);
            if (res.ok) {
              persistSaveState(appState.save);
              AudioBus.playSe("cheer_boost");
              syncHudUI();
              renderUpgradeModal();
            }
          });
        });
      }

      function openUpgradeModal() {
        const modal = el("upgradeModal");
        if (!modal) return;
        renderUpgradeModal();
        modal.classList.remove("is-hidden");
      }

      function renderCoinLikeModal() {
        const balEl = el("coinLikeBalance");
        if (!balEl) return;
        const coins = Math.max(0, Math.floor(Number(appState.save.coins) || 0));
        balEl.textContent = `当前金币：🪙 ${coins}`;
      }

      function openCoinLikeModal() {
        renderCoinLikeModal();
        const modal = el("coinLikeModal");
        if (modal) modal.classList.remove("is-hidden");
      }

      function closeCoinLikeModal() {
        closeModal("coinLikeModal");
      }

      function openOshiModal(opts = null) {
        const modal = el("oshiModal");
        if (!modal) return;
        const onboarding = !!(opts && opts.onboarding);
        const isReplay = !!(opts && opts.isReplay);
        appState.tutorial.onboardingPicker = onboarding;
        appState.tutorial.isReplay = isReplay;
        appState.pendingOshiId = appState.save.oshiId;

        const titleEl = el("oshiModalTitle");
        const closeBtn = el("btnCloseOshiModal");
        const introEl = el("oshiTutorialIntro");
        const summaryEl = el("oshiCollectSummary");
        const confirmBtn = el("btnConfirmOshi");

        if (titleEl) {
          titleEl.textContent = onboarding
            ? (isReplay ? "🎓 选择角色重温教程" : "✨ 选择你的首位主推")
            : "💖 更换主推";
        }
        if (closeBtn) closeBtn.classList.toggle("is-hidden", onboarding && !isReplay);
        if (introEl) introEl.classList.toggle("is-hidden", !onboarding);
        if (summaryEl) summaryEl.classList.toggle("is-hidden", onboarding);
        if (confirmBtn) {
          confirmBtn.textContent = onboarding
            ? (isReplay ? "🎓 选好了，开始重温！" : "🏁 选好了，立即开跑！")
            : "确认设为当前主推";
        }

        renderOshiGrid();
        modal.classList.remove("is-hidden");
      }

      function openCollectModal() {
        closeAllOverlays();
        renderCollectGrid();
        const modal = el("collectModal");
        if (modal) modal.classList.remove("is-hidden");
      }

      function openRankModal() {
        closeAllOverlays();
        renderRankModal();
        const modal = el("rankModal");
        if (modal) modal.classList.remove("is-hidden");
      }

      function getOshiCheerConfig(save) {
        return resolveOshiCheerParams({
          dashLevel: save && save.cheerDashLevel ? save.cheerDashLevel : 1,
          rescueLevel: save && save.cheerRescueLevel ? save.cheerRescueLevel : 1,
        });
      }

      function handleStageCanvasPointerDown(wx, wy) {
        if (!appState.world || appState.phase !== "racing" || appState.paused || appState.transition.active) {
          return null;
        }
        const tut = appState.tutorial;
        const tutorialPrompt = (tut && tut.active && (tut.stage === "prompt_cheer" || tut.stage === "prompt_bubble"))
          ? tut.stage
          : null;
        const hit = handleWorldPointerDown(appState.world, appState.fxState, wx, wy, {
          isRacing: true,
          cheerConfig: getOshiCheerConfig(appState.save),
          tutorialPrompt,
        });
        if (tutorialPrompt === "prompt_cheer") {
          if (hit && hit.tutorialHandled) {
            tut.cheerDone = true;
            tut.stage = "await_bubble";
            tut.targetTimeScale = 1.0;
            tut.toastTimer = 1.8;
            setTutorialBanner(true, "✨ 太棒了！继续向前冲刺！", "应援加速已生效", "celebrate");
            return hit;
          }
          triggerTutorialBannerNudge();
          return hit;
        }
        if (tutorialPrompt === "prompt_bubble") {
          if (hit && hit.kind === "bubble_pop" && hit.tutorialHandled) {
            tut.bubblePopped = true;
            tut.stage = "free_sprint";
            tut.targetTimeScale = 1.0;
            tut.toastTimer = 2.2;
            setTutorialBanner(true, "🎉 漂亮脱困！一口气冲线夺冠吧！", "终点就在前方", "celebrate");
            return hit;
          }
          triggerTutorialBannerNudge();
          return hit;
        }
        if (hit) return hit;
        if (canSkipFinishWait(appState.world) && skipFinishWaitToResult()) {
          return { kind: "skip_finish_wait" };
        }
        return null;
      }

      function bindCanvasPointer() {
        const canvas = el("derbyCanvas");
        if (!canvas) return;
        canvas.addEventListener("pointerdown", (ev) => {
          if (!appState.world || appState.phase !== "racing" || appState.paused || appState.transition.active) return;
          const p = clientToWorld(canvas, appState.camState, ev.clientX, ev.clientY);
          handleStageCanvasPointerDown(p.x, p.y);
        });
      }

      function bindUiEvents() {
        // Home Screen
        el("btnHomeStartRace")?.addEventListener("click", () => startRandomRace());
        el("btnHomeChangeOshi")?.addEventListener("click", () => openOshiModal());
        el("btnHomeOshiAvatar")?.addEventListener("click", () => onHomeOshiAvatarClick());
        el("btnHomeCoins")?.addEventListener("click", () => openCoinLikeModal());
        el("btnHomeSettings")?.addEventListener("click", () => openSettingsModal());
        el("btnHomeCollect")?.addEventListener("click", () => openCollectModal());
        el("btnHomeRank")?.addEventListener("click", () => openRankModal());
        el("btnHomeUpgrade")?.addEventListener("click", () => openUpgradeModal());

        // Race Controls & Pause Modal
        el("btnRacePause")?.addEventListener("click", () => pauseRace());
        el("btnClosePauseModal")?.addEventListener("click", () => resumeRace());
        el("btnPauseResume")?.addEventListener("click", () => resumeRace());
        el("btnPauseRestart")?.addEventListener("click", () => restartRace());
        el("btnPauseHome")?.addEventListener("click", () => returnToHome());
        el("btnPauseSettings")?.addEventListener("click", () => openSettingsModal());
        el("btnSpeedToggle")?.addEventListener("click", () => {
          if (!isSpeedToggleUnlocked()) return;
          appState.save.speedMul = appState.save.speedMul === 2 ? 1 : 2;
          persistSaveState(appState.save);
          syncSpeedToggleUI();
        });

        // Settings Modal
        el("btnCloseSettingsModal")?.addEventListener("click", () => closeSettingsModal());
        el("btnCloseSettingsFooter")?.addEventListener("click", () => closeSettingsModal());
        el("btnReplayTutorial")?.addEventListener("click", () => {
          closeModal("settingsModal");
          closeModal("pauseModal");
          if (appState.phase === "racing" && appState.paused) {
            appState.paused = false;
          }
          openOshiModal({ onboarding: true, isReplay: true });
        });
        el("chkAudioMuted")?.addEventListener("change", (ev) => {
          const muted = !!ev.target.checked;
          appState.save.audioMuted = muted;
          AudioBus.setMuted(muted);
          persistSaveState(appState.save);
          syncAudioSettingsUI(AudioBus.getTelemetry());
        });

        // Upgrade Modal
        el("btnCloseUpgradeModal")?.addEventListener("click", () => closeModal("upgradeModal"));
        el("btnCloseUpgradeFooter")?.addEventListener("click", () => closeModal("upgradeModal"));

        // Coin Like Modal
        el("btnCloseCoinLikeModal")?.addEventListener("click", () => closeCoinLikeModal());
        el("btnCloseCoinLikeFooter")?.addEventListener("click", () => closeCoinLikeModal());

        // Oshi Picker Modal
        el("btnCloseOshiModal")?.addEventListener("click", () => {
          if (appState.tutorial.onboardingPicker && !appState.tutorial.isReplay) return;
          appState.tutorial.onboardingPicker = false;
          appState.tutorial.isReplay = false;
          closeModal("oshiModal");
        });
        el("btnConfirmOshi")?.addEventListener("click", () => {
          const isOnboarding = !!appState.tutorial.onboardingPicker;
          const isReplay = !!appState.tutorial.isReplay;
          if (appState.pendingOshiId) {
            appState.save.oshiId = appState.pendingOshiId;
            persistSaveState(appState.save);
            resetHomeOshiExpr(appState.pendingOshiId);
          }
          appState.tutorial.onboardingPicker = false;
          closeModal("oshiModal");
          if (isOnboarding) {
            startTutorialRace({ isReplay });
          } else {
            prepareMatch(generateMatchSeed());
          }
        });
        el("oshiFilterRow")?.querySelectorAll("[data-work]").forEach((chip) => {
          chip.addEventListener("click", () => {
            appState.oshiFilterWork = chip.getAttribute("data-work") || "all";
            el("oshiFilterRow").querySelectorAll("[data-work]").forEach((x) => x.classList.remove("active"));
            chip.classList.add("active");
            renderOshiGrid();
          });
        });

        // Result Modal
        el("btnCloseResultModal")?.addEventListener("click", () => returnToHome());
        el("btnResultHome")?.addEventListener("click", () => returnToHome());
        el("btnResultNextRace")?.addEventListener("click", () => startRandomRace());

        // Collect events
        el("btnCloseCollectModal")?.addEventListener("click", () => closeAllOverlays());
        el("btnCollectCloseFooter")?.addEventListener("click", () => closeAllOverlays());
        el("collectFilterRow")?.querySelectorAll("[data-filter]").forEach((chip) => {
          chip.addEventListener("click", () => {
            appState.collectFilter = chip.getAttribute("data-filter") || "all";
            el("collectFilterRow").querySelectorAll("[data-filter]").forEach((x) => x.classList.remove("active"));
            chip.classList.add("active");
            renderCollectGrid();
          });
        });

        // Dual Rank events
        el("btnCloseRankModal")?.addEventListener("click", () => closeAllOverlays());
        el("btnCloseRankFooter")?.addEventListener("click", () => closeAllOverlays());
        el("rankSubTabBar")?.querySelectorAll("[data-rank-tab]").forEach((b) => {
          b.addEventListener("click", () => {
            appState.rankTab = b.getAttribute("data-rank-tab") || "char";
            renderRankModal();
          });
        });
        el("rankWorkFilterRow")?.querySelectorAll("[data-work]").forEach((chip) => {
          chip.addEventListener("click", () => {
            appState.rankWorkFilter = chip.getAttribute("data-work") || "all";
            el("rankWorkFilterRow").querySelectorAll("[data-work]").forEach((x) => x.classList.remove("active"));
            chip.classList.add("active");
            renderCharPopularityRank();
          });
        });
        el("rankPeriodBar")?.querySelectorAll("[data-period]").forEach((chip) => {
          chip.addEventListener("click", () => {
            appState.rankPeriod = chip.getAttribute("data-period") || "total";
            el("rankPeriodBar").querySelectorAll("[data-period]").forEach((x) => x.classList.remove("active"));
            chip.classList.add("active");
            renderPlayerChampionRank();
          });
        });
        el("chkShowMockRanks")?.addEventListener("change", (ev) => {
          appState.save.showMockRanks = !!ev.target.checked;
          persistSaveState(appState.save);
          renderPlayerChampionRank();
        });

        el("slMasterVol")?.addEventListener("input", (ev) => {
          const v = Number(ev.target.value) / 100;
          appState.save.masterVol = v;
          AudioBus.setVolumes({ master: v });
          el("valMasterVol").textContent = `${ev.target.value}%`;
          persistSaveState(appState.save);
          syncAudioSettingsUI(AudioBus.getTelemetry());
        });
        el("slBgmVol")?.addEventListener("input", (ev) => {
          const v = Number(ev.target.value) / 100;
          appState.save.bgmVol = v;
          AudioBus.setVolumes({ bgm: v });
          el("valBgmVol").textContent = `${ev.target.value}%`;
          persistSaveState(appState.save);
          syncAudioSettingsUI(AudioBus.getTelemetry());
        });
        el("slVoiceVol")?.addEventListener("input", (ev) => {
          const v = Number(ev.target.value) / 100;
          appState.save.voiceVol = v;
          AudioBus.setVolumes({ voice: v });
          el("valVoiceVol").textContent = `${ev.target.value}%`;
          persistSaveState(appState.save);
          syncAudioSettingsUI(AudioBus.getTelemetry());
        });
        el("chkOtherVoiceEnabled")?.addEventListener("change", (ev) => {
          const enabled = !!ev.target.checked;
          appState.save.otherVoiceEnabled = enabled;
          AudioBus.setOtherVoiceEnabled(enabled);
          persistSaveState(appState.save);
          syncAudioSettingsUI(AudioBus.getTelemetry());
        });
        el("slOtherVoiceVol")?.addEventListener("input", (ev) => {
          const v = Number(ev.target.value) / 100;
          appState.save.otherVoiceVol = v;
          AudioBus.setVolumes({ otherVoice: v });
          el("valOtherVoiceVol").textContent = `${ev.target.value}%`;
          persistSaveState(appState.save);
          syncAudioSettingsUI(AudioBus.getTelemetry());
        });

        if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
          window.addEventListener("keydown", (ev) => {
            if (ev.key !== "Escape") return;
            if (appState.transition.active) return;
            const settings = el("settingsModal");
            if (settings && !settings.classList.contains("is-hidden")) {
              closeSettingsModal();
              return;
            }
            const coinLike = el("coinLikeModal");
            if (coinLike && !coinLike.classList.contains("is-hidden")) {
              closeCoinLikeModal();
              return;
            }
            if (appState.phase === "racing") {
              if (appState.paused) resumeRace();
              else pauseRace();
            }
          });
        }

        bindCanvasPointer();
      }

      function resizeCanvasToStage() {
        const canvas = el("derbyCanvas");
        const wrap = el("stageWrap");
        if (!canvas || !wrap) return;
        if (wrap.clientWidth <= 0 || wrap.clientHeight <= 0) return;
        const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
        const w = Math.max(300, Math.round(wrap.clientWidth * dpr));
        const h = Math.max(400, Math.round(wrap.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      }

      function tickFrame(nowMs) {
        if (!appState.lastTimeMs) appState.lastTimeMs = nowMs;
        const rawDt = Math.min(0.05, Math.max(0, (nowMs - appState.lastTimeMs) / 1000));
        appState.lastTimeMs = nowMs;

        if (appState.transition.active) {
          stepIrisTransition(rawDt);
        }

        if (appState.phase === "countdown") {
          advanceRaceCountdown(rawDt);
        } else if (appState.phase === "racing" && !appState.paused && appState.world) {
          advanceRaceCountdown(rawDt);
          stepTutorialFlow(rawDt);
          const speedMul = getEffectiveSpeedMul();
          const tutScale = (appState.tutorial && appState.tutorial.active)
            ? Math.max(0.01, Number(appState.tutorial.timeScale) || 1)
            : 1;
          appState.accumSec += rawDt * speedMul * tutScale;
          let guard = 0;
          while (appState.accumSec >= FIXED_DT && guard < 8) {
            appState.accumSec -= FIXED_DT;
            stepMatchWorld(appState.world, FIXED_DT, {
              onEvent: (type, payload) => {
                handleWorldEventFx(appState.fxState, type, payload);
                if (type === "all_finished") onAllRacersFinished();
              },
            });
            guard += 1;
            if (appState.phase === "finished") break;
          }
          appState.progressTick += 1;
          if (appState.progressTick % 2 === 0) {
            renderProgressRail(false);
          }
          syncFinishSkipHintUI();
        } else if (appState.phase === "finished" && appState.resultLive.active && !appState.paused && !appState.transition.active && appState.world) {
          stepResultLive(rawDt);
        }

        if (appState.phase !== "home" && appState.phase !== "countdown" && !appState.paused) {
          const fxScale = (appState.tutorial && appState.tutorial.active)
            ? Math.max(0.25, Number(appState.tutorial.timeScale) || 1)
            : 1;
          stepFxState(appState.world, appState.fxState, rawDt * fxScale);
        }

        renderCurrentCanvasFrame((appState.paused || appState.phase === "countdown") ? 0 : rawDt);

        if (typeof requestAnimationFrame === "function") {
          appState.rafId = requestAnimationFrame(tickFrame);
        }
      }

      // Public test & M4 extension hook
      const PUBLIC_API = {
        ROSTER,
        WORK_META,
        HAZARD_TYPES,
        WALL_COLLISION_HAZARD_TYPES,
        TRAP_HAZARD_TYPES,
        WALL_COLLISION_VOICE_EVERY,
        TRAP_EXPR_PROTECT_MS,
        MUTED_NPC_EXPR_COOLDOWN_MS,
        VOICE_CHANNELS,
        EXPR_SLOT_KEYS,
        EXPR_SLOT_META,
        ALL_IMAGE_SLOT_KEYS,
        FIXED_DT,
        TRACK_THEMES,
        TRACK_STYLES,
        TRACK_M1_SHOWCASE,
        TUTORIAL_SEED,
        TRACK_TUTORIAL,
        TRACKS,
        getTrackById,
        getTracksByTheme,
        pickRandomTrack,
        resetTrackShuffleBag,
        createRng,
        registerCharacterSlot,
        getCharacterById,
        getPeriodWinCount,
        COLLECTION_WINS_TARGET,
        getCharCollectionWins,
        getCollectionProgress,
        getCollectedCount,
        buildMatchLineup,
        createMatchWorld,
        stepMatchWorld,
        popSoapBubble,
        OSHI_CHEER_COOLDOWN_SEC,
        OSHI_CHEER_BASE_CONFIG,
        OSHI_PASSIVE_ESCORT,
        RANK_COIN_REWARDS,
        CHEER_UPGRADE_MAX_LEVEL,
        getRankCoinReward,
        getCheerUpgradeCost,
        getMaxAffordableUpgrades,
        upgradeCheerTrack,
        canAffordAnyUpgrade,
        resolveOshiCheerParams,
        applyOshiCheerBoost,
        getOshiCheerConfig,
        openUpgradeModal,
        renderUpgradeModal,
        openCoinLikeModal,
        closeCoinLikeModal,
        getSortedStandings,
        createFxState,
        triggerRacerTap1A,
        shouldApplyVoiceExpr,
        applyRacerVoiceExpression,
        handleWorldEventFx,
        handleWorldPointerDown,
        stepAudioTick,
        stepFxState,
        AudioBus,
        AssetStore,
        syncActiveMatchSprites,
        createCameraState,
        computeCameraTransform,
        clientToWorld,
        computeOffscreenIndicators,
        renderDerbyFrame,
        isSpeedToggleUnlocked,
        getEffectiveSpeedMul,
        syncSpeedToggleUI,
        syncHudUI,
        renderProgressRail,
        getCharExprDataUrl,
        resetHomeOshiExpr,
        pickNextHomeOshiExpr,
        onHomeOshiAvatarClick,
        renderHomeScreen,
        syncAudioSettingsUI,
        openSettingsModal,
        closeSettingsModal,
        openOshiModal,
        openCollectModal,
        openRankModal,
        prepareMatch,
        measureHomeOshiCenter,
        getIrisGeometry,
        runIrisTransition,
        stepIrisTransition,
        preloadMatchResources,
        preloadHomeResources,
        beginRaceCountdown,
        advanceRaceCountdown,
        cancelRaceCountdown,
        startRandomRace,
        startTutorialRace,
        stepTutorialFlow,
        resetTutorialState,
        startRace,
        pauseRace,
        resumeRace,
        restartRace,
        FINISH_SKIP_GRACE_SEC,
        canSkipFinishWait,
        skipFinishWaitToResult,
        handleStageCanvasPointerDown,
        syncFinishSkipHintUI,
        openResultModal,
        syncLiveResultModal,
        stepResultLive,
        returnToHome,
        onAllRacersFinished,
        appState,
      };
      if (typeof window !== "undefined") window.__YUZU_DERBY__ = PUBLIC_API;
      if (typeof globalThis !== "undefined") globalThis.__YUZU_DERBY__ = PUBLIC_API;

      function init() {
        prepareMatch(appState.currentSeed);
        bindUiEvents();
        resizeCanvasToStage();
        measureHomeOshiCenter();
        if (typeof window !== "undefined") {
          window.addEventListener("resize", () => {
            resizeCanvasToStage();
            measureHomeOshiCenter();
          });
        }
        AssetStore.load({ resetCache: wasSaveResetThisSession() }).then(() => {
          syncActiveMatchSprites();
          syncHudUI();
          const oshiModal = el("oshiModal");
          if (oshiModal && !oshiModal.classList.contains("is-hidden")) {
            renderOshiGrid();
          }
        }).catch(() => {});
        if (!appState.save.tutorialCompleted) {
          openOshiModal({ onboarding: true, isReplay: false });
        }
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(() => measureHomeOshiCenter());
          appState.rafId = requestAnimationFrame(tickFrame);
        }
      }

      if (typeof document !== "undefined" && document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
      } else {
        init();
      }
