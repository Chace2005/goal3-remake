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
      ctx.fillRect(0, 56, W, 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 64, W, 38);

      // Stand stair steps
      ctx.fillStyle = '#273449';
      for (let row = 0; row < 4; row++) {
        ctx.fillRect(0, 65 + row * 9, W, 4);
      }

      // Detailed animated pixel crowd with waving flags
      const standOff = -Math.floor(camX * 0.45) % 28;
      const shirtColors = [game.teamA.jersey, game.teamB.jersey, '#facc15', '#f8fafc', '#38bdf8', '#22c55e', '#fb923c'];
      const skinTones = ['#f6c79c', '#e5a97c', '#b8764b', '#fbd3b0'];
      for (let row = 0; row < 4; row++) {
        const yBase = 69 + row * 8;
        for (let x = standOff - 14; x < W + 14; x += 11) {
          const seed = Math.abs(Math.floor((x - standOff) * 13 + row * 47));
          const excited = game.state === 'goal' || game.ball?.superType;
          const bob = (((frame >> (excited ? 2 : 4)) + seed) % 2 === 0) ? (excited ? -3 : -1) : 0;
          // Body
          ctx.fillStyle = shirtColors[seed % shirtColors.length];
          ctx.fillRect(x, yBase + bob, 6, 5);
          // Head
          ctx.fillStyle = skinTones[seed % skinTones.length];
          ctx.fillRect(x + 1, yBase - 3 + bob, 4, 3);
          ctx.fillStyle = '#111827';
          ctx.fillRect(x + 1, yBase - 4 + bob, 4, 1);
          // Occasional waving scarf/flag
          if (seed % 11 === 0) {
            const wave = Math.sin(frame * 0.25 + seed) * 2;
            ctx.fillStyle = seed % 2 === 0 ? game.teamA.jersey : game.teamB.jersey;
            ctx.fillRect(x + 5, yBase - 7 + bob + Math.round(wave), 4, 3);
          }
        }
      }

      // Detailed retro ad boards along the touchline
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 99, W, 14);
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 99, W, 1);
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
        ctx.fillRect(x + 2, 101, adW - 4, 10);
        ctx.fillStyle = ad.fg;
        ctx.fillText(ad.txt, x + adW / 2, 109);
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
        const alpha = Math.min(0.85, d.life / 120);
        ctx.fillStyle = `rgba(185, 28, 28, ${alpha})`;
        ctx.fillRect(Math.round(d.x), Math.round(d.y), d.w, d.h);
        ctx.fillStyle = `rgba(127, 29, 29, ${alpha})`;
        ctx.fillRect(Math.round(d.x + 1), Math.round(d.y + 1), Math.max(1, d.w - 2), Math.max(1, d.h - 1));
      }
    }

    renderPuddles(ctx, game) {
      for (const pud of game.puddles) {
        ctx.save();
        // Muddy outer rim
        ctx.beginPath();
        ctx.ellipse(pud.x, pud.y, pud.rx + 4, pud.ry + 2.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(78, 52, 34, 0.78)';
        ctx.fill();

        // Reflective water core
        ctx.beginPath();
        ctx.ellipse(pud.x, pud.y, pud.rx, pud.ry, 0, 0, Math.PI * 2);
        if (pud.telegraph > 0 && (game.frame >> 2) % 2 === 0) {
          ctx.fillStyle = '#fde047';
        } else {
          ctx.fillStyle = 'rgba(30, 58, 118, 0.82)';
        }
        ctx.fill();

        // Animated water glint & rain ripples
        ctx.strokeStyle = pud.telegraph > 0 ? '#ffffff' : 'rgba(147, 197, 253, 0.55)';
        ctx.lineWidth = 1;
        const rippleR = ((game.frame * 0.6 + pud.x) % pud.rx);
        ctx.beginPath();
        ctx.ellipse(pud.x, pud.y, rippleR, rippleR * (pud.ry / pud.rx), 0, 0, Math.PI * 2);
        ctx.stroke();

        // Rising electric warning sparks during telegraph
        if (pud.telegraph > 0) {
          for (let i = 0; i < 4; i++) {
            const sx = pud.x + Math.sin(game.frame * 0.4 + i * 2) * (pud.rx * 0.7);
            const sy = pud.y - ((game.frame * 2 + i * 11) % 28);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(Math.round(sx), Math.round(sy), 2, 4);
          }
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

    renderPlayer(ctx, game, p) {
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      const z = Math.round(p.z);
      const frame = game.frame;

      // Ground shadow (scales slightly with jump height)
      const shadowScale = Math.max(0.5, 1 - z / 90);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 10 * shadowScale, 4.2 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Controlled indicator + player name tag
      if (p.controlled) {
        const bob = Math.sin(frame * 0.22) * 2;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(x, y - z - 36 + bob);
        ctx.lineTo(x - 6, y - z - 44 + bob);
        ctx.lineTo(x + 6, y - z - 44 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.teamIdx === 0 ? '#facc15' : '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(x, y - z - 38 + bob);
        ctx.lineTo(x - 4, y - z - 43 + bob);
        ctx.lineTo(x + 4, y - z - 43 + bob);
        ctx.closePath();
        ctx.fill();
      }

      ctx.save();
      ctx.translate(x, y - z);

      // Electric shock skeleton flash!
      if (p.shockTimer > 0 && (frame >> 1) % 2 === 0) {
        ctx.fillStyle = '#020617';
        ctx.fillRect(-8, -32, 16, 30);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-5, -30, 10, 10); // skull
        ctx.fillStyle = '#020617';
        ctx.fillRect(-3, -27, 2, 3);
        ctx.fillRect(1, -27, 2, 3);
        ctx.fillRect(-2, -22, 4, 2);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-1, -19, 2, 12); // spine
        ctx.fillRect(-5, -17, 10, 2);
        ctx.fillRect(-5, -14, 10, 2);
        ctx.fillRect(-4, -11, 8, 2);
        ctx.fillRect(-4, -7, 2, 6);
        ctx.fillRect(2, -7, 2, 6);
        ctx.restore();
        return;
      }

      // Dynamic body tilt & pose rotations
      if (p.state === 'bicycle') {
        ctx.rotate(p.facing * (-1.9 - Math.sin(p.stateTimer * 0.25) * 0.4));
      } else if (p.stunTimer > 0) {
        ctx.rotate(p.facing * -1.45);
      } else if (p.state === 'tackle') {
        ctx.rotate(p.facing * 1.05);
      } else if (p.state === 'dive') {
        ctx.rotate(p.facing * 1.15);
      } else if (p.state === 'run') {
        ctx.rotate(p.facing * 0.08);
      }

      ctx.scale(p.facing, 1);

      const isMoving = p.state === 'run';
      const stride = isMoving ? Math.sin(p.animTimer * 1.15) : 0;
      const legSwing = Math.round(stride * 5);
      const bobY = isMoving ? Math.abs(Math.round(Math.cos(p.animTimer * 1.15) * 1.5)) : (p.state === 'idle' ? Math.round(Math.sin(frame * 0.1) * 0.6) : 0);
      const jersey = p.role === 'gk' ? p.team.gkColor : p.team.jersey;

      // Back arm (swinging opposite to front leg)
      ctx.fillStyle = '#111827';
      ctx.fillRect(-9 - Math.round(stride * 3), -19 - bobY, 4, 8);
      ctx.fillStyle = p.team.skin;
      ctx.fillRect(-8 - Math.round(stride * 3), -18 - bobY, 2, 6);

      // Legs: Skin + High Socks + Cleats with studs
      const drawLeg = (lx, lift) => {
        // Thigh/calf
        ctx.fillStyle = '#111827';
        ctx.fillRect(lx - 1, -8 - lift, 5, 8);
        ctx.fillStyle = p.team.skin;
        ctx.fillRect(lx, -8 - lift, 3, 3);
        // White sock + team stripe
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(lx, -5 - lift, 3, 3);
        ctx.fillStyle = jersey;
        ctx.fillRect(lx, -5 - lift, 3, 1);
        // Cleat
        ctx.fillStyle = '#111827';
        ctx.fillRect(lx - 1, -2 - lift, 6, 3);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(lx + 1, -2 - lift, 2, 1);
      };

      const kickExt = p.state === 'kick' ? 6 : 0;
      drawLeg(-4 - legSwing, Math.max(0, -legSwing > 1 ? 2 : 0));
      drawLeg(1 + legSwing + kickExt, Math.max(0, legSwing > 1 ? 2 : (kickExt ? 3 : 0)));

      // Shorts with outline & side trim
      ctx.fillStyle = '#111827';
      ctx.fillRect(-6, -12 - bobY, 12, 6);
      ctx.fillStyle = p.team.shorts;
      ctx.fillRect(-5, -11 - bobY, 10, 4);
      ctx.fillStyle = p.team.jerseyAccent;
      ctx.fillRect(-5, -11 - bobY, 2, 4);

      // Torso / Jersey with shading, collar & vertical stripe
      ctx.fillStyle = '#111827';
      ctx.fillRect(-7, -21 - bobY, 14, 11);
      ctx.fillStyle = jersey;
      ctx.fillRect(-6, -20 - bobY, 12, 9);
      // Darker right/bottom shading
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-6, -13 - bobY, 12, 2);
      ctx.fillRect(-6, -20 - bobY, 2, 9);
      // Center accent stripe
      ctx.fillStyle = p.team.jerseyAccent;
      ctx.fillRect(-1, -20 - bobY, 3, 9);
      // Collar
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-2, -21 - bobY, 5, 2);

      // Front Arm (punch / celebrate / GK gloves / run)
      if (p.state === 'punch') {
        // Extended punch with speed lines!
        ctx.fillStyle = '#111827';
        ctx.fillRect(4, -20 - bobY, 11, 5);
        ctx.fillStyle = p.team.skin;
        ctx.fillRect(5, -19 - bobY, 9, 3);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(14, -21 - bobY, 3, 7);
      } else if (p.state === 'celebrate') {
        ctx.fillStyle = '#111827';
        ctx.fillRect(-9, -27 - bobY, 4, 9);
        ctx.fillRect(5, -27 - bobY, 4, 9);
        ctx.fillStyle = p.team.skin;
        ctx.fillRect(-8, -26 - bobY, 2, 7);
        ctx.fillRect(6, -26 - bobY, 2, 7);
      } else {
        const armSwing = Math.round(stride * 3);
        ctx.fillStyle = '#111827';
        ctx.fillRect(4 + armSwing, -19 - bobY, 4, 8);
        ctx.fillStyle = p.team.skin;
        ctx.fillRect(5 + armSwing, -18 - bobY, 2, 6);
        if (p.role === 'gk') {
          // Goalkeeper gloves!
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(4 + armSwing, -14 - bobY, 4, 4);
        }
      }

      // Kunio-kun Detailed Big Head (16-bit shading)
      ctx.fillStyle = '#111827';
      ctx.fillRect(-8, -33 - bobY, 16, 13);
      ctx.fillStyle = p.team.skin;
      ctx.fillRect(-7, -32 - bobY, 14, 11);
      // Cheek / jaw shadow
      ctx.fillStyle = 'rgba(120, 53, 15, 0.16)';
      ctx.fillRect(-7, -23 - bobY, 14, 2);
      ctx.fillRect(-7, -32 - bobY, 3, 11);

      // Spiky / Styled Hair
      ctx.fillStyle = '#111827';
      ctx.fillRect(-8, -35 - bobY, 16, 5);
      ctx.fillStyle = p.team.hair;
      ctx.fillRect(-7, -34 - bobY, 14, 4);
      ctx.fillRect(-8, -31 - bobY, 4, 5); // sideburn
      ctx.fillRect(3, -35 - bobY, 4, 2); // Kunio front spike!
      ctx.fillRect(-3, -36 - bobY, 4, 2);

      // Headband + trailing ribbons waving behind head!
      ctx.fillStyle = p.team.headband;
      ctx.fillRect(-7, -30 - bobY, 14, 2);
      const ribbonWave = Math.round(Math.sin(frame * 0.35 + p.x * 0.1) * 2);
      ctx.fillRect(-11, -30 - bobY + ribbonWave, 4, 2);
      ctx.fillRect(-13, -29 - bobY + ribbonWave, 3, 1);

      // Expressive Kunio-kun Face + Bruises/Blood when injured!
      if (p.stunTimer > 0) {
        // Huge popped O_O eyes + open screaming mouth
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -28 - bobY, 4, 4);
        ctx.fillRect(4, -28 - bobY, 3, 4);
        ctx.fillStyle = '#111827';
        ctx.fillRect(1, -27 - bobY, 1, 2);
        ctx.fillRect(5, -27 - bobY, 1, 2);
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(0, -23 - bobY, 5, 3);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(1, -23 - bobY, 3, 1);
      } else if (p.state === 'celebrate') {
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, -27 - bobY, 2, 2);
        ctx.fillRect(4, -27 - bobY, 2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, -23 - bobY, 5, 2);
      } else {
        // Determined anime/Kunio eyes + fierce brows
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, -27 - bobY, 3, 2);
        ctx.fillRect(4, -27 - bobY, 3, 2);
        ctx.fillStyle = '#111827';
        ctx.fillRect(1, -27 - bobY, 2, 2);
        ctx.fillRect(5, -27 - bobY, 2, 2);
        ctx.fillRect(-1, -28 - bobY, 4, 1);
        ctx.fillRect(4, -28 - bobY, 4, 1);
        // Gritted mouth
        ctx.fillRect(2, -23 - bobY, 3, 1);
      }

      // Battle damage: bruise / nosebleed / bandage if recently hit!
      if (p.damageLevel > 0) {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(3, -24 - bobY, 1, 3); // trickle of blood
        if (p.damageLevel >= 2) {
          // Purple bruise + white cross bandage on cheek
          ctx.fillStyle = 'rgba(107, 33, 168, 0.55)';
          ctx.fillRect(-3, -26 - bobY, 3, 2);
          ctx.fillStyle = '#fef2f2';
          ctx.fillRect(-4, -24 - bobY, 3, 2);
        }
      }

      // Kick motion arc slash!
      if (p.state === 'kick' || p.state === 'bicycle') {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(4, -10, 13, -0.7, 0.9);
        ctx.stroke();
      }

      ctx.restore();

      // Spinning stun stars & impact comic ring above head
      if (p.stunTimer > 0) {
        for (let i = 0; i < 3; i++) {
          const ang = frame * 0.22 + (i * Math.PI * 2) / 3;
          const sx = x + Math.cos(ang) * 11;
          const sy = y - z - 27 + Math.sin(ang) * 4;
          ctx.fillStyle = '#111827';
          ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 5, 5);
          ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#fef08a';
          ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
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
        if (tr.type === 'fire') ctx.fillStyle = ratio > 0.6 ? `rgba(254, 240, 138, ${ratio})` : `rgba(234, 88, 12, ${ratio})`;
        else if (tr.type === 'lightning') ctx.fillStyle = `rgba(56, 189, 248, ${ratio})`;
        else if (tr.type === 'piranha') ctx.fillStyle = `rgba(34, 197, 94, ${ratio * 0.85})`;
        else if (tr.type === 'banana') ctx.fillStyle = `rgba(250, 204, 21, ${ratio * 0.85})`;
        else if (tr.type === 'phantom') ctx.fillStyle = `rgba(192, 132, 252, ${ratio * 0.85})`;
        else if (tr.type === 'drill') ctx.fillStyle = `rgba(226, 232, 240, ${ratio * 0.8})`;
        else ctx.fillStyle = `rgba(255, 255, 255, ${ratio * 0.35})`;
        ctx.fillRect(Math.round(tr.x - r / 2), Math.round(tr.y - tr.z - 6 - r / 2), r, r);
      }

      // Ground shadow (scales with height)
      const sh = Math.max(0.45, 1 - z / 95);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 6 * sh, 3 * sh, 0, 0, Math.PI * 2);
      ctx.fill();

      // Phantom flicker
      if (b.superType === 'phantom' && (frame >> 2) % 2 === 0) {
        // Subtle ghostly outline even when invisible
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y - z - 6, 7, 0, Math.PI * 2);
        ctx.stroke();
        return;
      }

      const by = y - z - 6;

      if (b.superType === 'banana') {
        ctx.save();
        ctx.translate(x, by);
        ctx.rotate(b.spin * 0.45);
        ctx.fillStyle = '#713f12';
        ctx.fillRect(-9, -4, 18, 7);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-8, -3, 16, 5);
        ctx.fillRect(-5, -6, 10, 3);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(-4, -5, 8, 2);
        ctx.restore();
      } else if (b.superType === 'piranha') {
        ctx.save();
        ctx.translate(x, by);
        ctx.scale(b.vx >= 0 ? 1 : -1, 1);
        const chomp = (frame >> 2) % 2 === 0 ? 2 : 0;
        // Body
        ctx.fillStyle = '#052e16';
        ctx.fillRect(-10, -7, 19, 14);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(-9, -6, 17, 8);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-6, 1, 13, 5);
        // Snapping jaw & white teeth
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(3, -1, 2, 2 + chomp);
        ctx.fillRect(6, -1, 2, 2 + chomp);
        // Fierce eye
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(2, -5, 4, 3);
        ctx.fillStyle = '#111827';
        ctx.fillRect(4, -4, 2, 2);
        // Wagging tail fin
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-13, -5 + chomp, 4, 10 - chomp);
        ctx.restore();
      } else if (b.superType === 'drill') {
        ctx.save();
        ctx.translate(x, by);
        ctx.scale(b.vx >= 0 ? 1 : -1, 1);
        // Shockwave ring
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(-6, 0, 4, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Metallic drill cone
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-10, -7, 12, 14);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-9, -6, 10, 12);
        ctx.fillRect(1, -4, 6, 8);
        ctx.fillRect(7, -2, 5, 4);
        // Spinning helical grooves
        const gOff = frame % 4;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-7 + gOff, -6, 2, 12);
        ctx.fillRect(-2 + gOff, -5, 2, 10);
        ctx.fillRect(3 + (gOff >> 1), -3, 2, 6);
        ctx.restore();
      } else if (b.superType === 'fire') {
        // Blazing Dragon Fireball
        const pulse = (frame % 4 < 2) ? 1 : 0;
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(x, by, 9 + pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.arc(x, by, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(x + 1, by - 1, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 1, by - 2, 3, 3);
      } else if (b.superType === 'lightning') {
        ctx.fillStyle = '#0284c7';
        ctx.beginPath(); ctx.arc(x, by, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(x, by, 5, 0, Math.PI * 2); ctx.fill();
        // Crackling electric arcs
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(x, by);
          ctx.lineTo(x + Math.cos(a) * 13, by + Math.sin(a) * 13);
          ctx.stroke();
        }
      } else if (b.superType === 'phantom') {
        ctx.fillStyle = 'rgba(147, 51, 234, 0.85)';
        ctx.beginPath(); ctx.arc(x, by, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f5d0fe';
        ctx.beginPath(); ctx.arc(x, by, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3b0764';
        ctx.fillRect(x - 3, by - 2, 2, 2);
        ctx.fillRect(x + 1, by - 2, 2, 2);
      } else {
        // Detailed shaded soccer ball with rotating pentagon patches!
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(x, by, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(x, by, 5, 0, Math.PI * 2); ctx.fill();
        // Subtle spherical lower shadow
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.arc(x + 1, by + 1.5, 4, 0, Math.PI); ctx.fill();
        // Rotating pentagon panels
        const p1x = Math.round(Math.cos(b.spin) * 2.5);
        const p1y = Math.round(Math.sin(b.spin) * 1.5);
        const p2x = Math.round(Math.cos(b.spin + 2.4) * 3);
        const p2y = Math.round(Math.sin(b.spin + 2.4) * 2.5);
        ctx.fillStyle = '#111827';
        ctx.fillRect(x + p1x - 1, by + p1y - 1, 3, 3);
        ctx.fillRect(x + p2x - 1, by + p2y - 1, 2, 2);
        // Specular highlight
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 3, by - 3, 2, 2);
      }
    }

    renderTornado(ctx, game, t) {
      const x = Math.round(t.x);
      const y = Math.round(t.y);

      // Swirling dust base shadow on sand
      ctx.fillStyle = 'rgba(120, 53, 15, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // 14-layer detailed shaded funnel
      for (let i = 0; i < 14; i++) {
        const w = 8 + i * 3.4;
        const sway = Math.sin(t.phase * 1.1 + i * 0.52) * (2.2 + i * 0.7);
        const ry = y - i * 5 - 2;
        // Dark back edge
        ctx.fillStyle = i % 2 === 0 ? 'rgba(100, 116, 139, 0.82)' : 'rgba(148, 163, 184, 0.78)';
        ctx.fillRect(Math.round(x - w / 2 + sway), ry, Math.round(w), 5);
        // Bright sunlit wind streak
        ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
        ctx.fillRect(Math.round(x - w / 3 + sway), ry + 1, Math.round(w * 0.45), 2);
      }

      // Orbiting rocks & sand debris!
      for (let i = 0; i < 6; i++) {
        const ang = t.phase * 1.8 + i * 1.1;
        const h = ((game.frame * 1.4 + i * 13) % 64);
        const rad = 10 + h * 0.35;
        const dx = x + Math.cos(ang) * rad;
        const dy = y - h - 4 + Math.sin(ang) * 4;
        ctx.fillStyle = i % 2 === 0 ? '#78350f' : '#fde68a';
        ctx.fillRect(Math.round(dx), Math.round(dy), 3, 2);
      }
    }

    renderLightning(ctx, game) {
      for (const bolt of game.lightningBolts) {
        // Screen flash on first frames
        if (bolt.life > 17) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
          ctx.fillRect(game.cameraX, 0, this.cfg.W, this.cfg.H);
        }
        // Outer cyan glow
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 7;
        ctx.beginPath();
        let lx = bolt.x;
        let ly = 0;
        const pts = [[lx, ly]];
        while (ly < bolt.y) {
          ly += 18;
          lx = bolt.x + (Math.random() - 0.5) * 24;
          pts.push([lx, Math.min(ly, bolt.y)]);
        }
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();

        // Inner white core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Impact electric ring at puddle
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(bolt.x, bolt.y, (24 - bolt.life) * 2.2, (24 - bolt.life) * 0.9, 0, 0, Math.PI * 2);
        ctx.stroke();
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

    renderParticles(ctx, particles) {
      for (const pt of particles) {
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y - pt.z), pt.size, pt.size);
      }
    }
  }

  window.Goal3Renderer = Goal3Renderer;
})();
