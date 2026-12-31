      // ============================================================
      // 01_roster_and_rng.js — Deterministic PRNG, 17+ Heroine Roster & 1+6 Matchmaking
      // ============================================================

      const STORAGE_KEY = "yuzu_chibi_derby_v1";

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

      const DEFAULT_BOND_TITLES = ["初见推", "心有灵犀", "命定羁绊", "首席单推王"];

      const EXPR_SLOT_KEYS = ["exprNormal", "exprPanic", "exprGoofy", "exprSpeechless"];
      const EXPR_SLOT_META = [
        { key: "exprNormal",     exprKey: "normal",     label: "常态" },
        { key: "exprPanic",      exprKey: "panic",      label: "慌张" },
        { key: "exprGoofy",      exprKey: "goofy",      label: "搞怪" },
        { key: "exprSpeechless", exprKey: "speechless", label: "不语" },
      ];
      const ALL_IMAGE_SLOT_KEYS = ["chibi", "slimeDiff", "portrait", ...EXPR_SLOT_KEYS];

      const DEFAULT_CHAR_FLAVOR = {
        yoshino:  { bondTitles: ["神社初遇", "巫女知音", "神乐挚友", "穗织守护星"], touchLines: ["Ciallo～今天也要一起加油哦！", "唔…突然摸头会害羞啦。", "穗织的樱花今天开得真好呢。"] },
        mako:     { bondTitles: ["护卫新友", "并肩忍者", "心意相通", "常陆影之绊"], touchLines: ["在、在工作呢，别突然戳我啦！", "只要是你的委托，我都会完成。", "跑累了的话，来颗饭团补充体力吧？"] },
        murasame: { bondTitles: ["初见吾主", "契约伙伴", "神刀知己", "丛雨丸主君"], touchLines: ["吾主，今天也来陪本座赛跑吗！", "哼哼，摸本座的头可是很厉害的奖励！", "只要吾主在场，本座绝不会输！"] },
        lena:     { bondTitles: ["同班新友", "元气拍档", "团子同好", "灿烂向阳花"], touchLines: ["哇啊，你好呀！要一起吃团子吗？", "嘿嘿，今天也元气满满地冲线吧！", "谢谢你一直为我应援，最喜欢啦！"] },
        koharu:   { bondTitles: ["学园初见", "温柔学姐", "甜品搭档", "书香暖心人"], touchLines: ["啊啦，今天的比赛也很热闹呢。", "呼呼，被你夸奖的话会不好意思哦。", "比赛结束后一起去买点小甜点吧？"] },
        roka:     { bondTitles: ["茶屋常客", "贴心姐友", "点心主理", "甘露首席官"], touchLines: ["欢迎光临～要不要先喝杯热茶？", "哎呀，摸头可不能当茶点钱哦。", "跑出好成绩的话，特制点心管够！"] },
        nene:     { bondTitles: ["部室初见", "心事听众", "星空约定", "魔女夜宴之光"], touchLines: ["哇…突然碰我吓了一跳啦！", "谢谢你每次都来为我应援…", "下次比赛，我也会努力拿到第一名的！"] },
        meguru:   { bondTitles: ["欢呼新友", "微笑搭档", "闪耀后辈", "Ciallo元气王"], touchLines: ["Ciallo～前辈今天心情真好呀！", "嘿嘿，能被前辈选为我推超开心！", "冲呀冲呀！看我的元气冲刺！"] },
        tsumugi:  { bondTitles: ["偶遇新友", "安心同伴", "绵云挚友", "小熊守护者"], touchLines: ["哇…有点痒痒的，不过不讨厌。", "有你在旁边加油，就不会紧张了。", "今天也能开开心心跑完真好呢。"] },
        touko:    { bondTitles: ["学生会客", "信赖干部", "温柔前辈", "学园星辰领"], touchLines: ["嗯，今天的仪表和士气都很不错呢。", "真是拿你没办法…就让你多摸一会儿吧。", "为了不辜负你的期待，我会全力以赴。"] },
        wakana:   { bondTitles: ["社团新声", "合拍队友", "旋律伙伴", "轻音首席"], touchLines: ["哟，今天的节奏感觉很棒哦！", "加油声我都听到了，谢谢你～", "跑完之后再来一首庆祝曲吧！"] },
        amane:    { bondTitles: ["斗嘴初遇", "欢喜冤家", "心动搭档", "首席应援官"], touchLines: ["哼哼～这么喜欢选我当推吗？", "干、干嘛突然摸头啦，笨蛋！", "既然你这么看好我，那我肯定拿冠军！"] },
        noa:      { bondTitles: ["天界初见", "乖巧助手", "纯白信赖", "云端小天使"], touchLines: ["早安～今天也要带着笑容出发哦！", "哇，头顶的光环被你碰得晃来晃去了。", "能陪着你一起比赛真是太幸福了。"] },
        kurumi:   { bondTitles: ["咖啡初见", "甜心店友", "猫耳拍档", "拿铁首席"], touchLines: ["欢迎回来～今天要来点特调吗？", "喵呜…摸头的话干劲瞬间翻倍啦！", "跑第一名的话，请给我加颗草莓哦！"] },
        kaguya:   { bondTitles: ["月下初见", "赏月知己", "星河盟友", "月影冠军侯"], touchLines: ["今夜的星光很适合奔跑呢。", "能与你同行，是相当有趣的缘分。", "看着吧，这份速度一定能抵达终点。"] },
        orie:     { bondTitles: ["工坊初见", "细腻同伴", "锦绣挚友", "和风匠心推"], touchLines: ["啊啦，发饰要被你弄歪了哦。", "有你的声援，心情都变得轻盈起来了。", "稳扎稳打，一步步向终点前进吧。"] },
        fumika:   { bondTitles: ["初见同学", "默契搭档", "闪亮盟友", "宝石领跑者"], touchLines: ["今天赛道看起来也很有趣呢！", "呼呼，被选作我推的感觉真不赖。", "好啦，准备好一起迎接冲线时刻了吗？"] },
      };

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
        const flavor = DEFAULT_CHAR_FLAVOR[spec.id] || null;
        const defaultTitles = (flavor && flavor.bondTitles) || DEFAULT_BOND_TITLES;
        const defaultLines = (flavor && flavor.touchLines) || [
          `你好呀，我是${spec.name}！今天也请多关照～`,
          "嘿嘿，谢谢你一直为我应援！",
          "准备好冲向终点线了吗？出发！",
        ];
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
          portraitSprite: spec.portraitSprite || null,
          chibiDataUrl: spec.chibiDataUrl || null,
          slimeDiffDataUrl: spec.slimeDiffDataUrl || null,
          portraitDataUrl: spec.portraitDataUrl || null,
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
          bondTitles: Array.isArray(spec.bondTitles) && spec.bondTitles.length >= 4
            ? spec.bondTitles.slice(0, 4)
            : defaultTitles.slice(),
          touchLines: Array.isArray(spec.touchLines) && spec.touchLines.length > 0
            ? spec.touchLines.slice()
            : defaultLines.slice(),
          voices: {
            tap: Array.isArray(voices.tap) ? voices.tap.slice() : [],
            hazard: Array.isArray(voices.hazard) ? voices.hazard.slice() : [],
            tick: Array.isArray(voices.tick) ? voices.tick.slice() : [],
            win: Array.isArray(voices.win) ? voices.win.slice() : [],
            touch: Array.isArray(voices.touch) ? voices.touch.slice() : [],
          },
        };
      }

      const ROSTER = [
        // 《千恋＊万花》(6)
        makeCharacterSlot({ id: "yoshino",  name: "朝武芳乃", shortName: "芳乃", workId: "senren", color: "#f43f5e", hairColor: "#fb7185", accentColor: "#ffe4e6", icon: "sakura",    emblem: "🌸" }),
        makeCharacterSlot({ id: "mako",     name: "常陆茉子", shortName: "茉子", workId: "senren", color: "#10b981", hairColor: "#34d399", accentColor: "#d1fae5", icon: "shuriken",  emblem: "🍃" }),
        makeCharacterSlot({ id: "murasame", name: "丛雨",     shortName: "丛雨", workId: "senren", color: "#ef4444", hairColor: "#f87171", accentColor: "#fef08a", icon: "katana",    emblem: "⚔" }),
        makeCharacterSlot({ id: "lena",     name: "蕾娜",     shortName: "蕾娜", workId: "senren", color: "#f97316", hairColor: "#fbbf24", accentColor: "#ffedd5", icon: "dango",     emblem: "🍡" }),
        makeCharacterSlot({ id: "koharu",   name: "鞍马小春", shortName: "小春", workId: "senren", color: "#ec4899", hairColor: "#f472b6", accentColor: "#fce7f3", icon: "glasses",   emblem: "🎀" }),
        makeCharacterSlot({ id: "roka",     name: "马庭芦花", shortName: "芦花", workId: "senren", color: "#eab308", hairColor: "#facc15", accentColor: "#fef9c3", icon: "sweet",     emblem: "🍵" }),
        // 《魔女的夜宴》(5)
        makeCharacterSlot({ id: "nene",     name: "绫地宁宁", shortName: "宁宁", workId: "sabbat", color: "#8b5cf6", hairColor: "#a78bfa", accentColor: "#ede9fe", icon: "witch_hat", emblem: "✦" }),
        makeCharacterSlot({ id: "meguru",   name: "因幡巡",   shortName: "巡",   workId: "sabbat", color: "#f59e0b", hairColor: "#fbbf24", accentColor: "#fef3c7", icon: "star",      emblem: "★" }),
        makeCharacterSlot({ id: "tsumugi",  name: "椎叶紬",   shortName: "紬",   workId: "sabbat", color: "#0ea5e9", hairColor: "#38bdf8", accentColor: "#e0f2fe", icon: "teddy",     emblem: "☁" }),
        makeCharacterSlot({ id: "touko",    name: "户隐憧子", shortName: "憧子", workId: "sabbat", color: "#6366f1", hairColor: "#818cf8", accentColor: "#e0e7ff", icon: "crest",     emblem: "♛" }),
        makeCharacterSlot({ id: "wakana",   name: "假屋和奏", shortName: "和奏", workId: "sabbat", color: "#14b8a6", hairColor: "#2dd4bf", accentColor: "#ccfbf1", icon: "music",     emblem: "♪" }),
        // 《天使☆嚣嚣 RE-BOOT!》(6)
        makeCharacterSlot({ id: "amane",    name: "谷风天音", shortName: "天音", workId: "tenshi", color: "#d946ef", hairColor: "#e879f9", accentColor: "#fae8ff", icon: "imp_wing",  emblem: "😈" }),
        makeCharacterSlot({ id: "noa",      name: "白雪乃爱", shortName: "乃爱", workId: "tenshi", color: "#38bdf8", hairColor: "#7dd3fc", accentColor: "#f0f9ff", icon: "halo",      emblem: "😇" }),
        makeCharacterSlot({ id: "kurumi",   name: "小云雀来海", shortName: "来海", workId: "tenshi", color: "#fb7185", hairColor: "#fda4af", accentColor: "#fff1f2", icon: "cat_cup", emblem: "🐱" }),
        makeCharacterSlot({ id: "kaguya",   name: "星河辉夜", shortName: "辉夜", workId: "tenshi", color: "#a855f7", hairColor: "#c084fc", accentColor: "#f3e8ff", icon: "moon",      emblem: "🌙" }),
        makeCharacterSlot({ id: "orie",     name: "高楯织绘", shortName: "织绘", workId: "tenshi", color: "#059669", hairColor: "#34d399", accentColor: "#d1fae5", icon: "kanzashi",  emblem: "✿" }),
        makeCharacterSlot({ id: "fumika",   name: "百里风实花", shortName: "风实花", workId: "tenshi", color: "#2dd4bf", hairColor: "#5eead4", accentColor: "#ccfbf1", icon: "ribbon",  emblem: "💎" }),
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
          version: 1,
          oshiId: "murasame",
          trackId: "sakura_chaos",
          completedMatches: 0,
          speedMul: 1,
          camMode: "auto", // "auto" | "leader" | "oshi"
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
          showMockRanks: true,
        };
        try {
          const raw = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : memStorage[STORAGE_KEY];
          if (!raw) return defaults;
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== "object") return defaults;
          const mergedPeriod = {
            daily: (parsed.periodWins && parsed.periodWins.daily && parsed.periodWins.daily.key === keys.daily)
              ? parsed.periodWins.daily : { key: keys.daily, wins: 0 },
            weekly: (parsed.periodWins && parsed.periodWins.weekly && parsed.periodWins.weekly.key === keys.weekly)
              ? parsed.periodWins.weekly : { key: keys.weekly, wins: 0 },
            monthly: (parsed.periodWins && parsed.periodWins.monthly && parsed.periodWins.monthly.key === keys.monthly)
              ? parsed.periodWins.monthly : { key: keys.monthly, wins: 0 },
          };
          return {
            ...defaults,
            ...parsed,
            coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
            totalCoinsEarned: Math.max(0, Math.floor(Number(parsed.totalCoinsEarned) || 0)),
            cheerDashLevel: clampCheerLevel(parsed.cheerDashLevel),
            cheerRescueLevel: clampCheerLevel(parsed.cheerRescueLevel),
            charWins: parsed.charWins && typeof parsed.charWins === "object" ? parsed.charWins : {},
            oshiWins: parsed.oshiWins && typeof parsed.oshiWins === "object" ? parsed.oshiWins : {},
            oshiMatchCounts: parsed.oshiMatchCounts && typeof parsed.oshiMatchCounts === "object" ? parsed.oshiMatchCounts : {},
            touchCounts: parsed.touchCounts && typeof parsed.touchCounts === "object" ? parsed.touchCounts : {},
            periodWins: mergedPeriod,
          };
        } catch (_) {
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

      function getBondTierIndex(oshiWinCount) {
        if (oshiWinCount >= 5) return 3;
        if (oshiWinCount >= 3) return 2;
        if (oshiWinCount >= 1) return 1;
        return 0;
      }

      function getBondNextThreshold(oshiWinCount) {
        if (oshiWinCount >= 5) return null;
        if (oshiWinCount >= 3) return 5;
        if (oshiWinCount >= 1) return 3;
        return 1;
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

      function getCollectedCount(save) {
        if (!save || !save.charWins) return 0;
        let cnt = 0;
        for (const c of ROSTER) {
          if ((save.charWins[c.id] || 0) > 0) cnt++;
        }
        return cnt;
      }

      function getBondTitle(char, oshiWinCount) {
        const titles = (char && Array.isArray(char.bondTitles) && char.bondTitles.length >= 4)
          ? char.bondTitles
          : DEFAULT_BOND_TITLES;
        if (oshiWinCount >= 5) return titles[3];
        if (oshiWinCount >= 3) return titles[2];
        if (oshiWinCount >= 1) return titles[1];
        return titles[0];
      }
