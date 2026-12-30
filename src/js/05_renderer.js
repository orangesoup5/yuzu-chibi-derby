      // ============================================================
      // 05_renderer.js — Canvas 2D Themed Tracks, 10 Hazards & Smooth Director Camera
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
          directorTarget: "leader", // "leader" | "oshi" | "finish"
          directorHold: 0,
          oshiHighlightCooldown: 0,
          directorLabel: "🎬 智能导播",
        };
      }

      function computeCameraTransform(canvasW, canvasH, world, camState, camMode, dt) {
        const worldW = world.track.worldW || 720;
        const worldH = world.track.worldH || 7800;
        const finishY = world.track.finishY || worldH - 340;
        const safeDt = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : FIXED_DT));
        const mode = camMode === "oshi" || camMode === "leader" ? camMode : "auto";

        const racers = world.racers || [];
        let leader = racers[0] || null;
        let oshi = racers.find((r) => r.isOshi) || leader;
        const unfinished = racers.filter((r) => !r.finished);
        if (unfinished.length > 0) {
          leader = unfinished.reduce((best, cur) => (cur.y > best.y ? cur : best), unfinished[0]);
        } else if (racers.length > 0) {
          leader = racers.find((r) => r.finishRank === 1) || racers[0];
        }

        if (camState.directorHold > 0) camState.directorHold = Math.max(0, camState.directorHold - safeDt);
        if (camState.oshiHighlightCooldown > 0) camState.oshiHighlightCooldown = Math.max(0, camState.oshiHighlightCooldown - safeDt);

        // Lead hysteresis prevents micro-jitter when top racers trade lead rapidly
        let stabilizedLeader = leader;
        if (leader && unfinished.length > 0) {
          const prev = unfinished.find((r) => r.id === camState.trackedId);
          if (!prev) {
            camState.trackedId = leader.id;
            camState.candidateId = null;
            camState.candidateHold = 0;
            stabilizedLeader = leader;
          } else if (leader.id === prev.id) {
            camState.candidateId = null;
            camState.candidateHold = 0;
            stabilizedLeader = prev;
          } else {
            const leadGap = leader.y - prev.y;
            if (camState.candidateId === leader.id) {
              camState.candidateHold += safeDt;
            } else {
              camState.candidateId = leader.id;
              camState.candidateHold = 0;
            }
            if (leadGap > 38 || camState.candidateHold > 0.36) {
              camState.trackedId = leader.id;
              camState.candidateId = null;
              camState.candidateHold = 0;
              stabilizedLeader = leader;
            } else {
              stabilizedLeader = prev;
            }
          }
        }

        const firstFinished = world.finishedOrder && world.finishedOrder.length > 0;
        const nearFinish = !!(leader && leader.y >= finishY - 460);
        const allFinished = !!world.allFinished;

        let targetZoom = 1.0;
        let anchor = stabilizedLeader;
        let label = "🎥 领跑追踪";

        if (allFinished) {
          targetZoom = 1.10;
          anchor = racers.find((r) => r.finishRank === 1) || leader;
          camState.directorTarget = "finish";
          label = "🏆 冠军冲线";
        } else if (mode === "oshi") {
          anchor = oshi && !oshi.finished ? oshi : stabilizedLeader;
          targetZoom = nearFinish && oshi && oshi.y >= finishY - 460 ? 1.12 : 1.04;
          camState.directorTarget = "oshi";
          label = oshi && oshi.finished ? "🎬 终点等待" : "💖 锁定我推";
        } else if (mode === "leader") {
          if (nearFinish || firstFinished) {
            targetZoom = 1.13;
            camState.directorTarget = "finish";
            label = "🎬 冲线特写";
          } else {
            camState.directorTarget = "leader";
            label = "🎥 领跑追踪";
          }
          anchor = firstFinished && unfinished.length > 0 && unfinished[0].y < finishY - 380
            ? { x: worldW * 0.5, y: finishY - 60, vy: 0 }
            : stabilizedLeader;
        } else {
          // Smart Auto Director: Leader main cam + Oshi drama highlights + Finish close-up
          const oshiExciting = !!(
            oshi &&
            !oshi.finished &&
            (oshi.carriedByBubbleId !== null || oshi.portalCooldown > 0.55 || (leader && Math.abs(leader.y - oshi.y) < 160 && oshi.y > 1400))
          );

          if (nearFinish || firstFinished) {
            camState.directorTarget = "finish";
            camState.directorHold = 0.8;
            targetZoom = 1.14;
            anchor = firstFinished
              ? { x: worldW * 0.5, y: finishY - 40, vy: 0 }
              : stabilizedLeader;
            label = "🎬 冲线特写";
          } else if (camState.directorTarget === "oshi") {
            if (camState.directorHold <= 0 && !oshiExciting) {
              camState.directorTarget = "leader";
              camState.oshiHighlightCooldown = 3.2;
              anchor = stabilizedLeader;
              label = "🎬 智能·领跑";
            } else {
              anchor = oshi || stabilizedLeader;
              targetZoom = 1.04;
              label = "✨ 我推高光";
            }
          } else if (oshiExciting && camState.oshiHighlightCooldown <= 0 && camState.directorHold <= 0) {
            camState.directorTarget = "oshi";
            camState.directorHold = 1.5;
            anchor = oshi;
            targetZoom = 1.04;
            label = "✨ 我推高光";
          } else {
            camState.directorTarget = "leader";
            anchor = stabilizedLeader;
            label = "🎬 智能·领跑";
          }
        }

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
              ctx.fillStyle = col % 2 === 0 ? "rgba(139, 92, 246, 0.16)" : "rgba(236, 72, 153, 0.13)";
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

        drawThemeMotifs(ctx, world, camTop, camBottom);

        // Soft vertical lane guides
        ctx.save();
        ctx.strokeStyle = world.track.laneColor || "rgba(244, 114, 182, 0.14)";
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 16]);
        for (let i = 1; i < 7; i++) {
          const lx = (w / 7) * i;
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, world.track.finishY);
          ctx.stroke();
        }
        ctx.restore();

        // Zone banners & subtle dividers (only draw visible zone labels)
        const zones = world.track.zones || [];
        for (const z of zones) {
          if (z.y0 + 60 < camTop || z.y0 > camBottom) continue;
          ctx.save();
          ctx.fillStyle = world.track.zonePillBg || "rgba(255, 255, 255, 0.65)";
          drawRoundedRect(ctx, 28, z.y0 + 18, 286, 30, 15);
          ctx.fill();
          ctx.fillStyle = world.track.zonePillText || "#6b5f7a";
          ctx.font = "bold 15px sans-serif";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(z.label, 42, z.y0 + 34);
          ctx.restore();
        }

        // Start line
        ctx.save();
        ctx.strokeStyle = world.track.isDark ? "rgba(94, 234, 212, 0.65)" : "rgba(16, 185, 129, 0.45)";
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
        ctx.fillStyle = world.track.finishText || "#be123c";
        ctx.font = "900 22px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🏁 快乐终点线 🏁", w * 0.5, fy + 38);

        // Side guard rails
        ctx.fillStyle = world.track.railColor || "#fbcfe8";
        ctx.fillRect(0, 0, 16, h);
        ctx.fillRect(w - 16, 0, 16, h);
        ctx.fillStyle = world.track.railAccent || "#f472b6";
        ctx.fillRect(14, 0, 3, h);
        ctx.fillRect(w - 17, 0, 3, h);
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
          g.addColorStop(1, pal ? pal.slimeB : "rgba(132, 204, 22, 0.72)");
          ctx.fillStyle = g;
          drawRoundedRect(ctx, x0, y0, h.w, h.h, 48);
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = isDark ? "rgba(94, 234, 212, 0.65)" : "rgba(101, 163, 13, 0.45)";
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
          ctx.fillStyle = isDark ? "#ecfeff" : "#334155";
          ctx.font = "900 17px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("史莱姆果冻减速池", h.x, y0 + 28);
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
          ctx.save();
          const scale = 1 + (h.pulseTimer || 0) * 0.22;
          ctx.translate(h.x, h.y);
          ctx.scale(scale, scale);
          ctx.fillStyle = "#fef3c7";
          drawRoundedRect(ctx, -11, 0, 22, h.radius * 0.72, 10);
          ctx.fill();
          ctx.fillStyle = h.color || "#f43f5e";
          ctx.beginPath();
          ctx.arc(0, 0, h.radius, Math.PI, Math.PI * 2);
          ctx.lineTo(h.radius, 8);
          ctx.quadraticCurveTo(0, 18, -h.radius, 8);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(-h.radius * 0.42, -h.radius * 0.32, 6.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(h.radius * 0.38, -h.radius * 0.28, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(0, -h.radius * 0.62, 7.5, 0, Math.PI * 2); ctx.fill();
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
          ctx.fillStyle = "#1f2937";
          ctx.font = "900 17px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`${h.channel}${h.label}`, 0, 1);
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
            ctx.fillStyle = isDark ? "#bae6fd" : "#0369a1";
            ctx.font = "900 13px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("点我戳破!", 0, -r - 12);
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

      function drawRacer(ctx, r, simTime) {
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
        const activeImg = usingSlimeDiff
          ? char.slimeDiffSprite
          : (char.chibiSprite && char.chibiSprite.complete && char.chibiSprite.naturalWidth > 0 ? char.chibiSprite : null);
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

        // Nameplate & Oshi Bond Title Ribbon (3⑤ hung cleanly above arena nameplate)
        ctx.save();
        const tagText = r.isOshi ? `👑${char.shortName || char.name}` : (char.shortName || char.name);
        ctx.font = "bold 12px sans-serif";
        const tw = Math.max(36, ctx.measureText(tagText).width + 12);
        const ny = r.y - Math.max(rad, spriteHalfH) - 14 + tapHopY;
        ctx.fillStyle = r.isOshi ? "rgba(245, 158, 11, 0.96)" : "rgba(45, 38, 56, 0.78)";
        drawRoundedRect(ctx, r.x - tw * 0.5, ny - 9, tw, 18, 9);
        ctx.fill();
        if (r.isOshi && !r.finished && simTime > 0 && !(r.cheerCooldown > 0)) {
          ctx.strokeStyle = `rgba(254, 240, 138, ${(0.65 + 0.35 * Math.sin(simTime * 7)).toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tagText, r.x, ny + 0.5);

        if (r.isOshi && !r.finished && simTime > 0 && r.cheerCooldown > 0) {
          const frac = Math.max(0, Math.min(1, 1 - r.cheerCooldown / (r.cheerCooldownMax || 4.0)));
          const barX = r.x - tw * 0.5;
          const barY = ny + 10.5;
          const barH = 3.5;
          ctx.fillStyle = "rgba(30, 27, 46, 0.55)";
          drawRoundedRect(ctx, barX, barY, tw, barH, 2);
          ctx.fill();
          if (frac > 0.02) {
            const bg = ctx.createLinearGradient(barX, barY, barX + tw, barY);
            bg.addColorStop(0, "#fb7185");
            bg.addColorStop(1, "#fde047");
            ctx.fillStyle = bg;
            drawRoundedRect(ctx, barX, barY, tw * frac, barH, 2);
            ctx.fill();
          }
        }

        if (r.isOshi && r.bondTitle) {
          const bt = `「${r.bondTitle}」`;
          ctx.font = "bold 10px sans-serif";
          const btw = Math.max(46, ctx.measureText(bt).width + 10);
          const by = ny - 18;
          ctx.fillStyle = "rgba(190, 18, 60, 0.90)";
          drawRoundedRect(ctx, r.x - btw * 0.5, by - 7.5, btw, 15, 7.5);
          ctx.fill();
          ctx.strokeStyle = "#fde68a";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = "#fef3c7";
          ctx.fillText(bt, r.x, by + 0.5);
        }
        ctx.restore();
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

      function renderDerbyFrame(ctx, canvasW, canvasH, world, fxState, camState, camMode, dt) {
        if (!ctx || !world) return;
        const cam = computeCameraTransform(canvasW, canvasH, world, camState, camMode, dt);
        const camTop = cam.y - 160;
        const camBottom = cam.y + cam.viewH + 160;

        ctx.save();
        ctx.clearRect(0, 0, canvasW, canvasH);
        ctx.scale(cam.scale, cam.scale);
        ctx.translate(-cam.offsetX, -cam.y);

        drawBackgroundAndTrack(ctx, world, camTop, camBottom);

        for (const w of world.walls) {
          if (Math.max(w.ay, w.by) < camTop || Math.min(w.ay, w.by) > camBottom) continue;
          ctx.save();
          ctx.strokeStyle = w.color || "#94a3b8";
          ctx.lineWidth = Number(w.thick) || 16;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(w.ax, w.ay);
          ctx.lineTo(w.bx, w.by);
          ctx.stroke();
          ctx.restore();
        }

        for (const h of world.hazards) {
          if (h.type !== "slime_pool" && h.type !== "boost_pad") continue;
          if (h.y + 300 < camTop || h.y - 300 > camBottom) continue;
          drawHazard(ctx, h, world.simTime, world.track);
        }
        for (const h of world.hazards) {
          if (h.type === "slime_pool" || h.type === "boost_pad" || h.type === "soap_bubble") continue;
          if (h.y + 520 < camTop || h.y - 520 > camBottom) continue;
          drawHazard(ctx, h, world.simTime, world.track);
        }

        for (const r of world.racers) {
          if (r.y + 120 < camTop || r.y - 120 > camBottom) continue;
          drawRacer(ctx, r, world.simTime);
        }

        for (const h of world.hazards) {
          if (h.type !== "soap_bubble") continue;
          if ((h.curY || h.y) + 180 < camTop || (h.curY || h.y) - 180 > camBottom) continue;
          drawHazard(ctx, h, world.simTime, world.track);
        }

        drawFxLayer(ctx, fxState, !!world.track.isDark);
        ctx.restore();
      }
