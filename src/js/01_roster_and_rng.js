      // ============================================================
      // 01_roster_and_rng.js — Deterministic PRNG, 17+ Heroine Roster & 1+6 Matchmaking
      // ============================================================

      const STORAGE_KEY = "yuzu_chibi_derby_v3";
      const LEGACY_STORAGE_KEYS = ["yuzu_chibi_derby_v1", "yuzu_chibi_derby_v2"];
      let didResetLegacySave = false;

      function wasSaveResetThisSession() {
        return didResetLegacySave;
      }

      function createRng(seed) {
        let a = (Number(seed) >>> 0) || 1;
        return function nextRand() {
          a |= 0;
          a = (a + 0x6d2b79f5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      function generateMatchSeed() {
        const hi = Math.floor(Math.random() * 900000) + 100000;
        const salt = (Date.now() & 0xffff) ^ hi;
        return ((Math.abs(salt) % 900000) + 100000) | 0;
      }

      const WORK_META = {
        senren: { id: "senren", name: "千恋＊万花", shortName: "千恋", badgeBg: "#fff1f2", badgeColor: "#be123c" },
        sabbat: { id: "sabbat", name: "魔女的夜宴", shortName: "魔女", badgeBg: "#f5f3ff", badgeColor: "#6d28d9" },
        tenshi: { id: "tenshi", name: "天使☆嚣嚣", shortName: "天使", badgeBg: "#f0f9ff", badgeColor: "#0369a1" },
        extra:  { id: "extra",  name: "扩展角色",   shortName: "扩展", badgeBg: "#ecfdf5", badgeColor: "#047857" },
      };

      const EXPR_SLOT_KEYS = ["exprNormal", "exprPanic", "exprGoofy", "exprSpeechless"];
      const EXPR_SLOT_META = [
        { key: "exprNormal",     exprKey: "normal",     label: "常态" },
        { key: "exprPanic",      exprKey: "panic",      label: "慌张" },
        { key: "exprGoofy",      exprKey: "goofy",      label: "搞怪" },
        { key: "exprSpeechless", exprKey: "speechless", label: "不语" },
      ];
      const ALL_IMAGE_SLOT_KEYS = ["chibi", "slimeDiff", ...EXPR_SLOT_KEYS];

      function getPeriodKeys(now = new Date()) {
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, "0");
        const d = String(now.getDate()).padStart(2, "0");
        // ISO week key
        const tmp = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
        const dayNum = tmp.getUTCDay() || 7;
        tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
        const weekNo = String(Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7)).padStart(2, "0");
        return {
          daily: `${y}-${m}-${d}`,
          weekly: `${tmp.getUTCFullYear()}-W${weekNo}`,
          monthly: `${y}-${m}`,
        };
      }

      function makeCharacterSlot(spec) {
        const voices = spec.voices || {};
        return {
          id: String(spec.id),
          name: String(spec.name),
          shortName: String(spec.shortName || spec.name),
          workId: spec.workId || "extra",
          color: spec.color || "#ec4899",
          hairColor: spec.hairColor || spec.color || "#ec4899",
          accentColor: spec.accentColor || "#fde68a",
          icon: spec.icon || "heart",
          emblem: spec.emblem || "♥",
          enabled: spec.enabled !== false,
          // M3/M4 asset import slots (null until author imports/packs)
          chibiSprite: spec.chibiSprite || null,
          slimeDiffSprite: spec.slimeDiffSprite || null,
          chibiDataUrl: spec.chibiDataUrl || null,
          slimeDiffDataUrl: spec.slimeDiffDataUrl || null,
          exprSprites: {
            normal: (spec.exprSprites && spec.exprSprites.normal) || null,
            panic: (spec.exprSprites && spec.exprSprites.panic) || null,
            goofy: (spec.exprSprites && spec.exprSprites.goofy) || null,
            speechless: (spec.exprSprites && spec.exprSprites.speechless) || null,
          },
          exprDataUrls: {
            normal: (spec.exprDataUrls && spec.exprDataUrls.normal) || null,
            panic: (spec.exprDataUrls && spec.exprDataUrls.panic) || null,
            goofy: (spec.exprDataUrls && spec.exprDataUrls.goofy) || null,
            speechless: (spec.exprDataUrls && spec.exprDataUrls.speechless) || null,
          },
          voices: {
            tap: Array.isArray(voices.tap) ? voices.tap.slice() : [],
            hazard: Array.isArray(voices.hazard) ? voices.hazard.slice() : [],
            tick: Array.isArray(voices.tick) ? voices.tick.slice() : [],
            win: Array.isArray(voices.win) ? voices.win.slice() : [],
            touch: Array.isArray(voices.touch) ? voices.touch.slice() : [],
            start: Array.isArray(voices.start) ? voices.start.slice() : [],
          },
        };
      }

      const ROSTER = [
        // 《千恋＊万花》(6)
        makeCharacterSlot({ id: "yoshino",  name: "朝武芳乃", shortName: "芳乃", workId: "senren", color: "#D6CCD8", hairColor: "#E8E4E8", accentColor: "#F3EEF5", icon: "sakura",    emblem: "🌸" }),
        makeCharacterSlot({ id: "mako",     name: "常陆茉子", shortName: "茉子", workId: "senren", color: "#52443E", hairColor: "#504848", accentColor: "#E7DFDC", icon: "shuriken",  emblem: "🍃" }),
        makeCharacterSlot({ id: "murasame", name: "丛雨",     shortName: "丛雨", workId: "senren", color: "#BCE698", hairColor: "#DCF0C8", accentColor: "#ECF9DF", icon: "katana",    emblem: "⚔" }),
        makeCharacterSlot({ id: "lena",     name: "蕾娜",     shortName: "蕾娜", workId: "senren", color: "#FDE047", hairColor: "#FCDC70", accentColor: "#FEF9C3", icon: "dango",     emblem: "🍡" }),
        makeCharacterSlot({ id: "koharu",   name: "鞍马小春", shortName: "小春", workId: "senren", color: "#F88488", hairColor: "#F89898", accentColor: "#FFE4E6", icon: "glasses",   emblem: "🎀" }),
        makeCharacterSlot({ id: "roka",     name: "马庭芦花", shortName: "芦花", workId: "senren", color: "#B65670", hairColor: "#B86478", accentColor: "#F6DCE3", icon: "sweet",     emblem: "🍵" }),
        // 《魔女的夜宴》(5)
        makeCharacterSlot({ id: "nene",     name: "绫地宁宁", shortName: "宁宁", workId: "sabbat", color: "#E6EAF2", hairColor: "#F0F0F4", accentColor: "#F8FAFC", icon: "witch_hat", emblem: "✦" }),
        makeCharacterSlot({ id: "meguru",   name: "因幡巡",   shortName: "巡",   workId: "sabbat", color: "#FA946E", hairColor: "#FCA088", accentColor: "#FFEDD5", icon: "star",      emblem: "★" }),
        makeCharacterSlot({ id: "tsumugi",  name: "椎叶紬",   shortName: "紬",   workId: "sabbat", color: "#C2A69B", hairColor: "#CCB4AC", accentColor: "#F2E9E5", icon: "teddy",     emblem: "☁" }),
        makeCharacterSlot({ id: "touko",    name: "户隐憧子", shortName: "憧子", workId: "sabbat", color: "#725A53", hairColor: "#605454", accentColor: "#EAE0DD", icon: "crest",     emblem: "♛" }),
        makeCharacterSlot({ id: "wakana",   name: "假屋和奏", shortName: "和奏", workId: "sabbat", color: "#E8C49E", hairColor: "#F8E4C8", accentColor: "#FDF3E7", icon: "music",     emblem: "♪" }),
        // 《天使☆嚣嚣 RE-BOOT!》(6)
        makeCharacterSlot({ id: "amane",    name: "谷风天音", shortName: "天音", workId: "tenshi", color: "#F7B8D8", hairColor: "#F8D0E4", accentColor: "#FCE7F3", icon: "imp_wing",  emblem: "😈" }),
        makeCharacterSlot({ id: "noa",      name: "白雪乃爱", shortName: "乃爱", workId: "tenshi", color: "#F8E0A0", hairColor: "#FCE8BC", accentColor: "#FEF7E0", icon: "halo",      emblem: "😇" }),
        makeCharacterSlot({ id: "kurumi",   name: "小云雀来海", shortName: "来海", workId: "tenshi", color: "#8F8BE4", hairColor: "#9490E4", accentColor: "#E9E8FB", icon: "cat_cup", emblem: "🐱" }),
        makeCharacterSlot({ id: "kaguya",   name: "星河辉夜", shortName: "辉夜", workId: "tenshi", color: "#36303B", hairColor: "#484448", accentColor: "#E5E2E8", icon: "moon",      emblem: "🌙" }),
        makeCharacterSlot({ id: "orie",     name: "高楯织绘", shortName: "织绘", workId: "tenshi", color: "#8CD6B0", hairColor: "#B4E0C4", accentColor: "#E3F7EC", icon: "kanzashi",  emblem: "✿" }),
        makeCharacterSlot({ id: "fumika",   name: "百里风实花", shortName: "风实花", workId: "tenshi", color: "#DC7484", hairColor: "#E48894", accentColor: "#FBE2E6", icon: "ribbon",  emblem: "💎" }),
      ];

      function registerCharacterSlot(spec) {
        if (!spec || !spec.id || !spec.name) {
          throw new Error("registerCharacterSlot requires { id, name }");
        }
        const existingIdx = ROSTER.findIndex((c) => c.id === String(spec.id));
        const slot = makeCharacterSlot(spec);
        if (existingIdx >= 0) {
          ROSTER[existingIdx] = slot;
        } else {
          ROSTER.push(slot);
        }
        return slot;
      }

      function getCharacterById(id) {
        return ROSTER.find((c) => c.id === id) || ROSTER[0];
      }

      function getWorkMeta(workId) {
        return WORK_META[workId] || WORK_META.extra;
      }

      // Deterministic 1 Oshi + 6 unique random opponents = 7 racers, lane-shuffled
      function buildMatchLineup(roster, oshiId, seed) {
        const enabled = (Array.isArray(roster) ? roster : ROSTER).filter((c) => c && c.enabled !== false);
        if (enabled.length < 7) {
          throw new Error("At least 7 enabled characters are required for a match");
        }
        const rng = createRng((Number(seed) ^ 0x9e3779b9) >>> 0);
        const oshi = enabled.find((c) => c.id === oshiId) || enabled[0];
        const pool = enabled.filter((c) => c.id !== oshi.id);
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = pool[i];
          pool[i] = pool[j];
          pool[j] = tmp;
        }
        const lineup = [oshi, ...pool.slice(0, 6)];
        for (let i = lineup.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = lineup[i];
          lineup[i] = lineup[j];
          lineup[j] = tmp;
        }
        return lineup.map((c, laneIdx) => ({
          char: c,
          laneIdx,
          isOshi: c.id === oshi.id,
        }));
      }

      // Safe localStorage wrapper (falls back to memory when running headless in Node.js)
      const memStorage = {};

      // P2 Coin & Dual-Track Cheer Upgrade Economy ("轻松档")
      const RANK_COIN_REWARDS = [100, 70, 55, 45, 35, 30, 25];
      const CHEER_UPGRADE_MAX_LEVEL = 50;

      function clampCheerLevel(v) {
        return Math.max(1, Math.min(CHEER_UPGRADE_MAX_LEVEL, Math.floor(Number(v) || 1)));
      }

      function getRankCoinReward(rank) {
        const idx = Math.floor(Number(rank) || 0) - 1;
        if (idx < 0) return RANK_COIN_REWARDS[RANK_COIN_REWARDS.length - 1];
        if (idx >= RANK_COIN_REWARDS.length) return RANK_COIN_REWARDS[RANK_COIN_REWARDS.length - 1];
        return RANK_COIN_REWARDS[idx];
      }

      function getCheerUpgradeCost(currentLevel) {
        const lv = clampCheerLevel(currentLevel);
        if (lv >= CHEER_UPGRADE_MAX_LEVEL) return null;
        return Math.round((10 + (lv - 1) * 1.5) / 5) * 5;
      }

      function getMaxAffordableUpgrades(coins, currentLevel) {
        let bal = Math.max(0, Math.floor(Number(coins) || 0));
        let lv = clampCheerLevel(currentLevel);
        let count = 0;
        let totalCost = 0;
        while (lv < CHEER_UPGRADE_MAX_LEVEL) {
          const c = getCheerUpgradeCost(lv);
          if (c === null || bal < c) break;
          bal -= c;
          totalCost += c;
          lv += 1;
          count += 1;
        }
        return { count, totalCost, targetLevel: lv };
      }

      function upgradeCheerTrack(save, trackKey, steps = 1) {
        const field = trackKey === "rescue" ? "cheerRescueLevel" : "cheerDashLevel";
        const key = trackKey === "rescue" ? "rescue" : "dash";
        if (!save || typeof save !== "object") {
          return { ok: false, reason: "invalid_save", trackKey: key, prevLevel: 1, newLevel: 1, spent: 0, remainingCoins: 0 };
        }
        let coins = Math.max(0, Math.floor(Number(save.coins) || 0));
        let lv = clampCheerLevel(save[field]);
        const prevLevel = lv;
        const maxSteps = Math.max(1, Math.floor(Number(steps) || 1));
        let spent = 0;
        let upgraded = 0;
        while (upgraded < maxSteps && lv < CHEER_UPGRADE_MAX_LEVEL) {
          const cost = getCheerUpgradeCost(lv);
          if (cost === null || coins < cost) break;
          coins -= cost;
          spent += cost;
          lv += 1;
          upgraded += 1;
        }
        if (upgraded === 0) {
          return {
            ok: false,
            reason: prevLevel >= CHEER_UPGRADE_MAX_LEVEL ? "max_level" : "insufficient_coins",
            trackKey: key,
            prevLevel,
            newLevel: prevLevel,
            spent: 0,
            remainingCoins: coins,
          };
        }
        save.coins = coins;
        save[field] = lv;
        return {
          ok: true,
          trackKey: key,
          prevLevel,
          newLevel: lv,
          upgraded,
          spent,
          remainingCoins: coins,
        };
      }

      function canAffordAnyUpgrade(save) {
        if (!save) return false;
        const coins = Math.max(0, Math.floor(Number(save.coins) || 0));
        const dashCost = getCheerUpgradeCost(save.cheerDashLevel);
        const rescueCost = getCheerUpgradeCost(save.cheerRescueLevel);
        return (dashCost !== null && coins >= dashCost) || (rescueCost !== null && coins >= rescueCost);
      }

      function loadSaveState() {
        const keys = getPeriodKeys();
        const defaults = {
          version: 3,
          oshiId: "murasame",
          trackId: "sakura_chaos",
          tutorialCompleted: false,
          completedMatches: 0,
          speedMul: 1,
          camMode: "oshi", // locked to Oshi camera
          coins: 0,
          totalCoinsEarned: 0,
          cheerDashLevel: 1,
          cheerRescueLevel: 1,
          charWins: {},
          oshiWins: {},
          oshiMatchCounts: {},
          touchCounts: {},
          totalOshiWins: 0,
          periodWins: {
            daily: { key: keys.daily, wins: 0 },
            weekly: { key: keys.weekly, wins: 0 },
            monthly: { key: keys.monthly, wins: 0 },
          },
          audioMuted: false,
          bgmMuted: false,
          masterVol: 0.9,
          bgmVol: 0.42,
          voiceVol: 0.92,
          otherVoiceEnabled: true,
          otherVoiceVol: 0.38,
          showMockRanks: true,
        };
        const clearLegacyKeys = () => {
          for (const legacyKey of LEGACY_STORAGE_KEYS) {
            try {
              if (typeof localStorage !== "undefined") {
                localStorage.removeItem(legacyKey);
              } else {
                delete memStorage[legacyKey];
              }
            } catch (_) {}
          }
        };
        try {
          const raw = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : memStorage[STORAGE_KEY];
          if (!raw) {
            clearLegacyKeys();
            didResetLegacySave = true;
            return defaults;
          }
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== "object" || Number(parsed.version) < 3) {
            try {
              if (typeof localStorage !== "undefined") {
                localStorage.removeItem(STORAGE_KEY);
              } else {
                delete memStorage[STORAGE_KEY];
              }
            } catch (_) {}
            clearLegacyKeys();
            didResetLegacySave = true;
            return defaults;
          }
          const mergedPeriod = {
            daily: (parsed.periodWins && parsed.periodWins.daily && parsed.periodWins.daily.key === keys.daily)
              ? parsed.periodWins.daily : { key: keys.daily, wins: 0 },
            weekly: (parsed.periodWins && parsed.periodWins.weekly && parsed.periodWins.weekly.key === keys.weekly)
              ? parsed.periodWins.weekly : { key: keys.weekly, wins: 0 },
            monthly: (parsed.periodWins && parsed.periodWins.monthly && parsed.periodWins.monthly.key === keys.monthly)
              ? parsed.periodWins.monthly : { key: keys.monthly, wins: 0 },
          };
          const tutorialCompleted = !!parsed.tutorialCompleted;
          return {
            ...defaults,
            ...parsed,
            version: 3,
            tutorialCompleted,
            camMode: "oshi",
            coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
            totalCoinsEarned: Math.max(0, Math.floor(Number(parsed.totalCoinsEarned) || 0)),
            cheerDashLevel: clampCheerLevel(parsed.cheerDashLevel),
            cheerRescueLevel: clampCheerLevel(parsed.cheerRescueLevel),
            otherVoiceEnabled: parsed.otherVoiceEnabled === undefined ? true : !!parsed.otherVoiceEnabled,
            otherVoiceVol: Number.isFinite(Number(parsed.otherVoiceVol)) ? Math.max(0, Math.min(1, Number(parsed.otherVoiceVol))) : 0.38,
            charWins: parsed.charWins && typeof parsed.charWins === "object" ? parsed.charWins : {},
            oshiWins: parsed.oshiWins && typeof parsed.oshiWins === "object" ? parsed.oshiWins : {},
            oshiMatchCounts: parsed.oshiMatchCounts && typeof parsed.oshiMatchCounts === "object" ? parsed.oshiMatchCounts : {},
            touchCounts: parsed.touchCounts && typeof parsed.touchCounts === "object" ? parsed.touchCounts : {},
            periodWins: mergedPeriod,
          };
        } catch (_) {
          clearLegacyKeys();
          didResetLegacySave = true;
          return defaults;
        }
      }

      function bumpPeriodWins(save, amount = 1) {
        if (!save) return;
        const keys = getPeriodKeys();
        if (!save.periodWins || typeof save.periodWins !== "object") save.periodWins = {};
        for (const p of ["daily", "weekly", "monthly"]) {
          if (!save.periodWins[p] || save.periodWins[p].key !== keys[p]) {
            save.periodWins[p] = { key: keys[p], wins: 0 };
          }
          save.periodWins[p].wins = (Number(save.periodWins[p].wins) || 0) + amount;
        }
      }

      function getPeriodWinCount(save, period) {
        if (!save) return 0;
        if (period === "total") return Number(save.totalOshiWins) || 0;
        const keys = getPeriodKeys();
        const rec = save.periodWins && save.periodWins[period];
        if (!rec || rec.key !== keys[period]) return 0;
        return Number(rec.wins) || 0;
      }

      function persistSaveState(save) {
        try {
          const raw = JSON.stringify(save);
          if (typeof localStorage !== "undefined") {
            localStorage.setItem(STORAGE_KEY, raw);
          } else {
            memStorage[STORAGE_KEY] = raw;
          }
        } catch (_) {}
      }

      const COLLECTION_WINS_TARGET = 15;

      function getCharCollectionWins(save, charId) {
        if (!save || !save.oshiWins || !charId) return 0;
        return Math.max(0, Math.floor(Number(save.oshiWins[charId]) || 0));
      }

      function getCollectionProgress(save) {
        let currentWins = 0;
        let maxedChars = 0;
        let litChars = 0;
        for (const c of ROSTER) {
          const wins = getCharCollectionWins(save, c.id);
          currentWins += Math.min(COLLECTION_WINS_TARGET, wins);
          if (wins >= COLLECTION_WINS_TARGET) maxedChars++;
          if (wins > 0) litChars++;
        }
        const totalChars = ROSTER.length;
        const targetWins = totalChars * COLLECTION_WINS_TARGET;
        const pct = targetWins > 0
          ? (currentWins >= targetWins ? 100 : Math.floor((currentWins / targetWins) * 100))
          : 0;
        return {
          perCharTarget: COLLECTION_WINS_TARGET,
          currentWins,
          targetWins,
          maxedChars,
          litChars,
          totalChars,
          pct,
        };
      }

      function getCollectedCount(save) {
        return getCollectionProgress(save).currentWins;
      }
