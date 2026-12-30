      // ============================================================
      // 02_tracks.js — 6 Themes x 3 Styles = 18 Long Tracks (M2)
      // All navigable clearances >= 100px (> 2x racer ball diameter 46px)
      // ============================================================

      const TRACK_THEMES = {
        sakura: {
          id: "sakura",
          name: "穗织樱庭",
          workHint: "千恋风",
          badgeBg: "#fff1f2",
          badgeColor: "#be123c",
          isDark: false,
          bgStops: ["#fff1f6", "#fff8f1", "#f3fbf5", "#fef2f6"],
          railColor: "#fbcfe8",
          railAccent: "#f472b6",
          laneColor: "rgba(244, 114, 182, 0.14)",
          zonePillBg: "rgba(255, 255, 255, 0.72)",
          zonePillText: "#881337",
          finishText: "#be123c",
          motif: "sakura",
          palette: {
            peg: "#f472b6",
            mushroom: "#f43f5e",
            mushroomAlt: "#fb7185",
            windmillA: "#fb7185",
            windmillB: "#34d399",
            boost: "#10b981",
            slimeA: "rgba(163, 230, 53, 0.56)",
            slimeB: "rgba(132, 204, 22, 0.70)",
            slimeBorder: "rgba(101, 163, 13, 0.52)",
            slimeText: "#3f6212",
            seesaw: "#f59e0b",
            portalA: "#ec4899",
            portalB: "#10b981",
            cage: "#f43f5e",
            pistonA: "#fb7185",
            pistonB: "#f97316",
            wall: "#f9a8d4",
            finishWall: "#f43f5e",
          },
        },
        shrine: {
          id: "shrine",
          name: "神域枫溪",
          workHint: "温泉枫",
          badgeBg: "#fff7ed",
          badgeColor: "#c2410c",
          isDark: false,
          bgStops: ["#fff7ed", "#ffedd5", "#ecfeff", "#fef3c7"],
          railColor: "#fed7aa",
          railAccent: "#ea580c",
          laneColor: "rgba(234, 88, 12, 0.13)",
          zonePillBg: "rgba(255, 251, 235, 0.80)",
          zonePillText: "#9a3412",
          finishText: "#b91c1c",
          motif: "maple",
          palette: {
            peg: "#f97316",
            mushroom: "#dc2626",
            mushroomAlt: "#f59e0b",
            windmillA: "#ea580c",
            windmillB: "#0891b2",
            boost: "#06b6d4",
            slimeA: "rgba(56, 189, 248, 0.44)",
            slimeB: "rgba(20, 184, 166, 0.62)",
            slimeBorder: "rgba(13, 148, 136, 0.52)",
            slimeText: "#115e59",
            seesaw: "#d97706",
            portalA: "#ea580c",
            portalB: "#0284c7",
            cage: "#dc2626",
            pistonA: "#f59e0b",
            pistonB: "#dc2626",
            wall: "#fdba74",
            finishWall: "#dc2626",
          },
        },
        witch: {
          id: "witch",
          name: "星夜魔宴",
          workHint: "魔女风",
          badgeBg: "#f5f3ff",
          badgeColor: "#6d28d9",
          isDark: false,
          bgStops: ["#f5f3ff", "#ede9fe", "#e0f2fe", "#fae8ff"],
          railColor: "#ddd6fe",
          railAccent: "#7c3aed",
          laneColor: "rgba(124, 58, 237, 0.13)",
          zonePillBg: "rgba(255, 255, 255, 0.78)",
          zonePillText: "#5b21b6",
          finishText: "#6d28d9",
          motif: "star",
          palette: {
            peg: "#a78bfa",
            mushroom: "#9333ea",
            mushroomAlt: "#d946ef",
            windmillA: "#7c3aed",
            windmillB: "#0ea5e9",
            boost: "#8b5cf6",
            slimeA: "rgba(192, 132, 252, 0.50)",
            slimeB: "rgba(129, 140, 248, 0.64)",
            slimeBorder: "rgba(109, 40, 217, 0.48)",
            slimeText: "#4c1d95",
            seesaw: "#eab308",
            portalA: "#8b5cf6",
            portalB: "#ec4899",
            cage: "#7c3aed",
            pistonA: "#a855f7",
            pistonB: "#f59e0b",
            wall: "#c4b5fd",
            finishWall: "#7c3aed",
          },
        },
        cafe: {
          id: "cafe",
          name: "焦糖甜点屋",
          workHint: "学院风",
          badgeBg: "#fefce8",
          badgeColor: "#a16207",
          isDark: false,
          bgStops: ["#fffbeb", "#fff1f2", "#ecfdf5", "#fef3c7"],
          railColor: "#fde68a",
          railAccent: "#d97706",
          laneColor: "rgba(217, 119, 6, 0.13)",
          zonePillBg: "rgba(255, 255, 255, 0.80)",
          zonePillText: "#92400e",
          finishText: "#be123c",
          motif: "sweet",
          palette: {
            peg: "#fb7185",
            mushroom: "#e11d48",
            mushroomAlt: "#f59e0b",
            windmillA: "#f59e0b",
            windmillB: "#10b981",
            boost: "#10b981",
            slimeA: "rgba(251, 191, 36, 0.48)",
            slimeB: "rgba(245, 158, 11, 0.60)",
            slimeBorder: "rgba(217, 119, 6, 0.50)",
            slimeText: "#78350f",
            seesaw: "#f97316",
            portalA: "#ec4899",
            portalB: "#14b8a6",
            cage: "#f43f5e",
            pistonA: "#fb923c",
            pistonB: "#fb7185",
            wall: "#fcd34d",
            finishWall: "#e11d48",
          },
        },
        sky: {
          id: "sky",
          name: "云端天使殿",
          workHint: "天使风",
          badgeBg: "#f0f9ff",
          badgeColor: "#0369a1",
          isDark: false,
          bgStops: ["#e0f2fe", "#f0f9ff", "#fefce8", "#f5f3ff"],
          railColor: "#bae6fd",
          railAccent: "#0284c7",
          laneColor: "rgba(2, 132, 199, 0.13)",
          zonePillBg: "rgba(255, 255, 255, 0.82)",
          zonePillText: "#0c4a6e",
          finishText: "#0369a1",
          motif: "cloud",
          palette: {
            peg: "#38bdf8",
            mushroom: "#0ea5e9",
            mushroomAlt: "#f59e0b",
            windmillA: "#0284c7",
            windmillB: "#eab308",
            boost: "#0ea5e9",
            slimeA: "rgba(125, 211, 252, 0.48)",
            slimeB: "rgba(56, 189, 248, 0.60)",
            slimeBorder: "rgba(2, 132, 199, 0.45)",
            slimeText: "#0c4a6e",
            seesaw: "#eab308",
            portalA: "#0ea5e9",
            portalB: "#a855f7",
            cage: "#0284c7",
            pistonA: "#38bdf8",
            pistonB: "#fbbf24",
            wall: "#7dd3fc",
            finishWall: "#0284c7",
          },
        },
        neon: {
          id: "neon",
          name: "仲夏祭花火",
          workHint: "花火夜",
          badgeBg: "#eef2ff",
          badgeColor: "#4338ca",
          isDark: true,
          bgStops: ["#1e1b4b", "#311b4f", "#172554", "#134e4a"],
          railColor: "#4c1d95",
          railAccent: "#f472b6",
          laneColor: "rgba(244, 114, 182, 0.18)",
          zonePillBg: "rgba(30, 27, 75, 0.82)",
          zonePillText: "#fdf2f8",
          finishText: "#fde047",
          motif: "firework",
          palette: {
            peg: "#f472b6",
            mushroom: "#fb7185",
            mushroomAlt: "#facc15",
            windmillA: "#38bdf8",
            windmillB: "#f472b6",
            boost: "#2dd4bf",
            slimeA: "rgba(45, 212, 191, 0.40)",
            slimeB: "rgba(56, 189, 248, 0.50)",
            slimeBorder: "rgba(94, 234, 212, 0.65)",
            slimeText: "#ecfeff",
            seesaw: "#facc15",
            portalA: "#e879f9",
            portalB: "#22d3ee",
            cage: "#fb7185",
            pistonA: "#f472b6",
            pistonB: "#facc15",
            wall: "#818cf8",
            finishWall: "#facc15",
          },
        },
      };

      const TRACK_STYLES = {
        breeze: {
          id: "breeze",
          name: "疾风弹跳",
          shortName: "疾风",
          badgeBg: "#ecfdf5",
          badgeColor: "#047857",
          tag: "高弹 · 加速 · 泡泡",
        },
        chaos: {
          id: "chaos",
          name: "修罗整蛊",
          shortName: "整蛊",
          badgeBg: "#fff1f2",
          badgeColor: "#be123c",
          tag: "十机关全明星混排",
        },
        maze: {
          id: "maze",
          name: "机关回环",
          shortName: "回环",
          badgeBg: "#fffbeb",
          badgeColor: "#b45309",
          tag: "双笼 · 翻板 · 传送",
        },
      };

      const THEME_ORDER = ["sakura", "shrine", "witch", "cafe", "sky", "neon"];
      const STYLE_ORDER = ["breeze", "chaos", "maze"];

      function mirrorX(x, worldW, flip) {
        return flip ? worldW - x : x;
      }

      function mirrorDeg(deg, flip) {
        return flip ? 180 - deg : deg;
      }

      function expandPachinkoPegs(hz) {
        const pegs = [];
        const rows = Math.max(1, Number(hz.rows) || 4);
        const cols = Math.max(2, Number(hz.cols) || 5);
        const sx = Number(hz.spacingX) || 116;
        const sy = Number(hz.spacingY) || 92;
        const r = Number(hz.pegRadius) || 8;
        for (let row = 0; row < rows; row++) {
          const isOffset = row % 2 === 1;
          const rowCols = isOffset ? cols - 1 : cols;
          const totalW = (rowCols - 1) * sx;
          const y = hz.y + row * sy;
          for (let col = 0; col < rowCols; col++) {
            const x = hz.x - totalW * 0.5 + col * sx;
            pegs.push({ x, y, r });
          }
        }
        return pegs;
      }

      // Self-contained vertical hazard zone builders (all horizontal clearances >= 100px!)
      const ZONE_MODULES = {
        pachinko_mushrooms(y, opts, pal, idx, flip) {
          const rows = opts.rows || 5;
          const sy = opts.sy || 92;
          const pxOffset = mirrorX(360, 720, flip);
          const mLowY = y + 250 + rows * sy;
          return {
            label: "柏青哥钉阵 · 高弹蘑菇",
            height: 410 + rows * sy + 140,
            walls: [
              { ax: 16, ay: y + 185 + rows * sy, bx: 102, by: y + 265 + rows * sy, thick: 16, color: pal.wall },
              { ax: 704, ay: y + 185 + rows * sy, bx: 618, by: y + 265 + rows * sy, thick: 16, color: pal.wall },
            ],
            hazards: [
              {
                id: `pk_${idx}`, type: "pachinko", x: pxOffset, y: y + 150,
                rows, cols: 5, spacingX: 116, spacingY: sy, pegRadius: 8, color: pal.peg,
              },
              { id: `mu_${idx}a`, type: "mushroom", x: 215, y: mLowY, radius: 34, bounceSpeed: opts.bounce || 470, color: pal.mushroom },
              { id: `mu_${idx}b`, type: "mushroom", x: 505, y: mLowY, radius: 34, bounceSpeed: opts.bounce || 470, color: pal.mushroom },
              { id: `mu_${idx}c`, type: "mushroom", x: 360, y: mLowY + 135, radius: 36, bounceSpeed: (opts.bounce || 470) + 25, color: pal.mushroomAlt },
            ],
          };
        },

        pinball_cascade(y, opts, pal, idx, flip) {
          const wmDir = flip ? -1 : 1;
          return {
            label: "星雨钉盘 · 单翼旋风",
            height: 920,
            walls: [
              { ax: 16, ay: y + 480, bx: 96, by: y + 560, thick: 16, color: pal.wall },
              { ax: 704, ay: y + 480, bx: 624, by: y + 560, thick: 16, color: pal.wall },
            ],
            hazards: [
              {
                id: `pkc_${idx}`, type: "pachinko", x: 360, y: y + 130,
                rows: opts.rows || 4, cols: 5, spacingX: 116, spacingY: 88, pegRadius: 8, color: pal.peg,
              },
              {
                id: `wmc_${idx}`, type: "windmill", x: mirrorX(360 + (opts.wmOff || 0), 720, flip), y: y + 615,
                radius: 126, bladeCount: opts.blades || 4, thickness: 16, speedDeg: wmDir * (opts.speed || 82), color: pal.windmillA,
              },
              {
                id: `sbc_${idx}a`, type: "soap_bubble", x: mirrorX(175, 720, flip), y: y + 815,
                radius: 46, maxHold: 1.05, respawnSec: 2.8, floatVy: -32, swayAmp: 20, swayFreq: 2.0, phase: 0.4,
              },
              {
                id: `sbc_${idx}b`, type: "soap_bubble", x: mirrorX(545, 720, flip), y: y + 815,
                radius: 46, maxHold: 1.05, respawnSec: 2.8, floatVy: -32, swayAmp: 20, swayFreq: 2.2, phase: 1.9,
              },
            ],
          };
        },

        twin_windmills(y, opts, pal, idx, flip) {
          const sp = opts.speed || 88;
          const bCount = opts.blades || 3;
          return {
            label: "双翼风车 · 侧道加速",
            height: 900,
            walls: [
              { ax: 16, ay: y + 520, bx: 100, by: y + 605, thick: 16, color: pal.wall },
              { ax: 704, ay: y + 520, bx: 620, by: y + 605, thick: 16, color: pal.wall },
            ],
            hazards: [
              { id: `wm_${idx}a`, type: "windmill", x: 226, y: y + 295, radius: 112, bladeCount: bCount, thickness: 16, speedDeg: flip ? -sp : sp, color: pal.windmillA },
              { id: `wm_${idx}b`, type: "windmill", x: 494, y: y + 295, radius: 112, bladeCount: bCount, thickness: 16, speedDeg: flip ? sp : -sp, color: pal.windmillB },
              { id: `bp_${idx}a`, type: "boost_pad", x: 168, y: y + 715, w: 128, h: 132, angleDeg: mirrorDeg(82, flip), force: opts.force || 1100, maxSpeed: opts.maxSpeed || 720, color: pal.boost },
              { id: `bp_${idx}b`, type: "boost_pad", x: 552, y: y + 715, w: 128, h: 132, angleDeg: mirrorDeg(98, flip), force: opts.force || 1100, maxSpeed: opts.maxSpeed || 720, color: pal.boost },
            ],
          };
        },

        boost_chute(y, opts, pal, idx, flip) {
          return {
            label: "弹射滑道 · 连环加速",
            height: 880,
            walls: [
              { ax: 16, ay: y + 180, bx: 94, by: y + 260, thick: 16, color: pal.wall },
              { ax: 704, ay: y + 180, bx: 626, by: y + 260, thick: 16, color: pal.wall },
            ],
            hazards: [
              { id: `bch_${idx}a`, type: "boost_pad", x: mirrorX(190, 720, flip), y: y + 215, w: 124, h: 136, angleDeg: mirrorDeg(78, flip), force: 1120, maxSpeed: 740, color: pal.boost },
              { id: `bch_${idx}b`, type: "boost_pad", x: mirrorX(530, 720, flip), y: y + 215, w: 124, h: 136, angleDeg: mirrorDeg(102, flip), force: 1120, maxSpeed: 740, color: pal.boost },
              { id: `mub_${idx}a`, type: "mushroom", x: 360, y: y + 415, radius: 38, bounceSpeed: 495, color: pal.mushroom },
              { id: `mub_${idx}b`, type: "mushroom", x: 205, y: y + 590, radius: 34, bounceSpeed: 470, color: pal.mushroomAlt },
              { id: `mub_${idx}c`, type: "mushroom", x: 515, y: y + 590, radius: 34, bounceSpeed: 470, color: pal.mushroomAlt },
              { id: `bch_${idx}c`, type: "boost_pad", x: 360, y: y + 770, w: 200, h: 120, angleDeg: 90, force: 1080, maxSpeed: 720, color: pal.boost },
            ],
          };
        },

        slime_bubbles(y, opts, pal, idx, flip) {
          const poolH = opts.poolH || 270;
          const slowVy = opts.slowVy || 152;
          return {
            label: "果冻减速池 · 浮空肥皂泡",
            height: 880,
            walls: [],
            hazards: [
              { id: `sl_${idx}`, type: "slime_pool", x: 360, y: y + 270, w: opts.poolW || 590, h: poolH, slowVy, color: pal.slimeA },
              { id: `sb_${idx}a`, type: "soap_bubble", x: mirrorX(178, 720, flip), y: y + 650, radius: 48, maxHold: 1.1, respawnSec: 2.8, floatVy: -36, swayAmp: 22, swayFreq: 2.1, phase: 0.0 },
              { id: `sb_${idx}b`, type: "soap_bubble", x: 360, y: y + 615, radius: 50, maxHold: 1.1, respawnSec: 2.8, floatVy: -36, swayAmp: 22, swayFreq: 1.9, phase: 1.3 },
              { id: `sb_${idx}c`, type: "soap_bubble", x: mirrorX(542, 720, flip), y: y + 650, radius: 48, maxHold: 1.1, respawnSec: 2.8, floatVy: -36, swayAmp: 22, swayFreq: 2.2, phase: 2.7 },
            ],
          };
        },

        seesaw_portals(y, opts, pal, idx, flip) {
          const chBase = idx * 2 + 1;
          const initA = flip ? -0.18 : 0.18;
          return {
            label: "翻转跷跷板 · 跨道传送门",
            height: 980,
            walls: [],
            hazards: [
              // Outer gap = 214 - 94 - 16 = 104px; center gap = 506 - 94 - (214 + 94) = 104px
              { id: `ss_${idx}a`, type: "seesaw", x: 214, y: y + 245, halfLen: 94, thickness: 18, maxTilt: 0.56, stiffness: 5.5, damping: 2.5, initAng: initA, color: pal.seesaw },
              { id: `ss_${idx}b`, type: "seesaw", x: 506, y: y + 245, halfLen: 94, thickness: 18, maxTilt: 0.56, stiffness: 5.5, damping: 2.5, initAng: -initA, color: pal.seesaw },
              { id: `mup_${idx}`, type: "mushroom", x: 360, y: y + 515, radius: 34, bounceSpeed: 465, color: pal.mushroomAlt },
              { id: `pt_${idx}1a`, type: "portal", x: mirrorX(148, 720, flip), y: y + 595, radius: 44, channel: chBase, label: "A", color: pal.portalA, exitOnly: false },
              { id: `pt_${idx}1b`, type: "portal", x: mirrorX(528, 720, flip), y: y + 855, radius: 40, channel: chBase, label: "B", color: pal.portalA, exitOnly: true },
              { id: `pt_${idx}2a`, type: "portal", x: mirrorX(572, 720, flip), y: y + 595, radius: 44, channel: chBase + 1, label: "A", color: pal.portalB, exitOnly: false },
              { id: `pt_${idx}2b`, type: "portal", x: mirrorX(192, 720, flip), y: y + 855, radius: 40, channel: chBase + 1, label: "B", color: pal.portalB, exitOnly: true },
            ],
          };
        },

        roller_cage_single(y, opts, pal, idx, flip) {
          const rad = opts.radius || 140;
          const speed = (opts.speed || 68) * (flip ? -1 : 1);
          return {
            label: "旋转滚筒笼 · 冲刺直道",
            height: 920,
            walls: [
              { ax: 16, ay: y + 100, bx: 120, by: y + 205, thick: 16, color: pal.wall },
              { ax: 704, ay: y + 100, bx: 600, by: y + 205, thick: 16, color: pal.wall },
            ],
            hazards: [
              { id: `rc_${idx}`, type: "roller_cage", x: 360, y: y + 460, radius: rad, thickness: 18, speedDeg: speed, gapCount: 2, gapAngleDeg: opts.gap || 100, color: pal.cage },
              { id: `bprc_${idx}`, type: "boost_pad", x: 360, y: y + 795, w: 220, h: 124, angleDeg: 90, force: 1080, maxSpeed: 730, color: pal.boost },
            ],
          };
        },

        twin_offset_cages(y, opts, pal, idx, flip) {
          // Staggered off-center cages: min outer gap = 264 - 108 - 9 - 16 = 131px (>=100px!)
          const x1 = mirrorX(264, 720, flip);
          const x2 = mirrorX(456, 720, flip);
          const sp = opts.speed || 70;
          return {
            label: "双层错位滚筒 · 回环通道",
            height: 1080,
            walls: [],
            hazards: [
              { id: `rc2_${idx}a`, type: "roller_cage", x: x1, y: y + 290, radius: 108, thickness: 18, speedDeg: flip ? -sp : sp, gapCount: 2, gapAngleDeg: 104, color: pal.cage },
              { id: `mu2_${idx}`, type: "mushroom", x: x2, y: y + 560, radius: 34, bounceSpeed: 460, color: pal.mushroomAlt },
              { id: `rc2_${idx}b`, type: "roller_cage", x: x2, y: y + 810, radius: 108, thickness: 18, speedDeg: flip ? sp : -sp, gapCount: 2, gapAngleDeg: 104, color: pal.windmillB },
            ],
          };
        },

        piston_gauntlet(y, opts, pal, idx, flip) {
          const ph = flip ? Math.PI * 0.5 : 0;
          const freq = opts.freq || 0.68;
          return {
            label: "往复推杆阵列 · 节奏穿行",
            height: 920,
            walls: [],
            hazards: [
              { id: `ps_${idx}a`, type: "piston", x: 360, y: y + 230, w: 170, h: 26, moveX: 192, moveY: 0, freq, phase: ph, color: pal.pistonA },
              { id: `ps_${idx}b`, type: "piston", x: 360, y: y + 485, w: 162, h: 26, moveX: 196, moveY: 0, freq: freq + 0.10, phase: ph + Math.PI, color: pal.pistonB },
              { id: `ps_${idx}c`, type: "piston", x: 360, y: y + 730, w: 158, h: 26, moveX: 192, moveY: 0, freq: freq + 0.04, phase: ph + Math.PI * 0.5, color: pal.pistonA },
            ],
          };
        },

        finish_sprint(y, opts, pal, idx, flip) {
          const hasPiston = opts.piston !== false;
          const hazards = [];
          if (hasPiston) {
            hazards.push({ id: `psf_${idx}`, type: "piston", x: 360, y: y + 225, w: 164, h: 26, moveX: 198, moveY: 0, freq: opts.freq || 0.74, phase: flip ? Math.PI : 0, color: pal.pistonB });
          } else {
            hazards.push({ id: `muf_${idx}a`, type: "mushroom", x: 225, y: y + 210, radius: 34, bounceSpeed: 480, color: pal.mushroom });
            hazards.push({ id: `muf_${idx}b`, type: "mushroom", x: 495, y: y + 210, radius: 34, bounceSpeed: 480, color: pal.mushroom });
          }
          if (opts.bubbles) {
            hazards.push({ id: `sbf_${idx}a`, type: "soap_bubble", x: mirrorX(220, 720, flip), y: y + 405, radius: 46, maxHold: 1.0, respawnSec: 2.8, floatVy: -32, swayAmp: 18, swayFreq: 2.1, phase: 0.2 });
            hazards.push({ id: `sbf_${idx}b`, type: "soap_bubble", x: mirrorX(500, 720, flip), y: y + 405, radius: 46, maxHold: 1.0, respawnSec: 2.8, floatVy: -32, swayAmp: 18, swayFreq: 2.1, phase: 1.6 });
          } else {
            hazards.push({ id: `muf_${idx}c`, type: "mushroom", x: 360, y: y + 405, radius: 35, bounceSpeed: 480, color: pal.mushroomAlt });
          }
          hazards.push(
            { id: `bpf_${idx}a`, type: "boost_pad", x: 215, y: y + 610, w: 140, h: 132, angleDeg: 85, force: 1180, maxSpeed: 760, color: pal.boost },
            { id: `bpf_${idx}b`, type: "boost_pad", x: 505, y: y + 610, w: 140, h: 132, angleDeg: 95, force: 1180, maxSpeed: 760, color: pal.boost }
          );
          return {
            label: "终点冲刺 · 欢呼线",
            height: 830,
            walls: [
              { ax: 16, ay: y + 510, bx: 104, by: y + 645, thick: 16, color: pal.finishWall },
              { ax: 704, ay: y + 510, bx: 616, by: y + 645, thick: 16, color: pal.finishWall },
            ],
            hazards,
          };
        },
      };

      const NUM_CIRCLES = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩"];

      // Unique blueprints for all 6 themes x 3 styles = 18 tracks
      const TRACK_BLUEPRINTS = [
        // --- 1. 穗织樱庭 (sakura) ---
        {
          id: "sakura_breeze", theme: "sakura", style: "breeze", name: "樱风疾走道",
          desc: "飘樱弹跳加多段顺风加速，超车爽感拉满",
          modules: ["pachinko_mushrooms", "twin_windmills", "boost_chute", "pinball_cascade", "slime_bubbles", "twin_windmills", "boost_chute", "pinball_cascade", "slime_bubbles", "finish_sprint"],
          opts: { rows: 5, speed: 86, slowVy: 168, piston: false, bubbles: true },
        },
        {
          id: "sakura_chaos", theme: "sakura", style: "chaos", name: "穗织十景大乱斗",
          desc: "十种整蛊机关全部登场，每一步都有神反转",
          modules: ["pachinko_mushrooms", "twin_windmills", "slime_bubbles", "seesaw_portals", "roller_cage_single", "piston_gauntlet", "boost_chute", "twin_windmills", "slime_bubbles", "finish_sprint"],
          opts: { rows: 5, speed: 86, slowVy: 152, freq: 0.66, piston: true, bubbles: false },
        },
        {
          id: "sakura_maze", theme: "sakura", style: "maze", name: "樱廊机关回环",
          desc: "双层滚筒笼搭档双传送门，考验节奏与运气",
          modules: ["seesaw_portals", "twin_offset_cages", "piston_gauntlet", "slime_bubbles", "seesaw_portals", "roller_cage_single", "twin_offset_cages", "piston_gauntlet", "slime_bubbles", "finish_sprint"],
          opts: { speed: 70, slowVy: 158, freq: 0.70, piston: true, bubbles: false },
        },
        // --- 2. 神域枫溪 (shrine) ---
        {
          id: "shrine_breeze", theme: "shrine", style: "breeze", name: "溪风跃枫坡",
          desc: "清泉果冻池配枫色双风车，轻快起伏不冷场",
          modules: ["pinball_cascade", "boost_chute", "twin_windmills", "pachinko_mushrooms", "slime_bubbles", "boost_chute", "twin_windmills", "pinball_cascade", "boost_chute", "finish_sprint"],
          opts: { rows: 4, blades: 4, speed: 92, slowVy: 170, piston: false, bubbles: true },
        },
        {
          id: "shrine_chaos", theme: "shrine", style: "chaos", name: "神域祭典混战",
          desc: "先遇温泉史莱姆再穿传送阵，十机关逆序连发",
          modules: ["pachinko_mushrooms", "slime_bubbles", "roller_cage_single", "twin_windmills", "seesaw_portals", "piston_gauntlet", "slime_bubbles", "twin_windmills", "finish_sprint"],
          opts: { rows: 4, speed: 90, slowVy: 150, freq: 0.72, piston: true, bubbles: false },
        },
        {
          id: "shrine_maze", theme: "shrine", style: "maze", name: "朱阁双笼阵",
          desc: "错位双笼衔接往复木杆，终点冲刺惊险翻盘",
          modules: ["piston_gauntlet", "twin_offset_cages", "seesaw_portals", "slime_bubbles", "twin_offset_cages", "piston_gauntlet", "roller_cage_single", "slime_bubbles", "piston_gauntlet", "finish_sprint"],
          opts: { speed: 74, slowVy: 162, freq: 0.74, piston: true, bubbles: false },
        },
        // --- 3. 星夜魔宴 (witch) ---
        {
          id: "witch_breeze", theme: "witch", style: "breeze", name: "扫帚星轨滑道",
          desc: "紫晶钉盘与高速加速带交织，魔力满格滑行",
          modules: ["boost_chute", "pinball_cascade", "twin_windmills", "slime_bubbles", "boost_chute", "pachinko_mushrooms", "twin_windmills", "pinball_cascade", "slime_bubbles", "finish_sprint"],
          opts: { rows: 4, speed: 94, slowVy: 172, blades: 3, piston: false, bubbles: true },
        },
        {
          id: "witch_chaos", theme: "witch", style: "chaos", name: "魔女茶会修罗场",
          desc: "浮空泡泡接星辰传送门，十机关高能乱斗",
          modules: ["twin_windmills", "pachinko_mushrooms", "seesaw_portals", "slime_bubbles", "piston_gauntlet", "roller_cage_single", "boost_chute", "pinball_cascade", "slime_bubbles", "finish_sprint"],
          opts: { rows: 5, speed: 92, slowVy: 154, freq: 0.68, piston: true, bubbles: true },
        },
        {
          id: "witch_maze", theme: "witch", style: "maze", name: "魔导齿轮迷廊",
          desc: "双重翻转跷跷板与逆转滚筒，星夜回环探秘",
          modules: ["roller_cage_single", "seesaw_portals", "piston_gauntlet", "twin_offset_cages", "seesaw_portals", "slime_bubbles", "twin_offset_cages", "piston_gauntlet", "slime_bubbles", "finish_sprint"],
          opts: { speed: 76, slowVy: 156, freq: 0.72, piston: true, bubbles: false },
        },
        // --- 4. 焦糖甜点屋 (cafe) ---
        {
          id: "cafe_breeze", theme: "cafe", style: "breeze", name: "苏打气泡冲刺",
          desc: "连环肥皂泡配糖霜弹跳坡，甜度超标畅快跑",
          modules: ["pachinko_mushrooms", "boost_chute", "slime_bubbles", "twin_windmills", "pinball_cascade", "boost_chute", "slime_bubbles", "twin_windmills", "pinball_cascade", "finish_sprint"],
          opts: { rows: 4, speed: 84, slowVy: 172, piston: false, bubbles: true },
        },
        {
          id: "cafe_chaos", theme: "cafe", style: "chaos", name: "糖霜果冻派对",
          desc: "琥珀果冻池、大风车与全套整蛊机关齐聚甜点屋",
          modules: ["slime_bubbles", "pachinko_mushrooms", "twin_windmills", "roller_cage_single", "seesaw_portals", "piston_gauntlet", "pinball_cascade", "twin_windmills", "finish_sprint"],
          opts: { rows: 4, speed: 88, slowVy: 155, freq: 0.69, piston: true, bubbles: true },
        },
        {
          id: "cafe_maze", theme: "cafe", style: "maze", name: "戚风翻板工坊",
          desc: "层层翻板与双滚筒交错，甜点工坊节奏大考",
          modules: ["seesaw_portals", "piston_gauntlet", "twin_offset_cages", "slime_bubbles", "roller_cage_single", "seesaw_portals", "twin_offset_cages", "piston_gauntlet", "slime_bubbles", "finish_sprint"],
          opts: { speed: 68, slowVy: 160, freq: 0.66, piston: true, bubbles: true },
        },
        // --- 5. 云端天使殿 (sky) ---
        {
          id: "sky_breeze", theme: "sky", style: "breeze", name: "羽翼顺风航路",
          desc: "四叶圣风车接双通道加速，轻盈翱翔冲终点",
          modules: ["twin_windmills", "boost_chute", "pinball_cascade", "boost_chute", "slime_bubbles", "twin_windmills", "pachinko_mushrooms", "slime_bubbles", "boost_chute", "finish_sprint"],
          opts: { rows: 4, blades: 4, speed: 90, slowVy: 174, piston: false, bubbles: true },
        },
        {
          id: "sky_chaos", theme: "sky", style: "chaos", name: "天使嚣嚣嘉年华",
          desc: "云海泡泡、圣光传送门与十机关盛大狂欢",
          modules: ["pachinko_mushrooms", "roller_cage_single", "slime_bubbles", "twin_windmills", "boost_chute", "seesaw_portals", "piston_gauntlet", "twin_windmills", "finish_sprint"],
          opts: { rows: 5, speed: 90, slowVy: 156, freq: 0.70, piston: true, bubbles: true },
        },
        {
          id: "sky_maze", theme: "sky", style: "maze", name: "圣辉钟摆天阶",
          desc: "对称双滚筒接连环推杆阵列，云端闯关拉锯战",
          modules: ["piston_gauntlet", "roller_cage_single", "seesaw_portals", "twin_offset_cages", "piston_gauntlet", "slime_bubbles", "twin_offset_cages", "piston_gauntlet", "slime_bubbles", "finish_sprint"],
          opts: { speed: 72, slowVy: 160, freq: 0.75, piston: true, bubbles: false },
        },
        // --- 6. 仲夏祭花火 (neon) ---
        {
          id: "neon_breeze", theme: "neon", style: "breeze", name: "星火流光直道",
          desc: "夜幕花火霓虹配色，风车弹射连发超炫目",
          modules: ["boost_chute", "twin_windmills", "pachinko_mushrooms", "pinball_cascade", "slime_bubbles", "boost_chute", "twin_windmills", "pinball_cascade", "finish_sprint"],
          opts: { rows: 4, blades: 4, speed: 96, slowVy: 172, piston: false, bubbles: true },
        },
        {
          id: "neon_chaos", theme: "neon", style: "chaos", name: "夜市花火大暴走",
          desc: "暗夜高对比十机关烟花秀，刺激反转不断",
          modules: ["pachinko_mushrooms", "piston_gauntlet", "seesaw_portals", "slime_bubbles", "twin_windmills", "roller_cage_single", "boost_chute", "twin_windmills", "slime_bubbles", "finish_sprint"],
          opts: { rows: 5, speed: 96, slowVy: 152, freq: 0.76, piston: true, bubbles: true },
        },
        {
          id: "neon_maze", theme: "neon", style: "maze", name: "琉璃灯笼回廊",
          desc: "夜色双滚筒与跨道传送灯阵，极富戏剧张力",
          modules: ["twin_offset_cages", "seesaw_portals", "piston_gauntlet", "slime_bubbles", "twin_offset_cages", "seesaw_portals", "roller_cage_single", "piston_gauntlet", "slime_bubbles", "finish_sprint"],
          opts: { speed: 78, slowVy: 158, freq: 0.76, piston: true, bubbles: true },
        },
      ];

      function buildTrackFromBlueprint(bp, bpIndex) {
        const theme = TRACK_THEMES[bp.theme] || TRACK_THEMES.sakura;
        const style = TRACK_STYLES[bp.style] || TRACK_STYLES.chaos;
        const pal = theme.palette;
        const opts = bp.opts || {};

        let cursorY = 170;
        const zones = [];
        const walls = [];
        const hazards = [];

        bp.modules.forEach((modName, mIdx) => {
          const fn = ZONE_MODULES[modName];
          if (!fn) throw new Error(`Unknown zone module: ${modName}`);
          const flip = ((bpIndex + mIdx) % 2) === 1;
          const res = fn(cursorY, opts, pal, mIdx + 1, flip);
          const circle = NUM_CIRCLES[mIdx] || `${mIdx + 1}.`;
          zones.push({
            y0: cursorY - 24,
            y1: cursorY + res.height - 24,
            label: `${circle} ${res.label}`,
          });
          for (const w of res.walls) walls.push(w);
          for (const h of res.hazards) hazards.push(h);
          cursorY += res.height;
        });

        const finishY = cursorY + 40;
        const worldH = finishY + 340;
        const hazardTypesSet = Array.from(new Set(hazards.map((h) => h.type)));

        return {
          id: bp.id,
          theme: theme.id,
          themeName: theme.name,
          style: style.id,
          styleName: style.name,
          styleShort: style.shortName,
          name: bp.name,
          desc: bp.desc,
          isDark: !!theme.isDark,
          motif: theme.motif,
          worldW: 720,
          worldH,
          spawnY: 112,
          finishY,
          bgStops: theme.bgStops.slice(),
          railColor: theme.railColor,
          railAccent: theme.railAccent,
          laneColor: theme.laneColor,
          zonePillBg: theme.zonePillBg,
          zonePillText: theme.zonePillText,
          finishText: theme.finishText,
          zones,
          walls,
          hazards,
          hazardTypes: hazardTypesSet,
          targetSec: "28~35s",
        };
      }

      const TRACKS = TRACK_BLUEPRINTS.map((bp, i) => buildTrackFromBlueprint(bp, i));

      // Back-compat alias pointing to the flagship 10-hazard sakura track
      const TRACK_M1_SHOWCASE = TRACKS.find((t) => t.id === "sakura_chaos") || TRACKS[0];

      function getTrackById(id) {
        return TRACKS.find((t) => t.id === id) || TRACK_M1_SHOWCASE;
      }

      function getTracksByTheme(themeId) {
        if (!themeId || themeId === "all") return TRACKS.slice();
        return TRACKS.filter((t) => t.theme === themeId);
      }

      function pickRandomTrack(excludeId, seedVal) {
        const pool = TRACKS.length > 1 ? TRACKS.filter((t) => t.id !== excludeId) : TRACKS;
        const r = Number.isFinite(seedVal)
          ? createRng((Number(seedVal) >>> 0) || 1)()
          : Math.random();
        const idx = Math.floor(r * pool.length);
        return pool[Math.max(0, Math.min(pool.length - 1, idx))];
      }
