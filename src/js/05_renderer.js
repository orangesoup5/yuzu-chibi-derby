      // ============================================================
      // 05_renderer.js — Canvas 2D Themed Tracks, 16 Hazards & Smooth Director Camera
      // ============================================================

      function createCameraState() {
        return {
          y: 0,
          focusX: 360,
          zoom: 1,
          viewH: 1280,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          lookAheadY: 0,
          // Anti-jitter director tracking state
          trackedId: null,
          candidateId: null,
          candidateHold: 0,
          directorTarget: "oshi", // "oshi" | "finish"
          directorHold: 0,
          oshiHighlightCooldown: 0,
          directorLabel: "💖 锁定我推",
        };
      }

      function computeCameraTransform(canvasW, canvasH, world, camState, camMode, dt) {
        void camMode;
        const worldW = world.track.worldW || 720;
        const worldH = world.track.worldH || 7800;
        const finishY = world.track.finishY || worldH - 340;
        const safeDt = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : FIXED_DT));

        const racers = world.racers || [];
        const unfinished = racers.filter((r) => !r.finished);
        const leader = unfinished.length > 0
          ? unfinished.reduce((best, cur) => (cur.y > best.y ? cur : best), unfinished[0])
          : (racers.find((r) => r.finishRank === 1) || racers[0] || null);
        const oshi = racers.find((r) => r.isOshi) || leader;

        const allFinished = !!world.allFinished;
        let targetZoom = 1.04;
        let anchor = oshi;
        let label = "💖 锁定我推";

        if (allFinished || (oshi && oshi.finished)) {
          camState.directorTarget = "finish";
          targetZoom = 1.10;
          anchor = { x: worldW * 0.5, y: finishY - 40, vy: 0 };
          label = allFinished ? "🏆 冠军冲线" : "🎬 终点等待";
        } else {
          camState.directorTarget = "oshi";
          anchor = oshi;
          const oshiNearFinish = !!(oshi && oshi.y >= finishY - 460);
          targetZoom = oshiNearFinish ? 1.10 : 1.04;
          label = "💖 锁定我推";
        }
        camState.trackedId = oshi ? oshi.id : null;

        // Smooth zoom easing (avoid snap during close-up transitions)
        const zoomRate = 1 - Math.exp(-3.4 * safeDt);
        if (!Number.isFinite(camState.zoom)) camState.zoom = targetZoom;
        camState.zoom += (targetZoom - camState.zoom) * zoomRate;
        camState.zoom = Math.max(1.0, Math.min(1.18, camState.zoom));

        const baseScale = canvasW / worldW;
        const scale = baseScale * camState.zoom;
        const viewW = canvasW / scale;
        const viewH = canvasH / scale;

        // Smoothed velocity look-ahead for readable upcoming obstacles
        const rawVy = anchor ? (Number(anchor.vy) || 0) : 0;
        const desiredLook = camState.directorTarget === "finish" ? 40 : Math.max(-25, Math.min(110, rawVy * 0.24));
        const lookRate = 1 - Math.exp(-4.0 * safeDt);
        if (!Number.isFinite(camState.lookAheadY)) camState.lookAheadY = 0;
        camState.lookAheadY += (desiredLook - camState.lookAheadY) * lookRate;

        let targetY = anchor
          ? (camState.directorTarget === "finish"
            ? Math.min(finishY - viewH * 0.56, Math.max(anchor.y - viewH * 0.52, finishY - viewH * 0.72))
            : anchor.y - viewH * 0.42 + camState.lookAheadY)
          : 0;
        const maxCamY = Math.max(0, worldH - viewH);
        targetY = Math.max(0, Math.min(maxCamY, targetY));

        let targetX = anchor ? anchor.x : worldW * 0.5;
        const halfViewW = viewW * 0.5;
        targetX = Math.max(halfViewW, Math.min(worldW - halfViewW, targetX));

        const posRate = 1 - Math.exp(-(camState.directorTarget === "finish" ? 4.2 : 5.4) * safeDt);
        if (!Number.isFinite(camState.y)) camState.y = targetY;
        if (!Number.isFinite(camState.focusX)) camState.focusX = targetX;
        camState.y += (targetY - camState.y) * posRate;
        camState.focusX += (targetX - camState.focusX) * posRate;

        // Hard clamp after smoothing so zero blank edges ever show
        camState.y = Math.max(0, Math.min(maxCamY, camState.y));
        camState.focusX = Math.max(halfViewW, Math.min(worldW - halfViewW, camState.focusX));

        camState.scale = scale;
        camState.viewH = viewH;
        camState.offsetX = camState.focusX - halfViewW;
        camState.offsetY = -camState.y;
        camState.directorLabel = label;
        return camState;
      }

      function clientToWorld(canvas, camState, clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return { x: 0, y: 0 };
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const cx = (clientX - rect.left) * scaleX;
        const cy = (clientY - rect.top) * scaleY;
        const s = camState.scale || 1;
        return {
          x: cx / s + (camState.offsetX || 0),
          y: cy / s + (camState.y || 0),
        };
      }

      function drawRoundedRect(ctx, x, y, w, h, r) {
        const rad = Math.min(r, w * 0.5, h * 0.5);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w, y, x + w, y + h, rad);
        ctx.arcTo(x + w, y + h, x, y + h, rad);
        ctx.arcTo(x, y + h, x, y, rad);
        ctx.arcTo(x, y, x + w, y, rad);
        ctx.closePath();
      }

      function drawThemeMotifs(ctx, world, camTop, camBottom) {
        const motif = world.track.motif || "sakura";
        const w = world.track.worldW || 720;
        const spacing = 220;
        const startRow = Math.max(0, Math.floor(camTop / spacing) - 1);
        const endRow = Math.ceil(camBottom / spacing) + 1;

        ctx.save();
        for (let row = startRow; row <= endRow; row++) {
          const baseY = row * spacing;
          for (let col = 0; col < 3; col++) {
            const hash = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453;
            const frac = hash - Math.floor(hash);
            const x = 64 + ((col * 230 + frac * 110) % (w - 128));
            const y = baseY + frac * 130;
            const rot = frac * Math.PI * 2;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rot);

            if (motif === "sakura") {
              ctx.fillStyle = "rgba(244, 114, 182, 0.18)";
              for (let p = 0; p < 5; p++) {
                ctx.rotate((Math.PI * 2) / 5);
                ctx.beginPath();
                ctx.ellipse(0, -10, 5, 9, 0, 0, Math.PI * 2);
                ctx.fill();
              }
            } else if (motif === "maple") {
              ctx.fillStyle = col % 2 === 0 ? "rgba(234, 88, 12, 0.16)" : "rgba(245, 158, 11, 0.16)";
              ctx.beginPath();
              ctx.moveTo(0, -14);
              ctx.lineTo(10, -2);
              ctx.lineTo(5, 12);
              ctx.lineTo(0, 6);
              ctx.lineTo(-5, 12);
              ctx.lineTo(-10, -2);
              ctx.closePath();
              ctx.fill();
            } else if (motif === "star") {
              ctx.fillStyle = col % 2 === 0 ? "rgba(192, 132, 252, 0.26)" : "rgba(244, 114, 182, 0.22)";
              ctx.beginPath();
              ctx.moveTo(0, -13);
              ctx.lineTo(4, -4);
              ctx.lineTo(13, 0);
              ctx.lineTo(4, 4);
              ctx.lineTo(0, 13);
              ctx.lineTo(-4, 4);
              ctx.lineTo(-13, 0);
              ctx.lineTo(-4, -4);
              ctx.closePath();
              ctx.fill();
            } else if (motif === "sweet") {
              ctx.fillStyle = col % 2 === 0 ? "rgba(251, 113, 133, 0.18)" : "rgba(245, 158, 11, 0.16)";
              drawRoundedRect(ctx, -10, -4, 20, 8, 4);
              ctx.fill();
            } else if (motif === "cloud") {
              ctx.fillStyle = "rgba(255, 255, 255, 0.56)";
              ctx.beginPath();
              ctx.arc(-10, 2, 11, 0, Math.PI * 2);
              ctx.arc(0, -4, 15, 0, Math.PI * 2);
              ctx.arc(12, 2, 11, 0, Math.PI * 2);
              ctx.fill();
            } else if (motif === "firework") {
              ctx.strokeStyle = col % 2 === 0 ? "rgba(244, 114, 182, 0.25)" : "rgba(45, 212, 191, 0.24)";
              ctx.lineWidth = 2;
              for (let s = 0; s < 8; s++) {
                const a = (s * Math.PI) / 4;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
                ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
                ctx.stroke();
              }
            }
            ctx.restore();
          }
        }
        ctx.restore();
      }

      function drawFloorPattern(ctx, world, camTop, camBottom) {
        const w = world.track.worldW || 720;
        const pat = world.track.floorPattern || "tatami";
        const y0 = Math.max(0, Math.floor(camTop / 120) * 120 - 120);
        const y1 = Math.min(world.track.worldH || 8000, Math.ceil(camBottom / 120) * 120 + 120);

        ctx.save();
        if (pat === "tatami") {
          ctx.strokeStyle = "rgba(190, 24, 93, 0.06)";
          ctx.lineWidth = 2;
          for (let y = y0; y < y1; y += 90) {
            ctx.beginPath();
            ctx.moveTo(16, y);
            ctx.lineTo(w - 16, y);
            ctx.stroke();
          }
          ctx.strokeStyle = "rgba(244, 114, 182, 0.07)";
          for (let y = y0; y < y1; y += 180) {
            ctx.beginPath();
            ctx.moveTo(w * 0.5, y);
            ctx.lineTo(w * 0.5, y + 90);
            ctx.stroke();
          }
        } else if (pat === "ripple") {
          ctx.strokeStyle = "rgba(14, 116, 144, 0.09)";
          ctx.lineWidth = 2;
          for (let y = y0; y < y1; y += 110) {
            ctx.beginPath();
            for (let x = 20; x <= w - 20; x += 24) {
              const wy = y + Math.sin(x * 0.025 + y * 0.01) * 12;
              if (x === 20) ctx.moveTo(x, wy);
              else ctx.lineTo(x, wy);
            }
            ctx.stroke();
          }
        } else if (pat === "rune_grid") {
          ctx.strokeStyle = "rgba(196, 181, 253, 0.11)";
          ctx.lineWidth = 1.6;
          for (let y = y0; y < y1; y += 160) {
            ctx.beginPath();
            ctx.moveTo(16, y);
            ctx.lineTo(w - 16, y);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(w * 0.5, y + 80, 120, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(w * 0.5 - 86, y + 80);
            ctx.lineTo(w * 0.5, y - 6);
            ctx.lineTo(w * 0.5 + 86, y + 80);
            ctx.lineTo(w * 0.5, y + 166);
            ctx.closePath();
            ctx.stroke();
          }
        } else if (pat === "waffle") {
          ctx.strokeStyle = "rgba(180, 83, 9, 0.08)";
          ctx.lineWidth = 6;
          for (let y = y0; y < y1; y += 84) {
            ctx.beginPath();
            ctx.moveTo(16, y);
            ctx.lineTo(w - 16, y + 140);
            ctx.moveTo(w - 16, y);
            ctx.lineTo(16, y + 140);
            ctx.stroke();
          }
        } else if (pat === "sunbeams") {
          ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
          for (let y = y0; y < y1; y += 220) {
            ctx.beginPath();
            ctx.moveTo(16, y);
            ctx.lineTo(150, y);
            ctx.lineTo(w - 16, y + 180);
            ctx.lineTo(w - 160, y + 180);
            ctx.closePath();
            ctx.fill();
          }
        } else if (pat === "festival_grid") {
          ctx.strokeStyle = "rgba(94, 234, 212, 0.09)";
          ctx.lineWidth = 1.6;
          for (let y = y0; y < y1; y += 96) {
            ctx.beginPath();
            ctx.moveTo(16, y);
            ctx.lineTo(w - 16, y);
            ctx.stroke();
          }
          ctx.strokeStyle = "rgba(244, 114, 182, 0.08)";
          for (let x = 96; x < w - 16; x += 96) {
            ctx.beginPath();
            ctx.moveTo(x, y0);
            ctx.lineTo(x, y1);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      function drawThemeRails(ctx, world, camTop, camBottom) {
        const w = world.track.worldW || 720;
        const h = world.track.worldH || 7800;
        const style = world.track.railStyle || "wood_sakura";
        const y0 = Math.max(0, Math.floor(camTop / 120) * 120 - 120);
        const y1 = Math.min(h, Math.ceil(camBottom / 120) * 120 + 120);

        ctx.fillStyle = world.track.railColor || "#fbcfe8";
        ctx.fillRect(0, 0, 16, h);
        ctx.fillRect(w - 16, 0, 16, h);
        ctx.fillStyle = world.track.railAccent || "#f472b6";
        ctx.fillRect(13, 0, 4, h);
        ctx.fillRect(w - 17, 0, 4, h);

        ctx.save();
        if (style === "wood_sakura") {
          ctx.fillStyle = "#be185d";
          for (let y = y0; y < y1; y += 120) {
            ctx.beginPath(); ctx.arc(7, y + 60, 4.2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(w - 7, y + 60, 4.2, 0, Math.PI * 2); ctx.fill();
          }
        } else if (style === "torii") {
          ctx.fillStyle = "#991b1b";
          for (let y = y0; y < y1; y += 140) {
            ctx.fillRect(0, y, 16, 22);
            ctx.fillRect(w - 16, y, 16, 22);
          }
          ctx.fillStyle = "#fde047";
          for (let y = y0; y < y1; y += 140) {
            ctx.fillRect(2, y + 8, 12, 5);
            ctx.fillRect(w - 14, y + 8, 12, 5);
          }
        } else if (style === "rune_purple") {
          ctx.fillStyle = "#e879f9";
          for (let y = y0; y < y1; y += 90) {
            ctx.beginPath();
            ctx.moveTo(8, y + 36); ctx.lineTo(13, y + 45); ctx.lineTo(8, y + 54); ctx.lineTo(3, y + 45); ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(w - 8, y + 36); ctx.lineTo(w - 3, y + 45); ctx.lineTo(w - 8, y + 54); ctx.lineTo(w - 13, y + 45); ctx.closePath();
            ctx.fill();
          }
        } else if (style === "wafer") {
          ctx.fillStyle = "#92400e";
          for (let y = y0; y < y1; y += 44) {
            ctx.fillRect(0, y, 14, 14);
            ctx.fillRect(w - 14, y + 22, 14, 14);
          }
        } else if (style === "gold_pillar") {
          ctx.fillStyle = "#fef08a";
          for (let y = y0; y < y1; y += 130) {
            ctx.fillRect(1, y + 18, 12, 64);
            ctx.fillRect(w - 13, y + 18, 12, 64);
          }
          ctx.fillStyle = "#d97706";
          for (let y = y0; y < y1; y += 130) {
            ctx.fillRect(0, y + 14, 16, 6);
            ctx.fillRect(0, y + 82, 16, 6);
            ctx.fillRect(w - 16, y + 14, 16, 6);
            ctx.fillRect(w - 16, y + 82, 16, 6);
          }
        } else if (style === "neon_lantern") {
          for (let y = y0; y < y1; y += 120) {
            ctx.fillStyle = (Math.floor(y / 120) % 2 === 0) ? "#f472b6" : "#2dd4bf";
            ctx.beginPath(); ctx.arc(8, y + 60, 6.5, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(w - 8, y + 60, 6.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#fef08a";
            ctx.beginPath(); ctx.arc(8, y + 60, 2.6, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(w - 8, y + 60, 2.6, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
      }

      function drawTerrainPolys(ctx, world, camTop, camBottom) {
        const polys = (world.track && Array.isArray(world.track.terrainPolys)) ? world.track.terrainPolys : [];
        if (polys.length === 0) return;
        const fill = world.track.terrainFill || "rgba(244, 114, 182, 0.24)";
        const stroke = world.track.terrainStroke || "#f472b6";
        const isDark = !!(world.track && world.track.isDark);

        for (const poly of polys) {
          const pts = poly.points;
          if (!Array.isArray(pts) || pts.length < 3) continue;
          let minY = Infinity;
          let maxY = -Infinity;
          for (let i = 0; i < pts.length; i++) {
            if (pts[i][1] < minY) minY = pts[i][1];
            if (pts[i][1] > maxY) maxY = pts[i][1];
          }
          if (maxY < camTop || minY > camBottom) continue;

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.closePath();

          ctx.fillStyle = poly.fill || fill;
          ctx.fill();

          ctx.save();
          ctx.clip();
          ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(255, 255, 255, 0.36)";
          ctx.lineWidth = 8;
          for (let sy = minY - 120; sy < maxY + 120; sy += 34) {
            ctx.beginPath();
            ctx.moveTo(0, sy);
            ctx.lineTo(world.track.worldW || 720, sy + 160);
            ctx.stroke();
          }
          ctx.restore();

          ctx.strokeStyle = poly.stroke || stroke;
          ctx.lineWidth = 4;
          ctx.lineJoin = "round";
          ctx.stroke();
          ctx.restore();
        }
      }

      function drawBackgroundAndTrack(ctx, world, camTop, camBottom) {
        const w = world.track.worldW || 720;
        const h = world.track.worldH || 7800;
        const stops = world.track.bgStops || ["#fff2f7", "#f0f7ff", "#fefce8", "#ecfdf5"];
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        for (let i = 0; i < stops.length; i++) {
          grad.addColorStop(i / Math.max(1, stops.length - 1), stops[i]);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        drawFloorPattern(ctx, world, camTop, camBottom);
        drawThemeMotifs(ctx, world, camTop, camBottom);

        // Soft vertical lane guides (subtle so terrain silhouettes pop)
        ctx.save();
        ctx.strokeStyle = world.track.laneColor || "rgba(244, 114, 182, 0.12)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([10, 22]);
        for (let i = 1; i < 6; i++) {
          const lx = (w / 6) * i;
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, world.track.finishY);
          ctx.stroke();
        }
        ctx.restore();

        // Start line
        ctx.save();
        ctx.strokeStyle = world.track.isDark ? "rgba(94, 234, 212, 0.65)" : "rgba(16, 185, 129, 0.50)";
        ctx.lineWidth = 4;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(20, world.track.spawnY + 34);
        ctx.lineTo(w - 20, world.track.spawnY + 34);
        ctx.stroke();
        ctx.restore();

        // Checkered finish line
        const fy = world.track.finishY;
        const sq = 24;
        for (let col = 0; col * sq < w - 32; col++) {
          for (let row = 0; row < 2; row++) {
            ctx.fillStyle = (col + row) % 2 === 0 ? "#1f2937" : "#ffffff";
            ctx.fillRect(16 + col * sq, fy - 12 + row * 12, Math.min(sq, w - 16 - (16 + col * sq)), 12);
          }
        }

        drawThemeRails(ctx, world, camTop, camBottom);
      }

      function drawHazard(ctx, h, simTime, track) {
        const pal = (track && track.palette) || null;
        const isDark = !!(track && track.isDark);
        if (h.type === "slime_pool") {
          ctx.save();
          const x0 = h.x - h.w * 0.5;
          const y0 = h.y - h.h * 0.5;
          const g = ctx.createLinearGradient(0, y0, 0, y0 + h.h);
          g.addColorStop(0, pal ? pal.slimeA : (h.color || "rgba(163, 230, 53, 0.58)"));
          g.addColorStop(1, pal ? pal.slimeB : (h.color || "rgba(132, 204, 22, 0.72)"));
          ctx.fillStyle = g;
          drawRoundedRect(ctx, x0, y0, h.w, h.h, 48);
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = pal ? (pal.slimeBorder || pal.peg) : (isDark ? "rgba(94, 234, 212, 0.65)" : "rgba(101, 163, 13, 0.45)");
          ctx.stroke();

          ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
          for (let i = 0; i < 6; i++) {
            const bx = h.x + Math.sin(i * 2.1 + simTime * 1.1) * (h.w * 0.36);
            const by = h.y + Math.cos(i * 1.7 + simTime * 0.9) * (h.h * 0.32);
            const br = 8 + (i % 3) * 5;
            ctx.beginPath();
            ctx.arc(bx, by, br, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (h.type === "boost_pad") {
          ctx.save();
          ctx.translate(h.x, h.y);
          const ang = ((Number(h.angleDeg) || 90) * Math.PI) / 180;
          ctx.fillStyle = isDark ? "rgba(45, 212, 191, 0.24)" : "rgba(16, 185, 129, 0.18)";
          ctx.strokeStyle = h.color || "#10b981";
          ctx.lineWidth = 3;
          drawRoundedRect(ctx, -h.w * 0.5, -h.h * 0.5, h.w, h.h, 18);
          ctx.fill();
          ctx.stroke();

          ctx.rotate(ang - Math.PI * 0.5);
          ctx.strokeStyle = isDark ? "#5eead4" : (h.color || "#059669");
          ctx.lineWidth = 5;
          ctx.lineCap = "round";
          const phase = (simTime * 3.5) % 1;
          for (let i = -1; i <= 1; i++) {
            const y = i * 28 + phase * 18 - 9;
            ctx.beginPath();
            ctx.moveTo(-20, y - 8);
            ctx.lineTo(0, y + 10);
            ctx.lineTo(20, y - 8);
            ctx.stroke();
          }
          ctx.restore();
        } else if (h.type === "pachinko") {
          const pegs = h.pegs || [];
          for (const peg of pegs) {
            ctx.save();
            ctx.fillStyle = h.color || "#f472b6";
            ctx.beginPath();
            ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = "#ffffff";
            ctx.stroke();
            ctx.restore();
          }
        } else if (h.type === "mushroom") {
          const rad = Number(h.radius) || 42;
          ctx.save();
          const scale = 1 + (h.pulseTimer || 0) * 0.22;
          ctx.translate(h.x, h.y);
          ctx.scale(scale, scale);
          ctx.fillStyle = "#fef3c7";
          drawRoundedRect(ctx, -11, 0, 22, rad * 0.72, 10);
          ctx.fill();
          ctx.fillStyle = h.color || "#f43f5e";
          ctx.beginPath();
          ctx.arc(0, 0, rad, Math.PI, Math.PI * 2);
          ctx.lineTo(rad, 8);
          ctx.quadraticCurveTo(0, 18, -rad, 8);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(-rad * 0.42, -rad * 0.32, 6.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(rad * 0.38, -rad * 0.28, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(0, -rad * 0.62, 7.5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (h.type === "windmill") {
          const rad = Number(h.radius) || 126;
          const bc = Math.max(2, Number(h.bladeCount) || 3);
          const omega = ((Number(h.speedDeg) || 85) * Math.PI) / 180;
          const baseAng = omega * simTime;
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.strokeStyle = h.color || "#38bdf8";
          ctx.lineWidth = Number(h.thickness) || 16;
          ctx.lineCap = "round";
          for (let k = 0; k < bc; k++) {
            const a = baseAng + (k * Math.PI * 2) / bc;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            ctx.stroke();
          }
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = h.color || "#38bdf8";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (h.type === "piston") {
          const px = Number.isFinite(h.curX) ? h.curX : h.x;
          const py = Number.isFinite(h.curY) ? h.curY : h.y;
          ctx.save();
          ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.30)" : "rgba(148, 163, 184, 0.35)";
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(h.x - (h.moveX || 0), h.y - (h.moveY || 0));
          ctx.lineTo(h.x + (h.moveX || 0), h.y + (h.moveY || 0));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = h.color || "#f97316";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3;
          drawRoundedRect(ctx, px - h.w * 0.5, py - h.h * 0.5, h.w, h.h, 14);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (h.type === "seesaw") {
          const hl = Number(h.halfLen) || 94;
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(Number(h.ang) || 0);
          ctx.fillStyle = h.color || "#f59e0b";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3;
          drawRoundedRect(ctx, -hl, -9, hl * 2, 18, 9);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          ctx.save();
          ctx.fillStyle = isDark ? "#fef08a" : "#78350f";
          ctx.beginPath();
          ctx.arc(h.x, h.y, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (h.type === "roller_cage") {
          const rad = Number(h.radius) || 140;
          const gapCount = Math.max(2, Number(h.gapCount) || 2);
          const gapHalf = (((Number(h.gapAngleDeg) || 100) * Math.PI) / 180) * 0.5;
          const ang = Number(h.ang) || 0;
          const step = (Math.PI * 2) / gapCount;
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.strokeStyle = h.color || "#ec4899";
          ctx.lineWidth = Number(h.thickness) || 18;
          ctx.lineCap = "round";
          for (let g = 0; g < gapCount; g++) {
            const start = ang + g * step + gapHalf;
            const end = ang + (g + 1) * step - gapHalf;
            ctx.beginPath();
            ctx.arc(0, 0, rad, start, end);
            ctx.stroke();
          }
          ctx.fillStyle = isDark ? "rgba(244, 114, 182, 0.12)" : "rgba(236, 72, 153, 0.06)";
          ctx.beginPath();
          ctx.arc(0, 0, rad - 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (h.type === "portal") {
          ctx.save();
          ctx.translate(h.x, h.y);
          const pulse = 1 + Math.sin(simTime * 5 + (h.channel || 1)) * 0.06;
          ctx.scale(pulse, pulse);
          const rad = Number(h.radius) || 44;
          const gr = ctx.createRadialGradient(0, 0, 8, 0, 0, rad);
          gr.addColorStop(0, "#ffffff");
          gr.addColorStop(0.55, h.color || "#8b5cf6");
          gr.addColorStop(1, "rgba(139, 92, 246, 0.15)");
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = h.color || "#8b5cf6";
          ctx.lineWidth = 4;
          ctx.setLineDash([10, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, rad - 4, simTime * 2, simTime * 2 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        } else if (h.type === "soap_bubble") {
          if (h.state === "popped") {
            ctx.save();
            ctx.strokeStyle = isDark ? "rgba(125, 211, 252, 0.35)" : "rgba(56, 189, 248, 0.25)";
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 6]);
            ctx.beginPath();
            ctx.arc(h.baseX, h.baseY, (h.radius || 48) * 0.65, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            return;
          }
          const r = Number(h.radius) || 48;
          ctx.save();
          ctx.translate(h.curX, h.curY);
          const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 6, 0, 0, r);
          g.addColorStop(0, "rgba(255, 255, 255, 0.85)");
          g.addColorStop(0.6, "rgba(125, 211, 252, 0.36)");
          g.addColorStop(1, "rgba(244, 114, 182, 0.42)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(-r * 0.32, -r * 0.32, r * 0.24, Math.PI, Math.PI * 1.65);
          ctx.stroke();
          if (h.state === "carrying") {
            const pulseA = (0.45 + 0.4 * Math.sin(simTime * 10)).toFixed(2);
            ctx.strokeStyle = `rgba(125, 211, 252, ${pulseA})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        } else if (h.type === "conveyor") {
          const x0 = h.x - h.w * 0.5;
          const y0 = h.y - h.h * 0.5;
          const dirX = (Number(h.dirX) || 1) >= 0 ? 1 : -1;
          const variant = h.variant || "belt";
          ctx.save();
          drawRoundedRect(ctx, x0, y0, h.w, h.h, 22);
          ctx.fillStyle = variant === "wind"
            ? (isDark ? "rgba(56, 189, 248, 0.16)" : "rgba(56, 189, 248, 0.18)")
            : (isDark ? "rgba(30, 41, 59, 0.66)" : "rgba(71, 85, 105, 0.22)");
          ctx.fill();
          ctx.strokeStyle = h.color || (pal ? pal.conveyor : "#0ea5e9");
          ctx.lineWidth = 3.5;
          ctx.stroke();
          ctx.save();
          drawRoundedRect(ctx, x0 + 3, y0 + 3, h.w - 6, h.h - 6, 19);
          ctx.clip();
          const spacing = 54;
          const offset = ((simTime * 130 * dirX) % spacing + spacing) % spacing;
          ctx.strokeStyle = variant === "wind"
            ? (isDark ? "rgba(186, 230, 253, 0.72)" : "rgba(2, 132, 199, 0.62)")
            : (h.accentColor || h.color || "#fde047");
          ctx.lineWidth = variant === "wind" ? 3.5 : 5.5;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          for (let px = x0 - spacing + offset; px < x0 + h.w + spacing; px += spacing) {
            if (variant === "wind") {
              for (let row = -1; row <= 1; row++) {
                const cy = h.y + row * (h.h * 0.28);
                ctx.beginPath();
                ctx.moveTo(px - 14 * dirX, cy);
                ctx.lineTo(px + 14 * dirX, cy);
                ctx.moveTo(px + 6 * dirX, cy - 7);
                ctx.lineTo(px + 15 * dirX, cy);
                ctx.lineTo(px + 6 * dirX, cy + 7);
                ctx.stroke();
              }
            } else {
              ctx.beginPath();
              ctx.moveTo(px - 14 * dirX, y0 + 18);
              ctx.lineTo(px + 14 * dirX, h.y);
              ctx.lineTo(px - 14 * dirX, y0 + h.h - 18);
              ctx.stroke();
            }
          }
          ctx.restore();
          ctx.restore();
        } else if (h.type === "vortex") {
          const rad = Number(h.radius) || 138;
          const spinDir = (Number(h.spinDir) || 1) >= 0 ? 1 : -1;
          const rot = simTime * 2.6 * spinDir;
          const colA = h.color || (pal ? pal.vortex : "#06b6d4");
          const colB = h.accentColor || (isDark ? "#e879f9" : "#ffffff");
          ctx.save();
          ctx.translate(h.x, h.y);
          const bg = ctx.createRadialGradient(0, 0, 12, 0, 0, rad);
          bg.addColorStop(0, isDark ? "rgba(15, 23, 42, 0.92)" : "rgba(255, 255, 255, 0.90)");
          bg.addColorStop(0.45, isDark ? "rgba(88, 28, 135, 0.50)" : "rgba(56, 189, 248, 0.34)");
          bg.addColorStop(1, "rgba(56, 189, 248, 0)");
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();

          for (let arm = 0; arm < 4; arm++) {
            const baseA = rot + (arm * Math.PI) / 2;
            ctx.strokeStyle = arm % 2 === 0 ? colA : colB;
            ctx.lineWidth = arm % 2 === 0 ? 5.5 : 3.2;
            ctx.lineCap = "round";
            ctx.beginPath();
            for (let s = 0; s <= 18; s++) {
              const t = s / 18;
              const sr = 18 + t * (rad - 24);
              const sa = baseA - t * 2.4 * spinDir;
              const sx = Math.cos(sa) * sr;
              const sy = Math.sin(sa) * sr;
              if (s === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            }
            ctx.stroke();
          }
          ctx.strokeStyle = colA;
          ctx.lineWidth = 3;
          ctx.setLineDash([12, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, rad - 4, rot, rot + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = colB;
          ctx.beginPath();
          ctx.arc(0, 0, 14 + Math.sin(simTime * 7) * 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (h.type === "timed_gate") {
          const halfW = (Number(h.width) || 190) * 0.5;
          const ht = Math.max(6, (Number(h.thickness) || 20) * 0.5);
          const closedFrac = Math.max(0, Math.min(1, Number(h.closedFrac) || 0));
          const innerGap = Number.isFinite(Number(h.curGap)) ? Number(h.curGap) : (1 - closedFrac) * (halfW - 14);
          const warnPulse = h.warningOpen ? (0.45 + 0.55 * Math.sin(simTime * 28)) : 1.0;
          const baseCol = h.color || (pal ? pal.gate : "#a855f7");
          ctx.save();
          // Gate energy track
          ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.24)" : "rgba(100, 116, 139, 0.26)";
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(h.x - halfW, h.y);
          ctx.lineTo(h.x + halfW, h.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Sliding barrier leaves
          ctx.globalAlpha = warnPulse;
          ctx.fillStyle = baseCol;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3;
          const lw = Math.max(8, halfW - innerGap);
          drawRoundedRect(ctx, h.x - halfW, h.y - ht, lw, ht * 2, 8);
          ctx.fill();
          ctx.stroke();
          drawRoundedRect(ctx, h.x + innerGap, h.y - ht, lw, ht * 2, 8);
          ctx.fill();
          ctx.stroke();

          // End pillars with breathing glow
          ctx.globalAlpha = 1;
          const glowR = 14 + (h.isClosed ? 3 : 0) + Math.sin(simTime * 6) * 2;
          for (const px of [h.x - halfW, h.x + halfW]) {
            ctx.fillStyle = h.warningOpen ? "#fde047" : (h.isClosed ? "#fb7185" : "#34d399");
            ctx.beginPath();
            ctx.arc(px, h.y, glowR, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = "#ffffff";
            ctx.stroke();
          }
          ctx.restore();
        } else if (h.type === "flipper") {
          const len = Number(h.length) || 108;
          const thick = Number(h.thickness) || 22;
          const ang = Number(h.curAngle) || 0;
          const cd = Math.max(0, Number(h.cooldownTimer) || 0);
          const cdMax = Math.max(0.1, Number(h.cooldownSec) || 0.60);
          const charged = cd <= 0.01;
          const col = h.color || (pal ? pal.flipper : "#f43f5e");
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(ang);
          if (charged) {
            ctx.shadowColor = h.accentColor || "#fde047";
            ctx.shadowBlur = 14;
          }
          ctx.fillStyle = charged ? col : (isDark ? "#475569" : "#cbd5e1");
          ctx.strokeStyle = charged ? "#fef08a" : "#ffffff";
          ctx.lineWidth = 3.5;
          drawRoundedRect(ctx, -thick * 0.5, -thick * 0.5, len + thick * 0.65, thick, thick * 0.5);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;

          if (!charged) {
            const chargeFrac = Math.max(0, Math.min(1, 1 - cd / cdMax));
            ctx.fillStyle = h.accentColor || "#fde047";
            drawRoundedRect(ctx, 4, -4, Math.max(2, (len - 10) * chargeFrac), 8, 4);
            ctx.fill();
          } else {
            ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
            drawRoundedRect(ctx, 10, -4.5, len * 0.72, 9, 4.5);
            ctx.fill();
          }
          // Pivot bolt
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = col;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, thick * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (h.type === "pendulum") {
          const bx = Number.isFinite(h.bobX) ? h.bobX : h.x;
          const by = Number.isFinite(h.bobY) ? h.bobY : (h.y + (Number(h.armLen) || 190));
          const bobR = Number(h.bobRadius) || 40;
          const variant = h.variant || "orb";
          const col = h.color || (pal ? pal.pendulum : "#f59e0b");
          const acc = h.accentColor || "#ffffff";
          ctx.save();
          // Faint swing arc guide
          const armLen = Number(h.armLen) || 190;
          const maxRad = ((Number(h.maxAngleDeg) || 52) * Math.PI) / 180;
          ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(100, 116, 139, 0.18)";
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 10]);
          ctx.beginPath();
          ctx.arc(h.x, h.y, armLen, Math.PI * 0.5 - maxRad, Math.PI * 0.5 + maxRad);
          ctx.stroke();
          ctx.setLineDash([]);

          // Arm rod
          ctx.strokeStyle = isDark ? "#e2e8f0" : "#64748b";
          ctx.lineWidth = 10;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(bx, by);
          ctx.stroke();

          // Pivot cap
          ctx.fillStyle = col;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(h.x, h.y, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Themed Bob
          ctx.translate(bx, by);
          ctx.rotate(-(Number(h.curAngle) || 0));
          ctx.fillStyle = col;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, bobR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (variant === "lollipop") {
            ctx.strokeStyle = acc;
            ctx.lineWidth = 5;
            ctx.beginPath();
            for (let s = 0; s <= 20; s++) {
              const t = s / 20;
              const sr = t * (bobR - 8);
              const sa = t * Math.PI * 4.5;
              if (s === 0) ctx.moveTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
              else ctx.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
            }
            ctx.stroke();
          } else if (variant === "bell") {
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(0, -6, bobR * 0.42, Math.PI, Math.PI * 2);
            ctx.lineTo(bobR * 0.56, bobR * 0.34);
            ctx.lineTo(-bobR * 0.56, bobR * 0.34);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#b45309";
            ctx.beginPath(); ctx.arc(0, bobR * 0.42, 6, 0, Math.PI * 2); ctx.fill();
          } else if (variant === "lantern") {
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(0, 0, bobR * 0.52, bobR * 0.88, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, -bobR + 4); ctx.lineTo(0, bobR - 4);
            ctx.stroke();
          } else {
            ctx.fillStyle = acc;
            ctx.beginPath();
            for (let p = 0; p < 4; p++) {
              const a = (p * Math.PI) / 2;
              const b = a + Math.PI / 4;
              if (p === 0) ctx.moveTo(Math.cos(a) * bobR * 0.56, Math.sin(a) * bobR * 0.56);
              else ctx.lineTo(Math.cos(a) * bobR * 0.56, Math.sin(a) * bobR * 0.56);
              ctx.lineTo(Math.cos(b) * bobR * 0.22, Math.sin(b) * bobR * 0.22);
            }
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        } else if (h.type === "cannon") {
          const rad = Number(h.radius) || 38;
          const aim = Number.isFinite(Number(h.aimAngle)) ? Number(h.aimAngle) : Math.PI * 0.5;
          const occupied = h.occupantId !== null;
          const recoil = (Number(h.recoilTimer) || 0) * 26;
          const swell = occupied ? 1 + 0.14 * Math.sin(simTime * 26) : 1;
          const col = h.color || (pal ? pal.cannon : "#f97316");
          const acc = h.accentColor || "#fde047";
          ctx.save();
          ctx.translate(h.x, h.y);
          // Subtle aiming cone
          ctx.save();
          ctx.rotate(aim);
          ctx.fillStyle = isDark ? "rgba(250, 204, 21, 0.14)" : "rgba(249, 115, 22, 0.12)";
          ctx.beginPath();
          ctx.moveTo(rad * 0.7, 0);
          ctx.lineTo(rad + 92, -26);
          ctx.lineTo(rad + 92, 26);
          ctx.closePath();
          ctx.fill();
          // Barrel
          ctx.scale(swell, swell);
          ctx.fillStyle = col;
          ctx.strokeStyle = occupied ? "#fef08a" : "#ffffff";
          ctx.lineWidth = occupied ? 4.5 : 3.5;
          drawRoundedRect(ctx, -recoil - 6, -rad * 0.60, rad * 1.48, rad * 1.20, 12);
          ctx.fill();
          ctx.stroke();
          // Muzzle rim
          ctx.fillStyle = acc;
          drawRoundedRect(ctx, rad * 1.18 - recoil, -rad * 0.68, 12, rad * 1.36, 5);
          ctx.fill();
          ctx.restore();

          // Turret hub
          ctx.scale(swell, swell);
          ctx.fillStyle = occupied ? acc : col;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, rad * 0.76, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (occupied) {
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(0, 0, rad * 0.34, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      const SPRITE_BOUNDS_CACHE = typeof WeakMap !== "undefined" ? new WeakMap() : null;
      let spriteScanCanvas = null;

      function getOpaqueSpriteBounds(img) {
        const iw = img && img.naturalWidth ? img.naturalWidth : 0;
        const ih = img && img.naturalHeight ? img.naturalHeight : 0;
        const full = { sx: 0, sy: 0, sw: iw, sh: ih };
        if (iw <= 0 || ih <= 0) return full;
        if (SPRITE_BOUNDS_CACHE && SPRITE_BOUNDS_CACHE.has(img)) {
          return SPRITE_BOUNDS_CACHE.get(img);
        }
        let result = full;
        try {
          if (typeof document !== "undefined") {
            const maxDim = 256;
            const scale = Math.min(1, maxDim / Math.max(iw, ih));
            const sw = Math.max(1, Math.round(iw * scale));
            const sh = Math.max(1, Math.round(ih * scale));
            if (!spriteScanCanvas) spriteScanCanvas = document.createElement("canvas");
            spriteScanCanvas.width = sw;
            spriteScanCanvas.height = sh;
            const sctx = spriteScanCanvas.getContext("2d", { willReadFrequently: true });
            if (sctx && typeof sctx.getImageData === "function") {
              sctx.clearRect(0, 0, sw, sh);
              sctx.drawImage(img, 0, 0, sw, sh);
              const data = sctx.getImageData(0, 0, sw, sh).data;
              let minX = sw, minY = sh, maxX = -1, maxY = -1;
              for (let y = 0; y < sh; y++) {
                const rowOff = y * sw * 4;
                for (let x = 0; x < sw; x++) {
                  if (data[rowOff + x * 4 + 3] > 12) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                  }
                }
              }
              if (maxX >= minX && maxY >= minY) {
                const inv = 1 / scale;
                const pad = 2;
                const sx = Math.max(0, Math.floor(minX * inv) - pad);
                const sy = Math.max(0, Math.floor(minY * inv) - pad);
                const ex = Math.min(iw, Math.ceil((maxX + 1) * inv) + pad);
                const ey = Math.min(ih, Math.ceil((maxY + 1) * inv) + pad);
                if (ex > sx && ey > sy) {
                  result = { sx, sy, sw: ex - sx, sh: ey - sy };
                }
              }
            }
          }
        } catch (_) {
          result = full;
        }
        if (SPRITE_BOUNDS_CACHE) SPRITE_BOUNDS_CACHE.set(img, result);
        return result;
      }

      function drawRacer(ctx, r, simTime, liveRank) {
        if (r.capturedByCannonId !== null && r.capturedByCannonId !== undefined) return;
        ctx.save();
        ctx.translate(r.x, r.y);

        // 1A Click Cute-Bounce VISUAL ONLY transform (ZERO physics change!)
        let tapHopY = 0;
        let tapWobble = 0;
        let tapScale = 1;
        if (r.tapFxTimer > 0) {
          const p = 1 - r.tapFxTimer / 0.68;
          tapHopY = -Math.sin(p * Math.PI) * 18;
          tapWobble = Math.sin(p * Math.PI * 4) * 0.28 * (1 - p) * (r.tapFxDir || 1);
          tapScale = 1 + Math.sin(p * Math.PI) * 0.14;
        }
        const rad = r.r || RACER_RADIUS;
        if (r.isOshi && r.cheerBoostTimer > 0) {
          const pulse = 0.72 + 0.28 * Math.sin(simTime * 22);
          ctx.save();
          const auraR = rad * (1.42 + 0.10 * Math.sin(simTime * 18));
          const auraG = ctx.createRadialGradient(0, 0, rad * 0.45, 0, 0, auraR);
          auraG.addColorStop(0, "rgba(253, 224, 71, 0.36)");
          auraG.addColorStop(0.65, "rgba(251, 113, 133, 0.26)");
          auraG.addColorStop(1, "rgba(251, 113, 133, 0)");
          ctx.fillStyle = auraG;
          ctx.beginPath();
          ctx.arc(0, 0, auraR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(253, 224, 71, ${(0.75 * pulse).toFixed(2)})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, rad * 1.28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 255, 255, ${(0.82 * pulse).toFixed(2)})`;
          ctx.lineWidth = 2.4;
          ctx.lineCap = "round";
          const offsets = [-rad * 0.6, 0, rad * 0.6];
          for (let i = 0; i < offsets.length; i++) {
            const ox = offsets[i];
            const y0 = -rad * (i === 1 ? 1.25 : 1.08);
            const y1 = -rad * (i === 1 ? 2.3 : 2.0);
            ctx.beginPath();
            ctx.moveTo(ox, y0);
            ctx.lineTo(ox, y1);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.translate(0, tapHopY);
        ctx.rotate(tapWobble + (r.angle || 0));
        const sq = r.squash || 0;
        ctx.scale(tapScale * (1 + sq * 0.6), tapScale * (1 - sq * 0.45));

        const char = r.char || {};
        const mainColor = char.color || "#ec4899";
        const hairColor = char.hairColor || mainColor;
        const isSlimed = !!(r.inSlime || r.slimeCoatTimer > 0);

        const usingSlimeDiff = !!(isSlimed && char.slimeDiffSprite && char.slimeDiffSprite.complete && char.slimeDiffSprite.naturalWidth > 0);
        const exprKey = r.exprKey || "normal";
        const exprSprites = char.exprSprites || null;
        const activeExprImg = exprSprites && exprSprites[exprKey] && exprSprites[exprKey].complete && exprSprites[exprKey].naturalWidth > 0
          ? exprSprites[exprKey]
          : null;
        const normalExprImg = exprSprites && exprSprites.normal && exprSprites.normal.complete && exprSprites.normal.naturalWidth > 0
          ? exprSprites.normal
          : null;
        const activeImg = usingSlimeDiff
          ? char.slimeDiffSprite
          : (activeExprImg || normalExprImg || (char.chibiSprite && char.chibiSprite.complete && char.chibiSprite.naturalWidth > 0 ? char.chibiSprite : null));
        let spriteHalfH = rad + 4;
        if (activeImg) {
          const b = getOpaqueSpriteBounds(activeImg);
          const aspect = b.sw / Math.max(1, b.sh);
          const targetD = rad * 2.55;
          let dw;
          let dh;
          if (aspect >= 1) {
            dw = Math.min(targetD * 1.24, targetD * Math.sqrt(aspect));
            dh = dw / aspect;
          } else {
            dh = Math.min(targetD * 1.24, targetD / Math.sqrt(aspect));
            dw = dh * aspect;
          }
          ctx.drawImage(activeImg, b.sx, b.sy, b.sw, b.sh, -dw * 0.5, -dh * 0.5, dw, dh);
          spriteHalfH = dh * 0.5;
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = mainColor;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = hairColor;
          ctx.beginPath();
          ctx.arc(0, -3, rad - 2, Math.PI * 0.92, Math.PI * 2.08);
          ctx.quadraticCurveTo(0, -1, -(rad - 2), 2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#2d2638";
          ctx.beginPath(); ctx.arc(-7, 5, 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(7, 5, 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(244, 114, 182, 0.55)";
          ctx.beginPath(); ctx.ellipse(-11, 9, 4, 2.4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(11, 9, 4, 2.4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#be123c";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 8, 3.6, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();

          ctx.fillStyle = mainColor;
          ctx.font = "bold 13px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(char.emblem || "♥", 0, -rad + 8);
        }

        if (isSlimed) {
          ctx.save();
          if (activeImg) {
            const dropAlpha = r.inSlime ? 0.78 : Math.min(0.68, (r.slimeCoatTimer || 0) * 0.5);
            const dropCount = usingSlimeDiff ? 3 : 5;
            const drops = usingSlimeDiff
              ? [
                [-rad * 0.55, spriteHalfH * 0.82, 3.4],
                [rad * 0.15, spriteHalfH * 0.92, 4.0],
                [rad * 0.62, spriteHalfH * 0.78, 3.0],
              ]
              : [
                [-rad * 0.78, spriteHalfH * 0.48, 4.2],
                [-rad * 0.34, spriteHalfH * 0.86, 5.2],
                [rad * 0.18, spriteHalfH * 0.92, 4.6],
                [rad * 0.68, spriteHalfH * 0.72, 4.4],
                [rad * 0.92, spriteHalfH * 0.18, 3.6],
              ];
            ctx.fillStyle = `rgba(132, 204, 22, ${dropAlpha.toFixed(2)})`;
            for (let i = 0; i < dropCount; i++) {
              const d = drops[i];
              ctx.beginPath();
              ctx.arc(d[0], d[1] + Math.sin(simTime * 5 + i * 1.4) * 1.2, d[2], 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = `rgba(255, 255, 255, ${(dropAlpha * 0.75).toFixed(2)})`;
            for (let i = 0; i < dropCount; i++) {
              const d = drops[i];
              ctx.beginPath();
              ctx.arc(d[0] - d[2] * 0.28, d[1] - d[2] * 0.28 + Math.sin(simTime * 5 + i * 1.4) * 1.2, d[2] * 0.34, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            const jellyAlpha = r.inSlime ? 0.52 : Math.min(0.45, (r.slimeCoatTimer || 0) * 0.35);
            ctx.fillStyle = `rgba(163, 230, 53, ${jellyAlpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(0, 2, rad + 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(255, 255, 255, ${(jellyAlpha * 0.85).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(-rad * 0.32, -rad * 0.35, 6, 3.5, -0.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        ctx.restore();

        // Overhead rank pill with built-in cheer CD (Oshi only; no character names)
        if (r.isOshi) {
          ctx.save();
          const rankNum = liveRank > 0 ? Math.floor(liveRank) : (r.finishRank > 0 ? r.finishRank : 1);
          const tagText = `#${rankNum}`;
          ctx.font = "900 13px sans-serif";
          const tw = Math.max(38, ctx.measureText(tagText).width + 16);
          const th = 20;
          const px = r.x - tw * 0.5;
          const ny = r.y - Math.max(rad, spriteHalfH) - 15 + tapHopY;
          const py = ny - th * 0.5;
          const onCd = !r.finished && simTime > 0 && r.cheerCooldown > 0;

          if (onCd) {
            const cdFrac = Math.max(0, Math.min(1, 1 - r.cheerCooldown / (r.cheerCooldownMax || 4.0)));
            ctx.fillStyle = "rgba(30, 27, 46, 0.78)";
            drawRoundedRect(ctx, px, py, tw, th, 10);
            ctx.fill();
            ctx.save();
            drawRoundedRect(ctx, px, py, tw, th, 10);
            ctx.clip();
            if (cdFrac > 0.01) {
              const fillGrad = ctx.createLinearGradient(px, py, px + tw, py);
              fillGrad.addColorStop(0, "#fb7185");
              fillGrad.addColorStop(0.55, "#f59e0b");
              fillGrad.addColorStop(1, "#fde047");
              ctx.fillStyle = fillGrad;
              ctx.fillRect(px, py, tw * cdFrac, th);
            }
            ctx.restore();
            ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
            ctx.lineWidth = 1.2;
            drawRoundedRect(ctx, px, py, tw, th, 10);
            ctx.stroke();
          } else {
            const bgGrad = ctx.createLinearGradient(px, py, px + tw, py);
            bgGrad.addColorStop(0, "#f59e0b");
            bgGrad.addColorStop(1, "#f97316");
            ctx.fillStyle = bgGrad;
            drawRoundedRect(ctx, px, py, tw, th, 10);
            ctx.fill();
            if (!r.finished && simTime > 0) {
              ctx.strokeStyle = `rgba(254, 240, 138, ${(0.65 + 0.35 * Math.sin(simTime * 7)).toFixed(2)})`;
              ctx.lineWidth = 1.8;
              ctx.stroke();
            }
          }

          ctx.fillStyle = "#ffffff";
          ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
          ctx.shadowBlur = 3;
          ctx.shadowOffsetY = 1;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tagText, r.x, ny + 0.5);
          ctx.restore();
        }
      }

      function drawFxLayer(ctx, fxState, isDark) {
        if (!fxState) return;
        for (const rp of fxState.ripples) {
          if (rp.life < 0) continue;
          const t = rp.life / rp.maxLife;
          const rad = rp.r + (rp.maxR - rp.r) * t;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.strokeStyle = rp.color || "#ec4899";
          ctx.lineWidth = 4 * (1 - t * 0.6);
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rad, rad * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        for (const sp of fxState.sparkles) {
          const t = sp.life / sp.maxLife;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.fillStyle = sp.color || "#ffffff";
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r * (1 - t * 0.5), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        for (const c of fxState.confetti) {
          const t = c.life / c.maxLife;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - t * t);
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.size * 0.5, -c.size * 0.3, c.size, c.size * 0.6);
          ctx.restore();
        }
        for (const fl of fxState.floaters) {
          const t = fl.life / fl.maxLife;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.fillStyle = isDark ? "#fef08a" : "#be123c";
          ctx.font = `bold ${fl.size || 20}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(fl.text, fl.x, fl.y);
          ctx.restore();
        }
      }

      function computeOffscreenIndicators(canvasW, canvasH, world, camState) {
        if (!world || !Array.isArray(world.racers) || !camState || canvasW <= 0 || canvasH <= 0 || !(camState.scale > 0)) {
          return [];
        }
        const uiScale = canvasW / 720;
        const viewTop = camState.y;
        const viewBottom = camState.y + camState.viewH;
        const baseW = 28 * uiScale;
        const baseH = 22 * uiScale;
        const edgePad = 14 * uiScale;
        const safeLeft = Math.max(canvasW * 0.145, baseW * 0.65 + 8 * uiScale);
        const safeRight = Math.max(safeLeft, canvasW - Math.max(canvasW * 0.045, baseW * 0.65 + 8 * uiScale));

        const topItems = [];
        const bottomItems = [];
        for (const r of world.racers) {
          const rad = r.r || RACER_RADIUS;
          let edge = null;
          let direction = null;
          let distY = 0;
          if (r.y + rad < viewTop) {
            edge = "top";
            direction = "up";
            distY = viewTop - (r.y + rad);
          } else if (r.y - rad > viewBottom) {
            edge = "bottom";
            direction = "down";
            distY = (r.y - rad) - viewBottom;
          } else {
            continue;
          }
          const rawX = (r.x - (camState.offsetX || 0)) * camState.scale;
          const x = Math.max(safeLeft, Math.min(safeRight, rawX));
          const distFrac = Math.min(1, distY / Math.max(400, camState.viewH * 1.5));
          const sizeMul = (r.isOshi ? 1.15 : 1.0) * (1.06 - distFrac * 0.18);
          const item = {
            racerId: r.id,
            charId: r.charId,
            isOshi: !!r.isOshi,
            color: (r.char && r.char.color) || "#ec4899",
            edge,
            direction,
            distY,
            rawX,
            x,
            w: baseW * sizeMul,
            h: baseH * sizeMul,
            tipY: edge === "top" ? edgePad : (canvasH - edgePad),
          };
          if (edge === "top") topItems.push(item);
          else bottomItems.push(item);
        }

        const spreadGroup = (items) => {
          items.sort((a, b) => (a.rawX - b.rawX) || (a.distY - b.distY) || (a.racerId - b.racerId));
          if (items.length > 1 && safeRight > safeLeft) {
            const sep = Math.min(baseW * 1.08, (safeRight - safeLeft) / (items.length - 1));
            for (let i = 1; i < items.length; i++) {
              if (items[i].x < items[i - 1].x + sep) {
                items[i].x = items[i - 1].x + sep;
              }
            }
            if (items[items.length - 1].x > safeRight) {
              items[items.length - 1].x = safeRight;
            }
            for (let i = items.length - 2; i >= 0; i--) {
              if (items[i].x > items[i + 1].x - sep) {
                items[i].x = items[i + 1].x - sep;
              }
            }
            for (let i = 0; i < items.length; i++) {
              items[i].x = Math.max(safeLeft, Math.min(safeRight, items[i].x));
            }
          }
        };

        spreadGroup(topItems);
        spreadGroup(bottomItems);
        return [...topItems, ...bottomItems];
      }

      function drawOffscreenIndicators(ctx, canvasW, canvasH, world, camState) {
        const items = computeOffscreenIndicators(canvasW, canvasH, world, camState);
        if (items.length === 0) return;
        const uiScale = canvasW / 720;
        items.sort((a, b) => {
          if (a.isOshi !== b.isOshi) return a.isOshi ? 1 : -1;
          return b.distY - a.distY;
        });

        for (const item of items) {
          const dir = item.direction === "up" ? -1 : 1;
          const hw = item.w * 0.5;
          const tipY = item.tipY;
          const wingY = tipY - dir * item.h;
          const notchY = tipY - dir * item.h * 0.78;

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(item.x, tipY);
          ctx.lineTo(item.x + hw, wingY);
          ctx.lineTo(item.x, notchY);
          ctx.lineTo(item.x - hw, wingY);
          ctx.closePath();

          // Layer 1: dark shadow + outer hairline stroke
          ctx.lineJoin = "round";
          ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
          ctx.lineWidth = (item.isOshi ? 7.6 : 6.4) * uiScale;
          ctx.shadowColor = "rgba(15, 23, 42, 0.38)";
          ctx.shadowBlur = 6 * uiScale;
          ctx.shadowOffsetY = dir * 2 * uiScale;
          ctx.stroke();

          // Layer 2: crisp white/gold halo stroke
          ctx.shadowColor = "transparent";
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
          ctx.strokeStyle = item.isOshi ? "#fde047" : "#ffffff";
          ctx.lineWidth = (item.isOshi ? 5.2 : 4.2) * uiScale;
          ctx.stroke();

          // Layer 3: character representative color fill
          ctx.fillStyle = item.color;
          ctx.fill();
          ctx.restore();
        }
      }

      function drawTutorialSpotlight(ctx, canvasW, canvasH, cam, overlay) {
        if (!ctx || !cam || !overlay || !overlay.active) return;
        const sx = (Number(overlay.targetX) - (cam.offsetX || 0)) * cam.scale;
        const sy = (Number(overlay.targetY) - (cam.y || 0)) * cam.scale;
        if (!Number.isFinite(sx) || !Number.isFinite(sy)) return;
        const t = Number(overlay.uiTime) || 0;
        const isBubble = overlay.mode === "prompt_bubble";
        const nudge = Math.max(0, Number(overlay.nudgePulse) || 0);
        const uiScale = Math.max(0.5, canvasW / 720);
        const baseR = (Number(overlay.radius) || (isBubble ? 82 : 68)) * cam.scale;
        const pulse = 1 + 0.06 * Math.sin(t * 5.2) + nudge * 0.14;
        const holeR = Math.max(36 * uiScale, baseR * pulse);

        // Soft vignette spotlight leaving the target crystal clear
        ctx.save();
        const grad = ctx.createRadialGradient(sx, sy, holeR * 0.62, sx, sy, holeR * 2.15);
        grad.addColorStop(0, "rgba(15, 23, 42, 0)");
        grad.addColorStop(0.62, "rgba(15, 23, 42, 0.16)");
        grad.addColorStop(1, "rgba(15, 23, 42, 0.46)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvasW, canvasH);

        // Expanding ripple rings (60fps real time, unaffected by slow motion)
        const primaryColor = isBubble ? "#38bdf8" : "#fb7185";
        const accentColor = "#fde047";
        for (let i = 0; i < 2; i++) {
          const p = (t * 0.95 + i * 0.5) % 1;
          const rr = holeR * (0.86 + p * 0.65);
          ctx.save();
          ctx.globalAlpha = (1 - p) * (0.82 + nudge * 0.18);
          ctx.strokeStyle = i === 0 ? accentColor : primaryColor;
          ctx.lineWidth = (4.5 - p * 2.0 + nudge * 2.0) * uiScale;
          ctx.beginPath();
          ctx.arc(sx, sy, rr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Crisp inner target ring
        ctx.save();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = (3.4 + nudge * 1.4) * uiScale;
        ctx.beginPath();
        ctx.arc(sx, sy, holeR * 0.88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Rotating dashed reticle
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(t * (isBubble ? -1.4 : 1.25));
        ctx.strokeStyle = isBubble ? "#7dd3fc" : "#fde047";
        ctx.lineWidth = (3.6 + nudge * 1.6) * uiScale;
        ctx.setLineDash([12 * uiScale, 10 * uiScale]);
        ctx.beginPath();
        ctx.arc(0, 0, holeR * 1.02, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Bouncing finger pointer offset to bottom-right so it never blocks character face
        const bob = Math.sin(t * 7.5) * 9 * uiScale;
        const fx = Math.min(canvasW - 40 * uiScale, sx + holeR * 0.62 + bob * 0.42);
        const fy = Math.min(canvasH - 40 * uiScale, sy + holeR * 0.62 + bob);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(-0.42);
        ctx.font = `${Math.round((46 + nudge * 10) * uiScale)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(15, 23, 42, 0.55)";
        ctx.shadowBlur = 10 * uiScale;
        ctx.shadowOffsetY = 4 * uiScale;
        ctx.fillText("👆", 0, 0);
        ctx.restore();

        ctx.restore();
      }

      function renderDerbyFrame(ctx, canvasW, canvasH, world, fxState, camState, camMode, dt, tutorialOverlay = null) {
        if (!ctx || !world) return;
        const cam = computeCameraTransform(canvasW, canvasH, world, camState, camMode, dt);
        const camTop = cam.y - 160;
        const camBottom = cam.y + cam.viewH + 160;

        ctx.save();
        ctx.clearRect(0, 0, canvasW, canvasH);
        ctx.scale(cam.scale, cam.scale);
        ctx.translate(-cam.offsetX, -cam.y);

        drawBackgroundAndTrack(ctx, world, camTop, camBottom);
        drawTerrainPolys(ctx, world, camTop, camBottom);

        for (const w of world.walls) {
          if (Math.max(w.ay, w.by) < camTop || Math.min(w.ay, w.by) > camBottom) continue;
          ctx.save();
          ctx.strokeStyle = "rgba(15, 23, 42, 0.18)";
          ctx.lineWidth = (Number(w.thick) || 16) + 5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(w.ax, w.ay);
          ctx.lineTo(w.bx, w.by);
          ctx.stroke();
          ctx.strokeStyle = w.color || "#94a3b8";
          ctx.lineWidth = Number(w.thick) || 16;
          ctx.beginPath();
          ctx.moveTo(w.ax, w.ay);
          ctx.lineTo(w.bx, w.by);
          ctx.stroke();
          ctx.restore();
        }

        for (const h of world.hazards) {
          if (h.type !== "slime_pool" && h.type !== "boost_pad" && h.type !== "conveyor" && h.type !== "vortex") continue;
          if (h.y + 340 < camTop || h.y - 340 > camBottom) continue;
          drawHazard(ctx, h, world.simTime, world.track);
        }
        for (const h of world.hazards) {
          if (h.type === "slime_pool" || h.type === "boost_pad" || h.type === "conveyor" || h.type === "vortex" || h.type === "soap_bubble") continue;
          if (h.y + 540 < camTop || h.y - 540 > camBottom) continue;
          drawHazard(ctx, h, world.simTime, world.track);
        }

        const standings = typeof getSortedStandings === "function" ? getSortedStandings(world) : world.racers;
        const oshiIdx = standings.findIndex((r) => r.isOshi);
        const oshiRank = oshiIdx >= 0 ? oshiIdx + 1 : 1;
        let oshiRacer = null;
        for (const r of world.racers) {
          if (r.isOshi) {
            oshiRacer = r;
            continue;
          }
          if (r.y + 120 < camTop || r.y - 120 > camBottom) continue;
          drawRacer(ctx, r, world.simTime, 0);
        }
        if (oshiRacer && oshiRacer.y + 120 >= camTop && oshiRacer.y - 120 <= camBottom) {
          drawRacer(ctx, oshiRacer, world.simTime, oshiRank);
        }

        for (const h of world.hazards) {
          if (h.type !== "soap_bubble") continue;
          if ((h.curY || h.y) + 180 < camTop || (h.curY || h.y) - 180 > camBottom) continue;
          drawHazard(ctx, h, world.simTime, world.track);
        }

        drawFxLayer(ctx, fxState, !!world.track.isDark);
        ctx.restore();
        if (tutorialOverlay && tutorialOverlay.active) {
          drawTutorialSpotlight(ctx, canvasW, canvasH, cam, tutorialOverlay);
        }
        drawOffscreenIndicators(ctx, canvasW, canvasH, world, cam);
      }
