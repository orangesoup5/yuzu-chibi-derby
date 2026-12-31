      // ============================================================
      // 02_tracks.js — 6 Distinct Themes x 3 Styles = 18 Asymmetric Tracks (16 Hazards)
      // Zero text/banners on track (Q14); all navigable clearances >= 110px
      // ============================================================

      const TRACK_THEMES = {
        sakura: {
          id: "sakura",
          name: "穗织樱庭",
          workHint: "千恋风",
          badgeBg: "#fff1f2",
          badgeColor: "#be123c",
          isDark: false,
          bgStops: ["#ffdde9", "#ffeef4", "#fde6d8", "#f7dce8"],
          railColor: "#e8b4c4",
          railAccent: "#be185d",
          railStyle: "wood_sakura",
          floorPattern: "tatami",
          terrainFill: "rgba(219, 39, 119, 0.22)",
          terrainStroke: "#db2777",
          laneColor: "rgba(190, 24, 93, 0.12)",
          zonePillBg: "rgba(255, 255, 255, 0.78)",
          zonePillText: "#881337",
          finishText: "#be123c",
          motif: "sakura",
          pendulumVariant: "lantern",
          conveyorVariant: "belt",
          palette: {
            peg: "#db2777",
            mushroom: "#e11d48",
            mushroomAlt: "#fb7185",
            windmillA: "#ec4899",
            windmillB: "#10b981",
            boost: "#059669",
            slimeA: "rgba(163, 230, 53, 0.56)",
            slimeB: "rgba(101, 163, 13, 0.72)",
            slimeBorder: "rgba(77, 124, 15, 0.62)",
            slimeText: "#3f6212",
            seesaw: "#d97706",
            portalA: "#ec4899",
            portalB: "#0d9488",
            cage: "#be123c",
            pistonA: "#f43f5e",
            pistonB: "#f97316",
            wall: "#be185d",
            finishWall: "#e11d48",
            gate: "#db2777",
            cannon: "#e11d48",
            pendulum: "#be185d",
            flipper: "#f43f5e",
            conveyor: "#0d9488",
            vortex: "#ec4899",
            accent: "#fde047",
          },
        },
        shrine: {
          id: "shrine",
          name: "神域枫溪",
          workHint: "温泉枫",
          badgeBg: "#fff7ed",
          badgeColor: "#c2410c",
          isDark: false,
          bgStops: ["#fed7aa", "#ffedd5", "#cffafe", "#fde68a"],
          railColor: "#dc2626",
          railAccent: "#f59e0b",
          railStyle: "torii",
          floorPattern: "ripple",
          terrainFill: "rgba(234, 88, 12, 0.24)",
          terrainStroke: "#c2410c",
          laneColor: "rgba(194, 65, 12, 0.14)",
          zonePillBg: "rgba(255, 251, 235, 0.84)",
          zonePillText: "#9a3412",
          finishText: "#b91c1c",
          motif: "maple",
          pendulumVariant: "bell",
          conveyorVariant: "wind",
          palette: {
            peg: "#ea580c",
            mushroom: "#dc2626",
            mushroomAlt: "#d97706",
            windmillA: "#c2410c",
            windmillB: "#0284c7",
            boost: "#0891b2",
            slimeA: "rgba(56, 189, 248, 0.50)",
            slimeB: "rgba(13, 148, 136, 0.68)",
            slimeBorder: "rgba(15, 118, 110, 0.62)",
            slimeText: "#115e59",
            seesaw: "#b45309",
            portalA: "#ea580c",
            portalB: "#0284c7",
            cage: "#b91c1c",
            pistonA: "#f59e0b",
            pistonB: "#dc2626",
            wall: "#c2410c",
            finishWall: "#b91c1c",
            gate: "#ea580c",
            cannon: "#dc2626",
            pendulum: "#d97706",
            flipper: "#ea580c",
            conveyor: "#0284c7",
            vortex: "#0891b2",
            accent: "#fef08a",
          },
        },
        witch: {
          id: "witch",
          name: "星夜魔宴",
          workHint: "魔女风",
          badgeBg: "#f5f3ff",
          badgeColor: "#6d28d9",
          isDark: true,
          bgStops: ["#2e1065", "#3b0764", "#1e1b4b", "#4a044e"],
          railColor: "#4c1d95",
          railAccent: "#e879f9",
          railStyle: "rune_purple",
          floorPattern: "rune_grid",
          terrainFill: "rgba(168, 85, 247, 0.30)",
          terrainStroke: "#e879f9",
          laneColor: "rgba(196, 181, 253, 0.16)",
          zonePillBg: "rgba(46, 16, 101, 0.84)",
          zonePillText: "#f5f3ff",
          finishText: "#f0abfc",
          motif: "star",
          pendulumVariant: "orb",
          conveyorVariant: "wind",
          palette: {
            peg: "#c084fc",
            mushroom: "#d946ef",
            mushroomAlt: "#a855f7",
            windmillA: "#a855f7",
            windmillB: "#38bdf8",
            boost: "#22d3ee",
            slimeA: "rgba(192, 132, 252, 0.56)",
            slimeB: "rgba(124, 58, 237, 0.72)",
            slimeBorder: "rgba(232, 121, 249, 0.72)",
            slimeText: "#faf5ff",
            seesaw: "#facc15",
            portalA: "#a855f7",
            portalB: "#f472b6",
            cage: "#c084fc",
            pistonA: "#d946ef",
            pistonB: "#f59e0b",
            wall: "#a855f7",
            finishWall: "#e879f9",
            gate: "#c084fc",
            cannon: "#d946ef",
            pendulum: "#a855f7",
            flipper: "#e879f9",
            conveyor: "#818cf8",
            vortex: "#c084fc",
            accent: "#fde047",
          },
        },
        cafe: {
          id: "cafe",
          name: "焦糖甜点屋",
          workHint: "学院风",
          badgeBg: "#fefce8",
          badgeColor: "#a16207",
          isDark: false,
          bgStops: ["#fde68a", "#fed7aa", "#fef3c7", "#fbcfe8"],
          railColor: "#b45309",
          railAccent: "#fcd34d",
          railStyle: "wafer",
          floorPattern: "waffle",
          terrainFill: "rgba(180, 83, 9, 0.24)",
          terrainStroke: "#92400e",
          laneColor: "rgba(146, 64, 14, 0.12)",
          zonePillBg: "rgba(255, 255, 255, 0.82)",
          zonePillText: "#78350f",
          finishText: "#be123c",
          motif: "sweet",
          pendulumVariant: "lollipop",
          conveyorVariant: "belt",
          palette: {
            peg: "#e11d48",
            mushroom: "#e11d48",
            mushroomAlt: "#d97706",
            windmillA: "#d97706",
            windmillB: "#059669",
            boost: "#059669",
            slimeA: "rgba(251, 191, 36, 0.56)",
            slimeB: "rgba(217, 119, 6, 0.72)",
            slimeBorder: "rgba(146, 64, 14, 0.62)",
            slimeText: "#78350f",
            seesaw: "#c2410c",
            portalA: "#ec4899",
            portalB: "#0d9488",
            cage: "#e11d48",
            pistonA: "#ea580c",
            pistonB: "#e11d48",
            wall: "#b45309",
            finishWall: "#be123c",
            gate: "#d97706",
            cannon: "#e11d48",
            pendulum: "#ec4899",
            flipper: "#d97706",
            conveyor: "#b45309",
            vortex: "#f59e0b",
            accent: "#ffffff",
          },
        },
        sky: {
          id: "sky",
          name: "云端天使殿",
          workHint: "天使风",
          badgeBg: "#f0f9ff",
          badgeColor: "#0369a1",
          isDark: false,
          bgStops: ["#bae6fd", "#e0f2fe", "#fef9c3", "#bae6fd"],
          railColor: "#e2e8f0",
          railAccent: "#d97706",
          railStyle: "gold_pillar",
          floorPattern: "sunbeams",
          terrainFill: "rgba(2, 132, 199, 0.22)",
          terrainStroke: "#0369a1",
          laneColor: "rgba(3, 105, 161, 0.12)",
          zonePillBg: "rgba(255, 255, 255, 0.85)",
          zonePillText: "#0c4a6e",
          finishText: "#0369a1",
          motif: "cloud",
          pendulumVariant: "bell",
          conveyorVariant: "wind",
          palette: {
            peg: "#0284c7",
            mushroom: "#0284c7",
            mushroomAlt: "#d97706",
            windmillA: "#0369a1",
            windmillB: "#ca8a04",
            boost: "#0284c7",
            slimeA: "rgba(125, 211, 252, 0.56)",
            slimeB: "rgba(14, 165, 233, 0.70)",
            slimeBorder: "rgba(3, 105, 161, 0.62)",
            slimeText: "#0c4a6e",
            seesaw: "#ca8a04",
            portalA: "#0ea5e9",
            portalB: "#8b5cf6",
            cage: "#0369a1",
            pistonA: "#0284c7",
            pistonB: "#eab308",
            wall: "#0284c7",
            finishWall: "#d97706",
            gate: "#ca8a04",
            cannon: "#0284c7",
            pendulum: "#eab308",
            flipper: "#0284c7",
            conveyor: "#0ea5e9",
            vortex: "#38bdf8",
            accent: "#fef08a",
          },
        },
        neon: {
          id: "neon",
          name: "仲夏祭花火",
          workHint: "花火夜",
          badgeBg: "#eef2ff",
          badgeColor: "#4338ca",
          isDark: true,
          bgStops: ["#0f172a", "#1e1b4b", "#172554", "#042f2e"],
          railColor: "#312e81",
          railAccent: "#2dd4bf",
          railStyle: "neon_lantern",
          floorPattern: "festival_grid",
          terrainFill: "rgba(45, 212, 191, 0.24)",
          terrainStroke: "#2dd4bf",
          laneColor: "rgba(244, 114, 182, 0.16)",
          zonePillBg: "rgba(15, 23, 42, 0.86)",
          zonePillText: "#fdf2f8",
          finishText: "#fde047",
          motif: "firework",
          pendulumVariant: "lantern",
          conveyorVariant: "belt",
          palette: {
            peg: "#f472b6",
            mushroom: "#fb7185",
            mushroomAlt: "#facc15",
            windmillA: "#38bdf8",
            windmillB: "#f472b6",
            boost: "#2dd4bf",
            slimeA: "rgba(45, 212, 191, 0.48)",
            slimeB: "rgba(14, 165, 233, 0.66)",
            slimeBorder: "rgba(94, 234, 212, 0.78)",
            slimeText: "#ecfeff",
            seesaw: "#facc15",
            portalA: "#e879f9",
            portalB: "#22d3ee",
            cage: "#fb7185",
            pistonA: "#f472b6",
            pistonB: "#facc15",
            wall: "#2dd4bf",
            finishWall: "#facc15",
            gate: "#f472b6",
            cannon: "#fb7185",
            pendulum: "#facc15",
            flipper: "#f472b6",
            conveyor: "#2dd4bf",
            vortex: "#22d3ee",
            accent: "#fde047",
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
          tag: "高速弹射 · 履带 · 脚蹼",
        },
        chaos: {
          id: "chaos",
          name: "修罗整蛊",
          shortName: "整蛊",
          badgeBg: "#fff1f2",
          badgeColor: "#be123c",
          tag: "双岔道 · 炮筒 · 漩涡大乱斗",
        },
        maze: {
          id: "maze",
          name: "机关回环",
          shortName: "回环",
          badgeBg: "#fffbeb",
          badgeColor: "#b45309",
          tag: "闸门 · 钟摆 · 滚筒回环",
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

      function makeBankLeft(yTop, yTip, yBot, xIn, pal) {
        return {
          poly: { points: [[16, yTop], [xIn, yTip], [16, yBot]] },
          walls: [
            { ax: 16, ay: yTop, bx: xIn, by: yTip, thick: 16, color: pal.wall },
            { ax: xIn, ay: yTip, bx: 16, by: yBot, thick: 14, color: pal.wall },
          ],
        };
      }

      function makeBankRight(yTop, yTip, yBot, xIn, pal) {
        return {
          poly: { points: [[704, yTop], [xIn, yTip], [704, yBot]] },
          walls: [
            { ax: 704, ay: yTop, bx: xIn, by: yTip, thick: 16, color: pal.wall },
            { ax: xIn, ay: yTip, bx: 704, by: yBot, thick: 14, color: pal.wall },
          ],
        };
      }

      function makeBankFlipped(side, yTop, yTip, yBot, distFromWall, pal, flip) {
        const effSide = flip ? (side === "left" ? "right" : "left") : side;
        if (effSide === "left") {
          return makeBankLeft(yTop, yTip, yBot, 16 + distFromWall, pal);
        }
        return makeBankRight(yTop, yTip, yBot, 704 - distFromWall, pal);
      }

      function makeDiamondIsland(cx, yTop, yMid, yBot, halfW, pal) {
        return {
          poly: { points: [[cx, yTop], [cx + halfW, yMid], [cx, yBot], [cx - halfW, yMid]] },
          walls: [
            { ax: cx, ay: yTop, bx: cx - halfW, by: yMid, thick: 16, color: pal.wall },
            { ax: cx, ay: yTop, bx: cx + halfW, by: yMid, thick: 16, color: pal.wall },
            { ax: cx - halfW, ay: yMid, bx: cx, by: yBot, thick: 14, color: pal.wall },
            { ax: cx + halfW, ay: yMid, bx: cx, by: yBot, thick: 14, color: pal.wall },
          ],
        };
      }

      function collectShapes(shapes) {
        const terrainPolys = [];
        const walls = [];
        for (const s of shapes) {
          if (s.poly) terrainPolys.push(s.poly);
          if (Array.isArray(s.walls)) {
            for (const w of s.walls) walls.push(w);
          }
        }
        return { terrainPolys, walls };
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

      // 30 genuinely distinct asymmetric zone modules (24 body + 6 finish)
      // Every static wall slope >= 30° downward; every navigable gap >= 110px
      const ZONE_MODULES = {
        // ========== A. Y-FORK DUAL-LANE GAMBLE MODULES (5) ==========
        fork_gate_vs_slime(y, opts, pal, idx, flip, theme) {
          const islX = mirrorX(308, 720, flip);
          const isl = makeDiamondIsland(islX, y + 80, y + 360, y + 660, 52, pal);
          const shapes = collectShapes([isl]);
          const fastX = mirrorX(132, 720, flip);
          const wideX = mirrorX(534, 720, flip);
          return {
            height: 820,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `fg_${idx}`, type: "timed_gate", x: fastX, y: y + 300, width: 224, thickness: 20, openSec: 2.2, closeSec: 1.3, transSec: 0.22, phaseSec: idx * 0.5, color: pal.gate },
              { id: `fgb_${idx}`, type: "boost_pad", x: fastX, y: y + 510, w: 120, h: 150, angleDeg: 90, force: 1180, maxSpeed: 760, color: pal.boost },
              { id: `fgs_${idx}`, type: "slime_pool", x: wideX, y: y + 370, w: 280, h: 300, slowVy: opts.slowVy || 156, color: pal.slimeA },
              { id: `fgbb_${idx}`, type: "soap_bubble", x: wideX, y: y + 635, radius: 46, maxHold: 1.05, respawnSec: 2.8, floatVy: -32, swayAmp: 22, swayFreq: 2.1, phase: 0.5 },
            ],
          };
        },

        fork_cannon_vs_pachinko(y, opts, pal, idx, flip, theme) {
          const islX = mirrorX(412, 720, flip);
          const isl = makeDiamondIsland(islX, y + 90, y + 390, y + 700, 52, pal);
          const shapes = collectShapes([isl]);
          const pX = mirrorX(186, 720, flip);
          const cX = mirrorX(586, 720, flip);
          return {
            height: 860,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `fcp_${idx}`, type: "pachinko", x: pX, y: y + 200, rows: 5, cols: 3, spacingX: 98, spacingY: 88, pegRadius: 8, color: pal.peg },
              { id: `fcm_${idx}`, type: "mushroom", x: pX, y: y + 690, radius: 34, bounceSpeed: 480, color: pal.mushroom },
              { id: `fcc_${idx}`, type: "cannon", x: cX, y: y + 340, radius: 36, minAngleDeg: mirrorDeg(68, flip), maxAngleDeg: mirrorDeg(112, flip), sweepFreq: 0.62, phase: idx * 0.8, holdSec: 0.45, launchSpeed: 760, color: pal.cannon, accentColor: pal.accent },
              { id: `fcb_${idx}`, type: "boost_pad", x: cX, y: y + 660, w: 132, h: 132, angleDeg: 90, force: 1120, maxSpeed: 750, color: pal.boost },
            ],
          };
        },

        fork_flipper_vs_vortex(y, opts, pal, idx, flip, theme) {
          const isl = makeDiamondIsland(360, y + 90, y + 380, y + 670, 52, pal);
          const shapes = collectShapes([isl]);
          const flX = mirrorX(150, 720, flip);
          const vxX = mirrorX(560, 720, flip);
          return {
            height: 860,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `ffv_fl_${idx}`, type: "flipper", x: mirrorX(88, 720, flip), y: y + 310, side: flip ? "right" : "left", length: 108, thickness: 22, cooldownSec: 0.60, launchSpeed: 560, color: pal.flipper, accentColor: pal.accent },
              { id: `ffv_m_${idx}`, type: "mushroom", x: flX + (flip ? -30 : 30), y: y + 560, radius: 34, bounceSpeed: 475, color: pal.mushroomAlt },
              { id: `ffv_vx_${idx}`, type: "vortex", x: vxX, y: y + 370, radius: 116, spinDir: flip ? -1 : 1, pullForce: 560, swirlForce: 820, maxHoldSec: 0.86, ejectSpeed: 490, color: pal.vortex, accentColor: pal.accent },
              { id: `ffv_bp_${idx}`, type: "boost_pad", x: vxX, y: y + 685, w: 148, h: 120, angleDeg: 90, force: 1120, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        fork_dual_gates(y, opts, pal, idx, flip, theme) {
          const islX = mirrorX(340, 720, flip);
          const isl = makeDiamondIsland(islX, y + 80, y + 350, y + 620, 50, pal);
          const shapes = collectShapes([isl]);
          const leftCenter = (16 + (islX - 50)) * 0.5;
          const rightCenter = ((islX + 50) + 704) * 0.5;
          return {
            height: 820,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `fdg_${idx}a`, type: "timed_gate", x: leftCenter, y: y + 340, width: (islX - 50) - 16, thickness: 20, openSec: 2.0, closeSec: 1.3, transSec: 0.22, phaseSec: 0, color: pal.gate },
              { id: `fdg_${idx}b`, type: "timed_gate", x: rightCenter, y: y + 340, width: 704 - (islX + 50), thickness: 20, openSec: 2.0, closeSec: 1.3, transSec: 0.22, phaseSec: 1.65, color: pal.windmillB },
              { id: `fdg_b_${idx}a`, type: "boost_pad", x: leftCenter, y: y + 575, w: 120, h: 130, angleDeg: 90, force: 1140, maxSpeed: 740, color: pal.boost },
              { id: `fdg_b_${idx}b`, type: "boost_pad", x: rightCenter, y: y + 575, w: 120, h: 130, angleDeg: 90, force: 1140, maxSpeed: 740, color: pal.boost },
              { id: `fdg_m_${idx}`, type: "mushroom", x: 360, y: y + 735, radius: 34, bounceSpeed: 470, color: pal.mushroomAlt },
            ],
          };
        },

        fork_pendulum_vs_conveyor(y, opts, pal, idx, flip, theme) {
          const islX = mirrorX(392, 720, flip);
          const isl = makeDiamondIsland(islX, y + 90, y + 380, y + 670, 52, pal);
          const shapes = collectShapes([isl]);
          const penX = mirrorX(176, 720, flip);
          const cvX = mirrorX(570, 720, flip);
          return {
            height: 880,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `fpc_p_${idx}`, type: "pendulum", x: penX, y: y + 170, armLen: 185, bobRadius: 38, maxAngleDeg: 42, freq: 0.50, phase: idx * 0.7, variant: theme.pendulumVariant, color: pal.pendulum, accentColor: pal.accent },
              { id: `fpc_bp_${idx}`, type: "boost_pad", x: penX, y: y + 650, w: 132, h: 140, angleDeg: 90, force: 1160, maxSpeed: 760, color: pal.boost },
              { id: `fpc_cv_${idx}`, type: "conveyor", x: cvX, y: y + 350, w: 230, h: 200, dirX: flip ? 1 : -1, pushAccel: 640, maxPushVx: 290, pushVy: 100, variant: theme.conveyorVariant, color: pal.conveyor, accentColor: pal.accent },
              { id: `fpc_m_${idx}`, type: "mushroom", x: cvX, y: y + 610, radius: 34, bounceSpeed: 480, color: pal.mushroom },
            ],
          };
        },

        // ========== B. BIG TERRAIN SILHOUETTE MODULES (7) ==========
        canyon_flipper_funnel(y, opts, pal, idx, flip, theme) {
          const leftBank = makeBankLeft(y + 40, y + 290, y + 540, 210, pal);
          const rightBank = makeBankRight(y + 40, y + 290, y + 540, 510, pal);
          const shapes = collectShapes([leftBank, rightBank]);
          return {
            height: 820,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `cff_f_${idx}a`, type: "flipper", x: 196, y: y + 315, side: "left", length: 98, thickness: 22, cooldownSec: 0.60, launchSpeed: 550, color: pal.flipper, accentColor: pal.accent },
              { id: `cff_f_${idx}b`, type: "flipper", x: 524, y: y + 315, side: "right", length: 98, thickness: 22, cooldownSec: 0.60, launchSpeed: 550, color: pal.flipper, accentColor: pal.accent },
              { id: `cff_m_${idx}`, type: "mushroom", x: mirrorX(332, 720, flip), y: y + 545, radius: 36, bounceSpeed: 490, color: pal.mushroomAlt },
              { id: `cff_b_${idx}`, type: "boost_pad", x: mirrorX(455, 720, flip), y: y + 705, w: 200, h: 120, angleDeg: 90, force: 1120, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        s_curve_crosswind(y, opts, pal, idx, flip, theme) {
          const b1 = makeBankFlipped("left", y + 20, y + 260, y + 480, 290, pal, flip);
          const b2 = makeBankFlipped("right", y + 380, y + 630, y + 860, 290, pal, flip);
          const shapes = collectShapes([b1, b2]);
          const dir1 = flip ? -1 : 1;
          return {
            height: 920,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `scc_${idx}a`, type: "conveyor", x: mirrorX(485, 720, flip), y: y + 250, w: 320, h: 160, dirX: dir1, pushAccel: 660, maxPushVx: 300, pushVy: 105, variant: theme.conveyorVariant, color: pal.conveyor, accentColor: pal.accent },
              { id: `scc_${idx}b`, type: "conveyor", x: mirrorX(235, 720, flip), y: y + 625, w: 320, h: 160, dirX: -dir1, pushAccel: 660, maxPushVx: 300, pushVy: 105, variant: theme.conveyorVariant, color: pal.conveyor, accentColor: pal.accent },
              { id: `scm_${idx}`, type: "mushroom", x: 360, y: y + 440, radius: 34, bounceSpeed: 475, color: pal.mushroom },
              { id: `scb_${idx}`, type: "boost_pad", x: mirrorX(210, 720, flip), y: y + 810, w: 180, h: 112, angleDeg: 90, force: 1140, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        s_curve_pendulum(y, opts, pal, idx, flip, theme) {
          const b1 = makeBankFlipped("right", y + 20, y + 240, y + 460, 250, pal, flip);
          const b2 = makeBankFlipped("left", y + 440, y + 670, y + 880, 250, pal, flip);
          const shapes = collectShapes([b1, b2]);
          return {
            height: 920,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `scp_${idx}`, type: "pendulum", x: mirrorX(330, 720, flip), y: y + 190, armLen: 205, bobRadius: 42, maxAngleDeg: 48, freq: 0.48, phase: idx * 0.6, variant: theme.pendulumVariant, color: pal.pendulum, accentColor: pal.accent },
              { id: `scm_${idx}a`, type: "mushroom", x: mirrorX(230, 720, flip), y: y + 510, radius: 34, bounceSpeed: 480, color: pal.mushroom },
              { id: `scp_${idx}b`, type: "boost_pad", x: mirrorX(495, 720, flip), y: y + 735, w: 168, h: 128, angleDeg: 90, force: 1120, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        island_vortex_pool(y, opts, pal, idx, flip, theme) {
          const isl = makeDiamondIsland(360, y + 110, y + 360, y + 610, 56, pal);
          const shapes = collectShapes([isl]);
          return {
            height: 840,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `ivp_${idx}a`, type: "vortex", x: 170, y: y + 370, radius: 122, spinDir: flip ? -1 : 1, pullForce: 580, swirlForce: 840, maxHoldSec: 0.88, ejectSpeed: 485, color: pal.vortex, accentColor: pal.accent },
              { id: `ivp_${idx}b`, type: "vortex", x: 550, y: y + 370, radius: 122, spinDir: flip ? 1 : -1, pullForce: 580, swirlForce: 840, maxHoldSec: 0.88, ejectSpeed: 485, color: pal.windmillB, accentColor: pal.accent },
              { id: `ivp_b_${idx}`, type: "boost_pad", x: mirrorX(300, 720, flip), y: y + 720, w: 210, h: 118, angleDeg: 90, force: 1120, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        terraced_pinball_slope(y, opts, pal, idx, flip, theme) {
          const b1 = makeBankFlipped("left", y + 30, y + 205, y + 375, 172, pal, flip);
          const b2 = makeBankFlipped("right", y + 410, y + 575, y + 730, 182, pal, flip);
          const shapes = collectShapes([b1, b2]);
          return {
            height: 870,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `tps_p_${idx}`, type: "pachinko", x: mirrorX(425, 720, flip), y: y + 128, rows: 3, cols: 4, spacingX: 108, spacingY: 84, pegRadius: 8, color: pal.peg },
              { id: `tps_m_${idx}a`, type: "mushroom", x: mirrorX(225, 720, flip), y: y + 555, radius: 36, bounceSpeed: 490, color: pal.mushroom },
              { id: `tps_m_${idx}b`, type: "mushroom", x: mirrorX(415, 720, flip), y: y + 685, radius: 34, bounceSpeed: 470, color: pal.mushroomAlt },
              { id: `tps_b_${idx}`, type: "boost_pad", x: mirrorX(210, 720, flip), y: y + 775, w: 170, h: 116, angleDeg: mirrorDeg(84, flip), force: 1120, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        twin_cannon_gorge(y, opts, pal, idx, flip, theme) {
          const lb = makeBankLeft(y + 40, y + 260, y + 480, 150, pal);
          const rb = makeBankRight(y + 40, y + 260, y + 480, 570, pal);
          const shapes = collectShapes([lb, rb]);
          return {
            height: 860,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `tcg_c_${idx}a`, type: "cannon", x: mirrorX(245, 720, flip), y: y + 280, radius: 38, minAngleDeg: 52, maxAngleDeg: 118, sweepFreq: 0.62, phase: 0, holdSec: 0.45, launchSpeed: 780, color: pal.cannon, accentColor: pal.accent },
              { id: `tcg_c_${idx}b`, type: "cannon", x: mirrorX(475, 720, flip), y: y + 420, radius: 38, minAngleDeg: 62, maxAngleDeg: 128, sweepFreq: 0.56, phase: Math.PI * 0.7, holdSec: 0.45, launchSpeed: 780, color: pal.windmillB, accentColor: pal.accent },
              { id: `tcg_b_${idx}a`, type: "boost_pad", x: 185, y: y + 720, w: 140, h: 126, angleDeg: 85, force: 1160, maxSpeed: 760, color: pal.boost },
              { id: `tcg_b_${idx}b`, type: "boost_pad", x: 535, y: y + 720, w: 140, h: 126, angleDeg: 95, force: 1160, maxSpeed: 760, color: pal.boost },
            ],
          };
        },

        offset_windmill_bend(y, opts, pal, idx, flip, theme) {
          const b = makeBankFlipped("right", y + 40, y + 320, y + 580, 220, pal, flip);
          const shapes = collectShapes([b]);
          const wmDir = flip ? -1 : 1;
          return {
            height: 820,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `owb_w_${idx}`, type: "windmill", x: mirrorX(285, 720, flip), y: y + 330, radius: 126, bladeCount: opts.blades || 4, thickness: 16, speedDeg: wmDir * (opts.speed || 92), color: pal.windmillA },
              { id: `owb_b_${idx}`, type: "boost_pad", x: mirrorX(195, 720, flip), y: y + 660, w: 155, h: 126, angleDeg: mirrorDeg(82, flip), force: 1150, maxSpeed: 750, color: pal.boost },
              { id: `owb_m_${idx}`, type: "mushroom", x: mirrorX(525, 720, flip), y: y + 650, radius: 34, bounceSpeed: 475, color: pal.mushroomAlt },
            ],
          };
        },

        // ========== C. ASYMMETRIC CLASSIC + NEW HYBRID MODULES (12) ==========
        asymmetric_pachinko_mush(y, opts, pal, idx, flip, theme) {
          const b = makeBankFlipped("left", y + 40, y + 230, y + 420, 155, pal, flip);
          const shapes = collectShapes([b]);
          return {
            height: 840,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `apm_p_${idx}`, type: "pachinko", x: mirrorX(410, 720, flip), y: y + 135, rows: opts.rows || 4, cols: 5, spacingX: 108, spacingY: 88, pegRadius: 8, color: pal.peg },
              { id: `apm_m_${idx}a`, type: "mushroom", x: mirrorX(210, 720, flip), y: y + 545, radius: 36, bounceSpeed: 480, color: pal.mushroom },
              { id: `apm_m_${idx}b`, type: "mushroom", x: mirrorX(525, 720, flip), y: y + 595, radius: 34, bounceSpeed: 475, color: pal.mushroom },
              { id: `apm_m_${idx}c`, type: "mushroom", x: mirrorX(345, 720, flip), y: y + 715, radius: 38, bounceSpeed: 495, color: pal.mushroomAlt },
            ],
          };
        },

        pinball_windmill_bubbles(y, opts, pal, idx, flip, theme) {
          const lb = makeBankLeft(y + 420, y + 560, y + 700, 118, pal);
          const rb = makeBankRight(y + 420, y + 560, y + 700, 602, pal);
          const shapes = collectShapes([lb, rb]);
          const wmDir = flip ? -1 : 1;
          return {
            height: 880,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `pwb_p_${idx}`, type: "pachinko", x: mirrorX(330, 720, flip), y: y + 125, rows: 3, cols: 5, spacingX: 112, spacingY: 88, pegRadius: 8, color: pal.peg },
              { id: `pwb_w_${idx}`, type: "windmill", x: mirrorX(410, 720, flip), y: y + 530, radius: 118, bladeCount: opts.blades || 3, thickness: 16, speedDeg: wmDir * (opts.speed || 88), color: pal.windmillA },
              { id: `pwb_sb_${idx}a`, type: "soap_bubble", x: mirrorX(170, 720, flip), y: y + 755, radius: 46, maxHold: 1.05, respawnSec: 2.8, floatVy: -32, swayAmp: 20, swayFreq: 2.0, phase: 0.3 },
              { id: `pwb_sb_${idx}b`, type: "soap_bubble", x: mirrorX(535, 720, flip), y: y + 780, radius: 46, maxHold: 1.05, respawnSec: 2.8, floatVy: -32, swayAmp: 20, swayFreq: 2.2, phase: 1.8 },
            ],
          };
        },

        twin_windmills_boost(y, opts, pal, idx, flip, theme) {
          const sp = opts.speed || 90;
          const bCount = opts.blades || 3;
          return {
            height: 860,
            terrainPolys: [],
            walls: [],
            hazards: [
              { id: `twb_w_${idx}a`, type: "windmill", x: mirrorX(220, 720, flip), y: y + 235, radius: 112, bladeCount: bCount, thickness: 16, speedDeg: flip ? -sp : sp, color: pal.windmillA },
              { id: `twb_w_${idx}b`, type: "windmill", x: mirrorX(496, 720, flip), y: y + 345, radius: 112, bladeCount: bCount, thickness: 16, speedDeg: flip ? sp : -sp, color: pal.windmillB },
              { id: `twb_b_${idx}a`, type: "boost_pad", x: mirrorX(175, 720, flip), y: y + 665, w: 140, h: 132, angleDeg: mirrorDeg(80, flip), force: 1150, maxSpeed: 740, color: pal.boost },
              { id: `twb_b_${idx}b`, type: "boost_pad", x: mirrorX(525, 720, flip), y: y + 705, w: 140, h: 132, angleDeg: mirrorDeg(98, flip), force: 1150, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        boost_chute_combo(y, opts, pal, idx, flip, theme) {
          const b = makeBankFlipped("left", y + 100, y + 280, y + 460, 145, pal, flip);
          const shapes = collectShapes([b]);
          return {
            height: 820,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `bcc_b_${idx}a`, type: "boost_pad", x: mirrorX(275, 720, flip), y: y + 175, w: 130, h: 132, angleDeg: mirrorDeg(78, flip), force: 1160, maxSpeed: 750, color: pal.boost },
              { id: `bcc_b_${idx}b`, type: "boost_pad", x: mirrorX(545, 720, flip), y: y + 215, w: 130, h: 132, angleDeg: mirrorDeg(102, flip), force: 1160, maxSpeed: 750, color: pal.boost },
              { id: `bcc_m_${idx}a`, type: "mushroom", x: mirrorX(370, 720, flip), y: y + 405, radius: 38, bounceSpeed: 495, color: pal.mushroom },
              { id: `bcc_m_${idx}b`, type: "mushroom", x: mirrorX(195, 720, flip), y: y + 565, radius: 34, bounceSpeed: 475, color: pal.mushroomAlt },
              { id: `bcc_b_${idx}c`, type: "boost_pad", x: mirrorX(450, 720, flip), y: y + 695, w: 205, h: 122, angleDeg: 90, force: 1140, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        slime_vortex_bubbles(y, opts, pal, idx, flip, theme) {
          return {
            height: 840,
            terrainPolys: [],
            walls: [],
            hazards: [
              { id: `svb_s_${idx}`, type: "slime_pool", x: mirrorX(290, 720, flip), y: y + 250, w: 410, h: 250, slowVy: opts.slowVy || 156, color: pal.slimeA },
              { id: `svb_v_${idx}`, type: "vortex", x: mirrorX(535, 720, flip), y: y + 420, radius: 118, spinDir: flip ? -1 : 1, pullForce: 560, swirlForce: 820, maxHoldSec: 0.88, ejectSpeed: 485, color: pal.vortex, accentColor: pal.accent },
              { id: `svb_b_${idx}a`, type: "soap_bubble", x: mirrorX(185, 720, flip), y: y + 650, radius: 48, maxHold: 1.05, respawnSec: 2.8, floatVy: -34, swayAmp: 22, swayFreq: 2.0, phase: 0.2 },
              { id: `svb_b_${idx}b`, type: "soap_bubble", x: mirrorX(395, 720, flip), y: y + 695, radius: 48, maxHold: 1.05, respawnSec: 2.8, floatVy: -34, swayAmp: 22, swayFreq: 2.2, phase: 1.7 },
            ],
          };
        },

        seesaw_portals_asymm(y, opts, pal, idx, flip, theme) {
          const chBase = idx * 2 + 1;
          const initA = flip ? -0.22 : 0.22;
          return {
            height: 920,
            terrainPolys: [],
            walls: [],
            hazards: [
              { id: `spa_s_${idx}a`, type: "seesaw", x: mirrorX(218, 720, flip), y: y + 225, halfLen: 94, thickness: 18, maxTilt: 0.56, stiffness: 5.5, damping: 2.5, initAng: initA, color: pal.seesaw },
              { id: `spa_s_${idx}b`, type: "seesaw", x: mirrorX(508, 720, flip), y: y + 275, halfLen: 94, thickness: 18, maxTilt: 0.56, stiffness: 5.5, damping: 2.5, initAng: -initA, color: pal.seesaw },
              { id: `spa_m_${idx}`, type: "mushroom", x: 360, y: y + 485, radius: 34, bounceSpeed: 465, color: pal.mushroomAlt },
              { id: `spa_p_${idx}1a`, type: "portal", x: mirrorX(148, 720, flip), y: y + 555, radius: 44, channel: chBase, label: "A", color: pal.portalA, exitOnly: false },
              { id: `spa_p_${idx}1b`, type: "portal", x: mirrorX(530, 720, flip), y: y + 810, radius: 40, channel: chBase, label: "B", color: pal.portalA, exitOnly: true },
              { id: `spa_p_${idx}2a`, type: "portal", x: mirrorX(570, 720, flip), y: y + 585, radius: 44, channel: chBase + 1, label: "A", color: pal.portalB, exitOnly: false },
              { id: `spa_p_${idx}2b`, type: "portal", x: mirrorX(190, 720, flip), y: y + 810, radius: 40, channel: chBase + 1, label: "B", color: pal.portalB, exitOnly: true },
            ],
          };
        },

        roller_cage_gate(y, opts, pal, idx, flip, theme) {
          const lb = makeBankLeft(y + 40, y + 185, y + 320, 128, pal);
          const rb = makeBankRight(y + 40, y + 185, y + 320, 592, pal);
          const shapes = collectShapes([lb, rb]);
          const sp = (opts.speed || 70) * (flip ? -1 : 1);
          return {
            height: 880,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `rcg_c_${idx}`, type: "roller_cage", x: mirrorX(340, 720, flip), y: y + 380, radius: 132, thickness: 18, speedDeg: sp, gapCount: 2, gapAngleDeg: 104, color: pal.cage },
              { id: `rcg_g_${idx}`, type: "timed_gate", x: mirrorX(450, 720, flip), y: y + 660, width: 260, thickness: 20, openSec: 2.2, closeSec: 1.3, transSec: 0.22, phaseSec: idx * 0.4, color: pal.gate },
              { id: `rcg_b_${idx}`, type: "boost_pad", x: mirrorX(205, 720, flip), y: y + 760, w: 168, h: 118, angleDeg: 90, force: 1120, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        twin_offset_cages_v2(y, opts, pal, idx, flip, theme) {
          const x1 = mirrorX(258, 720, flip);
          const x2 = mirrorX(462, 720, flip);
          const sp = opts.speed || 72;
          return {
            height: 980,
            terrainPolys: [],
            walls: [],
            hazards: [
              { id: `toc_c_${idx}a`, type: "roller_cage", x: x1, y: y + 265, radius: 108, thickness: 18, speedDeg: flip ? -sp : sp, gapCount: 2, gapAngleDeg: 106, color: pal.cage },
              { id: `toc_m_${idx}`, type: "mushroom", x: x2, y: y + 510, radius: 34, bounceSpeed: 470, color: pal.mushroomAlt },
              { id: `toc_c_${idx}b`, type: "roller_cage", x: x2, y: y + 745, radius: 108, thickness: 18, speedDeg: flip ? sp : -sp, gapCount: 2, gapAngleDeg: 106, color: pal.windmillB },
            ],
          };
        },

        piston_conveyor_gauntlet(y, opts, pal, idx, flip, theme) {
          const ph = flip ? Math.PI * 0.5 : 0;
          const freq = opts.freq || 0.70;
          return {
            height: 880,
            terrainPolys: [],
            walls: [],
            hazards: [
              { id: `pcg_p_${idx}a`, type: "piston", x: 360, y: y + 205, w: 170, h: 26, moveX: 192, moveY: 0, freq, phase: ph, color: pal.pistonA },
              { id: `pcg_cv_${idx}`, type: "conveyor", x: 360, y: y + 455, w: 540, h: 165, dirX: flip ? -1 : 1, pushAccel: 650, maxPushVx: 295, pushVy: 100, variant: theme.conveyorVariant, color: pal.conveyor, accentColor: pal.accent },
              { id: `pcg_p_${idx}b`, type: "piston", x: 360, y: y + 710, w: 162, h: 26, moveX: 194, moveY: 0, freq: freq + 0.08, phase: ph + Math.PI, color: pal.pistonB },
            ],
          };
        },

        cannon_seesaw_relay(y, opts, pal, idx, flip, theme) {
          const b = makeBankFlipped("right", y + 40, y + 220, y + 400, 145, pal, flip);
          const shapes = collectShapes([b]);
          return {
            height: 860,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `csr_c_${idx}`, type: "cannon", x: mirrorX(280, 720, flip), y: y + 220, radius: 38, minAngleDeg: mirrorDeg(50, flip), maxAngleDeg: mirrorDeg(122, flip), sweepFreq: 0.60, phase: idx * 0.5, holdSec: 0.45, launchSpeed: 760, color: pal.cannon, accentColor: pal.accent },
              { id: `csr_s_${idx}a`, type: "seesaw", x: mirrorX(220, 720, flip), y: y + 545, halfLen: 94, thickness: 18, maxTilt: 0.56, stiffness: 5.5, damping: 2.5, initAng: flip ? -0.2 : 0.2, color: pal.seesaw },
              { id: `csr_s_${idx}b`, type: "seesaw", x: mirrorX(500, 720, flip), y: y + 545, halfLen: 94, thickness: 18, maxTilt: 0.56, stiffness: 5.5, damping: 2.5, initAng: flip ? 0.2 : -0.2, color: pal.seesaw },
              { id: `csr_b_${idx}`, type: "boost_pad", x: mirrorX(455, 720, flip), y: y + 755, w: 180, h: 118, angleDeg: 90, force: 1120, maxSpeed: 740, color: pal.boost },
            ],
          };
        },

        pendulum_bubbles_drift(y, opts, pal, idx, flip, theme) {
          return {
            height: 880,
            terrainPolys: [],
            walls: [],
            hazards: [
              { id: `pbd_p_${idx}`, type: "pendulum", x: mirrorX(370, 720, flip), y: y + 120, armLen: 215, bobRadius: 42, maxAngleDeg: 52, freq: 0.48, phase: flip ? Math.PI * 0.4 : 0, variant: theme.pendulumVariant, color: pal.pendulum, accentColor: pal.accent },
              { id: `pbd_sb_${idx}a`, type: "soap_bubble", x: mirrorX(185, 720, flip), y: y + 510, radius: 48, maxHold: 1.05, respawnSec: 2.8, floatVy: -32, swayAmp: 20, swayFreq: 2.1, phase: 0.4 },
              { id: `pbd_sb_${idx}b`, type: "soap_bubble", x: mirrorX(535, 720, flip), y: y + 545, radius: 48, maxHold: 1.05, respawnSec: 2.8, floatVy: -32, swayAmp: 20, swayFreq: 1.9, phase: 1.9 },
              { id: `pbd_cv_${idx}`, type: "conveyor", x: 360, y: y + 745, w: 560, h: 145, dirX: flip ? 1 : -1, pushAccel: 620, maxPushVx: 280, pushVy: 100, variant: theme.conveyorVariant, color: pal.conveyor, accentColor: pal.accent },
            ],
          };
        },

        flipper_portal_pinball(y, opts, pal, idx, flip, theme) {
          const ch = idx * 2 + 1;
          return {
            height: 900,
            terrainPolys: [],
            walls: [],
            hazards: [
              { id: `fpp_p_${idx}`, type: "pachinko", x: 360, y: y + 135, rows: 3, cols: 5, spacingX: 112, spacingY: 86, pegRadius: 8, color: pal.peg },
              { id: `fpp_f_${idx}a`, type: "flipper", x: 110, y: y + 465, side: "left", length: 110, thickness: 22, cooldownSec: 0.60, launchSpeed: 560, color: pal.flipper, accentColor: pal.accent },
              { id: `fpp_f_${idx}b`, type: "flipper", x: 610, y: y + 465, side: "right", length: 110, thickness: 22, cooldownSec: 0.60, launchSpeed: 560, color: pal.flipper, accentColor: pal.accent },
              { id: `fpp_pt_${idx}a`, type: "portal", x: mirrorX(170, 720, flip), y: y + 635, radius: 44, channel: ch, label: "A", color: pal.portalA, exitOnly: false },
              { id: `fpp_pt_${idx}b`, type: "portal", x: mirrorX(535, 720, flip), y: y + 810, radius: 40, channel: ch, label: "B", color: pal.portalA, exitOnly: true },
              { id: `fpp_m_${idx}`, type: "mushroom", x: 360, y: y + 665, radius: 36, bounceSpeed: 485, color: pal.mushroomAlt },
            ],
          };
        },

        // ========== D. 6 DISTINCT FINISH MODULES ==========
        finish_funnel_flippers(y, opts, pal, idx, flip, theme) {
          const lb = makeBankLeft(y + 180, y + 410, y + 620, 185, pal);
          const rb = makeBankRight(y + 180, y + 410, y + 620, 535, pal);
          const shapes = collectShapes([lb, rb]);
          return {
            height: 760,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `fff_f_${idx}a`, type: "flipper", x: 170, y: y + 420, side: "left", length: 98, thickness: 22, cooldownSec: 0.58, launchSpeed: 540, color: pal.flipper, accentColor: pal.accent },
              { id: `fff_f_${idx}b`, type: "flipper", x: 550, y: y + 420, side: "right", length: 98, thickness: 22, cooldownSec: 0.58, launchSpeed: 540, color: pal.flipper, accentColor: pal.accent },
              { id: `fff_b_${idx}`, type: "boost_pad", x: 360, y: y + 610, w: 220, h: 126, angleDeg: 90, force: 1200, maxSpeed: 780, color: pal.boost },
            ],
          };
        },

        finish_dual_gate_photo(y, opts, pal, idx, flip, theme) {
          const isl = makeDiamondIsland(360, y + 90, y + 290, y + 490, 50, pal);
          const shapes = collectShapes([isl]);
          return {
            height: 780,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `fdgp_g_${idx}a`, type: "timed_gate", x: 163, y: y + 290, width: 280, thickness: 20, openSec: 2.1, closeSec: 1.2, transSec: 0.22, phaseSec: flip ? 1.5 : 0, color: pal.gate },
              { id: `fdgp_g_${idx}b`, type: "timed_gate", x: 557, y: y + 290, width: 280, thickness: 20, openSec: 2.1, closeSec: 1.2, transSec: 0.22, phaseSec: flip ? 0 : 1.5, color: pal.windmillB },
              { id: `fdgp_b_${idx}a`, type: "boost_pad", x: 195, y: y + 605, w: 155, h: 126, angleDeg: 90, force: 1200, maxSpeed: 780, color: pal.boost },
              { id: `fdgp_b_${idx}b`, type: "boost_pad", x: 525, y: y + 605, w: 155, h: 126, angleDeg: 90, force: 1200, maxSpeed: 780, color: pal.boost },
            ],
          };
        },

        finish_cannon_fireworks(y, opts, pal, idx, flip, theme) {
          const lb = makeBankLeft(y + 100, y + 280, y + 440, 128, pal);
          const rb = makeBankRight(y + 100, y + 280, y + 440, 592, pal);
          const shapes = collectShapes([lb, rb]);
          return {
            height: 760,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `fcf_c_${idx}a`, type: "cannon", x: mirrorX(225, 720, flip), y: y + 280, radius: 38, minAngleDeg: 68, maxAngleDeg: 112, sweepFreq: 0.65, phase: 0, holdSec: 0.42, launchSpeed: 800, color: pal.cannon, accentColor: pal.accent },
              { id: `fcf_c_${idx}b`, type: "cannon", x: mirrorX(495, 720, flip), y: y + 280, radius: 38, minAngleDeg: 68, maxAngleDeg: 112, sweepFreq: 0.65, phase: Math.PI, holdSec: 0.42, launchSpeed: 800, color: pal.windmillB, accentColor: pal.accent },
              { id: `fcf_b_${idx}a`, type: "boost_pad", x: 215, y: y + 600, w: 145, h: 126, angleDeg: 86, force: 1200, maxSpeed: 780, color: pal.boost },
              { id: `fcf_b_${idx}b`, type: "boost_pad", x: 505, y: y + 600, w: 145, h: 126, angleDeg: 94, force: 1200, maxSpeed: 780, color: pal.boost },
            ],
          };
        },

        finish_pendulum_dash(y, opts, pal, idx, flip, theme) {
          return {
            height: 780,
            terrainPolys: [],
            walls: [],
            hazards: [
              { id: `fpd_p_${idx}`, type: "pendulum", x: 360, y: y + 100, armLen: 215, bobRadius: 42, maxAngleDeg: 52, freq: 0.52, phase: flip ? Math.PI : 0, variant: theme.pendulumVariant, color: pal.pendulum, accentColor: pal.accent },
              { id: `fpd_m_${idx}`, type: "mushroom", x: 360, y: y + 465, radius: 34, bounceSpeed: 485, color: pal.mushroomAlt },
              { id: `fpd_b_${idx}a`, type: "boost_pad", x: 195, y: y + 615, w: 155, h: 128, angleDeg: 84, force: 1200, maxSpeed: 780, color: pal.boost },
              { id: `fpd_b_${idx}b`, type: "boost_pad", x: 525, y: y + 615, w: 155, h: 128, angleDeg: 96, force: 1200, maxSpeed: 780, color: pal.boost },
            ],
          };
        },

        finish_vortex_slingshot(y, opts, pal, idx, flip, theme) {
          const lb = makeBankLeft(y + 420, y + 545, y + 660, 120, pal);
          const rb = makeBankRight(y + 420, y + 545, y + 660, 600, pal);
          const shapes = collectShapes([lb, rb]);
          return {
            height: 760,
            terrainPolys: shapes.terrainPolys,
            walls: shapes.walls,
            hazards: [
              { id: `fvs_v_${idx}`, type: "vortex", x: 360, y: y + 290, radius: 138, spinDir: flip ? -1 : 1, pullForce: 580, swirlForce: 840, maxHoldSec: 0.85, ejectSpeed: 520, color: pal.vortex, accentColor: pal.accent },
              { id: `fvs_b_${idx}a`, type: "boost_pad", x: 225, y: y + 605, w: 145, h: 126, angleDeg: 85, force: 1200, maxSpeed: 780, color: pal.boost },
              { id: `fvs_b_${idx}b`, type: "boost_pad", x: 495, y: y + 605, w: 145, h: 126, angleDeg: 95, force: 1200, maxSpeed: 780, color: pal.boost },
            ],
          };
        },

        finish_conveyor_sprint(y, opts, pal, idx, flip, theme) {
          return {
            height: 760,
            terrainPolys: [],
            walls: [],
            hazards: [
              { id: `fcs_cv_${idx}`, type: "conveyor", x: 360, y: y + 215, w: 560, h: 150, dirX: flip ? -1 : 1, pushAccel: 640, maxPushVx: 290, pushVy: 110, variant: theme.conveyorVariant, color: pal.conveyor, accentColor: pal.accent },
              { id: `fcs_sb_${idx}a`, type: "soap_bubble", x: mirrorX(220, 720, flip), y: y + 425, radius: 44, maxHold: 0.95, respawnSec: 2.8, floatVy: -30, swayAmp: 18, swayFreq: 2.1, phase: 0.2 },
              { id: `fcs_sb_${idx}b`, type: "soap_bubble", x: mirrorX(500, 720, flip), y: y + 425, radius: 44, maxHold: 0.95, respawnSec: 2.8, floatVy: -30, swayAmp: 18, swayFreq: 2.1, phase: 1.6 },
              { id: `fcs_b_${idx}a`, type: "boost_pad", x: 215, y: y + 605, w: 155, h: 126, angleDeg: 86, force: 1200, maxSpeed: 780, color: pal.boost },
              { id: `fcs_b_${idx}b`, type: "boost_pad", x: 505, y: y + 605, w: 155, h: 126, angleDeg: 94, force: 1200, maxSpeed: 780, color: pal.boost },
            ],
          };
        },
      };

      // 18 unique blueprints: 10 distinct modules each (9 body + 1 finish), ZERO in-track repeats,
      // 3 distinct finish modules per theme, signature hazards bound tightly to each theme!
      const TRACK_BLUEPRINTS = [
        // --- 1. 穗织樱庭 (sakura): 樱风传送履带 + 街机弹球脚蹼 ---
        {
          id: "sakura_breeze", theme: "sakura", style: "breeze", name: "樱风疾走道",
          desc: "樱风履带配合弹球脚蹼连发弹射，顺风超车爽感拉满",
          modules: ["canyon_flipper_funnel", "s_curve_crosswind", "boost_chute_combo", "flipper_portal_pinball", "twin_windmills_boost", "pinball_windmill_bubbles", "terraced_pinball_slope", "offset_windmill_bend", "piston_conveyor_gauntlet", "finish_conveyor_sprint"],
          flipMask: [0, 1, 0, 1, 1, 0, 1, 0, 0, 1],
          opts: { rows: 4, speed: 88, slowVy: 168 },
        },
        {
          id: "sakura_chaos", theme: "sakura", style: "chaos", name: "穗织十景大乱斗",
          desc: "双岔道、脚蹼、履带与炮筒全明星登场，局势反转不断",
          modules: ["fork_flipper_vs_vortex", "asymmetric_pachinko_mush", "s_curve_crosswind", "canyon_flipper_funnel", "seesaw_portals_asymm", "twin_cannon_gorge", "fork_pendulum_vs_conveyor", "piston_conveyor_gauntlet", "slime_vortex_bubbles", "finish_funnel_flippers"],
          flipMask: [1, 0, 0, 1, 1, 0, 1, 0, 0, 0],
          opts: { rows: 5, speed: 90, slowVy: 156 },
        },
        {
          id: "sakura_maze", theme: "sakura", style: "maze", name: "樱廊机关回环",
          desc: "脚蹼传送门搭配双层错位滚筒，体验节奏回环",
          modules: ["flipper_portal_pinball", "twin_offset_cages_v2", "fork_dual_gates", "s_curve_crosswind", "piston_conveyor_gauntlet", "roller_cage_gate", "canyon_flipper_funnel", "seesaw_portals_asymm", "pendulum_bubbles_drift", "finish_dual_gate_photo"],
          flipMask: [0, 0, 1, 0, 1, 0, 1, 1, 1, 0],
          opts: { speed: 72, slowVy: 160, freq: 0.70 },
        },

        // --- 2. 神域枫溪 (shrine): 温泉漩涡水盘 + 御神签发射炮筒 ---
        {
          id: "shrine_breeze", theme: "shrine", style: "breeze", name: "溪风跃枫坡",
          desc: "御神签炮筒衔接温泉漩涡，清快起伏顺流冲刺",
          modules: ["twin_cannon_gorge", "offset_windmill_bend", "island_vortex_pool", "cannon_seesaw_relay", "boost_chute_combo", "slime_vortex_bubbles", "terraced_pinball_slope", "twin_windmills_boost", "s_curve_crosswind", "finish_vortex_slingshot"],
          flipMask: [0, 1, 1, 0, 0, 0, 1, 1, 0, 1],
          opts: { rows: 4, blades: 4, speed: 92, slowVy: 170 },
        },
        {
          id: "shrine_chaos", theme: "shrine", style: "chaos", name: "神域祭典混战",
          desc: "先闯炮筒岔道再入双漩涡水盘，反转连发高能祭典",
          modules: ["fork_cannon_vs_pachinko", "island_vortex_pool", "seesaw_portals_asymm", "twin_cannon_gorge", "s_curve_pendulum", "roller_cage_gate", "slime_vortex_bubbles", "fork_flipper_vs_vortex", "twin_windmills_boost", "finish_cannon_fireworks"],
          flipMask: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0],
          opts: { rows: 4, speed: 92, slowVy: 154 },
        },
        {
          id: "shrine_maze", theme: "shrine", style: "maze", name: "朱阁双笼阵",
          desc: "错位双笼衔接炮筒跷跷板接力，朱阁天阶惊险翻盘",
          modules: ["cannon_seesaw_relay", "twin_offset_cages_v2", "fork_gate_vs_slime", "roller_cage_gate", "piston_conveyor_gauntlet", "island_vortex_pool", "fork_cannon_vs_pachinko", "offset_windmill_bend", "seesaw_portals_asymm", "finish_pendulum_dash"],
          flipMask: [0, 1, 0, 1, 1, 0, 1, 0, 0, 1],
          opts: { speed: 74, slowVy: 162, freq: 0.74 },
        },

        // --- 3. 星夜魔宴 (witch, DARK): 星云引力漩涡 + 结界开合闸门 + 传送门 ---
        {
          id: "witch_breeze", theme: "witch", style: "breeze", name: "扫帚星轨滑道",
          desc: "深紫暮夜中穿梭星云漩涡与传送门，魔力满格滑行",
          modules: ["boost_chute_combo", "island_vortex_pool", "fork_dual_gates", "seesaw_portals_asymm", "flipper_portal_pinball", "offset_windmill_bend", "slime_vortex_bubbles", "s_curve_crosswind", "twin_windmills_boost", "finish_vortex_slingshot"],
          flipMask: [1, 0, 0, 1, 1, 0, 1, 0, 1, 0],
          opts: { rows: 4, speed: 94, slowVy: 170, blades: 3 },
        },
        {
          id: "witch_chaos", theme: "witch", style: "chaos", name: "魔女茶会修罗场",
          desc: "结界闸门与星辰传送门交错，暗夜紫光下高能大混战",
          modules: ["fork_gate_vs_slime", "seesaw_portals_asymm", "s_curve_pendulum", "island_vortex_pool", "roller_cage_gate", "fork_flipper_vs_vortex", "twin_cannon_gorge", "fork_dual_gates", "pinball_windmill_bubbles", "finish_dual_gate_photo"],
          flipMask: [0, 1, 1, 0, 0, 1, 0, 1, 1, 1],
          opts: { rows: 5, speed: 94, slowVy: 154 },
        },
        {
          id: "witch_maze", theme: "witch", style: "maze", name: "魔导齿轮迷廊",
          desc: "双层结界闸门配双传送与逆转滚筒，星夜回环探秘",
          modules: ["roller_cage_gate", "fork_dual_gates", "twin_offset_cages_v2", "fork_gate_vs_slime", "seesaw_portals_asymm", "island_vortex_pool", "piston_conveyor_gauntlet", "s_curve_pendulum", "flipper_portal_pinball", "finish_cannon_fireworks"],
          flipMask: [1, 0, 1, 0, 1, 0, 0, 1, 1, 0],
          opts: { speed: 76, slowVy: 158, freq: 0.72 },
        },

        // --- 4. 焦糖甜点屋 (cafe): 棒棒糖巨型钟摆锤 + 奶油发射炮筒 + 焦糖果冻池 ---
        {
          id: "cafe_breeze", theme: "cafe", style: "breeze", name: "苏打气泡冲刺",
          desc: "棒棒糖钟摆伴随奶油炮筒弹射，甜度超标畅快跑",
          modules: ["pendulum_bubbles_drift", "twin_cannon_gorge", "boost_chute_combo", "cannon_seesaw_relay", "asymmetric_pachinko_mush", "s_curve_pendulum", "slime_vortex_bubbles", "twin_windmills_boost", "terraced_pinball_slope", "finish_pendulum_dash"],
          flipMask: [0, 0, 1, 1, 1, 0, 1, 0, 0, 1],
          opts: { rows: 4, speed: 86, slowVy: 170 },
        },
        {
          id: "cafe_chaos", theme: "cafe", style: "chaos", name: "糖霜果冻派对",
          desc: "琥珀果冻池配巨型棒棒糖大锤，甜点工坊全员翻盘",
          modules: ["fork_pendulum_vs_conveyor", "cannon_seesaw_relay", "slime_vortex_bubbles", "s_curve_pendulum", "canyon_flipper_funnel", "fork_cannon_vs_pachinko", "twin_windmills_boost", "fork_gate_vs_slime", "pinball_windmill_bubbles", "finish_cannon_fireworks"],
          flipMask: [1, 0, 1, 1, 0, 0, 1, 0, 1, 0],
          opts: { rows: 4, speed: 88, slowVy: 156 },
        },
        {
          id: "cafe_maze", theme: "cafe", style: "maze", name: "戚风翻板工坊",
          desc: "层层翻板跷跷板与棒棒糖钟摆交错，甜点节奏大考",
          modules: ["seesaw_portals_asymm", "s_curve_pendulum", "twin_offset_cages_v2", "piston_conveyor_gauntlet", "fork_gate_vs_slime", "pendulum_bubbles_drift", "cannon_seesaw_relay", "fork_pendulum_vs_conveyor", "roller_cage_gate", "finish_funnel_flippers"],
          flipMask: [0, 1, 0, 1, 1, 1, 0, 0, 1, 1],
          opts: { speed: 70, slowVy: 160, freq: 0.68 },
        },

        // --- 5. 云端天使殿 (sky): 圣徽大钟摆 + 云端侧推风道 + 双岔天门闸 ---
        {
          id: "sky_breeze", theme: "sky", style: "breeze", name: "羽翼顺风航路",
          desc: "云端侧推风道接圣光风车与钟摆，轻盈翱翔冲终点",
          modules: ["s_curve_crosswind", "offset_windmill_bend", "fork_pendulum_vs_conveyor", "s_curve_pendulum", "boost_chute_combo", "pendulum_bubbles_drift", "twin_windmills_boost", "fork_dual_gates", "asymmetric_pachinko_mush", "finish_conveyor_sprint"],
          flipMask: [0, 0, 1, 0, 1, 0, 1, 1, 0, 0],
          opts: { rows: 4, blades: 4, speed: 90, slowVy: 172 },
        },
        {
          id: "sky_chaos", theme: "sky", style: "chaos", name: "天使嚣嚣嘉年华",
          desc: "双岔天门闸衔接圣徽大钟摆，云海之上盛大狂欢",
          modules: ["fork_dual_gates", "s_curve_pendulum", "pinball_windmill_bubbles", "s_curve_crosswind", "seesaw_portals_asymm", "piston_conveyor_gauntlet", "canyon_flipper_funnel", "fork_pendulum_vs_conveyor", "island_vortex_pool", "finish_pendulum_dash"],
          flipMask: [1, 0, 1, 1, 0, 1, 0, 0, 1, 1],
          opts: { rows: 5, speed: 92, slowVy: 158 },
        },
        {
          id: "sky_maze", theme: "sky", style: "maze", name: "圣辉钟摆天阶",
          desc: "天门双闸连环接力滚筒推杆，云端闯关刺激拉锯",
          modules: ["piston_conveyor_gauntlet", "roller_cage_gate", "fork_dual_gates", "pendulum_bubbles_drift", "twin_offset_cages_v2", "s_curve_pendulum", "cannon_seesaw_relay", "s_curve_crosswind", "seesaw_portals_asymm", "finish_dual_gate_photo"],
          flipMask: [0, 1, 1, 0, 0, 0, 1, 1, 1, 0],
          opts: { speed: 74, slowVy: 162, freq: 0.74 },
        },

        // --- 6. 仲夏祭花火 (neon, DARK): 花火连发炮筒 + 霓虹弹球脚蹼 + 极速履带 ---
        {
          id: "neon_breeze", theme: "neon", style: "breeze", name: "星火流光直道",
          desc: "暗夜祭典霓虹配色，花火炮筒与极速履带炫目连发",
          modules: ["twin_cannon_gorge", "canyon_flipper_funnel", "s_curve_crosswind", "piston_conveyor_gauntlet", "boost_chute_combo", "flipper_portal_pinball", "twin_windmills_boost", "offset_windmill_bend", "terraced_pinball_slope", "finish_cannon_fireworks"],
          flipMask: [1, 0, 1, 0, 0, 1, 0, 1, 1, 1],
          opts: { rows: 4, blades: 4, speed: 96, slowVy: 170 },
        },
        {
          id: "neon_chaos", theme: "neon", style: "chaos", name: "夜市花火大暴走",
          desc: "高对比霓虹花火脚蹼配漩涡双岔道，炸裂烟花秀",
          modules: ["fork_flipper_vs_vortex", "fork_cannon_vs_pachinko", "piston_conveyor_gauntlet", "twin_cannon_gorge", "s_curve_crosswind", "cannon_seesaw_relay", "seesaw_portals_asymm", "canyon_flipper_funnel", "pinball_windmill_bubbles", "finish_funnel_flippers"],
          flipMask: [0, 1, 0, 1, 1, 0, 1, 0, 0, 0],
          opts: { rows: 5, speed: 96, slowVy: 154 },
        },
        {
          id: "neon_maze", theme: "neon", style: "maze", name: "琉璃灯笼回廊",
          desc: "夜色双滚筒、脚蹼传送阵与极速履带交织的灯笼长廊",
          modules: ["flipper_portal_pinball", "twin_offset_cages_v2", "roller_cage_gate", "canyon_flipper_funnel", "piston_conveyor_gauntlet", "fork_dual_gates", "twin_cannon_gorge", "s_curve_crosswind", "pendulum_bubbles_drift", "finish_conveyor_sprint"],
          flipMask: [1, 1, 0, 0, 0, 1, 0, 1, 1, 1],
          opts: { speed: 78, slowVy: 158, freq: 0.76 },
        },
      ];

      function buildTrackFromBlueprint(bp, bpIndex) {
        const theme = TRACK_THEMES[bp.theme] || TRACK_THEMES.sakura;
        const style = TRACK_STYLES[bp.style] || TRACK_STYLES.chaos;
        const pal = theme.palette;
        const opts = bp.opts || {};

        let cursorY = 170;
        const zones = [];
        const terrainPolys = [];
        const walls = [];
        const hazards = [];

        bp.modules.forEach((modName, mIdx) => {
          const fn = ZONE_MODULES[modName];
          if (!fn) throw new Error(`Unknown zone module: ${modName}`);
          const flip = Array.isArray(bp.flipMask)
            ? !!bp.flipMask[mIdx]
            : (((bpIndex + mIdx) % 2) === 1);
          const res = fn(cursorY, opts, pal, mIdx + 1, flip, theme);
          zones.push({
            module: modName,
            flip,
            y0: cursorY - 24,
            y1: cursorY + res.height - 24,
          });
          if (Array.isArray(res.terrainPolys)) {
            for (const p of res.terrainPolys) terrainPolys.push(p);
          }
          if (Array.isArray(res.walls)) {
            for (const w of res.walls) walls.push(w);
          }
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
          railStyle: theme.railStyle,
          floorPattern: theme.floorPattern,
          terrainFill: theme.terrainFill,
          terrainStroke: theme.terrainStroke,
          palette: { ...pal },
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
          modules: bp.modules.slice(),
          zones,
          terrainPolys,
          walls,
          hazards,
          hazardTypes: hazardTypesSet,
          targetSec: "28~35s",
        };
      }

      const TRACKS = TRACK_BLUEPRINTS.map((bp, i) => buildTrackFromBlueprint(bp, i));

      // Back-compat alias pointing to the flagship sakura chaos track
      const TRACK_M1_SHOWCASE = TRACKS.find((t) => t.id === "sakura_chaos") || TRACKS[0];

      // Frozen, self-contained tutorial track (NOT inside TRACKS, zero ZONE_MODULES dependency, Q14 zero text)
      const TUTORIAL_SEED = 202701;
      const TUTORIAL_THEME = TRACK_THEMES.sakura;
      const TUTORIAL_PAL = TUTORIAL_THEME.palette;
      const TRACK_TUTORIAL = {
        id: "tutorial_sakura_v1",
        isTutorial: true,
        theme: TUTORIAL_THEME.id,
        themeName: TUTORIAL_THEME.name,
        style: "breeze",
        styleName: "新手教学",
        styleShort: "教学",
        name: "樱庭教学道",
        desc: "锁定独立的樱庭教学赛道，不受常规赛道改动影响",
        isDark: !!TUTORIAL_THEME.isDark,
        motif: TUTORIAL_THEME.motif,
        railStyle: TUTORIAL_THEME.railStyle,
        floorPattern: TUTORIAL_THEME.floorPattern,
        terrainFill: TUTORIAL_THEME.terrainFill,
        terrainStroke: TUTORIAL_THEME.terrainStroke,
        palette: { ...TUTORIAL_PAL },
        worldW: 720,
        worldH: 4240,
        spawnY: 112,
        finishY: 3900,
        bgStops: TUTORIAL_THEME.bgStops.slice(),
        railColor: TUTORIAL_THEME.railColor,
        railAccent: TUTORIAL_THEME.railAccent,
        laneColor: TUTORIAL_THEME.laneColor,
        zonePillBg: TUTORIAL_THEME.zonePillBg,
        zonePillText: TUTORIAL_THEME.zonePillText,
        finishText: TUTORIAL_THEME.finishText,
        modules: [],
        zones: [],
        terrainPolys: [],
        walls: [
          { ax: 24, ay: 480, bx: 110, by: 620, thick: 16, color: TUTORIAL_PAL.wall },
          { ax: 696, ay: 480, bx: 610, by: 620, thick: 16, color: TUTORIAL_PAL.wall },
          { ax: 24, ay: 1600, bx: 175, by: 1820, thick: 16, color: TUTORIAL_PAL.wall },
          { ax: 696, ay: 1600, bx: 545, by: 1820, thick: 16, color: TUTORIAL_PAL.wall },
        ],
        hazards: [
          // Opening (y: 170~950): sparse pegs + central boost pad
          { id: "tut_pegs_1", type: "pachinko", x: 360, y: 260, rows: 2, cols: 4, spacingX: 148, spacingY: 96, pegRadius: 11, color: TUTORIAL_PAL.peg },
          { id: "tut_boost_open", type: "boost_pad", x: 360, y: 790, w: 180, h: 130, angleDeg: 90, force: 1150, maxSpeed: 760, color: TUTORIAL_PAL.boost },
          // Mid showcase (y: 950~1830): twin mushrooms + slow 3-blade windmill
          { id: "tut_mush_mid_l", type: "mushroom", x: 160, y: 1120, radius: 36, color: TUTORIAL_PAL.mushroom },
          { id: "tut_mush_mid_r", type: "mushroom", x: 560, y: 1120, radius: 36, color: TUTORIAL_PAL.mushroomAlt },
          { id: "tut_wind_mid", type: "windmill", x: 360, y: 1380, radius: 102, bladeCount: 3, speedDeg: 72, color: TUTORIAL_PAL.windmillA },
          // Soap bubble lesson (y: 1830~2500): Oshi-only seeking bubble + breakout boost
          { id: "tut_bubble_main", type: "soap_bubble", x: 360, y: 1980, radius: 56, maxHold: 2.0, respawnSec: 99, floatVy: -42, swayAmp: 24, swayFreq: 1.8, phase: 0, tutorialOshiOnly: true, tutorialSeekOshi: true },
          { id: "tut_boost_breakout", type: "boost_pad", x: 360, y: 2320, w: 230, h: 130, angleDeg: 90, force: 1200, maxSpeed: 790, color: TUTORIAL_PAL.boost },
          // Victory sprint (y: 2500~3900): staggered mushrooms + dual boost chutes
          { id: "tut_mush_s1", type: "mushroom", x: 210, y: 2720, radius: 34, color: TUTORIAL_PAL.mushroom },
          { id: "tut_mush_s2", type: "mushroom", x: 510, y: 2880, radius: 34, color: TUTORIAL_PAL.mushroomAlt },
          { id: "tut_boost_s1_l", type: "boost_pad", x: 215, y: 3180, w: 155, h: 130, angleDeg: 90, force: 1200, maxSpeed: 790, color: TUTORIAL_PAL.boost },
          { id: "tut_boost_s1_r", type: "boost_pad", x: 505, y: 3180, w: 155, h: 130, angleDeg: 90, force: 1200, maxSpeed: 790, color: TUTORIAL_PAL.boost },
          { id: "tut_mush_s3", type: "mushroom", x: 360, y: 3440, radius: 32, color: TUTORIAL_PAL.mushroom },
          { id: "tut_boost_fin_l", type: "boost_pad", x: 215, y: 3660, w: 160, h: 130, angleDeg: 88, force: 1240, maxSpeed: 810, color: TUTORIAL_PAL.boost },
          { id: "tut_boost_fin_r", type: "boost_pad", x: 505, y: 3660, w: 160, h: 130, angleDeg: 92, force: 1240, maxSpeed: 810, color: TUTORIAL_PAL.boost },
        ],
        hazardTypes: ["pachinko", "boost_pad", "mushroom", "windmill", "soap_bubble"],
        targetSec: "16~20s",
      };

      function getTrackById(id) {
        if (id === TRACK_TUTORIAL.id) return TRACK_TUTORIAL;
        return TRACKS.find((t) => t.id === id) || TRACK_M1_SHOWCASE;
      }

      function getTracksByTheme(themeId) {
        if (!themeId || themeId === "all") return TRACKS.slice();
        return TRACKS.filter((t) => t.theme === themeId);
      }

      // Shuffle Bag (anti-repeat across all 18 tracks, avoids back-to-back same theme or style)
      const _trackShuffleBag = {
        queue: [],
        lastId: null,
        lastTheme: null,
        lastStyle: null,
      };

      function resetTrackShuffleBag() {
        _trackShuffleBag.queue = [];
        _trackShuffleBag.lastId = null;
        _trackShuffleBag.lastTheme = null;
        _trackShuffleBag.lastStyle = null;
      }

      function _refillTrackShuffleBag() {
        const ids = TRACKS.map((t) => t.id);
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = ids[i];
          ids[i] = ids[j];
          ids[j] = tmp;
        }
        _trackShuffleBag.queue = ids;
      }

      function pickRandomTrack(excludeId, seedVal) {
        if (Number.isFinite(seedVal)) {
          const pool = TRACKS.length > 1 ? TRACKS.filter((t) => t.id !== excludeId) : TRACKS;
          const r = createRng((Number(seedVal) >>> 0) || 1)();
          const idx = Math.floor(r * pool.length);
          return pool[Math.max(0, Math.min(pool.length - 1, idx))];
        }
        if (_trackShuffleBag.queue.length === 0) _refillTrackShuffleBag();

        const avoidId = excludeId || _trackShuffleBag.lastId;
        const avoidTheme = _trackShuffleBag.lastTheme;
        const avoidStyle = _trackShuffleBag.lastStyle;

        const pickByPredicate = (pred) => {
          for (let i = 0; i < _trackShuffleBag.queue.length; i++) {
            const t = getTrackById(_trackShuffleBag.queue[i]);
            if (pred(t)) {
              _trackShuffleBag.queue.splice(i, 1);
              return t;
            }
          }
          return null;
        };

        let chosen =
          pickByPredicate((t) => t.id !== avoidId && t.theme !== avoidTheme && t.style !== avoidStyle) ||
          pickByPredicate((t) => t.id !== avoidId && t.theme !== avoidTheme) ||
          pickByPredicate((t) => t.id !== avoidId && t.style !== avoidStyle) ||
          pickByPredicate((t) => t.id !== avoidId) ||
          getTrackById(_trackShuffleBag.queue.shift());

        _trackShuffleBag.lastId = chosen.id;
        _trackShuffleBag.lastTheme = chosen.theme;
        _trackShuffleBag.lastStyle = chosen.style;
        return chosen;
      }
