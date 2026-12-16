// NEKKETSU GOAL 3 — Detailed Pixel-Art & Texture Renderer
(() => {
  class Goal3Renderer {
    constructor(cfg) {
      this.cfg = cfg;
      this.pitchCache = new Map();
      this.rainDrops = Array.from({ length: 75 }, () => ({
        x: Math.random() * cfg.W,
        y: Math.random() * cfg.H,
        speed: 4.5 + Math.random() * 3.5,
        len: 6 + Math.random() * 6
      }));
    }

    // Build textured offscreen pitch once per stadium for 60fps performance
    _getPitchTexture(stadium) {
      if (this.pitchCache.has(stadium.id)) return this.pitchCache.get(stadium.id);

      const { PITCH_W, H, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, GOAL_TOP, GOAL_BOTTOM } = this.cfg;
      const off = document.createElement('canvas');
      off.width = PITCH_W;
      off.height = H;
      const c = off.getContext('2d');
      c.imageSmoothingEnabled = false;

      // Striped base
      const stripeW = 56;
      for (let x = 0; x < PITCH_W; x += stripeW) {
        c.fillStyle = (Math.floor(x / stripeW) % 2 === 0) ? stadium.grassA : stadium.grassB;
        c.fillRect(x, PITCH_TOP - 8, stripeW, H - PITCH_TOP + 12);
      }

      // Procedural micro-texture (grass blades / mud speckles / sand grains)
      let seed = stadium.id === 'desert' ? 9182 : stadium.id === 'storm' ? 4417 : 1337;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      const speckleCount = 2600;
      for (let i = 0; i < speckleCount; i++) {
        const px = Math.floor(rand() * PITCH_W);
        const py = Math.floor(PITCH_TOP - 4 + rand() * (H - PITCH_TOP + 4));
        const r = rand();
        if (stadium.id === 'desert') {
          c.fillStyle = r < 0.45 ? 'rgba(254, 240, 138, 0.25)' : r < 0.8 ? 'rgba(146, 64, 14, 0.22)' : 'rgba(120, 53, 15, 0.32)';
          c.fillRect(px, py, r > 0.85 ? 3 : 2, 1);
        } else if (stadium.id === 'storm') {
          c.fillStyle = r < 0.4 ? 'rgba(15, 23, 42, 0.22)' : r < 0.75 ? 'rgba(74, 222, 128, 0.14)' : 'rgba(92, 64, 51, 0.28)';
          c.fillRect(px, py, 2, r > 0.7 ? 2 : 1);
        } else {
          // Lush grass blades
          c.fillStyle = r < 0.5 ? 'rgba(134, 239, 172, 0.16)' : 'rgba(20, 83, 45, 0.24)';
          c.fillRect(px, py, 1, 3);
        }
      }

      // Worn dirt patches inside goal mouths & center spot
      const drawWornPatch = (cx, cy, rx, ry) => {
        for (let i = 0; i < 160; i++) {
          const ang = rand() * Math.PI * 2;
          const dist = Math.sqrt(rand());
          const x = Math.round(cx + Math.cos(ang) * rx * dist);
          const y = Math.round(cy + Math.sin(ang) * ry * dist);
          c.fillStyle = stadium.id === 'desert' ? 'rgba(120, 53, 15, 0.24)' : 'rgba(101, 67, 33, 0.26)';
          c.fillRect(x, y, 2, 2);
        }
      };
      const midY = (PITCH_TOP + PITCH_BOTTOM) / 2;
      drawWornPatch(PITCH_LEFT + 18, midY, 24, 30);
      drawWornPatch(PITCH_RIGHT - 18, midY, 24, 30);
      drawWornPatch(PITCH_W / 2, midY, 16, 9);

      // Subtle grass edge border shadow
      c.fillStyle = 'rgba(0,0,0,0.22)';
      c.fillRect(0, PITCH_TOP - 8, PITCH_W, 5);

      // Crisp chalk field markings (with slight worn alpha)
      c.strokeStyle = 'rgba(248, 250, 252, 0.88)';
      c.lineWidth = 2;
      c.strokeRect(PITCH_LEFT, PITCH_TOP, PITCH_RIGHT - PITCH_LEFT, PITCH_BOTTOM - PITCH_TOP);

      // Halfway line & center circle
      const midX = PITCH_W / 2;
      c.beginPath();
      c.moveTo(midX, PITCH_TOP);
      c.lineTo(midX, PITCH_BOTTOM);
      c.stroke();

      c.beginPath();
      c.ellipse(midX, midY, 54, 28, 0, 0, Math.PI * 2);
      c.stroke();

      // Center spot
      c.fillStyle = '#f8fafc';
      c.fillRect(midX - 2, midY - 2, 5, 4);

      // Penalty boxes + 6-yard boxes + Penalty arcs + Penalty spots
      const penH = (GOAL_BOTTOM - GOAL_TOP) + 52;
      const penY = GOAL_TOP - 26;
      const sixH = (GOAL_BOTTOM - GOAL_TOP) + 16;
      const sixY = GOAL_TOP - 8;

      // Left box
      c.strokeRect(PITCH_LEFT, penY, 114, penH);
      c.strokeRect(PITCH_LEFT, sixY, 42, sixH);
      c.fillRect(PITCH_LEFT + 82, midY - 1, 4, 3);
      c.beginPath();
      c.ellipse(PITCH_LEFT + 114, midY, 18, 22, 0, -Math.PI * 0.48, Math.PI * 0.48);
      c.stroke();

      // Right box
      c.strokeRect(PITCH_RIGHT - 114, penY, 114, penH);
      c.strokeRect(PITCH_RIGHT - 42, sixY, 42, sixH);
      c.fillRect(PITCH_RIGHT - 86, midY - 1, 4, 3);
      c.beginPath();
      c.ellipse(PITCH_RIGHT - 114, midY, 18, 22, 0, Math.PI * 0.52, Math.PI * 1.48);
      c.stroke();

      // Corner arcs
      const cr = 10;
      c.beginPath(); c.arc(PITCH_LEFT, PITCH_TOP, cr, 0, Math.PI * 0.5); c.stroke();
      c.beginPath(); c.arc(PITCH_RIGHT, PITCH_TOP, cr, Math.PI * 0.5, Math.PI); c.stroke();
      c.beginPath(); c.arc(PITCH_LEFT, PITCH_BOTTOM, cr, -Math.PI * 0.5, 0); c.stroke();
      c.beginPath(); c.arc(PITCH_RIGHT, PITCH_BOTTOM, cr, Math.PI, Math.PI * 1.5); c.stroke();

      this.pitchCache.set(stadium.id, off);
      return off;
    }

    renderStadium(ctx, game) {
      const { W } = this.cfg;
      const stadium = game.stadium;
      const camX = game.cameraX;
      const frame = game.frame;

      // Sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, 74);
      grad.addColorStop(0, stadium.skyTop);
      grad.addColorStop(1, stadium.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, 74);

      // Background clouds / storm clouds / desert sun
      const cloudOff = -Math.floor(camX * 0.15 + frame * 0.08) % 200;
      if (stadium.id === 'desert') {
        // Scorching desert sun + distant dunes
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(410, 46, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
        ctx.beginPath(); ctx.arc(410, 46, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#b45309';
        for (let x = cloudOff - 200; x < W + 200; x += 160) {
          ctx.beginPath();
          ctx.moveTo(x, 68);
          ctx.quadraticCurveTo(x + 80, 44, x + 160, 68);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = stadium.id === 'storm' ? 'rgba(15,23,42,0.75)' : 'rgba(255,255,255,0.68)';
        for (let x = cloudOff - 200; x < W + 200; x += 110) {
          ctx.fillRect(x, 38, 42, 8);
          ctx.fillRect(x + 8, 33, 26, 7);
          ctx.fillRect(x + 14, 30, 14, 4);
        }
      }

      // Stadium floodlight towers (parallax 0.25)
      const lightOff = -Math.floor(camX * 0.25) % 180;
      for (let x = lightOff + 40; x < W + 60; x += 180) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x, 34, 4, 30);
        ctx.fillStyle = '#475569';
        ctx.fillRect(x - 10, 26, 24, 10);
        // Glowing lamps
        ctx.fillStyle = '#fef9c3';
        for (let lx = x - 8; lx <= x + 10; lx += 5) {
          ctx.fillRect(lx, 28, 3, 3);
          ctx.fillRect(lx, 32, 3, 2);
        }
        // Soft light cone
        ctx.fillStyle = 'rgba(254, 249, 195, 0.07)';
        ctx.beginPath();
        ctx.moveTo(x - 10, 36);
        ctx.lineTo(x + 14, 36);
        ctx.lineTo(x + 48, 108);
        ctx.lineTo(x - 44, 108);
        ctx.closePath();
        ctx.fill();
      }

      // Stadium upper roof & tiered stands (parallax 0.45)
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 44, W, 6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 50, W, 32);

      // Stand stair steps
      ctx.fillStyle = '#273449';
      for (let row = 0; row < 3; row++) {
        ctx.fillRect(0, 51 + row * 10, W, 4);
      }

      // Detailed animated pixel crowd with waving flags
      const standOff = -Math.floor(camX * 0.45) % 28;
      const shirtColors = [game.teamA.jersey, game.teamB.jersey, '#facc15', '#f8fafc', '#38bdf8', '#22c55e', '#fb923c'];
      const skinTones = ['#f6c79c', '#e5a97c', '#b8764b', '#fbd3b0'];
      for (let row = 0; row < 3; row++) {
        const yBase = 55 + row * 9;
        for (let x = standOff - 14; x < W + 14; x += 11) {
          const seed = Math.abs(Math.floor((x - standOff) * 13 + row * 47));
          const excited = game.state === 'goal' || game.ball?.superType;
          const bob = (((frame >> (excited ? 2 : 4)) + seed) % 2 === 0) ? (excited ? -3 : -1) : 0;
          ctx.fillStyle = shirtColors[seed % shirtColors.length];
          ctx.fillRect(x, yBase + bob, 6, 5);
          ctx.fillStyle = skinTones[seed % skinTones.length];
          ctx.fillRect(x + 1, yBase - 3 + bob, 4, 3);
          ctx.fillStyle = '#111827';
          ctx.fillRect(x + 1, yBase - 4 + bob, 4, 1);
          if (seed % 11 === 0) {
            const wave = Math.sin(frame * 0.25 + seed) * 2;
            ctx.fillStyle = seed % 2 === 0 ? game.teamA.jersey : game.teamB.jersey;
            ctx.fillRect(x + 5, yBase - 7 + bob + Math.round(wave), 4, 3);
          }
        }
      }

      // Detailed retro ad boards along the top touchline (ending at y=94, right above PITCH_TOP=96!)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 81, W, 13);
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 81, W, 1);
      const ads = [
        { bg: '#dc2626', fg: '#fef08a', txt: 'NEKKETSU' },
        { bg: '#1d4ed8', fg: '#ffffff', txt: 'GOAL 3' },
        { bg: '#15803d', fg: '#fef08a', txt: 'SUPER CUP' },
        { bg: '#ca8a04', fg: '#0f172a', txt: 'KUNIO FC' }
      ];
      const adW = 76;
      const adOff = -Math.floor(camX) % (adW * ads.length);
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      for (let x = adOff - adW * ads.length; x < W + adW * 2; x += adW) {
        const idx = Math.abs(Math.round((x - adOff) / adW)) % ads.length;
        const ad = ads[idx];
        ctx.fillStyle = ad.bg;
        ctx.fillRect(x + 2, 83, adW - 4, 9);
        ctx.fillStyle = ad.fg;
        ctx.fillText(ad.txt, x + adW / 2, 90);
      }
    }

    renderPitch(ctx, game) {
      const tex = this._getPitchTexture(game.stadium);
      ctx.drawImage(tex, 0, 0);

      // Animated corner flags!
      const { PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM } = this.cfg;
      const corners = [
        [PITCH_LEFT, PITCH_TOP],
        [PITCH_RIGHT, PITCH_TOP],
        [PITCH_LEFT, PITCH_BOTTOM],
        [PITCH_RIGHT, PITCH_BOTTOM]
      ];
      const wave = Math.round(Math.sin(game.frame * 0.18) * 2);
      for (const [cx, cy] of corners) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(cx - 1, cy - 12, 2, 12);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(cx + 1, cy - 12);
        ctx.lineTo(cx + 8, cy - 10 + wave);
        ctx.lineTo(cx + 1, cy - 7);
        ctx.closePath();
        ctx.fill();
      }
    }

    renderBloodDecals(ctx, decals) {
      for (const d of decals) {
        const alpha = Math.min(0.92, d.life / 140);
        const x = Math.round(d.x);
        const y = Math.round(d.y);
        // Outer bright crimson splatter
        ctx.fillStyle = `rgba(220, 38, 38, ${alpha})`;
        ctx.fillRect(x - 1, y, d.w + 2, d.h);
        ctx.fillRect(x, y - 1, d.w, d.h + 2);
        // Deep dark blood core
        ctx.fillStyle = `rgba(127, 29, 29, ${alpha})`;
        ctx.fillRect(x, y, Math.max(2, d.w - 1), Math.max(1, d.h));
        // Satellite micro-drops
        if (d.drops) {
          ctx.fillStyle = `rgba(185, 28, 28, ${alpha})`;
          for (const dr of d.drops) {
            ctx.fillRect(x + dr[0], y + dr[1], dr[2], dr[2]);
          }
        }
      }
    }

    renderScorchMarks(ctx, marks) {
      for (const m of marks) {
        const a = Math.min(0.7, m.life / 160);
        ctx.fillStyle = `rgba(15, 23, 42, ${a})`;
        ctx.beginPath();
        ctx.ellipse(m.x, m.y, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(51, 65, 85, ${a * 0.7})`;
        ctx.beginPath();
        ctx.ellipse(m.x, m.y, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    renderPuddles(ctx, game) {
      const f = game.frame;
      for (const pud of game.puddles) {
        ctx.save();
        // Wet dark mud halo
        ctx.beginPath();
        ctx.ellipse(pud.x, pud.y, pud.rx + 6, pud.ry + 3.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(67, 44, 28, 0.65)';
        ctx.fill();

        // Deep-to-turquoise reflective water gradient
        const grad = ctx.createRadialGradient(
          pud.x - pud.rx * 0.22, pud.y - pud.ry * 0.25, 4,
          pud.x, pud.y, pud.rx
        );
        if (pud.electrified > 0 && (f >> 1) % 2 === 0) {
          grad.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
          grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.9)');
          grad.addColorStop(1, 'rgba(2, 132, 199, 0.8)');
        } else {
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
          grad.addColorStop(0.55, 'rgba(29, 78, 216, 0.76)');
          grad.addColorStop(1, 'rgba(15, 23, 42, 0.82)');
        }
        ctx.beginPath();
        ctx.ellipse(pud.x, pud.y, pud.rx, pud.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Animated water surface shimmer streaks
        ctx.fillStyle = 'rgba(224, 242, 254, 0.32)';
        const shim = Math.sin(f * 0.08 + pud.x) * 6;
        ctx.beginPath();
        ctx.ellipse(pud.x - 10 + shim, pud.y - 4, pud.rx * 0.36, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(pud.x + 12 - shim * 0.6, pud.y + 4, pud.rx * 0.22, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dual concentric rain ripples
        ctx.strokeStyle = pud.electrified > 0 ? '#fef08a' : 'rgba(186, 230, 253, 0.55)';
        ctx.lineWidth = 1.1;
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const prog = ((f * 0.55 + pud.x + rIdx * 24) % pud.rx) / pud.rx;
          ctx.globalAlpha = 1 - prog;
          ctx.beginPath();
          ctx.ellipse(pud.x + (rIdx ? 10 : -8), pud.y + (rIdx ? 3 : -2), prog * pud.rx * 0.65, prog * pud.ry * 0.65, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Crackling electric arcs across electrified water!
        if (pud.electrified > 0) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          for (let a = 0; a < 3; a++) {
            const x1 = pud.x + (Math.random() - 0.5) * pud.rx * 1.4;
            const y1 = pud.y + (Math.random() - 0.5) * pud.ry * 1.2;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 + (Math.random() - 0.5) * 18, y1 + (Math.random() - 0.5) * 10);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    renderLightningTargets(ctx, game) {
      const f = game.frame;
      for (const lt of game.lightningTargets) {
        const prog = 1 - lt.timer / lt.maxTimer;
        ctx.save();
        // Pulsing danger zone ellipse on the grass
        ctx.strokeStyle = (f >> 2) % 2 === 0 ? '#fde047' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(lt.x, lt.y, 26 * (1 - prog * 0.35), 11 * (1 - prog * 0.35), 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(56, 189, 248, ${0.15 + prog * 0.35})`;
        ctx.beginPath();
        ctx.ellipse(lt.x, lt.y, 20, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Rising static sparks telegraphing the strike
        for (let i = 0; i < 4; i++) {
          const sx = lt.x + Math.sin(f * 0.45 + i * 1.7) * 14;
          const sy = lt.y - ((f * 2.5 + i * 10) % 34);
          ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#38bdf8';
          ctx.fillRect(Math.round(sx), Math.round(sy), 2, 4);
        }
        ctx.restore();
      }
    }

    renderGoalBack(ctx, game, isLeft) {
      const { PITCH_LEFT, PITCH_RIGHT, GOAL_TOP, GOAL_BOTTOM, GOAL_HEIGHT, GOAL_DEPTH } = this.cfg;
      const gx = isLeft ? PITCH_LEFT - GOAL_DEPTH : PITCH_RIGHT;
      const ripple = isLeft ? game.netRippleLeft : game.netRippleRight;
      const bulge = Math.sin(game.frame * 0.55) * ripple * (isLeft ? -1 : 1);

      // Dark interior shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(gx, GOAL_TOP - GOAL_HEIGHT, GOAL_DEPTH, (GOAL_BOTTOM - GOAL_TOP) + GOAL_HEIGHT);

      // Back steel stanchions
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const backX = isLeft ? gx : gx + GOAL_DEPTH;
      ctx.moveTo(backX, GOAL_TOP);
      ctx.lineTo(backX, GOAL_TOP - GOAL_HEIGHT + 4);
      ctx.lineTo(backX, GOAL_BOTTOM - GOAL_HEIGHT + 4);
      ctx.lineTo(backX, GOAL_BOTTOM);
      ctx.stroke();

      // Detailed diamond/grid mesh with dynamic wave deformation on goal!
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.58)';
      ctx.lineWidth = 1;
      for (let x = gx; x <= gx + GOAL_DEPTH; x += 5) {
        ctx.beginPath();
        ctx.moveTo(x, GOAL_TOP - GOAL_HEIGHT);
        ctx.quadraticCurveTo(x + bulge, (GOAL_TOP + GOAL_BOTTOM - GOAL_HEIGHT) / 2, x, GOAL_BOTTOM);
        ctx.stroke();
      }
      for (let y = GOAL_TOP - GOAL_HEIGHT; y <= GOAL_BOTTOM; y += 6) {
        const yFactor = Math.sin(((y - (GOAL_TOP - GOAL_HEIGHT)) / ((GOAL_BOTTOM - GOAL_TOP) + GOAL_HEIGHT)) * Math.PI);
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.quadraticCurveTo(gx + GOAL_DEPTH / 2 + bulge * yFactor, y + bulge * 0.35, gx + GOAL_DEPTH, y);
        ctx.stroke();
      }
    }

    renderGoalFront(ctx, game, isLeft) {
      const { PITCH_LEFT, PITCH_RIGHT, GOAL_TOP, GOAL_BOTTOM, GOAL_HEIGHT, GOAL_DEPTH } = this.cfg;
      const postX = isLeft ? PITCH_LEFT : PITCH_RIGHT;
      const backX = isLeft ? PITCH_LEFT - GOAL_DEPTH : PITCH_RIGHT + GOAL_DEPTH;

      // Ground shadow of posts
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(postX - 2, GOAL_TOP, 5, 4);
      ctx.fillRect(postX - 2, GOAL_BOTTOM, 5, 4);

      // Side top roof supports
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(postX, GOAL_TOP - GOAL_HEIGHT);
      ctx.lineTo(backX, GOAL_TOP - GOAL_HEIGHT + 4);
      ctx.moveTo(postX, GOAL_BOTTOM - GOAL_HEIGHT);
      ctx.lineTo(backX, GOAL_BOTTOM - GOAL_HEIGHT + 4);
      ctx.stroke();

      // Thick 3D metallic posts & crossbar (outer dark outline + white core + highlight)
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(postX, GOAL_TOP);
      ctx.lineTo(postX, GOAL_TOP - GOAL_HEIGHT);
      ctx.lineTo(postX, GOAL_BOTTOM - GOAL_HEIGHT);
      ctx.lineTo(postX, GOAL_BOTTOM);
      ctx.stroke();

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(postX, GOAL_TOP);
      ctx.lineTo(postX, GOAL_TOP - GOAL_HEIGHT);
      ctx.lineTo(postX, GOAL_BOTTOM - GOAL_HEIGHT);
      ctx.lineTo(postX, GOAL_BOTTOM);
      ctx.stroke();
    }

    _pill(ctx, x, y, w, h, r, fill, stroke = '#0f172a', lw = 1.4) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    }

    _drawProfessionTorso(ctx, p, bobY, jersey) {
      const prof = p.team.profession;
      const isBuilder = prof === 'builder';
      const tw = isBuilder ? 16 : 14;
      const tx = -tw / 2;

      // Firefighter yellow oxygen tank strapped to back!
      if (prof === 'firefighter') {
        this._pill(ctx, -11, -22 - bobY, 5, 11, 2.2, '#facc15', '#0f172a', 1.2);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-10, -24 - bobY, 3, 2);
      }

      // Rounded athletic torso
      this._pill(ctx, tx, -22 - bobY, tw, 12, 4.5, jersey, '#0f172a', 1.5);

      // Soft inner torso shading
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(tx + 3, -16 - bobY, 2.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (prof === 'firefighter') {
        // Heavy coat bottom flare + neon reflective bands
        this._pill(ctx, -7, -14 - bobY, 14, 5, 2, jersey, '#0f172a', 1.1);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-6, -15 - bobY, 12, 2);
        ctx.fillRect(-6, -19 - bobY, 12, 1.5);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-1, -21 - bobY, 2, 10);
      } else if (prof === 'doctor') {
        // Blue scrubs V-neck under flowing white lab coat
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.moveTo(-3, -21 - bobY);
        ctx.lineTo(3, -21 - bobY);
        ctx.lineTo(2, -11 - bobY);
        ctx.lineTo(-2, -11 - bobY);
        ctx.closePath();
        ctx.fill();
        // Flowing lab coat tails
        this._pill(ctx, -7, -13 - bobY, 5, 6, 1.5, '#f8fafc', '#0f172a', 1);
        this._pill(ctx, 2, -13 - bobY, 5, 6, 1.5, '#f8fafc', '#0f172a', 1);
        // Red cross badge
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(2, -18 - bobY, 4, 1.8);
        ctx.fillRect(3.1, -19 - bobY, 1.8, 3.8);
        // Curved stethoscope with silver bell!
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -19 - bobY, 4, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.arc(0, -14.5 - bobY, 1.8, 0, Math.PI * 2); ctx.fill();
      } else if (prof === 'builder') {
        // High-vis vest + denim overall straps + brass buttons + belt hammer!
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-7, -15 - bobY, 14, 2);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(-5, -21 - bobY, 2.5, 10);
        ctx.fillRect(2.5, -21 - bobY, 2.5, 10);
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(-3.8, -16 - bobY, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(3.8, -16 - bobY, 1.2, 0, Math.PI * 2); ctx.fill();
      } else if (prof === 'chef') {
        // Double-breasted buttons + red neckerchief bow + white apron!
        this._pill(ctx, -6, -13 - bobY, 12, 6, 2, '#f8fafc', '#0f172a', 1);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(-4, -21 - bobY);
        ctx.lineTo(4, -21 - bobY);
        ctx.lineTo(1, -17.5 - bobY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-2, -17 - bobY, 1.4, 1.4);
        ctx.fillRect(1.5, -17 - bobY, 1.4, 1.4);
        ctx.fillRect(-2, -14.5 - bobY, 1.4, 1.4);
        ctx.fillRect(1.5, -14.5 - bobY, 1.4, 1.4);
      } else if (prof === 'police') {
        // Gold shoulder epaulets + dark tie + shiny gold badge + utility belt
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-7, -21 - bobY, 3, 1.8);
        ctx.fillRect(4, -21 - bobY, 3, 1.8);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(-1, -21 - bobY);
        ctx.lineTo(1, -21 - bobY);
        ctx.lineTo(1.4, -14 - bobY);
        ctx.lineTo(0, -13 - bobY);
        ctx.lineTo(-1.4, -14 - bobY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(3.5, -18 - bobY, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-6.5, -13 - bobY, 13, 2);
      } else if (prof === 'electrician') {
        // Blue coveralls + lightning chest emblem + leather tool belt
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(2, -20 - bobY);
        ctx.lineTo(0, -17 - bobY);
        ctx.lineTo(2.2, -17 - bobY);
        ctx.lineTo(0.8, -14 - bobY);
        ctx.lineTo(4, -17.5 - bobY);
        ctx.lineTo(1.8, -17.5 - bobY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-6.5, -13 - bobY, 13, 2.2);
      }

      // Blood splatters on uniform when heavily damaged
      if (p.damageLevel >= 2) {
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath(); ctx.arc(-2, -17 - bobY, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(3, -15 - bobY, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      if (p.damageLevel >= 3) {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(0, -18 - bobY, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-4, -15 - bobY, 1.9, 0, Math.PI * 2); ctx.fill();
      }
    }

    _drawProfessionHeadgear(ctx, p, bobY, frame) {
      const prof = p.team.profession;
      if (prof === 'firefighter') {
        // Curved classic fire helmet with crest ridge & long back neck-guard!
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -32 - bobY, 8.2, Math.PI, 0);
        ctx.lineTo(10.5, -31.5 - bobY);
        ctx.lineTo(-11.5, -30.5 - bobY); // long back neck guard!
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Top crest & golden shield
        this._pill(ctx, -2, -41.5 - bobY, 4.5, 4, 1.5, '#ef4444', '#0f172a', 1);
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(3.5, -34.5 - bobY, 2.3, 0, Math.PI * 2); ctx.fill();
      } else if (prof === 'doctor') {
        // Rounded surgical dome cap + shiny circular head-mirror!
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, -32 - bobY, 8, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Silver circular reflector mirror
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.arc(4.5, -34 - bobY, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(4, -34.8 - bobY, 1.1, 0, Math.PI * 2); ctx.fill();
      } else if (prof === 'builder') {
        // Curved yellow hard-hat with top rib & front visor!
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -32 - bobY, 8.4, Math.PI, 0);
        ctx.lineTo(11, -31.8 - bobY);
        ctx.lineTo(-9, -31.8 - bobY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.ellipse(0, -37.5 - bobY, 2.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      } else if (prof === 'chef') {
        // Puffy cloud-shaped pleated white chef toque that bounces!
        const w = Math.sin(frame * 0.25 + p.x * 0.1) * 1.1;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        // Hat band
        this._pill(ctx, -7, -36 - bobY, 14, 5, 1.5, '#f8fafc', '#0f172a', 1.3);
        // 3 puffy cloud domes on top
        ctx.beginPath();
        ctx.arc(-4.5 + w, -38.5 - bobY, 4.4, 0, Math.PI * 2);
        ctx.arc(0.5 + w, -40.5 - bobY, 5.2, 0, Math.PI * 2);
        ctx.arc(5 + w, -38.2 - bobY, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Clean inner white fill to blend puffs
        ctx.beginPath();
        ctx.arc(-4 + w, -38.2 - bobY, 3.6, 0, Math.PI * 2);
        ctx.arc(0.5 + w, -39.8 - bobY, 4.4, 0, Math.PI * 2);
        ctx.arc(4.5 + w, -38 - bobY, 3.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (prof === 'police') {
        // Peaked officer cap with angled crown, shiny black visor & gold star
        ctx.fillStyle = '#1e3a8a';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-8, -32 - bobY);
        ctx.quadraticCurveTo(-9, -39 - bobY, 1, -39.5 - bobY);
        ctx.quadraticCurveTo(9.5, -39 - bobY, 8.5, -32 - bobY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Shiny black peak visor
        this._pill(ctx, 1, -33 - bobY, 9.5, 2.8, 1.2, '#020617', '#0f172a', 1);
        // Gold emblem star
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(2.5, -35.8 - bobY, 1.8, 0, Math.PI * 2); ctx.fill();
      } else if (prof === 'electrician') {
        // Wild spiky electrified hair + round safety goggles perched on forehead!
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-7, -32 - bobY);
        ctx.lineTo(-10, -37 - bobY);
        ctx.lineTo(-5, -36 - bobY);
        ctx.lineTo(-4, -42 - bobY);
        ctx.lineTo(0, -37.5 - bobY);
        ctx.lineTo(4, -42 - bobY);
        ctx.lineTo(5, -36.5 - bobY);
        ctx.lineTo(10, -38 - bobY);
        ctx.lineTo(7, -32 - bobY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Round safety goggles!
        ctx.fillStyle = '#0284c7';
        ctx.beginPath(); ctx.arc(0.5, -33.2 - bobY, 3.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(5.5, -33.2 - bobY, 3.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath(); ctx.arc(0.5, -33.2 - bobY, 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(5.5, -33.2 - bobY, 1.9, 0, Math.PI * 2); ctx.fill();
      }
    }

    _getMemberProfile(p) {
      const idx = p.memberIdx || 0;
      const skins = [p.team.skin, '#f9d5b5', '#c8875b', '#e7b387'];
      const hairs = [p.team.hair, '#7c2d12', '#0f172a', '#d97706'];
      const builds = [
        { sx: 1.0, sy: 1.0, trait: 'captain' },  // #10 Captain
        { sx: 0.94, sy: 0.97, trait: 'band' },   // #7 Speedy MF with nose strip
        { sx: 1.13, sy: 1.05, trait: 'tank' },   // #4 Muscular DF with beard
        { sx: 1.02, sy: 1.06, trait: 'gk' }      // #1 Tall GK with oversized gloves
      ];
      const b = builds[idx % builds.length];
      return {
        skin: skins[idx % skins.length],
        hair: hairs[idx % hairs.length],
        sx: b.sx,
        sy: b.sy,
        trait: b.trait
      };
    }

    _getSwingAnim(p) {
      const prog = Math.max(0, Math.min(1, (22 - (p.stateTimer || 0)) / 22));
      let armAngle = 0;
      let torsoLean = 0;
      let striking = false;
      if (prog < 0.28) {
        // Phase 1: Wind-up (pull arm & torso back/up!)
        const t = prog / 0.28;
        const ease = 1 - Math.pow(1 - t, 2);
        armAngle = -1.65 * ease;
        torsoLean = -0.18 * ease;
      } else if (prog < 0.58) {
        // Phase 2: Fast downward/forward Strike!
        const t = (prog - 0.28) / 0.30;
        const ease = t * t * (3 - 2 * t);
        armAngle = -1.65 + 2.55 * ease; // -1.65 -> +0.90 rad
        torsoLean = -0.18 + 0.44 * ease; // leans forward into the chop!
        striking = true;
      } else {
        // Phase 3: Follow-through & recovery
        const t = (prog - 0.58) / 0.42;
        armAngle = 0.90 * (1 - t);
        torsoLean = 0.26 * (1 - t);
      }
      return { armAngle, torsoLean, striking };
    }

    _drawProfessionTool(ctx, p, bobY, frame, jersey, skin, anim) {
      const tool = p.team.punchTool;
      const { armAngle, striking } = anim;

      ctx.save();
      // Pivot right from the shoulder joint so sleeve + arm + fist + weapon move as ONE natural limb!
      ctx.translate(2, -19 - bobY);
      ctx.rotate(armAngle);

      // Articulated sleeve + forearm + gripping fist
      this._pill(ctx, -1, -2.4, 10.5, 4.8, 2.2, skin, '#0f172a', 1.2);
      this._pill(ctx, -1, -2.4, 5.5, 4.8, 2, jersey, '#0f172a', 1.1);
      // Gripping fist at the handle
      ctx.fillStyle = p.team.profession === 'electrician' ? '#facc15' : skin;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(9.2, 0, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      if (tool === 'axe') {
        // Sculpted Firefighter Axe: curved wooden handle + red head + curved razor silver blade + rear pickaxe spike!
        this._pill(ctx, 5, -1.8, 17, 3.4, 1.4, '#92400e', '#0f172a', 1.1);
        // Rear pickaxe spike
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(18, -2);
        ctx.lineTo(15, -9);
        ctx.lineTo(20, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Red axe body + curved crescent silver blade facing the chop!
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(17, -2);
        ctx.lineTo(23, -2);
        ctx.quadraticCurveTo(25, 6, 20, 11);
        ctx.quadraticCurveTo(15, 8, 16, 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gleaming curved razor edge
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(22.5, 1);
        ctx.quadraticCurveTo(24.2, 6.5, 19.8, 10.2);
        ctx.stroke();
        // Dramatic curved slash smear ONLY during the strike phase!
        if (striking) {
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
          ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(4, 0, 22, -1.35, 0.35); ctx.stroke();
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(4, 0, 19, -1.2, 0.25); ctx.stroke();
        }
      } else if (tool === 'defib') {
        this._pill(ctx, 8, -7, 8, 5, 1.8, '#f8fafc', '#0284c7', 1.3);
        this._pill(ctx, 8, 2, 8, 5, 1.8, '#f8fafc', '#0284c7', 1.3);
        if (striking) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(16, -4); ctx.lineTo(25, 0 + (frame % 4)); ctx.lineTo(16, 4); ctx.stroke();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      } else if (tool === 'hammer') {
        this._pill(ctx, 5, -1.8, 17, 3.6, 1.4, '#92400e', '#0f172a', 1.1);
        this._pill(ctx, 16, -8.5, 9, 17, 2.5, '#475569', '#0f172a', 1.4);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(18, -7, 5, 4);
        if (striking) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(4, 0, 22, -1.25, 0.3); ctx.stroke();
        }
      } else if (tool === 'pan') {
        this._pill(ctx, 6, -1.6, 9, 3, 1.2, '#1e293b', '#0f172a', 1.1);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(19, 0, 8.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.arc(19, 0, 6.2, 0, Math.PI * 2); ctx.fill();
        if (striking) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
          ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.arc(6, 0, 21, -1.2, 0.35); ctx.stroke();
        }
      } else if (tool === 'baton') {
        this._pill(ctx, 6, -2, 20, 4.2, 1.8, '#0f172a', '#475569', 1.2);
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(17, -2.2, 5, 4.4);
        if (striking) {
          ctx.strokeStyle = (frame >> 1) % 2 === 0 ? 'rgba(59,130,246,0.9)' : 'rgba(239,68,68,0.9)';
          ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(5, 0, 21, -1.2, 0.3); ctx.stroke();
        }
      } else if (tool === 'wrench') {
        this._pill(ctx, 6, -2, 15, 4, 1.4, '#cbd5e1', '#0f172a', 1.2);
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(21, 0, 6.5, 0.45, Math.PI * 2 - 0.45); ctx.lineTo(21, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (striking) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(6, 0, 22, -1.15, 0.35); ctx.stroke();
        }
      }
      ctx.restore();
    }

    _renderFullBodySlide(ctx, p, frame, profStyle, jersey) {
      ctx.scale(p.facing, 1);

      // Dense turf skid streaks & kicked-up grass behind sliding body!
      const sOff = (frame % 4) * 3.5;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.fillRect(-35 - sOff, -5, 16, 2);
      ctx.fillRect(-30 - sOff, -2, 14, 2);
      ctx.fillStyle = 'rgba(134, 239, 172, 0.78)';
      ctx.fillRect(-26 - sOff, -3.5, 11, 2.2);
      ctx.fillRect(-18 - sOff, -1, 8, 2);

      // Rear arm sliding flat on the grass behind shoulder for balance
      this._pill(ctx, -23, -7.5, 11, 4.0, 1.8, profStyle.skin, '#0f172a', 1.2);
      this._pill(ctx, -18, -7.5, 6, 4.0, 1.6, jersey, '#0f172a', 1.1);

      // Rear leg folded flat along the turf
      this._pill(ctx, -2, -5.5, 11, 4.4, 2, profStyle.skin, '#0f172a', 1.2);
      this._pill(ctx, 6, -5.2, 6, 3.8, 1.6, '#0f172a', '#0f172a', 1);

      // Horizontal full-body torso lying flat along the pitch!
      this._pill(ctx, -16, -11.5, 16, 8.2, 3.8, jersey, '#0f172a', 1.5);
      // Profession horizontal uniform accent stripes
      const prof = p.team.profession;
      if (prof === 'firefighter') {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-13, -10.5, 2, 6.2);
        ctx.fillRect(-7, -10.5, 2, 6.2);
      } else if (prof === 'doctor') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-10, -8.5, 4, 1.6);
        ctx.fillRect(-8.8, -9.6, 1.6, 3.8);
      } else if (prof === 'builder') {
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(-14, -10, 11, 2);
        ctx.fillRect(-14, -6.5, 11, 2);
      } else if (prof === 'police') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(-11, -8, 1.8, 0, Math.PI * 2); ctx.fill();
      } else if (prof === 'electrician') {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-12, -8.5, 5, 2);
      }

      // Horizontal shorts connecting torso to legs
      this._pill(ctx, -2.5, -11, 8.2, 7.6, 2.4, p.team.shorts, '#0f172a', 1.3);

      // Fully extended front tackling leg skimming straight along the grass!
      this._pill(ctx, 4, -9.6, 17, 4.6, 2, profStyle.skin, '#0f172a', 1.3);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(11.5, -8.7, 5.5, 2.8);
      ctx.fillStyle = jersey;
      ctx.fillRect(11.5, -8.7, 2, 2.8);
      // Upright cleat sliding forward with golden studs!
      this._pill(ctx, 18.5, -11.6, 5.4, 7.0, 1.8, '#0f172a', '#0f172a', 1);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(23.8, -10.6, 2.2, 1.4);
      ctx.fillRect(23.8, -7.2, 2.2, 1.4);

      // Front arm + profession slide tackle effect projecting forward!
      this._pill(ctx, -8, -14, 10, 4.0, 1.8, profStyle.skin, '#0f172a', 1.2);
      this._pill(ctx, -8, -14, 5.2, 4.0, 1.6, jersey, '#0f172a', 1.1);
      const eff = p.team.tackleEffect;
      if (eff === 'foam') {
        this._pill(ctx, 1, -14.5, 8, 3.6, 1.4, '#475569', '#0f172a', 1.1);
        ctx.fillStyle = 'rgba(224,242,254,0.92)';
        ctx.beginPath(); ctx.arc(13, -13, 5, 0, Math.PI * 2); ctx.arc(19, -13, 3.6, 0, Math.PI * 2); ctx.fill();
      } else if (eff === 'scalpel') {
        this._pill(ctx, 2, -14, 12, 2.2, 1, '#f8fafc', '#0f172a', 0.8);
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(11, -10, 10, -0.9, 0.8); ctx.stroke();
      } else if (eff === 'cement') {
        this._pill(ctx, 1, -13.5, 10, 2.6, 1, '#92400e', '#0f172a', 1);
        this._pill(ctx, 10, -16.5, 7, 8.5, 2, '#94a3b8', '#0f172a', 1.2);
      } else if (eff === 'oil') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.ellipse(14, -7.5, 8, 3.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(15, -11.5, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(16, -11.5, 1.8, 0, Math.PI * 2); ctx.fill();
      } else if (eff === 'shield') {
        this._pill(ctx, 8, -21, 5.8, 17, 2, 'rgba(147, 197, 253, 0.8)', '#1e3a8a', 1.8);
        ctx.fillStyle = (frame >> 1) % 2 === 0 ? '#ef4444' : '#3b82f6';
        ctx.fillRect(9.1, -18, 3.6, 3);
      } else if (eff === 'sparks') {
        this._pill(ctx, 1, -14, 9, 2.8, 1, '#1e293b', '#0f172a', 1);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(10, -13); ctx.lineTo(16, -17 + (frame % 4)); ctx.lineTo(22, -10); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(16, -14, 2.5, 0, Math.PI * 2); ctx.fill();
      }

      // Head positioned low near the grass, upright and locked forward!
      ctx.save();
      ctx.translate(-15.5, 13.5);
      ctx.fillStyle = profStyle.skin;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, -27.2, 8.0, 7.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = profStyle.hair;
      ctx.beginPath(); ctx.ellipse(-5.6, -29.4, 2.2, 3.0, 0.15, 0, Math.PI * 2); ctx.fill();
      this._drawProfessionHeadgear(ctx, p, 0, frame);
      // Fierce eyes looking straight ahead
      if (prof === 'police') {
        this._pill(ctx, -1.5, -29, 4.6, 3.0, 1.1, '#020617', '#475569', 0.9);
        this._pill(ctx, 3.4, -29, 4.6, 3.0, 1.1, '#020617', '#475569', 0.9);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(1, -27, 1.9, 1.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(5.2, -27, 1.8, 1.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(1.6, -27, 1.1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(5.7, -27, 1.1, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    renderPlayer(ctx, game, p) {
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      const z = Math.round(p.z);
      const frame = game.frame;
      const profStyle = this._getMemberProfile(p);
      const isFullSlide = p.state === 'tackle' && (p.stateTimer || 0) > 2;

      // Ground shadow (elongated horizontal shadow when sliding full-body on turf!)
      const shadowScale = Math.max(0.48, 1 - z / 95);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      if (isFullSlide) {
        ctx.ellipse(x + p.facing * 2, y + 2, 21 * profStyle.sx, 4.8, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(x, y + 2, 10.5 * shadowScale * profStyle.sx, 4.2 * shadowScale, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // Controlled indicator arrow
      if (p.controlled) {
        const bob = Math.sin(frame * 0.22) * 2;
        const arrowTop = isFullSlide ? 26 : 40;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(x, y - z - arrowTop + bob);
        ctx.lineTo(x - 5.5, y - z - (arrowTop + 7) + bob);
        ctx.lineTo(x + 5.5, y - z - (arrowTop + 7) + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.teamIdx === 0 ? '#facc15' : '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(x, y - z - (arrowTop + 1.5) + bob);
        ctx.lineTo(x - 3.8, y - z - (arrowTop + 6) + bob);
        ctx.lineTo(x + 3.8, y - z - (arrowTop + 6) + bob);
        ctx.closePath();
        ctx.fill();
      }

      ctx.save();
      ctx.translate(x, y - z);

      // Subtle landing squash & airborne vertical stretch for natural weight!
      let stretchX = 1.0;
      let stretchY = 1.0;
      const isNaturalJump = p.z > 0 && p.state === 'jump';
      if (p.landSquash > 0 && p.z === 0) {
        const sq = p.landSquash / 6;
        stretchX = 1 + sq * 0.11;
        stretchY = 1 - sq * 0.09;
      } else if (isNaturalJump) {
        if (p.vz > 0.8) {
          stretchX = 0.95;
          stretchY = 1.07;
        } else if (p.vz < -0.8) {
          stretchX = 0.97;
          stretchY = 1.04;
        }
      }
      ctx.scale(0.84 * profStyle.sx * stretchX, 0.84 * profStyle.sy * stretchY);

      // Electric shock skeleton flash!
      if (p.shockTimer > 0 && (frame >> 1) % 2 === 0) {
        ctx.fillStyle = '#020617';
        ctx.beginPath(); ctx.ellipse(0, -18, 8, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(0, -27, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#020617';
        ctx.fillRect(-3, -29, 2, 2.5);
        ctx.fillRect(1, -29, 2, 2.5);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-1, -21, 2, 13);
        ctx.fillRect(-5, -19, 10, 2);
        ctx.fillRect(-5, -16, 10, 2);
        ctx.fillRect(-4, -13, 8, 2);
        ctx.restore();
        return;
      }

      // Dedicated Full-Body Horizontal Ground Slide Pose (no spinning/tilting!)
      if (isFullSlide) {
        const jersey = p.role === 'gk' ? p.team.gkColor : p.team.jersey;
        this._renderFullBodySlide(ctx, p, frame, profStyle, jersey);
        ctx.restore();
        return;
      }

      // Dynamic pose rotations
      const isSlideTackle = p.state === 'tackle';
      const isPunching = p.state === 'punch' || p.state === 'air_punch';
      const isAirKick = p.state === 'air_kick';
      const isGkRush = p.state === 'gk_rush';
      const isGkPunch = p.state === 'gk_punch';
      const airStyle = p.airStyle || null;
      const swingAnim = isPunching ? this._getSwingAnim(p) : null;

      // Grounded 3-phase realistic football slide tackle (drop -> low hip slide -> stand-up recovery)
      let slideFactor = 0;
      if (isSlideTackle) {
        const tProg = Math.max(0, Math.min(1, (20 - (p.stateTimer || 0)) / 20));
        if (tProg < 0.18) {
          const t = tProg / 0.18;
          slideFactor = 1 - Math.pow(1 - t, 2);
        } else if (tProg < 0.74) {
          slideFactor = 1;
        } else {
          const t = (tProg - 0.74) / 0.26;
          slideFactor = Math.max(0, 1 - t * t);
        }
      }

      const isSpinAttack = (isAirKick && airStyle === 'spin_kick') ||
        (p.state === 'air_punch' && (airStyle === 'axe_spin' || airStyle === 'hammer_spin' || airStyle === 'pan_smash'));

      if (p.state === 'bicycle') {
        ctx.rotate(p.facing * (-1.9 - Math.sin(p.stateTimer * 0.25) * 0.4));
      } else if (p.stunTimer > 0) {
        ctx.rotate(p.facing * -1.45);
      } else if (isSlideTackle) {
        // Pure horizontal ground slide — NO body rotation/spinning! Just drop smoothly onto the turf.
        ctx.translate(0, 6.8 * slideFactor);
      } else if (isSpinAttack) {
        // Full 360-degree mid-air hurricane spin!
        const spinProg = (24 - (p.stateTimer || 0)) / 24;
        ctx.translate(0, -14);
        ctx.rotate(p.facing * spinProg * Math.PI * 2.4);
        ctx.translate(0, 14);
      } else if (isAirKick && airStyle === 'knee_dive') {
        // Diagonal diving knee strike leaning aggressively forward-down!
        ctx.rotate(p.facing * 0.48);
      } else if (isAirKick) {
        // Classic Kunio-kun Flying Jump Kick: reclined back mid-air!
        ctx.rotate(p.facing * -0.46);
      } else if (isPunching) {
        ctx.rotate(p.facing * (airStyle === 'pistol_shot' ? -0.1 : swingAnim.torsoLean));
      } else if (isGkRush) {
        ctx.rotate(p.facing * 0.34);
      } else if (isGkPunch) {
        ctx.rotate(p.facing * 0.24);
      } else if (isNaturalJump) {
        const jumpTilt = p.vz > 0.8 ? 0.1 : (p.vz < -0.8 ? -0.07 : 0.02);
        ctx.rotate(p.facing * jumpTilt);
      } else if (p.state === 'dive') {
        ctx.translate(0, 4);
        ctx.rotate(p.facing * 1.32);
      } else if (p.state === 'run') {
        ctx.rotate(p.facing * (p.sprinting ? 0.2 : 0.09));
      } else if (p.state === 'walk' || (p.exhausted && p.state === 'idle')) {
        // Tired hunched posture while walking / catching breath after turbo exhaustion!
        ctx.rotate(p.facing * 0.14);
      }

      ctx.scale(p.facing, 1);

      // Special aura rings for GK Rush, Electric Air Discharge, and Spinning Cyclone attacks!
      if (isGkRush) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(10, -14, 15, -1.1, 1.1); ctx.stroke();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(14, -14, 18, -0.85, 0.85); ctx.stroke();
      } else if (p.state === 'air_punch' && airStyle === 'air_thunder') {
        ctx.strokeStyle = (frame % 2 === 0) ? '#38bdf8' : '#fef08a';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, -16, 18 + (frame % 4), 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a = frame * 0.4 + k * (Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 10, -16 + Math.sin(a) * 10);
          ctx.lineTo(Math.cos(a + 0.3) * 21, -16 + Math.sin(a + 0.3) * 21);
          ctx.stroke();
        }
      } else if (isSpinAttack) {
        ctx.strokeStyle = airStyle === 'axe_spin' ? 'rgba(239, 68, 68, 0.85)' : 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(0, -14, 19, 0, Math.PI * 1.5); ctx.stroke();
      }

      // Ground turf skid & speed streaks while sliding horizontally!
      if (isSlideTackle && slideFactor > 0.35) {
        const sOff = (frame % 4) * 3;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(-26 - sOff, -5, 14, 2);
        ctx.fillRect(-22 - sOff, -2, 12, 2);
        ctx.fillStyle = 'rgba(134, 239, 172, 0.65)';
        ctx.fillRect(-19 - sOff, -3.5, 9, 2);
      }

      // Trailing sprint speed lines! (Never shown when exhausted!)
      if (p.sprinting && p.state === 'run' && !p.exhausted) {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
        const off = (frame % 4) * 2.5;
        ctx.fillRect(-20 - off, -27, 10, 2);
        ctx.fillRect(-24 - off, -19, 13, 2);
        ctx.fillRect(-19 - off, -11, 9, 2);
      }

      const isWalking = p.state === 'walk';
      const isMoving = p.state === 'run' || isWalking;
      const stride = isMoving ? Math.sin(p.animTimer * 1.15) : 0;
      const legSwing = Math.round(stride * (isWalking ? 2.8 : 5.5));
      const bobY = isMoving
        ? Math.abs(Math.round(Math.cos(p.animTimer * 1.15) * (isWalking ? 0.9 : 1.6)))
        : (p.state === 'idle' ? Math.round(Math.sin(frame * (p.exhausted ? 0.24 : 0.1)) * (p.exhausted ? 1.1 : 0.6)) : 0);
      const jersey = p.role === 'gk' ? p.team.gkColor : p.team.jersey;

      // Back arm (rounded sleeve + forearm)
      if (isSlideTackle) {
        // Rear arm angled back touching the turf behind the hip while sliding!
        this._pill(ctx, -13.5, -14.5, 8.5, 4, 1.8, profStyle.skin, '#0f172a', 1.2);
        this._pill(ctx, -10.5, -14.5, 5, 4, 1.6, jersey, '#0f172a', 1.1);
      } else if (isAirKick) {
        this._pill(ctx, -13, -16, 7.5, 4, 1.8, profStyle.skin, '#0f172a', 1.2);
      } else if (p.state === 'dive') {
        // Outstretched diving GK arm!
        this._pill(ctx, 2, -28, 4.8, 12, 2, '#f8fafc', '#0f172a', 1.2);
      } else if (isNaturalJump) {
        const armLift = p.vz > 0.8 ? -5 : (p.vz < -0.8 ? -2 : -3.5);
        this._pill(ctx, -10.5, -20 + armLift, 4.4, 8, 2, profStyle.skin, '#0f172a', 1.2);
        this._pill(ctx, -10.5, -20 + armLift, 4.4, 4.2, 1.8, jersey, '#0f172a', 1.1);
      } else {
        const bArmX = -9 - Math.round(stride * 3.5);
        this._pill(ctx, bArmX, -20 - bobY, 4.2, 8.5, 2, profStyle.skin, '#0f172a', 1.2);
        this._pill(ctx, bArmX, -20 - bobY, 4.2, 4.5, 1.8, jersey, '#0f172a', 1.1);
      }

      // Articulated Rounded Legs + Socks + Curved Boots/Cleats
      if (isAirKick && airStyle === 'knee_dive') {
        // Diagonal Diving Knee Strike: trailing leg back, front knee thrust forward!
        this._pill(ctx, -9, -8, 6.5, 4.4, 2, profStyle.skin, '#0f172a', 1.2);
        this._pill(ctx, 1, -11, 9.5, 5.2, 2.2, profStyle.skin, '#0f172a', 1.3); // thrust knee
        this._pill(ctx, 4.5, -6.5, 4.8, 6.5, 2, '#f8fafc', '#0f172a', 1.2); // bent shin tucked back
        this._pill(ctx, 3, -1.5, 6.5, 3.6, 1.6, '#0f172a', '#0f172a', 1);
        // Fiery orange impact cone in front of knee!
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.95)';
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(12, -8, 8, -0.9, 0.9); ctx.stroke();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(15, -8, 11.5, -0.75, 0.75); ctx.stroke();
      } else if (isSlideTackle) {
        // True horizontal ground-skimming slide tackle: rear leg folded flat, front leg extended straight along the grass!
        const sf = Math.max(0.25, slideFactor);
        // Trailing leg tucked flat on the turf behind the hip
        this._pill(ctx, -10, -7.2, 8, 4.2, 2, profStyle.skin, '#0f172a', 1.2);
        this._pill(ctx, -12, -6.5, 5.2, 3.4, 1.4, '#0f172a', '#0f172a', 1);
        // Front tackling leg sliding straight along the grass!
        const extLen = 8 + 11.5 * sf;
        this._pill(ctx, 1, -8.2, extLen, 4.6, 2, profStyle.skin, '#0f172a', 1.3);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(1 + extLen * 0.45, -7.3, 5.5, 2.8);
        ctx.fillStyle = jersey;
        ctx.fillRect(1 + extLen * 0.45, -7.3, 2, 2.8);
        // Upright boot with golden cleats sliding right along the pitch!
        this._pill(ctx, 1 + extLen - 2, -10.2, 5.2, 6.8, 1.8, '#0f172a', '#0f172a', 1);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(1 + extLen + 3, -9.4, 2.2, 1.4);
        ctx.fillRect(1 + extLen + 3, -6.0, 2.2, 1.4);
      } else if (isAirKick) {
        // Classic Flying Kick or Spinning Kick extended leg!
        this._pill(ctx, -5, -7.5, 8, 4.2, 2, profStyle.skin, '#0f172a', 1.2);
        this._pill(ctx, 2, -9.5, 14.5, 4.6, 2, profStyle.skin, '#0f172a', 1.3);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(8, -8.5, 5, 2.8);
        this._pill(ctx, 13.5, -10.5, 6.5, 6, 2.2, '#0f172a', '#0f172a', 1);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(19.5, -9.5, 2, 1.4);
        ctx.fillRect(19.5, -6.5, 2, 1.4);
        ctx.strokeStyle = airStyle === 'spin_kick' ? 'rgba(250, 204, 21, 0.95)' : 'rgba(254, 240, 138, 0.9)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(17, -7.5, 8.5, -0.9, 0.9); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(20, -7.5, 11.5, -0.7, 0.7); ctx.stroke();
      } else if (isNaturalJump) {
        const drawJumpLeg = (lx, lift, len) => {
          this._pill(ctx, lx - 1, -8.5 - lift, 4.6, len, 2, profStyle.skin, '#0f172a', 1.2);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(lx - 0.3, -8.5 - lift + len * 0.42, 3.2, 3);
          this._pill(ctx, lx - 1.2, -8.5 - lift + len - 1.8, 6.8, 3.4, 1.6, '#0f172a', '#0f172a', 1);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(lx + 1, -8.5 - lift + len - 0.8, 3, 1.1);
        };
        if (p.vz > 0.8) {
          drawJumpLeg(-5.5, -1, 8.2);
          drawJumpLeg(3.5, 4.2, 6.0);
        } else if (p.vz < -0.8) {
          drawJumpLeg(-3.5, -1.5, 8.5);
          drawJumpLeg(2.0, -0.8, 8.2);
        } else {
          drawJumpLeg(-4.0, 2.2, 6.4);
          drawJumpLeg(2.5, 3.2, 6.2);
        }
      } else {
        const drawLeg = (lx, lift) => {
          this._pill(ctx, lx - 1, -8.5 - lift, 4.6, 7.5, 2, profStyle.skin, '#0f172a', 1.2);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(lx - 0.3, -5.2 - lift, 3.2, 3.2);
          ctx.fillStyle = jersey;
          ctx.fillRect(lx - 0.3, -5.2 - lift, 3.2, 1.2);
          this._pill(ctx, lx - 1.2, -2.6 - lift, 6.8, 3.4, 1.6, '#0f172a', '#0f172a', 1);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(lx + 1, -1.6 - lift, 3, 1.1);
        };
        const kickExt = p.state === 'kick' ? 6.5 : (isGkRush ? 4.5 : 0);
        drawLeg(-4 - legSwing, Math.max(0, -legSwing > 1 ? 2.2 : 0));
        drawLeg(1 + legSwing + kickExt, Math.max(0, legSwing > 1 ? 2.2 : (kickExt ? 3.5 : 0)));
      }

      // Rounded Shorts / Work Pants
      this._pill(ctx, -6.8, -12.5 - bobY, 13.6, 5.8, 2.2, p.team.shorts, '#0f172a', 1.3);

      // Profession Torso Uniform!
      this._drawProfessionTorso(ctx, p, bobY, jersey);

      // Front Arm + Profession Tool / Air Special Weapons / GK Special Fist!
      if (isGkPunch) {
        // Giant Golden Goalkeeper Iron Fist Punch!
        this._pill(ctx, 4, -22, 12, 4.8, 2, jersey, '#0f172a', 1.2);
        this._pill(ctx, 13, -24.5, 9, 9, 3.5, '#facc15', '#0f172a', 1.5);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(15, -22.5, 4, 4);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(19, -20, 9, -0.9, 0.9); ctx.stroke();
      } else if (p.state === 'air_punch' && airStyle === 'pistol_shot') {
        // Police Tactical Pistol Aim + Muzzle Flash!
        this._pill(ctx, 3, -21, 10, 4.2, 2, jersey, '#0f172a', 1.2);
        this._pill(ctx, 11, -21.5, 9, 3.4, 1, '#1e293b', '#0f172a', 1.1); // barrel
        this._pill(ctx, 11, -19, 3.2, 4.5, 1, '#334155', '#0f172a', 1); // grip
        if (p.stateTimer > 17) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(22, -20, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath(); ctx.arc(21, -20, 3, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.state === 'air_punch' && airStyle === 'hose_whip') {
        // Firefighter Pressurized Water Hose Whip!
        this._pill(ctx, 3, -21, 9, 4.2, 2, jersey, '#0f172a', 1.2);
        this._pill(ctx, 11, -21.5, 6, 3.8, 1.2, '#ef4444', '#0f172a', 1);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(16, -19.5);
        ctx.quadraticCurveTo(28, -25 + Math.sin(frame * 0.8) * 6, 38, -16);
        ctx.stroke();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (p.state === 'air_punch' && airStyle === 'scalpel_throw') {
        // Doctor Throwing Pose!
        this._pill(ctx, 3, -22, 11, 4.2, 2, '#f8fafc', '#0f172a', 1.2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(10, -19, 10, -0.8, 0.8); ctx.stroke();
      } else if (isPunching) {
        this._drawProfessionTool(ctx, p, bobY, frame, jersey, profStyle.skin, swingAnim);
      } else if (isSlideTackle && slideFactor > 0.3) {
        const eff = p.team.tackleEffect;
        if (eff === 'foam') {
          this._pill(ctx, 6, -17, 9, 4, 1.5, '#475569', '#0f172a', 1.1);
          ctx.fillStyle = 'rgba(224,242,254,0.92)';
          ctx.beginPath(); ctx.arc(18, -15, 5, 0, Math.PI * 2); ctx.arc(23, -15, 3.5, 0, Math.PI * 2); ctx.fill();
        } else if (eff === 'scalpel') {
          this._pill(ctx, 7, -16, 12, 2.2, 1, '#f8fafc', '#0f172a', 0.8);
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(14, -12, 10, -0.9, 0.8); ctx.stroke();
        } else if (eff === 'cement') {
          this._pill(ctx, 6, -15, 10, 2.8, 1, '#92400e', '#0f172a', 1);
          this._pill(ctx, 15, -18, 7, 9, 2, '#94a3b8', '#0f172a', 1.2);
        } else if (eff === 'oil') {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath(); ctx.ellipse(15, -9, 8, 3.2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.arc(16, -13, 3.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(17, -13, 2, 0, Math.PI * 2); ctx.fill();
        } else if (eff === 'shield') {
          this._pill(ctx, 11, -24, 6, 18, 2, 'rgba(147, 197, 253, 0.78)', '#1e3a8a', 1.8);
          ctx.fillStyle = (frame >> 1) % 2 === 0 ? '#ef4444' : '#3b82f6';
          ctx.fillRect(12.2, -21, 3.6, 3);
        } else if (eff === 'sparks') {
          this._pill(ctx, 6, -16, 9, 3, 1, '#1e293b', '#0f172a', 1);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(15, -15); ctx.lineTo(20, -19 + (frame % 4)); ctx.lineTo(24, -12); ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(20, -16, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.state === 'celebrate') {
        this._pill(ctx, -10, -28 - bobY, 4, 9, 2, profStyle.skin, '#0f172a', 1.2);
        this._pill(ctx, 6, -28 - bobY, 4, 9, 2, profStyle.skin, '#0f172a', 1.2);
      } else if (isNaturalJump) {
        const fArmLift = p.vz > 0.8 ? -6 : (p.vz < -0.8 ? -2 : -4);
        const handColor = p.team.profession === 'electrician' ? '#facc15' : (p.role === 'gk' ? '#facc15' : profStyle.skin);
        this._pill(ctx, 5.5, -20 + fArmLift, 4.4, 8.2, 2, handColor, '#0f172a', 1.2);
        this._pill(ctx, 5.5, -20 + fArmLift, 4.4, 4.2, 1.8, jersey, '#0f172a', 1.1);
      } else {
        const armSwing = Math.round(stride * 3.5);
        const handColor = p.team.profession === 'electrician' ? '#facc15' : (p.role === 'gk' ? '#facc15' : profStyle.skin);
        this._pill(ctx, 4.5 + armSwing, -20 - bobY, 4.4, 8.8, 2, handColor, '#0f172a', 1.2);
        this._pill(ctx, 4.5 + armSwing, -20 - bobY, 4.4, 4.5, 1.8, jersey, '#0f172a', 1.1);
        if (profStyle.trait === 'captain') {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(4.8 + armSwing, -17.5 - bobY, 3.8, 2);
        }
        if (profStyle.trait === 'gk') {
          this._pill(ctx, 4 + armSwing, -14.5 - bobY, 5.5, 5, 2, '#f8fafc', '#0f172a', 1.1);
        }
      }

      // Crisp Jersey Number (10, 7, 4, 1) on chest/side!
      if (p.jerseyNum) {
        ctx.save();
        ctx.scale(p.facing, 1); // keep number un-mirrored!
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(String(p.jerseyNum), 0.6, -13.6 - bobY);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(String(p.jerseyNum), 0, -14.2 - bobY);
        ctx.restore();
      }

      ctx.save();
      // Keep head completely level and looking straight forward while sliding!

      // Organic Rounded Chibi/Anime Head (unique skin & hair per teammate!)
      ctx.fillStyle = profStyle.skin;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, -27.2 - bobY, 8.2, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rounded ear
      ctx.fillStyle = profStyle.skin;
      ctx.beginPath(); ctx.arc(-7.6, -26.8 - bobY, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Soft lower jaw shadow + rosy cheek
      ctx.fillStyle = 'rgba(120, 53, 15, 0.14)';
      ctx.beginPath(); ctx.arc(-1, -24.5 - bobY, 6.2, 0.25, Math.PI - 0.15); ctx.fill();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.24)';
      ctx.beginPath(); ctx.ellipse(4.5, -24.2 - bobY, 2.2, 1.2, 0, 0, Math.PI * 2); ctx.fill();

      // Sideburn hair (unique color per teammate!)
      ctx.fillStyle = profStyle.hair;
      ctx.beginPath(); ctx.ellipse(-5.8, -29.5 - bobY, 2.2, 3.2, 0.15, 0, Math.PI * 2); ctx.fill();

      // Profession Headgear!
      this._drawProfessionHeadgear(ctx, p, bobY, frame);

      // Unique member facial traits: #7 nose strip, #4 defender beard!
      if (profStyle.trait === 'band') {
        ctx.fillStyle = '#fef2f2';
        ctx.fillRect(1.5, -25.4 - bobY, 4.2, 1.4);
      } else if (profStyle.trait === 'tank' && p.team.profession !== 'doctor') {
        ctx.fillStyle = profStyle.hair;
        ctx.beginPath(); ctx.arc(2.2, -23.2 - bobY, 4.2, 0.15, Math.PI - 0.15); ctx.fill();
      }

      // Expressive Anime Face + Profession Facial Identity!
      if (p.stunTimer > 0) {
        // Huge popped O_O eyes + open screaming mouth
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0.5, -27 - bobY, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(5, -27 - bobY, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(1, -27 - bobY, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(5.3, -27 - bobY, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#991b1b';
        ctx.beginPath(); ctx.ellipse(2.8, -22.8 - bobY, 2.6, 1.8, 0, 0, Math.PI * 2); ctx.fill();
      } else if (p.state === 'celebrate') {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0.5, -26.5 - bobY, 1.8, Math.PI, 0); ctx.stroke();
        ctx.beginPath(); ctx.arc(5, -26.5 - bobY, 1.8, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(2.8, -23.5 - bobY, 2.8, 0, Math.PI); ctx.fill();
      } else {
        if (p.team.profession === 'police') {
          // Cool dark aviator sunglasses with white glint!
          this._pill(ctx, -1.5, -29 - bobY, 4.6, 3.2, 1.2, '#020617', '#475569', 0.9);
          this._pill(ctx, 3.4, -29 - bobY, 4.6, 3.2, 1.2, '#020617', '#475569', 0.9);
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(-0.5, -28.4 - bobY, 1.8, 0.9);
          ctx.fillRect(4.4, -28.4 - bobY, 1.8, 0.9);
        } else {
          // Detailed anime eyes with white highlight dot + fierce angled brows
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.ellipse(0.8, -27 - bobY, 2, 1.7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(5.2, -27 - bobY, 1.9, 1.7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(1.3, -27 - bobY, 1.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(5.6, -27 - bobY, 1.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0.8, -27.8 - bobY, 0.8, 0.8);
          ctx.fillRect(5.2, -27.8 - bobY, 0.8, 0.8);
          // Determined brows
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(-1, -29.2 - bobY); ctx.lineTo(2.5, -28.4 - bobY); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(7.2, -29.2 - bobY); ctx.lineTo(3.8, -28.4 - bobY); ctx.stroke();
        }

        // Distinctive facial hair / mask by profession!
        if (p.team.profession === 'chef') {
          // Twirly curled chef mustache!
          ctx.strokeStyle = p.team.hair;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -24 - bobY);
          ctx.quadraticCurveTo(2.8, -25.2 - bobY, 6.2, -24.2 - bobY);
          ctx.stroke();
        } else if (p.team.profession === 'builder') {
          // Rugged builder jaw beard + thick mustache
          ctx.fillStyle = 'rgba(31, 26, 23, 0.82)';
          ctx.beginPath(); ctx.arc(2.2, -23.5 - bobY, 4.4, 0.1, Math.PI - 0.1); ctx.fill();
        } else if (p.team.profession === 'doctor') {
          // Curved surgical mask
          this._pill(ctx, -1, -25 - bobY, 8.6, 3.6, 1.4, '#bae6fd', '#0284c7', 0.9);
        } else {
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(1.5, -23 - bobY); ctx.lineTo(4.6, -23.2 - bobY); ctx.stroke();
        }
      }

      // 3-Tier Battle Damage & Bleeding on Face!
      if (p.damageLevel >= 1) {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(3, -24 - bobY, 1, 3); // nosebleed trickle
      }
      if (p.damageLevel >= 2) {
        ctx.fillStyle = 'rgba(107, 33, 168, 0.65)';
        ctx.fillRect(-2, -27 - bobY, 4, 3); // black eye
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-4, -30 - bobY, 2, 4); // forehead cut bleeding
        ctx.fillStyle = '#fef2f2';
        ctx.fillRect(-5, -24 - bobY, 3, 2); // cheek bandage
      }
      if (p.damageLevel >= 3) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(1, -30 - bobY, 2, 5); // heavy forehead bleed
        ctx.fillRect(-4, -24 - bobY, 1, 2); // bloody bandage spot
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(2, -22 - bobY, 3, 2); // split lip
      }

      ctx.restore();

      // Kick motion arc slash
      if (p.state === 'kick' || p.state === 'bicycle') {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(4, -10, 13, -0.7, 0.9);
        ctx.stroke();
      }

      ctx.restore();

      // Goalkeeper Resistance Bar above GK!
      if (p.role === 'gk') {
        const gkPct = Math.max(0, Math.min(1, (p.gkStamina ?? 100) / 100));
        const bw = 28;
        const bh = 5;
        const bx = x - bw / 2;
        const by = y - z - 44;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        const lowPulse = gkPct <= 0.25 && ((frame >> 2) % 2 === 0);
        ctx.fillStyle = gkPct > 0.55 ? '#38bdf8' : (gkPct > 0.25 ? '#facc15' : (lowPulse ? '#ffffff' : '#ef4444'));
        ctx.fillRect(bx, by, Math.round(bw * gkPct), bh);
        // Tiny shield icon pip on left
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(bx - 4, by, 3, 4);
      }

      // Hold-to-Charge Shot Force Bar above Ball Carrier!
      if (p.shotCharge > 0) {
        const cPct = Math.max(0, Math.min(1, p.shotCharge / 100));
        const meter = p.teamIdx === 0 ? game.superA : game.superB;
        const superReady = meter >= 60;
        const bw = 34;
        const bh = 6;
        const bx = x - bw / 2;
        const by = y - z - (p.controlled ? 55 : 44);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);

        let barCol = '#e2e8f0';
        if (p.shotCharge >= 85 && superReady) {
          barCol = ((frame >> 1) % 2 === 0) ? '#facc15' : '#ef4444';
        } else if (p.shotCharge >= 42) {
          barCol = '#fb923c';
        }
        ctx.fillStyle = barCol;
        ctx.fillRect(bx, by, Math.round(bw * cPct), bh);

        // Threshold ticks at 42% (Strong) and 85% (Super)
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(bx + Math.round(bw * 0.42), by, 1, bh);
        ctx.fillRect(bx + Math.round(bw * 0.85), by, 1, bh);

        if (p.shotCharge >= 85 && superReady) {
          ctx.font = 'bold 7px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#facc15';
          ctx.fillText('¡SÚPER!', x, by - 3);
        } else if (p.shotCharge >= 42) {
          ctx.font = 'bold 6px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb923c';
          ctx.fillText('FUERTE', x, by - 3);
        }
      }

      // Spinning stun stars above head
      if (p.stunTimer > 0) {
        for (let i = 0; i < 3; i++) {
          const ang = frame * 0.22 + (i * Math.PI * 2) / 3;
          const sx = x + Math.cos(ang) * 11;
          const sy = y - z - 30 + Math.sin(ang) * 4;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 5, 5);
          ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#ef4444';
          ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
        }
      } else if (p.exhausted || p.stamina < 25) {
        // Animated sweat drop(s) + panting puff when exhausted!
        const dropY = y - z - 28 + ((frame >> 2) % 6);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(x - p.facing * 9, dropY, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(x - p.facing * 9 - 1, dropY - 1, 1, 1);
        if (p.exhausted) {
          const dropY2 = y - z - 25 + (((frame + 8) >> 2) % 6);
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(x + p.facing * 8, dropY2, 1.9, 0, Math.PI * 2);
          ctx.fill();
          if ((frame >> 3) % 2 === 0) {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
            ctx.beginPath();
            ctx.arc(x + p.facing * 12, y - z - 19, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    renderBall(ctx, game, b) {
      const x = Math.round(b.x);
      const y = Math.round(b.y);
      const z = Math.round(b.z);
      const frame = game.frame;

      // Dynamic motion trail
      for (let i = 0; i < b.trail.length; i++) {
        const tr = b.trail[i];
        const ratio = (i + 1) / (b.trail.length + 1);
        const r = Math.max(2, Math.round(ratio * 7));
        if (tr.type === 'firehose') ctx.fillStyle = i % 2 === 0 ? `rgba(255, 90, 0, ${ratio})` : `rgba(56, 189, 248, ${ratio})`;
        else if (tr.type === 'syringe') ctx.fillStyle = `rgba(74, 222, 128, ${ratio})`;
        else if (tr.type === 'jackhammer') ctx.fillStyle = `rgba(203, 213, 225, ${ratio * 0.85})`;
        else if (tr.type === 'pizza') ctx.fillStyle = `rgba(245, 158, 11, ${ratio})`;
        else if (tr.type === 'siren') ctx.fillStyle = i % 2 === 0 ? `rgba(239, 68, 68, ${ratio})` : `rgba(59, 130, 246, ${ratio})`;
        else if (tr.type === 'voltage' || tr.type === 'lightning') ctx.fillStyle = `rgba(56, 189, 248, ${ratio})`;
        else ctx.fillStyle = `rgba(255, 255, 255, ${ratio * 0.35})`;
        ctx.fillRect(Math.round(tr.x - r / 2), Math.round(tr.y - tr.z - 6 - r / 2), r, r);
      }

      // Ground shadow
      const sh = Math.max(0.45, 1 - z / 95);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 6 * sh, 3 * sh, 0, 0, Math.PI * 2);
      ctx.fill();

      const by = y - z - 6;

      if (b.superType === 'firehose') {
        // Blazing Pressurized Fire Hydrant Comet!
        const pulse = (frame % 4 < 2) ? 1 : 0;
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(x, by, 9 + pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.arc(x, by, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x - 11, by - 2, 6, 4); // water jet tail
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(x + 1, by - 1, 4, 0, Math.PI * 2); ctx.fill();
      } else if (b.superType === 'syringe') {
        // Giant Toxic Medical Syringe!
        ctx.save();
        ctx.translate(x, by);
        ctx.scale(b.vx >= 0 ? 1 : -1, 1);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-12, -2, 5, 4); // plunger
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-7, -5, 14, 10);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-6, -4, 12, 8);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-5, -3, 9, 6); // glowing green serum!
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(7, -1, 7, 2); // sharp needle!
        ctx.restore();
      } else if (b.superType === 'jackhammer') {
        // Spinning Concrete Jackhammer / Cinderblock Drill!
        ctx.save();
        ctx.translate(x, by);
        ctx.scale(b.vx >= 0 ? 1 : -1, 1);
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(-7, 0, 4, 11, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-10, -7, 9, 14); // yellow machine body
        ctx.fillStyle = '#475569';
        ctx.fillRect(-1, -5, 7, 10);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(6, -2, 7, 4); // drill bit
        const gOff = frame % 4;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0 + gOff, -5, 2, 10);
        ctx.restore();
      } else if (b.superType === 'pizza') {
        // Giant Flaming Spinning Pepperoni Pizza Sawblade!
        ctx.save();
        ctx.translate(x, by);
        ctx.rotate(b.spin * 0.6);
        ctx.fillStyle = '#b45309';
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); // crust
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); // melted cheese
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-4, -4, 3, 3); // pepperoni!
        ctx.fillRect(2, -3, 3, 3);
        ctx.fillRect(-2, 2, 3, 3);
        ctx.fillRect(3, 2, 2, 2);
        ctx.restore();
      } else if (b.superType === 'siren') {
        // Flashing Red/Blue Police Siren Beacon!
        const flash = (frame >> 2) % 2 === 0;
        ctx.strokeStyle = flash ? 'rgba(239,68,68,0.75)' : 'rgba(59,130,246,0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, by, 10 + (frame % 4), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x - 7, by - 6, 14, 12);
        ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
        ctx.fillRect(x - 6, by - 5, 6, 10);
        ctx.fillStyle = flash ? '#3b82f6' : '#ef4444';
        ctx.fillRect(x, by - 5, 6, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 2, by - 2, 4, 4);
      } else if (b.superType === 'voltage' || b.superType === 'lightning') {
        // 10,000-Volt Tesla Orb!
        ctx.fillStyle = '#0284c7';
        ctx.beginPath(); ctx.arc(x, by, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(x, by, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(x, by);
          ctx.lineTo(x + Math.cos(a) * 14, by + Math.sin(a) * 14);
          ctx.stroke();
        }
      } else {
        // Visibly Spinning 3D Soccer Ball (clipped rotating pentagon & seams!)
        const speed = Math.hypot(b.vx, b.vy);
        if (b.powerShot) {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.42)';
          ctx.beginPath(); ctx.arc(x - b.vx * 0.85, by - b.vy * 0.55, 11, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = (frame >> 1) % 2 === 0 ? 'rgba(250, 204, 21, 0.92)' : 'rgba(249, 115, 22, 0.92)';
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(x, by, 9.2, 0, Math.PI * 2); ctx.stroke();
        } else if (speed > 4.2) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
          ctx.beginPath(); ctx.arc(x - b.vx * 0.7, by - b.vy * 0.45, 9, 0, Math.PI * 2); ctx.fill();
        }

        const r = 6.6;
        ctx.save();
        ctx.translate(x, by);

        // Clip inside ball sphere so rotating patches wrap around cleanly!
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();

        // 3D sphere shading
        const bGrad = ctx.createRadialGradient(-2.2, -2.6, 1, 0, 0, r + 1);
        bGrad.addColorStop(0, '#ffffff');
        bGrad.addColorStop(0.68, '#e2e8f0');
        bGrad.addColorStop(1, '#94a3b8');
        ctx.fillStyle = bGrad;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // Rotating classic soccer pattern (clearly visible spin!)
        const spin = b.spin || 0;
        const spinY = b.spinY || 0;
        const cx = Math.sin(spin) * 3.4;
        const cy = Math.sin(spinY) * 2.2;

        // Seam lines radiating from rolling center pentagon
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 0.9;
        for (let k = 0; k < 5; k++) {
          const ang = spin * 0.65 + (k * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * 8, cy + Math.sin(ang) * 8);
          ctx.stroke();
        }

        // Central rolling black pentagon
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const ang = spin * 0.65 + (k * Math.PI * 2) / 5;
          const px = cx + Math.cos(ang) * 2.6;
          const py = cy + Math.sin(ang) * 2.6;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        // Surrounding edge patches wrapping around the sphere
        for (let k = 0; k < 5; k++) {
          const ang = spin * 0.65 + (k * Math.PI * 2) / 5;
          const ex = cx + Math.cos(ang) * 7.2;
          const ey = cy + Math.sin(ang) * 7.2;
          ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, Math.PI * 2); ctx.fill();
        }

        // Glossy top-left highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath(); ctx.arc(-2.4, -2.5, 1.5, 0, Math.PI * 2); ctx.fill();

        ctx.restore();

        // Crisp outer ball outline
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, by, r, 0, Math.PI * 2); ctx.stroke();
      }
    }

    renderTornado(ctx, game, t) {
      const x = Math.round(t.x);
      const y = Math.round(t.y);
      const f = game.frame;

      ctx.save();
      // Churning sand/dust vortex base on the pitch
      const baseGrad = ctx.createRadialGradient(x, y + 2, 4, x, y + 2, 28);
      baseGrad.addColorStop(0, 'rgba(120, 53, 15, 0.65)');
      baseGrad.addColorStop(0.6, 'rgba(217, 119, 6, 0.35)');
      baseGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = baseGrad;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 28, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Swirling dust ring at ground level
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, y + 1, 14 + (f % 8), 5 + (f % 4) * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 18-layer smooth elliptical helical funnel!
      for (let i = 0; i < 18; i++) {
        const ratio = i / 17;
        const rx = 5 + Math.pow(ratio, 1.28) * 29;
        const ry = 2.4 + ratio * 5.2;
        const sway = Math.sin(t.phase * 1.15 + i * 0.42) * (2.5 + i * 0.65);
        const cx = x + sway;
        const cy = y - i * 4.5 - 2;

        // Translucent wind body
        ctx.fillStyle = i % 2 === 0
          ? `rgba(148, 163, 184, ${0.42 + ratio * 0.25})`
          : `rgba(203, 213, 225, ${0.38 + ratio * 0.28})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Spinning bright wind ribbon streak
        const arcStart = (t.phase * 2.2 + i * 0.6) % (Math.PI * 2);
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 0.92, ry * 0.85, 0, arcStart, arcStart + 1.5);
        ctx.stroke();
      }

      // Dark swirling storm cloud cap at top of funnel
      const topSway = Math.sin(t.phase * 1.15 + 17 * 0.42) * 13;
      ctx.fillStyle = 'rgba(51, 65, 85, 0.72)';
      ctx.beginPath();
      ctx.ellipse(x + topSway, y - 82, 34, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // 10 orbiting rocks, sand clumps & leaves in 3D spiral!
      for (let i = 0; i < 10; i++) {
        const ang = t.phase * 2.1 + i * 0.75;
        const h = ((f * 1.6 + i * 9) % 78);
        const rad = 8 + h * 0.44;
        const dx = x + Math.cos(ang) * rad;
        const dy = y - h - 4 + Math.sin(ang) * 4;
        ctx.fillStyle = i % 3 === 0 ? '#78350f' : i % 3 === 1 ? '#fde68a' : '#475569';
        ctx.fillRect(Math.round(dx), Math.round(dy), i % 2 === 0 ? 3 : 2, 2);
      }
      ctx.restore();
    }

    renderLightning(ctx, game) {
      for (const bolt of game.lightningBolts) {
        const alpha = Math.min(1, bolt.life / 12);
        ctx.save();
        // Dramatic storm sky flash on initial strike frames
        if (bolt.life > 19) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.3)';
          ctx.fillRect(game.cameraX, 0, this.cfg.W, this.cfg.H);
        }

        const drawPath = () => {
          ctx.beginPath();
          if (bolt.pts && bolt.pts.length > 1) {
            ctx.moveTo(bolt.pts[0][0], bolt.pts[0][1]);
            for (let i = 1; i < bolt.pts.length; i++) ctx.lineTo(bolt.pts[i][0], bolt.pts[i][1]);
          }
        };

        // Wide outer electric blue aura
        ctx.globalAlpha = alpha * 0.45;
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 12;
        drawPath();
        ctx.stroke();

        // Mid cyan glow
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 6;
        drawPath();
        ctx.stroke();

        // Blinding white core
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        drawPath();
        ctx.stroke();

        // Side lightning branches!
        if (bolt.branches) {
          ctx.strokeStyle = '#7dd3fc';
          ctx.lineWidth = 2;
          for (const br of bolt.branches) {
            ctx.beginPath();
            ctx.moveTo(br[0], br[1]);
            ctx.lineTo((br[0] + br[2]) / 2 + (Math.random() - 0.5) * 8, (br[1] + br[3]) / 2);
            ctx.lineTo(br[2], br[3]);
            ctx.stroke();
          }
        }

        // Ground impact electric flare
        ctx.fillStyle = `rgba(254, 249, 195, ${alpha * 0.85})`;
        ctx.beginPath();
        ctx.ellipse(bolt.x, bolt.y, 16 * alpha, 7 * alpha, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    renderShockwaves(ctx, shockwaves) {
      for (const sw of shockwaves) {
        const alpha = sw.life / sw.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 2.2 * alpha + 0.6;
        ctx.beginPath();
        ctx.ellipse(sw.x, sw.y - sw.z, sw.r, sw.r * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    renderWeatherOverlay(ctx, game) {
      if (game.stadium.id !== 'storm') return;
      const { W, H } = this.cfg;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const r of this.rainDrops) {
        r.x -= 1.6;
        r.y += r.speed;
        if (r.y > H) { r.y = -10; r.x = Math.random() * (W + 40); }
        if (r.x < 0) r.x += W;
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 2, r.y + r.len);
      }
      ctx.stroke();
    }

    renderProjectiles(ctx, game) {
      if (!game.projectiles || game.projectiles.length === 0) return;
      for (const pr of game.projectiles) {
        const x = Math.round(pr.x);
        const y = Math.round(pr.y - pr.z);

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(x, Math.round(pr.y) + 2, 5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(x, y);

        if (pr.kind === 'scalpel') {
          // Spinning gleaming surgical scalpel!
          ctx.rotate(pr.spin);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(-7, -1.5, 6, 3);
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-1, -1.6);
          ctx.lineTo(8, 0);
          ctx.lineTo(-1, 1.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (pr.kind === 'bullet') {
          // High-speed tactical pistol round with glowing golden tracer!
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-pr.vx * 1.4, -pr.vy * 1.4);
          ctx.lineTo(0, 0);
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(0, 0, 4.2, 2.2, Math.atan2(pr.vy, pr.vx), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (pr.kind === 'spark_bolt') {
          // Crackling mid-air electric bolt!
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-10 * pr.facing, -3);
          ctx.lineTo(-3 * pr.facing, 3);
          ctx.lineTo(4 * pr.facing, -3);
          ctx.lineTo(10 * pr.facing, 2);
          ctx.stroke();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (pr.kind === 'water_whip') {
          // Pressurized firefighter water jet orb + foam!
          ctx.fillStyle = '#0284c7';
          ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.ellipse(2 * pr.facing, 0, 6, 3.2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath(); ctx.arc(4 * pr.facing, -1, 2.4, 0, Math.PI * 2); ctx.fill();
        }

        ctx.restore();
      }
    }

    renderParticles(ctx, particles) {
      for (const pt of particles) {
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y - pt.z), pt.size, pt.size);
      }
    }
  }

  window.Goal3Renderer = Goal3Renderer;
})();
