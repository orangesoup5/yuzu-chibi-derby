      // ============================================================
      // 06_app_controller.js — State Machine, 18 Tracks, Collect/TouchBox, Dual Ranks & Author Workshop (M3)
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

      const CAM_MODES = ["auto", "leader", "oshi"];
      const CAM_LABELS = {
        auto: "🎥 导播：智能",
        leader: "🎥 导播：领跑",
        oshi: "🎥 导播：我推",
      };

      const RANK_ROW_HEIGHT = 27;

      const DEMO_LEADERBOARD_PLAYERS = [
        { name: "樱羽团长", charId: "yoshino", collected: 14, total: 29, daily: 4, weekly: 12, monthly: 24 },
        { name: "穗织茶客", charId: "murasame", collected: 12, total: 21, daily: 3, weekly: 9, monthly: 18 },
        { name: "夜宴观察员", charId: "nene", collected: 10, total: 17, daily: 2, weekly: 7, monthly: 14 },
        { name: "甜点应援团", charId: "meguru", collected: 8, total: 12, daily: 2, weekly: 5, monthly: 10 },
        { name: "云端小天使", charId: "noa", collected: 6, total: 8, daily: 1, weekly: 3, monthly: 6 },
      ];

      const appState = {
        save: loadSaveState(),
        phase: "pre", // "pre" | "racing" | "finished"
        currentSeed: generateMatchSeed(),
        currentTrack: TRACK_M1_SHOWCASE,
        world: null,
        fxState: createFxState(123456),
        camState: createCameraState(),
        pendingOshiId: null,
        oshiFilterWork: "all",
        trackFilterTheme: "all",
        collectFilter: "all",
        activeTouchCharId: null,
        lastTouchLine: "",
        rankTab: "char", // "char" | "player"
        rankWorkFilter: "all",
        rankPeriod: "total", // "total" | "daily" | "weekly" | "monthly"
        wsTab: "assets", // "assets" | "audio" | "pack"
        wsCharId: "murasame",
        wsClearConfirmUntil: 0,
        wsSlimPack: null,
        wsExportBusy: false,
        wsFullForceUntil: 0,
        wsShareForceUntil: 0,
        lastTimeMs: 0,
        accumSec: 0,
        rafId: 0,
        rankTick: 0,
        // Pooled DOM state for smooth live rank strip
        rankRowsById: new Map(),
        railDotsById: new Map(),
        lastRankById: new Map(),
        deltaFlashById: new Map(),
        pooledWorldSeed: -1,
      };

      appState.currentTrack = getTrackById(appState.save.trackId);
      AudioBus.configureFromSave(appState.save);

      function isSpeedToggleUnlocked() {
        return (Number(appState.save.completedMatches) || 0) >= 2;
      }

      function getEffectiveSpeedMul() {
        if (!isSpeedToggleUnlocked()) return 1;
        return appState.save.speedMul === 2 ? 2 : 1;
      }

      function syncBondTitlesOnWorld() {
        if (!appState.world || !Array.isArray(appState.world.racers)) return;
        for (const r of appState.world.racers) {
          const wins = appState.save.oshiWins[r.charId] || 0;
          r.bondTitle = getBondTitle(r.char, wins);
        }
      }

      function syncSpeedToggleUI() {
        const btn = el("btnSpeedToggle");
        if (!btn) return;
        const unlocked = isSpeedToggleUnlocked();
        const mul = getEffectiveSpeedMul();
        if (!unlocked) {
          appState.save.speedMul = 1;
          btn.hidden = true;
          btn.classList.add("is-hidden");
          btn.classList.remove("is-2x");
          btn.textContent = "⏩ 1x";
        } else {
          btn.hidden = false;
          btn.classList.remove("is-hidden");
          btn.classList.toggle("is-2x", mul === 2);
          btn.textContent = mul === 2 ? "⏩ 2x" : "⏩ 1x";
        }
      }

      function syncAudioMuteUI() {
        const btn = el("btnAudioMute");
        if (!btn) return;
        const muted = !!appState.save.audioMuted;
        btn.textContent = muted ? "🔇" : "🔊";
        btn.classList.toggle("is-muted", muted);
        btn.title = muted ? "当前静音（点击开启）" : "点击静音";
      }

      function setActiveTopTab(activeId) {
        for (const id of ["tabBtnRace", "tabBtnCollect", "tabBtnRank", "tabBtnWorkshop"]) {
          const b = el(id);
          if (b) b.classList.toggle("active", id === activeId);
        }
      }

      function syncHudUI() {
        const matchNo = (Number(appState.save.completedMatches) || 0) + 1;
        const oshi = getCharacterById(appState.save.oshiId);
        const collected = getCollectedCount(appState.save);
        const track = appState.currentTrack;

        const badgeMatch = el("badgeMatchNo");
        const badgeSeed = el("badgeSeed");
        const badgeTrack = el("badgeTrackName");
        const btnOshiHud = el("btnPickOshiHud");
        const btnCoinsHud = el("btnCoinsHud");
        const btnCam = el("btnCamMode");
        const tabCollect = el("tabBtnCollect");
        const preBar = el("preMatchBar");
        const progPill = el("progressPill");
        const tipPill = el("stageTipPill");
        const dirBadge = el("directorBadge");

        if (badgeMatch) badgeMatch.textContent = `第 ${matchNo} 局`;
        if (badgeSeed) badgeSeed.textContent = `🎲 #${appState.currentSeed}`;
        if (badgeTrack) badgeTrack.textContent = `🗺 ${track.name} · ${track.styleShort}`;
        if (btnOshiHud) {
          const wins = appState.save.oshiWins[oshi.id] || 0;
          btnOshiHud.textContent = `💖 我推：${oshi.name} · ${getBondTitle(oshi, wins)}`;
        }
        if (btnCoinsHud) {
          const coins = Math.max(0, Math.floor(Number(appState.save.coins) || 0));
          btnCoinsHud.textContent = `🪙 ${coins}`;
          btnCoinsHud.classList.toggle("can-upgrade", canAffordAnyUpgrade(appState.save));
        }
        if (btnCam) {
          const cm = CAM_LABELS[appState.save.camMode] ? appState.save.camMode : "auto";
          btnCam.textContent = CAM_LABELS[cm];
        }
        if (tabCollect) {
          tabCollect.textContent = `💝 收集 ${collected}/${ROSTER.length}`;
        }
        if (preBar) preBar.classList.toggle("is-hidden", appState.phase !== "pre");
        if (progPill) progPill.classList.toggle("is-hidden", appState.phase !== "racing");
        if (tipPill) tipPill.classList.toggle("is-hidden", appState.phase === "racing");
        if (dirBadge) {
          dirBadge.classList.toggle("is-hidden", appState.phase !== "racing");
          dirBadge.textContent = appState.camState.directorLabel || "🎬 智能导播";
        }
        syncBondTitlesOnWorld();
        syncAudioMuteUI();
        syncSpeedToggleUI();
        renderLiveRankStrip(true);
      }

      function rebuildRankPool() {
        const list = el("liveRankList");
        const rail = el("miniTrackDots");
        if (!list || !appState.world) return;
        list.innerHTML = "";
        if (rail) rail.innerHTML = "";
        appState.rankRowsById.clear();
        appState.railDotsById.clear();
        appState.lastRankById.clear();
        appState.deltaFlashById.clear();
        appState.pooledWorldSeed = appState.currentSeed;

        const racers = appState.world.racers || [];
        list.style.height = `${racers.length * RANK_ROW_HEIGHT}px`;

        racers.forEach((r, idx) => {
          const row = document.createElement("div");
          row.className = "rank-item";
          row.style.transform = `translateY(${idx * RANK_ROW_HEIGHT}px)`;

          const fill = document.createElement("span");
          fill.className = "rank-fill";
          fill.style.background = r.isOshi ? "rgba(245, 158, 11, 0.24)" : `${r.char.color}24`;

          const no = document.createElement("span");
          no.className = "rank-no";

          const dot = document.createElement("span");
          dot.className = "rank-dot";
          dot.style.background = r.char.color;

          const name = document.createElement("span");
          name.className = "rank-name";
          name.textContent = r.char.shortName;

          const tag = document.createElement("span");
          tag.className = "rank-tag";

          row.appendChild(fill);
          row.appendChild(no);
          row.appendChild(dot);
          row.appendChild(name);
          row.appendChild(tag);
          list.appendChild(row);

          appState.rankRowsById.set(r.id, { row, fill, no, tag });
          appState.lastRankById.set(r.id, idx + 1);

          if (rail) {
            const pip = document.createElement("span");
            pip.className = r.isOshi ? "rail-pip is-oshi" : "rail-pip";
            pip.style.background = r.char.color;
            rail.appendChild(pip);
            appState.railDotsById.set(r.id, pip);
          }
        });
      }

      function renderLiveRankStrip(force = false) {
        const list = el("liveRankList");
        if (!list || !appState.world) return;
        if (force || appState.pooledWorldSeed !== appState.currentSeed || appState.rankRowsById.size !== appState.world.racers.length) {
          rebuildRankPool();
        }
        const sorted = getSortedStandings(appState.world);
        const startY = appState.world.track.spawnY || 112;
        const finishY = appState.world.track.finishY || 7800;
        const spanY = Math.max(100, finishY - startY);
        const now = appState.world.simTime || 0;

        sorted.forEach((r, i) => {
          const rank = i + 1;
          const prevRank = appState.lastRankById.get(r.id) || rank;
          if (rank !== prevRank && appState.phase === "racing") {
            appState.deltaFlashById.set(r.id, { dir: rank < prevRank ? "up" : "down", until: now + 1.1 });
          }
          appState.lastRankById.set(r.id, rank);

          const entry = appState.rankRowsById.get(r.id);
          if (entry) {
            const pct = r.finished ? 100 : Math.max(0, Math.min(99, ((r.y - startY) / spanY) * 100));
            entry.row.style.transform = `translateY(${i * RANK_ROW_HEIGHT}px)`;
            entry.row.classList.toggle("is-oshi", !!r.isOshi);
            entry.row.classList.toggle("is-finished", !!r.finished);
            entry.fill.style.width = `${pct.toFixed(1)}%`;
            entry.no.className = rank <= 3 ? `rank-no top${rank}` : "rank-no";
            entry.no.textContent = `${rank}`;

            const flash = appState.deltaFlashById.get(r.id);
            if (r.finished && r.finishTime !== null) {
              entry.tag.className = "rank-tag is-time";
              entry.tag.textContent = `${r.finishTime.toFixed(1)}s`;
            } else if (r.carriedByBubbleId !== null) {
              entry.tag.className = "rank-tag";
              entry.tag.textContent = "🫧";
            } else if (flash && now < flash.until) {
              entry.tag.className = flash.dir === "up" ? "rank-tag is-up" : "rank-tag is-down";
              entry.tag.textContent = flash.dir === "up" ? "▲" : "▼";
            } else {
              entry.tag.className = "rank-tag";
              entry.tag.textContent = r.isOshi ? "推" : "";
            }
          }

          const pip = appState.railDotsById.get(r.id);
          if (pip) {
            const frac = r.finished ? 1 : Math.max(0, Math.min(1, (r.y - startY) / spanY));
            pip.style.top = `${(frac * 100).toFixed(1)}%`;
            pip.style.zIndex = r.isOshi ? "4" : `${1 + (7 - rank)}`;
          }
        });
      }

      function syncActiveMatchSprites() {
        if (appState.world && Array.isArray(appState.world.racers)) {
          AssetStore.hydrateMatchSprites(appState.world.racers.map((r) => r.charId));
        }
      }

      function prepareMatch(newSeed, trackOverride) {
        if (trackOverride) {
          appState.currentTrack = trackOverride;
          appState.save.trackId = trackOverride.id;
          persistSaveState(appState.save);
        }
        if (newSeed !== undefined) appState.currentSeed = newSeed;
        const lineup = buildMatchLineup(ROSTER, appState.save.oshiId, appState.currentSeed);
        appState.world = createMatchWorld(appState.currentTrack, lineup, appState.currentSeed);
        appState.fxState = createFxState(appState.currentSeed);
        appState.camState = createCameraState();
        appState.phase = "pre";
        appState.accumSec = 0;
        syncActiveMatchSprites();
        syncHudUI();
      }

      function startRace() {
        if (appState.phase === "racing") return;
        if (!appState.world || appState.phase === "finished") {
          prepareMatch(generateMatchSeed());
        }
        const oid = appState.save.oshiId;
        appState.save.oshiMatchCounts[oid] = (appState.save.oshiMatchCounts[oid] || 0) + 1;
        persistSaveState(appState.save);
        appState.phase = "racing";
        appState.accumSec = 0;
        if (!appState.save.audioMuted && !appState.save.bgmMuted) {
          AudioBus.startBgm();
        }
        syncHudUI();
      }

      function onAllRacersFinished() {
        if (appState.phase === "finished") return;
        appState.phase = "finished";
        appState.save.completedMatches = (Number(appState.save.completedMatches) || 0) + 1;

        const sorted = getSortedStandings(appState.world);
        const champ = sorted[0];
        let promotedInfo = null;
        const oshiIdx = sorted.findIndex((r) => r.isOshi);
        const oshiRank = oshiIdx >= 0 ? oshiIdx + 1 : sorted.length;
        const coinReward = getRankCoinReward(oshiRank);
        appState.save.coins = Math.max(0, Math.floor(Number(appState.save.coins) || 0)) + coinReward;
        appState.save.totalCoinsEarned = Math.max(0, Math.floor(Number(appState.save.totalCoinsEarned) || 0)) + coinReward;
        const coinInfo = {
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
            const prevTier = getBondTierIndex(prevOshiWins);
            const nextOshiWins = prevOshiWins + 1;
            const nextTier = getBondTierIndex(nextOshiWins);
            appState.save.oshiWins[champ.charId] = nextOshiWins;
            appState.save.totalOshiWins = (appState.save.totalOshiWins || 0) + 1;
            bumpPeriodWins(appState.save, 1);
            if (nextTier > prevTier) {
              promotedInfo = {
                char: champ.char,
                fromTitle: getBondTitle(champ.char, prevOshiWins),
                toTitle: getBondTitle(champ.char, nextOshiWins),
                newWins: nextOshiWins,
              };
            }
          }
        }
        persistSaveState(appState.save);
        syncHudUI();
        openResultModal(sorted, promotedInfo, coinInfo);
      }

      function openResultModal(sorted, promotedInfo = null, coinInfo = null) {
        const modal = el("resultModal");
        const banner = el("resultBanner");
        const main = el("resultBannerMain");
        const sub = el("resultBannerSub");
        const coinBanner = el("resultCoinBanner");
        const promo = el("bondPromoBanner");
        const list = el("resultList");
        if (!modal || !list) return;

        const champ = sorted[0];
        const oshiWon = !!(champ && champ.isOshi);
        if (banner) banner.classList.toggle("oshi-win", oshiWon);
        if (main) {
          main.textContent = champ
            ? (oshiWon ? `🎉 我推「${champ.char.name}」强势夺冠！` : `👑 本局冠军：${champ.char.name}`)
            : "完赛结算";
        }
        if (sub) {
          const collected = getCollectedCount(appState.save);
          const unlockNote = isSpeedToggleUnlocked()
            ? "已解锁 2x 倍速"
            : `再完赛 ${Math.max(0, 2 - appState.save.completedMatches)} 局解锁 2x 倍速`;
          sub.textContent = `${appState.currentTrack.name} · ${unlockNote} · 全收集 ${collected}/${ROSTER.length}`;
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
        if (promo) {
          if (promotedInfo) {
            promo.textContent = `✨ 羁绊晋升！${promotedInfo.char.name}「${promotedInfo.fromTitle} → ${promotedInfo.toTitle}」（赛场名牌已更新）`;
            promo.classList.remove("is-hidden");
          } else {
            promo.classList.add("is-hidden");
          }
        }

        list.innerHTML = sorted.map((r, i) => {
          const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}`;
          const tText = r.finishTime !== null ? `${r.finishTime.toFixed(2)}s` : "--";
          const oshiTag = r.isOshi ? " 💖我推" : "";
          return `<div class="result-row ${r.isOshi ? "is-oshi" : ""}"><span class="result-row-rank">${medal}</span><span class="rank-dot" style="background:${r.char.color}"></span><span class="result-row-name">${escHtml(r.char.name)}${oshiTag}</span><span class="result-row-time">${tText}</span></div>`;
        }).join("");

        modal.classList.remove("is-hidden");
      }

      function closeAllOverlays() {
        for (const id of ["trackModal", "oshiModal", "resultModal", "upgradeModal", "collectModal", "rankModal", "workshopDrawer"]) {
          closeModal(id);
        }
        syncActiveMatchSprites();
        setActiveTopTab("tabBtnRace");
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

        if (collectText) collectText.textContent = `👑 全收集进度：${getCollectedCount(appState.save)} / ${ROSTER.length}`;
        if (slotText) slotText.textContent = `已注册 ${ROSTER.length} 槽`;

        const filter = appState.oshiFilterWork;
        const shown = filter === "all" ? ROSTER : ROSTER.filter((c) => c.workId === filter);
        grid.innerHTML = shown.map((c) => {
          const selected = c.id === appState.pendingOshiId;
          const wm = getWorkMeta(c.workId);
          const wins = appState.save.charWins[c.id] || 0;
          return `<button type="button" class="oshi-card ${selected ? "selected" : ""}" data-char-id="${escHtml(c.id)}">
            ${wins > 0 ? `<span class="oshi-crown" title="夺冠 ${wins} 次">👑${wins}</span>` : ""}
            ${avatarInnerHtml(c)}
            <span class="oshi-name">${escHtml(c.name)}</span>
            <span class="oshi-work">${escHtml(wm.shortName)}</span>
          </button>`;
        }).join("");

        grid.querySelectorAll("[data-char-id]").forEach((btn) => {
          btn.addEventListener("click", () => {
            appState.pendingOshiId = btn.getAttribute("data-char-id");
            renderOshiGrid();
          });
        });
      }

      function renderTrackGrid() {
        const grid = el("trackGrid");
        const summary = el("trackSummaryText");
        if (!grid) return;

        const filter = appState.trackFilterTheme;
        const shown = getTracksByTheme(filter);
        if (summary) summary.textContent = `共 ${TRACKS.length} 条长赛道（6大主题 × 3流派） · 当前显示 ${shown.length} 条`;

        grid.innerHTML = shown.map((t) => {
          const active = t.id === appState.currentTrack.id;
          const th = TRACK_THEMES[t.theme] || TRACK_THEMES.sakura;
          const st = TRACK_STYLES[t.style] || TRACK_STYLES.chaos;
          return `<button type="button" class="track-card ${active ? "selected" : ""}" data-track-id="${escHtml(t.id)}">
            <div class="track-swatch" style="background:linear-gradient(135deg, ${t.bgStops[0]}, ${t.bgStops[2] || t.bgStops[1]}); border-color:${t.railAccent};">
              <span class="track-pill" style="background:${th.badgeBg}; color:${th.badgeColor};">${escHtml(th.name)}</span>
              <span class="track-pill" style="background:${st.badgeBg}; color:${st.badgeColor};">${escHtml(st.name)}</span>
            </div>
            <div class="track-card-title">${escHtml(t.name)}</div>
            <div class="track-card-desc">${escHtml(t.desc)}</div>
            <div class="track-card-meta">${t.hazardTypes.length} 种机关 · ${t.zones.length} 赛段 · ${escHtml(t.targetSec)}</div>
          </button>`;
        }).join("");

        grid.querySelectorAll("[data-track-id]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const chosen = getTrackById(btn.getAttribute("data-track-id"));
            closeModal("trackModal");
            prepareMatch(generateMatchSeed(), chosen);
          });
        });
      }

      // ============================================================
      // M3: Full Collection & 3③ Portrait TouchBox & 3⑤ Bond Title
      // ============================================================

      function getTotalTouches() {
        return Object.values(appState.save.touchCounts || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
      }

      function renderCollectGrid() {
        const gridView = el("collectGridView");
        const touchView = el("touchBoxView");
        const btnSetOshi = el("btnTouchSetOshi");
        const grid = el("collectCardGrid");
        const sumMain = el("collectSummaryMain");
        const sumSub = el("collectSummarySub");
        const fill = el("collectProgressFill");
        const title = el("collectModalTitle");
        if (!grid) return;

        if (gridView) gridView.classList.remove("is-hidden");
        if (touchView) touchView.classList.add("is-hidden");
        if (btnSetOshi) btnSetOshi.classList.add("is-hidden");
        if (title) title.textContent = "💝 全收集图鉴 · 私房语音盒";

        const collected = getCollectedCount(appState.save);
        const pct = Math.round((collected / Math.max(1, ROSTER.length)) * 100);
        if (sumMain) sumMain.textContent = `全收集进度：${collected} / ${ROSTER.length}（${pct}%）`;
        if (sumSub) sumSub.textContent = `累计摸摸 ${getTotalTouches()} 次`;
        if (fill) fill.style.width = `${pct}%`;

        const f = appState.collectFilter;
        const shown = ROSTER.filter((c) => {
          const wins = appState.save.charWins[c.id] || 0;
          if (f === "all") return true;
          if (f === "unlocked") return wins > 0;
          if (f === "locked") return wins <= 0;
          return c.workId === f;
        });

        grid.innerHTML = shown.map((c) => {
          const wins = appState.save.charWins[c.id] || 0;
          const oshiWins = appState.save.oshiWins[c.id] || 0;
          const unlocked = wins > 0;
          const badgeText = unlocked ? getBondTitle(c, oshiWins) : "待点亮";
          return `<button type="button" class="collect-card ${unlocked ? "unlocked" : ""}" data-touch-char="${escHtml(c.id)}">
            ${unlocked ? `<span class="oshi-crown">👑${wins}</span>` : ""}
            ${avatarInnerHtml(c)}
            <span class="oshi-name">${escHtml(c.shortName)}</span>
            <span class="collect-badge-tiny">${escHtml(badgeText)}</span>
          </button>`;
        }).join("");

        grid.querySelectorAll("[data-touch-char]").forEach((btn) => {
          btn.addEventListener("click", () => {
            openTouchBox(btn.getAttribute("data-touch-char"));
          });
        });
      }

      function openTouchBox(charId) {
        const char = getCharacterById(charId);
        if (!char) return;
        appState.activeTouchCharId = char.id;
        const gridView = el("collectGridView");
        const touchView = el("touchBoxView");
        const box = el("touchBoxContent");
        const btnSetOshi = el("btnTouchSetOshi");
        const title = el("collectModalTitle");
        if (!box) return;

        if (gridView) gridView.classList.add("is-hidden");
        if (touchView) touchView.classList.remove("is-hidden");
        if (btnSetOshi) btnSetOshi.classList.remove("is-hidden");
        if (title) title.textContent = `💗 ${char.name} · 私房语音盒`;

        const wins = appState.save.charWins[char.id] || 0;
        const oshiWins = appState.save.oshiWins[char.id] || 0;
        const touches = appState.save.touchCounts[char.id] || 0;
        const tier = getBondTierIndex(oshiWins);
        const nextNeed = getBondNextThreshold(oshiWins);
        const curTitle = getBondTitle(char, oshiWins);
        const wm = getWorkMeta(char.workId);
        const lines = char.touchLines || ["你好呀！"];
        const shownLine = appState.lastTouchLine || lines[0];

        const portraitHtml = char.portraitDataUrl
          ? `<img src="${char.portraitDataUrl}" alt="${escHtml(char.name)}" class="touch-portrait-img" />`
          : `<span class="touch-portrait-placeholder-emblem" style="background:${escHtml(char.color)}">${escHtml(char.emblem)}</span>
             <div style="font-size:12px;font-weight:900;color:#475569;">${escHtml(char.name)}</div>
             <div style="font-size:9.5px;color:#94a3b8;font-weight:700;">可在「配装」导入正常立绘</div>`;

        const thresholds = [0, 1, 3, 5];
        const stepsHtml = thresholds.map((need, idx) => {
          const reached = idx <= tier;
          return `<div class="bond-step ${reached ? "reached" : ""}"><div>${need}胜</div><div>${escHtml(char.bondTitles[idx] || DEFAULT_BOND_TITLES[idx])}</div></div>`;
        }).join("");

        const voiceRowsHtml = VOICE_CHANNELS.map((ch) => {
          const clips = (char.voices && char.voices[ch]) || [];
          const status = clips.length > 0 ? `已导入 ${clips.length} 条` : "占位音试听";
          return `<div class="voice-box-row">
            <span><strong>${escHtml(VOICE_CHANNEL_LABELS[ch])}</strong> · <span style="color:#64748b;font-size:10.5px;">${status}</span></span>
            <button type="button" class="voice-play-btn" data-audition-ch="${ch}">▶ 试听</button>
          </div>`;
        }).join("");

        box.innerHTML = `
          <div class="touch-stage" id="touchStageTrigger" role="button" tabindex="0">
            <div class="touch-portrait-frame" id="touchPortraitFrame">${portraitHtml}</div>
            <div class="touch-bubble" id="touchBubbleText">“${escHtml(shownLine)}”</div>
            <div class="touch-hint-pill">👆 轻点立绘摸摸她（已互动 ${touches} 次 · ${wins > 0 ? "已点亮图鉴" : "夺冠1次点亮印章，当前可提前试听"}）</div>
          </div>
          <div class="info-section">
            <h4>👑 羁绊头衔晋升 · 当前「${escHtml(curTitle)}」</h4>
            <div class="info-note">${escHtml(wm.name)} · 累计夺冠 ${wins} 次 · 作为我推夺冠 ${oshiWins} 次${nextNeed !== null ? ` · 再赢 ${nextNeed - oshiWins} 次晋升` : " · 已达最高羁绊！"}</div>
            <div class="bond-steps-row">${stepsHtml}</div>
          </div>
          <div class="info-section">
            <h4>🎧 五路语音盒（点击即刻试听）</h4>
            <div class="mini-list">${voiceRowsHtml}</div>
          </div>`;

        const stage = box.querySelector("#touchStageTrigger");
        if (stage) {
          stage.addEventListener("click", () => {
            const c = getCharacterById(appState.activeTouchCharId);
            const pool = c.touchLines || ["你好呀！"];
            const line = pool[Math.floor(Math.random() * pool.length)];
            appState.lastTouchLine = line;
            appState.save.touchCounts[c.id] = (appState.save.touchCounts[c.id] || 0) + 1;
            persistSaveState(appState.save);
            AudioBus.playVoice(c.id, "touch");

            const bubble = box.querySelector("#touchBubbleText");
            const frame = box.querySelector("#touchPortraitFrame");
            if (bubble) bubble.textContent = `“${line}”`;
            if (frame) {
              frame.classList.remove("is-poked");
              void frame.offsetWidth;
              frame.classList.add("is-poked");
              setTimeout(() => frame.classList.remove("is-poked"), 240);
            }
            const hint = stage.querySelector(".touch-hint-pill");
            if (hint) {
              const w = appState.save.charWins[c.id] || 0;
              hint.textContent = `👆 轻点立绘摸摸她（已互动 ${appState.save.touchCounts[c.id]} 次 · ${w > 0 ? "已点亮图鉴" : "夺冠1次点亮印章，当前可提前试听"}）`;
            }
          });
        }

        box.querySelectorAll("[data-audition-ch]").forEach((btn) => {
          btn.addEventListener("click", () => {
            AudioBus.playVoice(char.id, btn.getAttribute("data-audition-ch"));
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
            const wa = appState.save.charWins[a.id] || 0;
            const wb = appState.save.charWins[b.id] || 0;
            if (wb !== wa) return wb - wa;
            const oa = appState.save.oshiWins[a.id] || 0;
            const ob = appState.save.oshiWins[b.id] || 0;
            if (ob !== oa) return ob - oa;
            return (appState.save.touchCounts[b.id] || 0) - (appState.save.touchCounts[a.id] || 0);
          });
        const maxWin = Math.max(1, sorted[0] ? (appState.save.charWins[sorted[0].id] || 0) : 1);

        list.innerHTML = sorted.map((c, idx) => {
          const wins = appState.save.charWins[c.id] || 0;
          const oshiWins = appState.save.oshiWins[c.id] || 0;
          const touches = appState.save.touchCounts[c.id] || 0;
          const wm = getWorkMeta(c.workId);
          const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`;
          const pct = Math.round((wins / maxWin) * 100);
          const av = c.chibiDataUrl
            ? `<img src="${c.chibiDataUrl}" alt="${escHtml(c.shortName)}" />`
            : escHtml(c.emblem);
          return `<div class="rank-card-row">
            <span class="rank-medal">${medal}</span>
            <span class="rank-avatar-sm${c.chibiDataUrl ? " has-sprite" : ""}"${c.chibiDataUrl ? "" : ` style="background:${escHtml(c.color)}"`}>${av}</span>
            <div class="rank-info-col">
              <div class="rank-name-line"><span>${escHtml(c.name)}</span><span class="demo-tag">${escHtml(wm.shortName)}</span></div>
              <div class="rank-sub-line">我推胜 ${oshiWins} · 摸摸 ${touches} 次 · 「${escHtml(getBondTitle(c, oshiWins))}」</div>
              <div class="rank-mini-bar"><div class="rank-mini-fill" style="width:${pct}%;background:${escHtml(c.color)}"></div></div>
            </div>
            <div class="rank-score-col">
              <div class="rank-score-num">${wins} 冠</div>
              <div class="rank-score-sub">人气热榜</div>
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
        const collected = getCollectedCount(appState.save);
        const myOshiWins = appState.save.oshiWins[oshi.id] || 0;
        const myAv = oshi.chibiDataUrl
          ? `<img src="${oshi.chibiDataUrl}" alt="${escHtml(oshi.shortName)}" />`
          : escHtml(oshi.emblem);

        myCard.innerHTML = `<div class="rank-card-row is-me">
          <span class="rank-medal">💖</span>
          <span class="rank-avatar-sm${oshi.chibiDataUrl ? " has-sprite" : ""}"${oshi.chibiDataUrl ? "" : ` style="background:${escHtml(oshi.color)}"`}>${myAv}</span>
          <div class="rank-info-col">
            <div class="rank-name-line"><span>我（本地存档）</span><span class="demo-tag">${escHtml(getBondTitle(oshi, myOshiWins))}</span></div>
            <div class="rank-sub-line">代表：${escHtml(oshi.name)} · 全收集 ${collected}/${ROSTER.length}</div>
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
          { isMe: true, name: "我（本地存档）", char: oshi, collected, score: myWins, isMock: false },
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
              <div class="rank-sub-line">代表：${escHtml(row.char.shortName)} · 收集 ${row.collected}/${ROSTER.length}</div>
            </div>
            <div class="rank-score-col">
              <div class="rank-score-num">${row.score} 胜</div>
              <div class="rank-score-sub">${periodLabel}</div>
            </div>
          </div>`;
        }).join("");
      }

      // ============================================================
      // M3: Author-Only Visual Asset Import/Export Workshop Drawer
      // ============================================================

      function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("读取文件失败"));
          reader.readAsDataURL(file);
        });
      }

      function probeImageSize(dataUrl) {
        return new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ width: img.naturalWidth || 0, height: img.naturalHeight || 0 });
          img.onerror = () => resolve({ width: 0, height: 0 });
          img.src = dataUrl;
        });
      }

      const activeExportUrls = new Map();

      function nextUiTick() {
        return new Promise((resolve) => setTimeout(resolve, 20));
      }

      function revokeAllExportBlobUrls() {
        for (const url of activeExportUrls.values()) {
          if (url && typeof URL !== "undefined" && URL.revokeObjectURL) {
            try { URL.revokeObjectURL(url); } catch (_) {}
          }
        }
        activeExportUrls.clear();
        const wrap = el("wsExportLinks");
        if (wrap) {
          wrap.innerHTML = "";
          wrap.classList.add("is-hidden");
        }
      }

      function registerExportBlobUrl(slotKey, blob) {
        // Keep at most 1 Blob URL alive in mobile RAM at any time
        revokeAllExportBlobUrls();
        const key = String(slotKey || "default");
        const url = URL.createObjectURL(blob);
        activeExportUrls.set(key, url);
        return url;
      }

      if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        window.addEventListener("beforeunload", () => {
          revokeAllExportBlobUrls();
        });
      }

      function renderPersistentExportLink(slotKey, filename, url, sizeBytes) {
        const wrap = el("wsExportLinks");
        if (!wrap) return;
        wrap.classList.remove("is-hidden");
        const mb = ((Number(sizeBytes) || 0) / (1024 * 1024)).toFixed(2);
        wrap.innerHTML = `<div class="ws-export-link-row"><a href="${escHtml(url)}" download="${escHtml(filename)}" rel="noopener">📎 手动保存 ${escHtml(filename)}（${mb} MB）</a></div>`;
      }

      function triggerBlobDownload(filename, blob, slotKey = filename) {
        const url = registerExportBlobUrl(slotKey, blob);
        renderPersistentExportLink(slotKey, filename, url, blob.size);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.rel = "noopener";
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return url;
      }

      function triggerJsonDownload(filename, obj) {
        const blob = new Blob([JSON.stringify(obj)], { type: "application/octet-stream" });
        return triggerBlobDownload(filename, blob, filename);
      }

      async function shareBlobFile(filename, blob) {
        if (typeof navigator === "undefined" || typeof navigator.share !== "function" || typeof File === "undefined") {
          return { shared: false, reason: "unsupported" };
        }
        // Allocate at most one File wrapper per MIME probe to limit mobile RAM spike
        for (const mime of ["application/json", "text/plain"]) {
          const file = new File([blob], filename, { type: mime });
          if (typeof navigator.canShare === "function") {
            let can = false;
            try { can = navigator.canShare({ files: [file] }); } catch (_) { can = false; }
            if (!can) continue;
          }
          try {
            await navigator.share({ files: [file], title: filename });
            return { shared: true, reason: "ok" };
          } catch (err) {
            if (err && err.name === "AbortError") {
              return { shared: false, reason: "cancelled" };
            }
          }
        }
        return { shared: false, reason: "unsupported" };
      }

      function renderSplitExportList(plans, packOverride = null) {
        const listEl = el("wsSplitExportList");
        if (!listEl) return;
        const doneSet = new Set();
        listEl.classList.remove("is-hidden");
        const headerHtml = `<div class="ws-split-summary">共 ${plans.length} 卷 · 已触发 0 / ${plans.length} 卷（每次只保留最新 1 卷内存，防闪退）</div>`;
        const rowsHtml = plans.map((p, idx) => {
          const mb = (p.approxBytes / (1024 * 1024)).toFixed(2);
          return `<div class="ws-split-row">
            <div class="ws-split-meta">
              <strong>卷 ${p.index}/${p.total}（约 ${mb} MB）</strong>
              <span>${escHtml(p.label)}</span>
            </div>
            <div class="ws-split-actions">
              <button type="button" class="ws-mini-act-btn" data-split-dl="${idx}">⬇ 下载</button>
              <button type="button" class="ws-mini-act-btn" data-split-share="${idx}">📤 分享</button>
            </div>
          </div>`;
        }).join("");
        listEl.innerHTML = headerHtml + rowsHtml;

        const updateSummary = () => {
          const sumEl = listEl.querySelector(".ws-split-summary");
          if (sumEl) {
            sumEl.textContent = `共 ${plans.length} 卷 · 已触发 ${doneSet.size} / ${plans.length} 卷（每次只保留最新 1 卷内存，防闪退）`;
          }
        };

        listEl.querySelectorAll("[data-split-dl]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const plan = plans[Number(btn.getAttribute("data-split-dl"))];
            if (!plan) return;
            const status = el("wsPackStatus");
            try {
              AssetStore.releaseDecodedMedia();
              if (status) status.textContent = `⏳ 正在生成分卷 ${plan.index}/${plan.total}：${plan.fileName}...`;
              await nextUiTick();
              const blob = AssetStore.exportPartBlobFromPack(packOverride, plan, "application/octet-stream");
              triggerBlobDownload(plan.fileName, blob, `split_${plan.index}`);
              doneSet.add(plan.index);
              btn.classList.add("is-done");
              btn.textContent = "✅ 已触发";
              updateSummary();
              if (status) {
                status.textContent = `✅ 分卷 ${plan.index}/${plan.total} 已生成（${(blob.size / (1024 * 1024)).toFixed(2)} MB）。若未弹出下载，请点下方手动保存链接。`;
              }
            } catch (err) {
              if (status) status.textContent = `❌ 分卷 ${plan.index}/${plan.total} 导出失败：${err.message}`;
            }
          });
        });

        listEl.querySelectorAll("[data-split-share]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const plan = plans[Number(btn.getAttribute("data-split-share"))];
            if (!plan) return;
            const status = el("wsPackStatus");
            try {
              AssetStore.releaseDecodedMedia();
              if (status) status.textContent = `⏳ 正在准备分享分卷 ${plan.index}/${plan.total}...`;
              await nextUiTick();
              const blob = AssetStore.exportPartBlobFromPack(packOverride, plan, "application/json");
              const res = await shareBlobFile(plan.fileName, blob);
              if (res.shared) {
                doneSet.add(plan.index);
                btn.classList.add("is-done");
                btn.textContent = "✅ 已分享";
                updateSummary();
                if (status) status.textContent = `✅ 已通过系统分享分卷 ${plan.index}/${plan.total}（${plan.fileName}）。`;
              } else if (res.reason === "cancelled") {
                if (status) status.textContent = `已取消分享分卷 ${plan.index}/${plan.total}。`;
              } else {
                triggerBlobDownload(plan.fileName, new Blob([blob], { type: "application/octet-stream" }), `split_${plan.index}`);
                doneSet.add(plan.index);
                btn.classList.add("is-done");
                btn.textContent = "✅ 已转下载";
                updateSummary();
                if (status) status.textContent = `ℹ 当前浏览器不支持系统分享，已为分卷 ${plan.index}/${plan.total} 生成手动下载链接。`;
              }
            } catch (err) {
              if (status) status.textContent = `❌ 分卷 ${plan.index}/${plan.total} 分享失败：${err.message}`;
            }
          });
        });
      }

      function renderWorkshop() {
        const panes = {
          assets: el("wsPaneAssets"),
          audio: el("wsPaneAudio"),
          pack: el("wsPanePack"),
        };
        for (const [k, node] of Object.entries(panes)) {
          if (node) node.classList.toggle("is-hidden", k !== appState.wsTab);
        }
        const tabBar = el("workshopTabBar");
        if (tabBar) {
          tabBar.querySelectorAll("[data-ws-tab]").forEach((b) => {
            b.classList.toggle("active", b.getAttribute("data-ws-tab") === appState.wsTab);
          });
        }
        if (appState.wsTab === "assets") renderWorkshopAssetsPane();
        else if (appState.wsTab === "audio") renderWorkshopAudioPane(AudioBus.getTelemetry());
        else {
          AssetStore.releaseDecodedMedia();
          renderWorkshopPackPane();
        }
      }

      function renderWorkshopAssetsPane() {
        const sel = el("wsCharSelect");
        const content = el("wsCharAssetsContent");
        if (!sel || !content) return;

        if (!ROSTER.some((c) => c.id === appState.wsCharId)) appState.wsCharId = ROSTER[0].id;
        sel.innerHTML = ROSTER.map((c) => {
          const wm = getWorkMeta(c.workId);
          return `<option value="${escHtml(c.id)}" ${c.id === appState.wsCharId ? "selected" : ""}>${escHtml(c.name)}（${escHtml(wm.shortName)}）</option>`;
        }).join("");

        const char = getCharacterById(appState.wsCharId);
        const entry = AssetStore.getEntry(char.id) || { voices: {} };
        const imgSlots = [
          { key: "chibi", label: "Q版透明贴图", data: entry.chibi },
          { key: "slimeDiff", label: "史莱姆差分", data: entry.slimeDiff },
          { key: "portrait", label: "正常合规立绘", data: entry.portrait },
        ];
        const exprSlots = EXPR_SLOT_META.map((m) => ({
          key: m.key,
          label: m.label,
          data: entry[m.key] || null,
        }));

        const renderImgSlotCard = (s) => {
          const warn = s.data && (s.data.width > 2048 || s.data.height > 2048);
          const meta = s.data ? `${s.data.width || "?"}×${s.data.height || "?"}${warn ? " ⚠超2048" : ""}` : "未导入";
          return `<div class="ws-img-slot">
            <div style="font-size:10px;font-weight:900;">${s.label}</div>
            <div class="ws-img-preview" data-preview-slot="${s.key}">占位</div>
            <div class="ws-slot-meta ${warn ? "warn" : ""}">${meta}</div>
            <div style="display:flex;gap:3px;">
              <label class="ws-file-btn compact" for="inpImg_${s.key}">传图</label>
              <input type="file" id="inpImg_${s.key}" data-img-slot="${s.key}" accept="image/*" class="is-hidden" />
              ${s.data ? `<button type="button" class="ws-del-btn" data-clear-img="${s.key}">删</button>` : ""}
            </div>
          </div>`;
        };
        const imgHtml = imgSlots.map(renderImgSlotCard).join("");
        const exprHtml = exprSlots.map(renderImgSlotCard).join("");

        const voiceBlocksHtml = VOICE_CHANNELS.map((ch) => {
          const clips = (entry.voices && entry.voices[ch]) || [];
          const rows = clips.map((cl) => `<div class="ws-clip-row">
            <input type="text" value="${escHtml(cl.label || cl.fileName || "")}" data-clip-label="${escHtml(cl.id)}" data-clip-ch="${ch}" />
            <button type="button" class="voice-play-btn" data-ws-play-ch="${ch}" data-ws-play-id="${escHtml(cl.id)}">▶</button>
            <button type="button" class="ws-del-btn" data-ws-del-ch="${ch}" data-ws-del-id="${escHtml(cl.id)}">×</button>
          </div>`).join("");
          return `<div class="ws-voice-block">
            <div class="ws-voice-head">
              <span>${escHtml(VOICE_CHANNEL_LABELS[ch])}（${clips.length} 条）</span>
              <span style="display:flex;gap:4px;">
                <button type="button" class="voice-play-btn" data-ws-audition="${ch}">试听</button>
                <label class="ws-file-btn compact" for="inpVoice_${ch}">＋多选上传</label>
                <input type="file" id="inpVoice_${ch}" data-voice-ch="${ch}" accept="audio/*" multiple class="is-hidden" />
              </span>
            </div>
            ${rows || `<div style="font-size:10px;color:#94a3b8;">暂无真实语音（当前使用占位音）</div>`}
          </div>`;
        }).join("");

        const bt = char.bondTitles || DEFAULT_BOND_TITLES;
        content.innerHTML = `
          <div class="ws-card">
            <div class="ws-card-title">🖼 图片贴图槽（${escHtml(char.name)}）</div>
            <div class="ws-img-slots">${imgHtml}</div>
          </div>
          <div class="ws-card">
            <div class="ws-card-title">🎭 四表情贴图槽（${escHtml(char.name)}）</div>
            <div class="info-note" style="margin-bottom:6px;">常态 / 慌张 / 搞怪 / 不语 · 仅开放导入导出通道，暂不绑定触发条件</div>
            <div class="ws-img-slots cols-2">${exprHtml}</div>
          </div>
          <div class="ws-card">
            <div class="ws-card-title">🎤 五路语音槽（支持多文件同时导入）</div>
            ${voiceBlocksHtml}
          </div>
          <div class="ws-card">
            <div class="ws-card-title">✨ 羁绊头衔（0/1/3/5胜）&amp; 摸摸台词</div>
            <div class="ws-form-grid">
              <input type="text" class="ws-input" id="wsBond0" value="${escHtml(bt[0])}" placeholder="0胜头衔" />
              <input type="text" class="ws-input" id="wsBond1" value="${escHtml(bt[1])}" placeholder="1胜头衔" />
              <input type="text" class="ws-input" id="wsBond2" value="${escHtml(bt[2])}" placeholder="3胜头衔" />
              <input type="text" class="ws-input" id="wsBond3" value="${escHtml(bt[3])}" placeholder="5胜头衔" />
            </div>
            <textarea class="ws-textarea" id="wsTouchLines" placeholder="每行一句日常合规摸摸台词">${escHtml((char.touchLines || []).join("\n"))}</textarea>
            <div class="ws-btn-row"><button type="button" class="ws-action-btn primary" id="btnWsSaveMeta">保存头衔与台词</button></div>
          </div>`;

        // Attach preview images via DOM API instead of interpolating huge data URLs into innerHTML
        for (const s of [...imgSlots, ...exprSlots]) {
          const src = s.data && (s.data.dataUrl || (s.data.url ? String(s.data.url).split("/").map(encodeURIComponent).join("/") : null));
          if (!src) continue;
          const box = content.querySelector(`[data-preview-slot="${s.key}"]`);
          if (!box) continue;
          box.textContent = "";
          const img = document.createElement("img");
          img.decoding = "async";
          img.loading = "lazy";
          img.alt = s.label;
          img.src = src;
          box.appendChild(img);
        }

        content.querySelectorAll("[data-img-slot]").forEach((inp) => {
          inp.addEventListener("change", async () => {
            const file = inp.files && inp.files[0];
            if (!file) return;
            const slot = inp.getAttribute("data-img-slot");
            const dataUrl = await readFileAsDataUrl(file);
            const dim = await probeImageSize(dataUrl);
            await AssetStore.setCharImage(char.id, slot, { fileName: file.name, mime: file.type, width: dim.width, height: dim.height, dataUrl });
            syncHudUI();
            renderWorkshopAssetsPane();
          });
        });
        content.querySelectorAll("[data-clear-img]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            await AssetStore.setCharImage(char.id, btn.getAttribute("data-clear-img"), null);
            syncHudUI();
            renderWorkshopAssetsPane();
          });
        });
        content.querySelectorAll("[data-voice-ch]").forEach((inp) => {
          inp.addEventListener("change", async () => {
            const ch = inp.getAttribute("data-voice-ch");
            const files = Array.from(inp.files || []);
            for (const f of files) {
              const dataUrl = await readFileAsDataUrl(f);
              const cleanName = f.name.replace(/\.[^.]+$/, "");
              await AssetStore.addCharVoice(char.id, ch, {
                id: `v_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                fileName: f.name,
                label: cleanName,
                transcript: cleanName,
                mime: f.type,
                dataUrl,
              });
            }
            renderWorkshopAssetsPane();
          });
        });
        content.querySelectorAll("[data-clip-label]").forEach((inp) => {
          inp.addEventListener("change", async () => {
            await AssetStore.updateVoiceLabel(char.id, inp.getAttribute("data-clip-ch"), inp.getAttribute("data-clip-label"), inp.value);
          });
        });
        content.querySelectorAll("[data-ws-play-id]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const ch = btn.getAttribute("data-ws-play-ch");
            const id = btn.getAttribute("data-ws-play-id");
            const clip = (char.voices[ch] || []).find((x) => x.id === id);
            AudioBus.playVoice(char.id, ch, null, clip || null);
          });
        });
        content.querySelectorAll("[data-ws-audition]").forEach((btn) => {
          btn.addEventListener("click", () => AudioBus.playVoice(char.id, btn.getAttribute("data-ws-audition")));
        });
        content.querySelectorAll("[data-ws-del-id]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            await AssetStore.removeCharVoice(char.id, btn.getAttribute("data-ws-del-ch"), btn.getAttribute("data-ws-del-id"));
            renderWorkshopAssetsPane();
          });
        });
        const btnSaveMeta = content.querySelector("#btnWsSaveMeta");
        if (btnSaveMeta) {
          btnSaveMeta.addEventListener("click", async () => {
            const bondTitles = [
              content.querySelector("#wsBond0").value,
              content.querySelector("#wsBond1").value,
              content.querySelector("#wsBond2").value,
              content.querySelector("#wsBond3").value,
            ];
            const touchLines = content.querySelector("#wsTouchLines").value.split(/\r?\n/);
            await AssetStore.updateCharMeta(char.id, { bondTitles, touchLines });
            syncHudUI();
            btnSaveMeta.textContent = "✅ 已保存头衔与台词";
            setTimeout(() => {
              const b = content.querySelector("#btnWsSaveMeta");
              if (b) b.textContent = "保存头衔与台词";
            }, 1200);
          });
        }
      }

      function renderWorkshopAudioPane(t) {
        const activeEl = el("mxActiveVoices");
        const peakEl = el("mxPeakOverlap");
        const duckPct = el("mxDuckPct");
        const duckFill = el("mxDuckFill");
        const chGrid = el("mxChannelGrid");
        const bgmStatus = el("wsBgmStatus");
        const bgmBtn = el("btnWsToggleBgmPreview");
        const logEl = el("mxEventLog");

        if (activeEl) activeEl.textContent = `当前叠音：${t.activeVoices} 路`;
        if (peakEl) peakEl.textContent = `峰值叠音：${t.peakOverlap} 路`;
        const dPct = Math.round((t.bgmDuckLevel || 1) * 100);
        if (duckPct) duckPct.textContent = `${dPct}%${dPct < 99 ? "（压低中）" : ""}`;
        if (duckFill) duckFill.style.width = `${dPct}%`;
        if (bgmStatus) bgmStatus.textContent = `当前：${t.customBgmLabel}`;
        if (bgmBtn) bgmBtn.textContent = t.bgmPlaying ? "⏸ 停止BGM" : "🎵 试听BGM";
        if (chGrid) {
          chGrid.innerHTML = ["tap", "hazard", "tick", "win"].map((ch) =>
            `<div class="channel-stat-box"><span>${VOICE_CHANNEL_LABELS[ch]}</span><strong>${t.channelCounts[ch] || 0}</strong></div>`
          ).join("");
        }
        if (logEl) {
          logEl.innerHTML = (t.lastEvents || []).slice(0, 6).map((ev) =>
            `<div class="mini-row"><span>${escHtml(ev.charName)} · ${escHtml(VOICE_CHANNEL_LABELS[ev.channel] || ev.channel)}</span><span style="color:#64748b;font-size:10.5px;">叠${ev.activeAfter}</span></div>`
          ).join("") || `<div style="font-size:11px;color:#94a3b8;">尚未触发语音（点击压测按钮体验修罗场叠音）</div>`;
        }
        const slM = el("slMasterVol"), slB = el("slBgmVol"), slV = el("slVoiceVol");
        if (slM) { slM.value = Math.round(t.masterVol * 100); el("valMasterVol").textContent = `${slM.value}%`; }
        if (slB) { slB.value = Math.round(t.bgmVol * 100); el("valBgmVol").textContent = `${slB.value}%`; }
        if (slV) { slV.value = Math.round(t.voiceVol * 100); el("valVoiceVol").textContent = `${slV.value}%`; }
      }

      function renderWorkshopPackPane() {
        const list = el("wsBudgetList");
        if (!list) return;
        const st = AssetStore.getStats();
        const audioMb = (Number(st.voiceMb) || 0) + (Number(st.bgmMb) || 0);
        const isHuge = st.approxMb >= 50;
        list.innerHTML = `
          <div class="mini-row"><span>基础图片贴图</span><span>${st.baseImageCount} / ${st.baseImageSlots}（${(Number(st.baseImageMb) || 0).toFixed(1)} MB）</span></div>
          <div class="mini-row"><span>四表情贴图</span><span>${st.exprImageCount} / ${st.exprImageSlots}（${(Number(st.exprImageMb) || 0).toFixed(1)} MB）${st.oversizedImages > 0 ? ` ⚠${st.oversizedImages}张超2048px` : ""}</span></div>
          <div class="mini-row"><span>语音与 BGM</span><span>${st.voiceCount} 条语音${st.hasBgm ? " + 自定义BGM" : ""}（${audioMb.toFixed(1)} MB）</span></div>
          <div class="mini-row"><span>扩展角色槽</span><span>+${st.customCharCount} 位（总 ${ROSTER.length}）</span></div>
          <div class="mini-row"><span>本地存储占用</span><span>${st.approxMb.toFixed(2)} MB${isHuge ? "（⚠ 超大缓存）" : ""}</span></div>`;

        const warnEl = el("wsPackSizeWarn");
        const btnSlim = el("btnWsExportSlim");
        const btnFull = el("btnWsExportFull");
        if (warnEl) {
          if (isHuge) {
            warnEl.classList.remove("is-hidden");
            warnEl.textContent = `⚠ 当前本地缓存 ${st.approxMb.toFixed(2)} MB（完整 JSON 约 ${(st.approxMb * 1.34).toFixed(0)} MB），超出手机浏览器单文件内存上限！直接点「导出完整配装包」会触发“此页存在问题”闪退。请优先使用「🗜 手机瘦身压缩导出（不改原缓存）」或「🧩 原画安全分卷导出（每卷≤6MB）」。`;
          } else {
            warnEl.classList.add("is-hidden");
            warnEl.textContent = "";
          }
        }
        if (btnSlim && btnFull) {
          btnSlim.classList.toggle("primary", isHuge);
          btnFull.classList.toggle("primary", !isHuge);
        }
      }

      AudioBus.onTelemetry((t) => {
        const drawer = el("workshopDrawer");
        if (drawer && !drawer.classList.contains("is-hidden") && appState.wsTab === "audio") {
          renderWorkshopAudioPane(t);
        }
      });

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

      function openTrackModal() {
        const modal = el("trackModal");
        if (!modal) return;
        renderTrackGrid();
        modal.classList.remove("is-hidden");
      }

      function openOshiModal() {
        const modal = el("oshiModal");
        if (!modal) return;
        appState.pendingOshiId = appState.save.oshiId;
        renderOshiGrid();
        modal.classList.remove("is-hidden");
      }

      function openCollectModal() {
        closeAllOverlays();
        setActiveTopTab("tabBtnCollect");
        appState.lastTouchLine = "";
        renderCollectGrid();
        const modal = el("collectModal");
        if (modal) modal.classList.remove("is-hidden");
      }

      function openRankModal() {
        closeAllOverlays();
        setActiveTopTab("tabBtnRank");
        renderRankModal();
        const modal = el("rankModal");
        if (modal) modal.classList.remove("is-hidden");
      }

      function openWorkshopDrawer() {
        closeAllOverlays();
        setActiveTopTab("tabBtnWorkshop");
        renderWorkshop();
        const drawer = el("workshopDrawer");
        if (drawer) drawer.classList.remove("is-hidden");
      }

      function getOshiCheerConfig(save) {
        return resolveOshiCheerParams({
          dashLevel: save && save.cheerDashLevel ? save.cheerDashLevel : 1,
          rescueLevel: save && save.cheerRescueLevel ? save.cheerRescueLevel : 1,
        });
      }

      function bindCanvasPointer() {
        const canvas = el("derbyCanvas");
        if (!canvas) return;
        canvas.addEventListener("pointerdown", (ev) => {
          if (!appState.world) return;
          const p = clientToWorld(canvas, appState.camState, ev.clientX, ev.clientY);
          handleWorldPointerDown(appState.world, appState.fxState, p.x, p.y, {
            isRacing: appState.phase === "racing",
            cheerConfig: getOshiCheerConfig(appState.save),
          });
        });
      }

      function bindUiEvents() {
        el("btnStartRace")?.addEventListener("click", () => startRace());
        el("btnRerollSeed")?.addEventListener("click", () => prepareMatch(generateMatchSeed()));
        el("btnPreOshi")?.addEventListener("click", () => openOshiModal());
        el("btnPickOshiHud")?.addEventListener("click", () => openOshiModal());
        el("btnCoinsHud")?.addEventListener("click", () => openUpgradeModal());
        el("btnCloseUpgradeModal")?.addEventListener("click", () => closeModal("upgradeModal"));
        el("btnCloseUpgradeFooter")?.addEventListener("click", () => closeModal("upgradeModal"));
        el("badgeTrackName")?.addEventListener("click", () => openTrackModal());
        el("btnPickTrack")?.addEventListener("click", () => openTrackModal());

        el("btnAudioMute")?.addEventListener("click", () => {
          appState.save.audioMuted = !appState.save.audioMuted;
          AudioBus.setMuted(appState.save.audioMuted);
          persistSaveState(appState.save);
          syncAudioMuteUI();
        });

        el("btnRandomTrack")?.addEventListener("click", () => {
          prepareMatch(generateMatchSeed(), pickRandomTrack(appState.currentTrack.id));
        });
        el("btnCloseTrackModal")?.addEventListener("click", () => closeModal("trackModal"));
        el("btnTrackModalRandom")?.addEventListener("click", () => {
          closeModal("trackModal");
          prepareMatch(generateMatchSeed(), pickRandomTrack(appState.currentTrack.id));
        });
        el("trackFilterRow")?.querySelectorAll("[data-theme]").forEach((chip) => {
          chip.addEventListener("click", () => {
            appState.trackFilterTheme = chip.getAttribute("data-theme") || "all";
            el("trackFilterRow").querySelectorAll("[data-theme]").forEach((x) => x.classList.remove("active"));
            chip.classList.add("active");
            renderTrackGrid();
          });
        });

        el("btnCloseOshiModal")?.addEventListener("click", () => closeModal("oshiModal"));
        el("btnConfirmOshi")?.addEventListener("click", () => {
          if (appState.pendingOshiId) {
            appState.save.oshiId = appState.pendingOshiId;
            persistSaveState(appState.save);
          }
          closeModal("oshiModal");
          prepareMatch(generateMatchSeed());
        });
        el("oshiFilterRow")?.querySelectorAll("[data-work]").forEach((chip) => {
          chip.addEventListener("click", () => {
            appState.oshiFilterWork = chip.getAttribute("data-work") || "all";
            el("oshiFilterRow").querySelectorAll("[data-work]").forEach((x) => x.classList.remove("active"));
            chip.classList.add("active");
            renderOshiGrid();
          });
        });

        el("btnCamMode")?.addEventListener("click", () => {
          const curIdx = CAM_MODES.indexOf(appState.save.camMode);
          appState.save.camMode = CAM_MODES[(curIdx + 1) % CAM_MODES.length];
          persistSaveState(appState.save);
          syncHudUI();
        });
        el("btnSpeedToggle")?.addEventListener("click", () => {
          if (!isSpeedToggleUnlocked()) return;
          appState.save.speedMul = appState.save.speedMul === 2 ? 1 : 2;
          persistSaveState(appState.save);
          syncSpeedToggleUI();
        });

        el("btnCloseResultModal")?.addEventListener("click", () => closeModal("resultModal"));
        el("btnResultUpgrade")?.addEventListener("click", () => {
          closeModal("resultModal");
          openUpgradeModal();
        });
        el("btnResultNextRace")?.addEventListener("click", () => {
          closeModal("resultModal");
          prepareMatch(generateMatchSeed());
        });
        el("btnResultChangeOshi")?.addEventListener("click", () => {
          closeModal("resultModal");
          prepareMatch(generateMatchSeed());
          openOshiModal();
        });
        el("btnResultRandomTrack")?.addEventListener("click", () => {
          closeModal("resultModal");
          prepareMatch(generateMatchSeed(), pickRandomTrack(appState.currentTrack.id));
        });

        // Top 4 Capsule Nav
        el("tabBtnRace")?.addEventListener("click", () => closeAllOverlays());
        el("tabBtnCollect")?.addEventListener("click", () => openCollectModal());
        el("tabBtnRank")?.addEventListener("click", () => openRankModal());
        el("tabBtnWorkshop")?.addEventListener("click", () => openWorkshopDrawer());

        // Collect & TouchBox events
        el("btnCloseCollectModal")?.addEventListener("click", () => closeAllOverlays());
        el("btnCollectCloseFooter")?.addEventListener("click", () => closeAllOverlays());
        el("btnBackToCollectGrid")?.addEventListener("click", () => renderCollectGrid());
        el("btnTouchSetOshi")?.addEventListener("click", () => {
          if (appState.activeTouchCharId) {
            appState.save.oshiId = appState.activeTouchCharId;
            persistSaveState(appState.save);
            closeAllOverlays();
            prepareMatch(generateMatchSeed());
          }
        });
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

        // Workshop Drawer events
        el("btnCloseWorkshop")?.addEventListener("click", () => closeAllOverlays());
        el("workshopTabBar")?.querySelectorAll("[data-ws-tab]").forEach((b) => {
          b.addEventListener("click", () => {
            appState.wsTab = b.getAttribute("data-ws-tab") || "assets";
            renderWorkshop();
          });
        });
        el("wsCharSelect")?.addEventListener("change", (ev) => {
          appState.wsCharId = ev.target.value;
          renderWorkshopAssetsPane();
        });
        el("btnWsToggleAddChar")?.addEventListener("click", () => {
          el("wsAddCharForm")?.classList.toggle("is-hidden");
        });
        el("btnWsCreateChar")?.addEventListener("click", async () => {
          try {
            await AssetStore.addCustomCharacter({
              id: el("wsNewCharId").value,
              name: el("wsNewCharName").value,
              shortName: el("wsNewCharShort").value,
              color: el("wsNewCharColor").value,
            });
            appState.wsCharId = el("wsNewCharId").value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
            el("wsNewCharId").value = "";
            el("wsNewCharName").value = "";
            el("wsNewCharShort").value = "";
            el("wsAddCharForm").classList.add("is-hidden");
            syncHudUI();
            renderWorkshopAssetsPane();
          } catch (err) {
            alert(err.message);
          }
        });
        el("btnWsChaosBurst")?.addEventListener("click", () => {
          AudioBus.fireChaosBurst();
        });
        el("btnWsToggleBgmPreview")?.addEventListener("click", () => {
          const t = AudioBus.getTelemetry();
          if (t.bgmPlaying) AudioBus.stopBgm();
          else {
            appState.save.audioMuted = false;
            appState.save.bgmMuted = false;
            AudioBus.setMuted(false);
            AudioBus.setBgmMuted(false);
            persistSaveState(appState.save);
            syncAudioMuteUI();
            AudioBus.startBgm();
          }
        });
        el("slMasterVol")?.addEventListener("input", (ev) => {
          const v = Number(ev.target.value) / 100;
          appState.save.masterVol = v;
          AudioBus.setVolumes({ master: v });
          el("valMasterVol").textContent = `${ev.target.value}%`;
          persistSaveState(appState.save);
        });
        el("slBgmVol")?.addEventListener("input", (ev) => {
          const v = Number(ev.target.value) / 100;
          appState.save.bgmVol = v;
          AudioBus.setVolumes({ bgm: v });
          el("valBgmVol").textContent = `${ev.target.value}%`;
          persistSaveState(appState.save);
        });
        el("slVoiceVol")?.addEventListener("input", (ev) => {
          const v = Number(ev.target.value) / 100;
          appState.save.voiceVol = v;
          AudioBus.setVolumes({ voice: v });
          el("valVoiceVol").textContent = `${ev.target.value}%`;
          persistSaveState(appState.save);
        });
        el("inpWsBgm")?.addEventListener("change", async (ev) => {
          const f = ev.target.files && ev.target.files[0];
          if (!f) return;
          const dataUrl = await readFileAsDataUrl(f);
          await AssetStore.setBgm({ id: `bgm_${Date.now()}`, label: f.name, mime: f.type, dataUrl });
          renderWorkshopAudioPane(AudioBus.getTelemetry());
        });
        el("btnWsClearBgm")?.addEventListener("click", async () => {
          await AssetStore.setBgm(null);
          renderWorkshopAudioPane(AudioBus.getTelemetry());
        });
        el("btnWsExportSlim")?.addEventListener("click", async () => {
          if (appState.wsExportBusy) return;
          const btn = el("btnWsExportSlim");
          const status = el("wsPackStatus");
          const slimBar = el("wsSlimActionBar");
          const splitList = el("wsSplitExportList");
          const freeBtn = el("btnWsFreeMem");
          appState.wsExportBusy = true;
          if (btn) btn.disabled = true;
          try {
            appState.wsSlimPack = null;
            revokeAllExportBlobUrls();
            if (splitList) { splitList.innerHTML = ""; splitList.classList.add("is-hidden"); }
            if (slimBar) { slimBar.innerHTML = ""; slimBar.classList.add("is-hidden"); }
            if (status) status.textContent = "⏳ 正在准备逐张瘦身压缩（不会改动原缓存）...";
            await nextUiTick();

            const res = await AssetStore.buildSlimPackAsync({
              portraitMaxSide: 1024,
              chibiMaxSide: 512,
              exprMaxSide: 512,
              quality: 0.86,
              onProgress: (p) => {
                if (status) {
                  status.textContent = `⏳ 正在逐张瘦身 (${p.done}/${p.total}) ${p.charName} · ${p.slot}... 图片 ${(p.origImageBytes / (1024 * 1024)).toFixed(1)} MB → ${(p.slimImageBytes / (1024 * 1024)).toFixed(1)} MB`;
                }
              },
            });
            appState.wsSlimPack = res.pack;
            if (freeBtn) freeBtn.classList.remove("is-hidden");

            const origJsonMb = res.stats.totalOrigJsonBytes / (1024 * 1024);
            const slimJsonMb = res.stats.totalSlimJsonBytes / (1024 * 1024);
            if (res.stats.totalSlimJsonBytes <= 15 * 1024 * 1024) {
              const blob = AssetStore.exportGivenPackBlob(res.pack, "application/octet-stream");
              const realMb = blob.size / (1024 * 1024);
              triggerBlobDownload("yuzu-derby-pack-slim.json", blob, "slim_full");
              if (slimBar) {
                slimBar.classList.remove("is-hidden");
                slimBar.innerHTML = `<button type="button" class="ws-action-btn" id="btnWsShareSlimDynamic">📤 系统分享/存到文件（瘦身完整包 ${realMb.toFixed(2)} MB）</button>`;
                const shareSlimBtn = slimBar.querySelector("#btnWsShareSlimDynamic");
                if (shareSlimBtn) {
                  shareSlimBtn.addEventListener("click", async () => {
                    if (!appState.wsSlimPack) return;
                    try {
                      if (status) status.textContent = "⏳ 正在调起系统分享（瘦身完整包）...";
                      await nextUiTick();
                      const sBlob = AssetStore.exportGivenPackBlob(appState.wsSlimPack, "application/json");
                      const sRes = await shareBlobFile("yuzu-derby-pack-slim.json", sBlob);
                      if (sRes.shared) {
                        if (status) status.textContent = "✅ 已通过系统分享瘦身完整包！";
                      } else if (sRes.reason === "cancelled") {
                        if (status) status.textContent = "已取消系统分享。";
                      } else {
                        triggerBlobDownload("yuzu-derby-pack-slim.json", new Blob([sBlob], { type: "application/octet-stream" }), "slim_full");
                        if (status) status.textContent = "ℹ 当前浏览器不支持直接分享文件，已重新生成手动下载链接。";
                      }
                    } catch (err) {
                      if (status) status.textContent = `❌ 分享瘦身包失败：${err.message}`;
                    }
                  });
                }
              }
              if (status) {
                status.textContent = `✅ 瘦身完成（约 ${origJsonMb.toFixed(1)} MB → ${realMb.toFixed(2)} MB，已压缩 ${res.stats.compressedCount}/${res.stats.imageTotal} 张图，原缓存未改）。若未自动下载请点下方手动保存链接！`;
              }
            } else {
              const plans = AssetStore.planExportPartsFromPack(res.pack, 6 * 1024 * 1024, "yuzu-derby-slim");
              renderSplitExportList(plans, res.pack);
              if (status) {
                status.textContent = `✅ 瘦身完成（约 ${origJsonMb.toFixed(1)} MB → ${slimJsonMb.toFixed(1)} MB，已压缩 ${res.stats.compressedCount}/${res.stats.imageTotal} 张图，原缓存未改）。因仍超 15 MB，已自动切为 ${plans.length} 个 ≤6MB 安全分卷，请逐卷点击下载或分享！`;
              }
            }
          } catch (err) {
            if (status) status.textContent = `❌ 瘦身导出失败：${err.message}。请改用「原画安全分卷导出（每卷≤6MB）」！`;
          } finally {
            appState.wsExportBusy = false;
            if (btn) btn.disabled = false;
          }
        });
        el("btnWsExportFull")?.addEventListener("click", async () => {
          const status = el("wsPackStatus");
          const st = AssetStore.getStats();
          if (st.approxMb >= 80 && Date.now() > appState.wsFullForceUntil) {
            appState.wsFullForceUntil = Date.now() + 5000;
            if (status) {
              status.textContent = `⚠ 警告：当前缓存 ${st.approxMb.toFixed(1)} MB（完整 JSON 约 ${(st.approxMb * 1.34).toFixed(0)} MB），手机浏览器直接导出单文件必会报“此页存在问题”闪退！请改点「🗜 手机瘦身压缩导出」或「🧩 原画安全分卷导出」。仅 PC 端确认强行导出请在 5 秒内再点一次。`;
            }
            return;
          }
          appState.wsFullForceUntil = 0;
          try {
            AssetStore.releaseDecodedMedia();
            if (status) status.textContent = "⏳ 正在分片打包完整配装包，请稍候...";
            await nextUiTick();
            const blob = AssetStore.exportPackBlob(true, "application/octet-stream");
            triggerBlobDownload("yuzu-derby-assets-pack.json", blob, "full");
            const mb = (blob.size / (1024 * 1024)).toFixed(2);
            if (status) {
              status.textContent = `✅ 已生成完整配装包（${mb} MB）。若手机拦截自动下载，请点下方手动保存链接，或改用「瘦身导出 / 原画安全分卷导出」。`;
            }
          } catch (err) {
            if (status) status.textContent = `❌ 导出失败：${err.message}。请改用「原画安全分卷导出」！`;
          }
        });
        el("btnWsExportSplit")?.addEventListener("click", () => {
          const status = el("wsPackStatus");
          const slimBar = el("wsSlimActionBar");
          const freeBtn = el("btnWsFreeMem");
          try {
            appState.wsSlimPack = null;
            if (slimBar) { slimBar.innerHTML = ""; slimBar.classList.add("is-hidden"); }
            revokeAllExportBlobUrls();
            AssetStore.releaseDecodedMedia();
            const plans = AssetStore.planExportParts(6 * 1024 * 1024);
            renderSplitExportList(plans, null);
            if (freeBtn) freeBtn.classList.remove("is-hidden");
            const totalMb = plans.reduce((acc, p) => acc + p.approxBytes, 0) / (1024 * 1024);
            if (status) {
              status.textContent = `🧩 已规划 ${plans.length} 卷无损原画分卷（每卷 ≤6MB，合计约 ${totalMb.toFixed(2)} MB）。请逐卷点击下载或分享，可大幅避免手机浏览器内存报错。`;
            }
          } catch (err) {
            if (status) status.textContent = `❌ 分卷规划失败：${err.message}`;
          }
        });
        el("btnWsShareFull")?.addEventListener("click", async () => {
          const status = el("wsPackStatus");
          const st = AssetStore.getStats();
          if (st.approxMb >= 80 && Date.now() > appState.wsShareForceUntil) {
            appState.wsShareForceUntil = Date.now() + 5000;
            if (status) {
              status.textContent = `⚠ 警告：当前缓存 ${st.approxMb.toFixed(1)} MB（完整 JSON 约 ${(st.approxMb * 1.34).toFixed(0)} MB），手机直接系统分享单文件会闪退！请改点「🗜 手机瘦身压缩导出」或「🧩 原画安全分卷导出」。仅 PC 端确认强行分享请在 5 秒内再点一次。`;
            }
            return;
          }
          appState.wsShareForceUntil = 0;
          try {
            AssetStore.releaseDecodedMedia();
            if (status) status.textContent = "⏳ 正在打包完整配装包以调起系统分享...";
            await nextUiTick();
            const blob = AssetStore.exportPackBlob(true, "application/json");
            const res = await shareBlobFile("yuzu-derby-assets-pack.json", blob);
            if (res.shared) {
              if (status) status.textContent = "✅ 已调起系统分享/存到文件面板！";
            } else if (res.reason === "cancelled") {
              if (status) status.textContent = "已取消系统分享。";
            } else {
              triggerBlobDownload("yuzu-derby-assets-pack.json", new Blob([blob], { type: "application/octet-stream" }), "full");
              if (status) status.textContent = "ℹ 当前浏览器不支持直接分享大文件，已转为生成手动下载链接；若仍失败请用「原画安全分卷导出」。";
            }
          } catch (err) {
            if (status) status.textContent = `❌ 分享失败：${err.message}。请改用「原画安全分卷导出」！`;
          }
        });
        el("btnWsFreeMem")?.addEventListener("click", () => {
          appState.wsSlimPack = null;
          revokeAllExportBlobUrls();
          AssetStore.releaseDecodedMedia();
          const splitList = el("wsSplitExportList");
          const slimBar = el("wsSlimActionBar");
          const freeBtn = el("btnWsFreeMem");
          if (splitList) { splitList.innerHTML = ""; splitList.classList.add("is-hidden"); }
          if (slimBar) { slimBar.innerHTML = ""; slimBar.classList.add("is-hidden"); }
          if (freeBtn) freeBtn.classList.add("is-hidden");
          const status = el("wsPackStatus");
          if (status) status.textContent = "🧹 已释放导出临时内存与解码缓存（本地素材完好无损）。";
        });
        el("btnWsExportManifest")?.addEventListener("click", async () => {
          const status = el("wsPackStatus");
          try {
            const blob = AssetStore.exportPackBlob(false, "application/octet-stream");
            triggerBlobDownload("yuzu-derby-manifest.json", blob, "manifest");
            if (status) status.textContent = `✅ 已导出轻量清单元数据 JSON（${(blob.size / 1024).toFixed(1)} KB）。`;
          } catch (err) {
            if (status) status.textContent = `❌ 导出清单失败：${err.message}`;
          }
        });
        el("inpWsImportPack")?.addEventListener("change", async (ev) => {
          const files = Array.from((ev.target.files) || []).sort((a, b) => a.name.localeCompare(b.name));
          if (files.length === 0) return;
          const status = el("wsPackStatus");
          try {
            let lastStats = null;
            for (let i = 0; i < files.length; i++) {
              const f = files[i];
              if (status) status.textContent = `⏳ 正在导入 (${i + 1}/${files.length})：${f.name}...`;
              await nextUiTick();
              const parsed = JSON.parse(await f.text());
              lastStats = await AssetStore.importPack(parsed);
            }
            if (appState.wsTab === "pack") AssetStore.releaseDecodedMedia();
            else syncActiveMatchSprites();
            syncHudUI();
            renderWorkshopPackPane();
            if (status && lastStats) {
              status.textContent = `✅ 已导入 ${files.length} 个文件：基础图 ${lastStats.baseImageCount} 张、表情图 ${lastStats.exprImageCount} 张、语音 ${lastStats.voiceCount} 条！`;
            }
          } catch (err) {
            if (status) status.textContent = `❌ 导入失败：${err.message}`;
          } finally {
            ev.target.value = "";
          }
        });
        el("btnWsClearAll")?.addEventListener("click", async () => {
          const now = Date.now();
          if (now > appState.wsClearConfirmUntil) {
            appState.wsClearConfirmUntil = now + 3500;
            el("btnWsClearAll").textContent = "⚠ 再点一次确认清空";
            setTimeout(() => {
              if (el("btnWsClearAll") && Date.now() >= appState.wsClearConfirmUntil) {
                el("btnWsClearAll").textContent = "🗑 清空全部导入素材（连点2次确认）";
              }
            }, 3600);
            return;
          }
          appState.wsClearConfirmUntil = 0;
          await AssetStore.clearAll();
          el("btnWsClearAll").textContent = "🗑 清空全部导入素材（连点2次确认）";
          syncHudUI();
          renderWorkshopPackPane();
          el("wsPackStatus").textContent = "🗑 已清空全部导入素材。";
        });

        bindCanvasPointer();
      }

      function resizeCanvasToStage() {
        const canvas = el("derbyCanvas");
        const wrap = el("stageWrap");
        if (!canvas || !wrap) return;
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

        if (appState.phase === "racing" && appState.world) {
          const speedMul = getEffectiveSpeedMul();
          appState.accumSec += rawDt * speedMul;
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
          stepAudioTick(appState.world, appState.fxState, rawDt * speedMul, appState.phase === "racing");
          appState.rankTick += 1;
          if (appState.rankTick % 6 === 0) {
            renderLiveRankStrip(false);
            const pill = el("progressPill");
            if (pill && appState.world) {
              pill.textContent = `${appState.world.simTime.toFixed(1)}s · ${appState.world.finishedOrder.length}/${appState.world.racers.length} 完赛`;
            }
            const dirBadge = el("directorBadge");
            if (dirBadge) dirBadge.textContent = appState.camState.directorLabel || "🎬 智能导播";
          }
        }

        stepFxState(appState.world, appState.fxState, rawDt);

        const wsDrawer = el("workshopDrawer");
        const wsOpen = !!(wsDrawer && !wsDrawer.classList.contains("is-hidden"));
        const canvas = el("derbyCanvas");
        if (canvas && appState.world && !wsOpen) {
          const ctx = canvas.getContext("2d");
          renderDerbyFrame(
            ctx,
            canvas.width,
            canvas.height,
            appState.world,
            appState.fxState,
            appState.camState,
            appState.save.camMode,
            rawDt
          );
        }

        if (typeof requestAnimationFrame === "function") {
          appState.rafId = requestAnimationFrame(tickFrame);
        }
      }

      // Public test & M4 extension hook
      const PUBLIC_API = {
        ROSTER,
        WORK_META,
        HAZARD_TYPES,
        VOICE_CHANNELS,
        EXPR_SLOT_KEYS,
        EXPR_SLOT_META,
        ALL_IMAGE_SLOT_KEYS,
        FIXED_DT,
        TRACK_THEMES,
        TRACK_STYLES,
        TRACK_M1_SHOWCASE,
        TRACKS,
        getTrackById,
        getTracksByTheme,
        pickRandomTrack,
        createRng,
        registerCharacterSlot,
        getCharacterById,
        getBondTitle,
        getBondTierIndex,
        getPeriodWinCount,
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
        getSortedStandings,
        createFxState,
        triggerRacerTap1A,
        handleWorldEventFx,
        handleWorldPointerDown,
        stepAudioTick,
        stepFxState,
        AudioBus,
        AssetStore,
        triggerBlobDownload,
        registerExportBlobUrl,
        revokeAllExportBlobUrls,
        syncActiveMatchSprites,
        createCameraState,
        computeCameraTransform,
        clientToWorld,
        renderDerbyFrame,
        isSpeedToggleUnlocked,
        getEffectiveSpeedMul,
        syncSpeedToggleUI,
        syncHudUI,
        openCollectModal,
        openTouchBox,
        openRankModal,
        openWorkshopDrawer,
        prepareMatch,
        startRace,
        onAllRacersFinished,
        appState,
      };
      if (typeof window !== "undefined") window.__YUZU_DERBY__ = PUBLIC_API;
      if (typeof globalThis !== "undefined") globalThis.__YUZU_DERBY__ = PUBLIC_API;

      function init() {
        prepareMatch(appState.currentSeed);
        bindUiEvents();
        resizeCanvasToStage();
        if (typeof window !== "undefined") {
          window.addEventListener("resize", resizeCanvasToStage);
        }
        AssetStore.load().then(() => {
          syncActiveMatchSprites();
          syncHudUI();
        }).catch(() => {});
        if (typeof requestAnimationFrame === "function") {
          appState.rafId = requestAnimationFrame(tickFrame);
        }
      }

      if (typeof document !== "undefined" && document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
      } else {
        init();
      }
