// NEKKETSU GOAL 3 - HTML5 2.5D Retro Soccer Engine
(() => {
  const W = 720;
  const H = 405;
  const PITCH_W = 1180;
  const PITCH_LEFT = 54;
  const PITCH_RIGHT = PITCH_W - 54;
  const PITCH_TOP = 92;
  const PITCH_BOTTOM = 392;
  const GOAL_TOP = 198;
  const GOAL_BOTTOM = 286;
  const GOAL_HEIGHT = 50;
  const GOAL_DEPTH = 36;
  const GRAVITY = 0.34;
  const MATCH_SECONDS = 120; // 2-minute arcade match

  class Goal3Game {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.canvas.width = W;
      this.canvas.height = H;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.audio = new window.RetroAudio();
      this.callbacks = callbacks;

      this.keys = {};
      this.justPressed = {};
      this.touchState = { dx: 0, dy: 0, shoot: false, pass: false, jump: false, turbo: false };

      this.mode = '1p'; // '1p' | '2p' | 'penalties'
      this.difficulty = 'normal'; // 'normal' | 'hard'
      this.teamA = window.TEAMS[0];
      this.teamB = window.TEAMS[2];
      this.stadium = window.STADIUMS[0];

      this.running = false;
      this.paused = false;
      this.state = 'menu'; // 'menu' | 'kickoff' | 'playing' | 'goal' | 'gameover' | 'penalty'
      this.stateTimer = 0;

      this.scoreA = 0;
      this.scoreB = 0;
      this.timeLeft = MATCH_SECONDS;
      this.superA = 40;
      this.superB = 40;

      this.cameraX = PITCH_W / 2 - W / 2;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
      this.bannerText = '';
      this.bannerSub = '';
      this.bannerColor = '#facc15';
      this.bannerTimer = 0;

      this.players = [];
      this.ball = null;
      this.particles = [];
      this.projectiles = [];
      this.shockwaves = [];
      this.bloodDecals = [];
      this.scorchMarks = [];
      this.hitTexts = [];
      this.puddles = [];
      this.lightningTargets = [];
      this.lightningBolts = [];
      this.tornadoes = [];
      this.netRippleLeft = 0;
      this.netRippleRight = 0;
      this.hazardTimer = 180;
      this.frame = 0;
      this.lastTime = 0;
      this.accumulator = 0;

      this.renderer = new window.Goal3Renderer({
        W, H, PITCH_W, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, GOAL_TOP, GOAL_BOTTOM, GOAL_HEIGHT, GOAL_DEPTH
      });

      // Penalty shootout state
      this.pen = null;

      this.lastDirTap = { 0: { dir: null, time: 0 }, 1: { dir: null, time: 0 } };
      this.sprintState = {
        0: { active: false, timer: 0, dx: 0, dy: 0, level: 0 },
        1: { active: false, timer: 0, dx: 0, dy: 0, level: 0 }
      };

      this._bindEvents();
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }

    _registerDirTap(slot, dir) {
      const now = performance.now();
      const prev = this.lastDirTap[slot];
      const st = this.sprintState[slot];
      const dirMap = {
        left: [-1, 0],
        right: [1, 0],
        up: [0, -1],
        down: [0, 1]
      };
      const [ddx, ddy] = dirMap[dir] || [0, 0];

      // Trigger or extend sprint if same direction tapped within 450ms!
      if (prev.dir === dir && now - prev.time < 450) {
        const wasActive = st.active;
        st.active = true;
        st.timer = 38; // ~0.63s grace window between repeated taps
        st.dx = ddx;
        st.dy = ddy;
        st.level = Math.min(2, st.level + 1);
        if (!wasActive) {
          this.audio.playTone(340, 0.09, 'triangle', 0.1, 720);
        }
      } else if (st.active) {
        // Switching direction while already sprinting keeps momentum briefly
        st.dx = ddx;
        st.dy = ddy;
      }
      this.lastDirTap[slot] = { dir, time: now };
    }

    _bindEvents() {
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          if (this.running) e.preventDefault();
        }
        if (!this.keys[code]) {
          this.justPressed[code] = true;
          // Double-tap directional sprint detection!
          if (this.mode === '1p') {
            if (code === 'ArrowLeft' || code === 'KeyA') this._registerDirTap(0, 'left');
            else if (code === 'ArrowRight' || code === 'KeyD') this._registerDirTap(0, 'right');
            else if (code === 'ArrowUp' || code === 'KeyW') this._registerDirTap(0, 'up');
            else if (code === 'ArrowDown' || code === 'KeyS') this._registerDirTap(0, 'down');
          } else if (this.mode === '2p') {
            if (code === 'KeyA') this._registerDirTap(0, 'left');
            else if (code === 'KeyD') this._registerDirTap(0, 'right');
            else if (code === 'KeyW') this._registerDirTap(0, 'up');
            else if (code === 'KeyS') this._registerDirTap(0, 'down');
            else if (code === 'ArrowLeft') this._registerDirTap(1, 'left');
            else if (code === 'ArrowRight') this._registerDirTap(1, 'right');
            else if (code === 'ArrowUp') this._registerDirTap(1, 'up');
            else if (code === 'ArrowDown') this._registerDirTap(1, 'down');
          }
        }
        this.keys[code] = true;
        if (code === 'KeyP' && this.running && this.state !== 'gameover') {
          this.paused = !this.paused;
        }
        if (this.mode === 'practice' && this.running && !this.paused) {
          if (code === 'KeyR') this.recallBall();
          if (code === 'KeyT') this.cyclePracticeProfession();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });
    }

    recallBall() {
      if (this.mode !== 'practice' || !this.ball) return;
      const userP = this.players.find((pl) => pl.teamIdx === 0 && pl.controlled) || this.players[0];
      if (!userP) return;
      this.ball.owner = null;
      this.ball.x = Math.min(PITCH_RIGHT - 40, userP.x + userP.facing * 24);
      this.ball.y = userP.y;
      this.ball.z = 8;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 1.5;
      this.ball.superType = null;
      this.ball.powerShot = false;
      this.ball.pickupCooldown = 0;
      this.superA = 100;
      const oppGk = this.players.find((pl) => pl.teamIdx === 1 && pl.role === 'gk');
      if (oppGk) oppGk.gkStamina = 100;
      this.audio.pass();
      this._spawnHitText(userP.x, userP.y, 16, '⚽ ¡PELOTA LISTA!', '#38bdf8');
    }

    cyclePracticeProfession() {
      if (this.mode !== 'practice' || !window.TEAMS) return;
      const idx = window.TEAMS.findIndex((t) => t.id === this.teamA.id);
      const nextTeam = window.TEAMS[(idx + 1) % window.TEAMS.length];
      this.teamA = nextTeam;
      for (const pl of this.players) {
        if (pl.teamIdx === 0) {
          pl.team = nextTeam;
          pl.name = nextTeam.roster[pl.memberIdx] || pl.name;
        }
      }
      this.superA = 100;
      this.audio.whistle();
      this._showBanner(`${nextTeam.flag} ${nextTeam.name}`, `Súper: ${nextTeam.superName}`, nextTeam.superColor || '#facc15', 70);
    }

    setTouchInput(action, active) {
      if (action === 'left') {
        if (active && this.touchState.dx !== -1) this._registerDirTap(0, 'left');
        this.touchState.dx = active ? -1 : (this.touchState.dx === -1 ? 0 : this.touchState.dx);
      }
      if (action === 'right') {
        if (active && this.touchState.dx !== 1) this._registerDirTap(0, 'right');
        this.touchState.dx = active ? 1 : (this.touchState.dx === 1 ? 0 : this.touchState.dx);
      }
      if (action === 'up') {
        if (active && this.touchState.dy !== -1) this._registerDirTap(0, 'up');
        this.touchState.dy = active ? -1 : (this.touchState.dy === -1 ? 0 : this.touchState.dy);
      }
      if (action === 'down') {
        if (active && this.touchState.dy !== 1) this._registerDirTap(0, 'down');
        this.touchState.dy = active ? 1 : (this.touchState.dy === 1 ? 0 : this.touchState.dy);
      }
      if (action === 'shoot') {
        if (active && !this.touchState.shoot) this.justPressed['_TOUCH_SHOOT'] = true;
        this.touchState.shoot = active;
      }
      if (action === 'pass') {
        if (active && !this.touchState.pass) this.justPressed['_TOUCH_PASS'] = true;
        this.touchState.pass = active;
      }
      if (action === 'jump') {
        if (active && !this.touchState.jump) this.justPressed['_TOUCH_JUMP'] = true;
        this.touchState.jump = active;
      }
      if (action === 'switch') {
        if (active) this.justPressed['_TOUCH_SWITCH'] = true;
      }
      if (action === 'turbo') {
        this.touchState.turbo = active;
      }
    }

    setJoystickVector(dx, dy) {
      // Smooth 360-degree analog vector in [-1, 1]
      const mag = Math.hypot(dx, dy);
      if (mag < 0.12) {
        this.touchState.dx = 0;
        this.touchState.dy = 0;
      } else if (mag > 1) {
        this.touchState.dx = dx / mag;
        this.touchState.dy = dy / mag;
      } else {
        this.touchState.dx = dx;
        this.touchState.dy = dy;
      }
    }

    startMatch({ mode, difficulty, teamAId, teamBId, stadiumId }) {
      this.audio.init();
      this.audio.whistle();
      this.mode = mode || '1p';
      this.difficulty = difficulty || 'normal';
      this.teamA = window.TEAMS.find((t) => t.id === teamAId) || window.TEAMS[0];
      this.teamB = window.TEAMS.find((t) => t.id === teamBId) || window.TEAMS[2];
      this.stadium = window.STADIUMS.find((s) => s.id === stadiumId) || window.STADIUMS[0];

      this.scoreA = 0;
      this.scoreB = 0;
      this.superA = 50;
      this.superB = 50;
      this.timeLeft = MATCH_SECONDS;
      this.particles = [];
      this.projectiles = [];
      this.shockwaves = [];
      this.bloodDecals = [];
      this.scorchMarks = [];
      this.hitTexts = [];
      this.lightningTargets = [];
      this.lightningBolts = [];
      this.netRippleLeft = 0;
      this.netRippleRight = 0;
      this.paused = false;
      this.running = true;

      if (this.mode === 'penalties') {
        this._startPenaltyMode();
      } else if (this.mode === 'practice') {
        this.superA = 100;
        this.superB = 100;
        this._setupHazards();
        this._resetPositions(0);
        this.state = 'playing';
        this.stateTimer = 0;
        this._showBanner('¡ZONA DE PRÁCTICA!', 'T: Cambiar Profesión · R: Traer Pelota', '#38bdf8', 110);
      } else {
        this._setupHazards();
        this._resetPositions(0);
        this.state = 'kickoff';
        this.stateTimer = 75;
        this._showBanner('¡KICK OFF!', `${this.teamA.short} vs ${this.teamB.short}`, '#facc15', 75);
      }
    }

    stopToMenu() {
      this.running = false;
      this.state = 'menu';
      this.paused = false;
    }

    _setupHazards() {
      this.puddles = [];
      this.tornadoes = [];
      this.lightningTargets = [];
      this.lightningBolts = [];
      this.scorchMarks = [];
      this.hazardTimer = 170;

      if (this.stadium.hazard === 'lightning') {
        this.puddles = [
          { x: 310, y: 178, rx: 48, ry: 20, electrified: 0 },
          { x: 590, y: 318, rx: 52, ry: 22, electrified: 0 },
          { x: 590, y: 158, rx: 44, ry: 18, electrified: 0 },
          { x: 870, y: 245, rx: 48, ry: 20, electrified: 0 }
        ];
      } else if (this.stadium.hazard === 'tornado') {
        this.tornadoes = [
          { x: 400, y: 195, vx: 0.85, vy: 0.52, phase: 0 },
          { x: 780, y: 305, vx: -0.8, vy: -0.52, phase: 2.1 }
        ];
      }
    }

    _createPlayer(teamIdx, role, idx, x, y) {
      const team = teamIdx === 0 ? this.teamA : this.teamB;
      const numbers = [10, 7, 4, 1];
      return {
        id: `${teamIdx}_${role}_${idx}`,
        memberIdx: idx,
        jerseyNum: numbers[idx] || (idx + 1),
        teamIdx,
        team,
        role,
        name: team.roster[idx] || `P${idx + 1}`,
        x,
        y,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        homeX: x,
        homeY: y,
        facing: teamIdx === 0 ? 1 : -1,
        state: 'idle',
        stateTimer: 0,
        airStyle: null,
        airAttackCount: 0,
        stunTimer: 0,
        shockTimer: 0,
        invulnTimer: 0,
        damageLevel: 0,
        stamina: 100,
        exhausted: false,
        gkStamina: 100,
        shotCharge: 0,
        landSquash: 0,
        sprinting: false,
        animTimer: Math.random() * 10,
        controlled: false,
        aiCooldown: 0
      };
    }

    _resetPositions(kickoffTeam = 0, preserveGkStamina = false) {
      this.projectiles = [];
      const midX = PITCH_W / 2;
      const midY = (PITCH_TOP + PITCH_BOTTOM) / 2;

      if (this.mode === 'practice') {
        // Practice Arena: 1 controllable player + ball right in front + 2 sparring targets + opponent GK!
        this.players = [
          this._createPlayer(0, 'gk', 3, PITCH_LEFT + 28, midY),
          this._createPlayer(0, 'st', 0, midX + 80, midY),
          this._createPlayer(1, 'gk', 3, PITCH_RIGHT - 28, midY),
          this._createPlayer(1, 'df', 2, midX + 210, midY - 46),
          this._createPlayer(1, 'mf', 1, midX + 210, midY + 46)
        ];
        this.players[1].controlled = true;
        this.ball = {
          x: midX + 112,
          y: midY,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          owner: null,
          lastTouchTeam: 0,
          superType: null,
          powerShot: false,
          superTimer: 0,
          superOwnerTeam: -1,
          curvePhase: 0,
          curveDir: 1,
          spin: 0,
          trail: [],
          pickupCooldown: 0
        };
        this.cameraX = Math.max(0, Math.min(PITCH_W - W, midX + 140 - W / 2));
        return;
      }

      let prevGkA = 100;
      let prevGkB = 100;
      if (preserveGkStamina && this.players && this.players.length >= 5) {
        const gkA = this.players.find((pl) => pl.teamIdx === 0 && pl.role === 'gk');
        const gkB = this.players.find((pl) => pl.teamIdx === 1 && pl.role === 'gk');
        if (gkA) prevGkA = Math.min(100, (gkA.gkStamina ?? 100) + (kickoffTeam === 0 ? 35 : 15));
        if (gkB) prevGkB = Math.min(100, (gkB.gkStamina ?? 100) + (kickoffTeam === 1 ? 35 : 15));
      }

      this.players = [
        // Team A (Left -> attacks Right)
        this._createPlayer(0, 'gk', 3, PITCH_LEFT + 28, midY),
        this._createPlayer(0, 'df', 2, midX - 270, midY - 76),
        this._createPlayer(0, 'mf', 1, midX - 135, midY + 84),
        this._createPlayer(0, 'st', 0, midX - (kickoffTeam === 0 ? 22 : 78), midY),
        // Team B (Right -> attacks Left)
        this._createPlayer(1, 'gk', 3, PITCH_RIGHT - 28, midY),
        this._createPlayer(1, 'df', 2, midX + 270, midY + 76),
        this._createPlayer(1, 'mf', 1, midX + 135, midY - 84),
        this._createPlayer(1, 'st', 0, midX + (kickoffTeam === 1 ? 22 : 78), midY)
      ];

      this.players[0].gkStamina = prevGkA;
      this.players[4].gkStamina = prevGkB;

      this.players[3].controlled = true;
      if (this.mode === '2p') this.players[7].controlled = true;

      this.ball = {
        x: midX,
        y: midY,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        owner: null,
        lastTouchTeam: kickoffTeam,
        superType: null,
        powerShot: false,
        superTimer: 0,
        superOwnerTeam: -1,
        curvePhase: 0,
        curveDir: 1,
        spin: 0,
        trail: [],
        pickupCooldown: 0
      };
      this.cameraX = midX - W / 2;
    }

    _showBanner(text, sub = '', color = '#facc15', duration = 90) {
      this.bannerText = text;
      this.bannerSub = sub;
      this.bannerColor = color;
      this.bannerTimer = duration;
    }

    _shake(intensity = 5, duration = 16) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeTimer = Math.max(this.shakeTimer, duration);
    }

    _spawnParticles(x, y, z, color, count = 8, speed = 2.8) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.4 + Math.random() * 0.8) * speed;
        this.particles.push({
          x,
          y,
          z,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.6,
          vz: 1.0 + Math.random() * 2.5,
          color,
          size: 2 + Math.floor(Math.random() * 3),
          life: 16 + Math.floor(Math.random() * 18)
        });
      }
    }

    _getInput(playerSlot) {
      let dx = 0;
      let dy = 0;
      let shoot = false;
      let shootHeld = false;
      let pass = false;
      let jump = false;
      let switchBtn = false;
      let turbo = false;

      if (playerSlot === 0) {
        if (this.mode === '1p' || this.mode === 'penalties' || this.mode === 'practice') {
          if (this.keys['ArrowLeft'] || this.keys['KeyA']) dx -= 1;
          if (this.keys['ArrowRight'] || this.keys['KeyD']) dx += 1;
          if (this.keys['ArrowUp'] || this.keys['KeyW']) dy -= 1;
          if (this.keys['ArrowDown'] || this.keys['KeyS']) dy += 1;
          shoot = !!(this.justPressed['KeyZ'] || this.justPressed['KeyF'] || this.justPressed['_TOUCH_SHOOT']);
          shootHeld = !!(this.keys['KeyZ'] || this.keys['KeyF'] || this.touchState.shoot);
          pass = !!(this.justPressed['KeyX'] || this.justPressed['KeyG'] || this.justPressed['_TOUCH_PASS']);
          jump = !!(this.justPressed['KeyC'] || this.justPressed['KeyH'] || this.justPressed['Space'] || this.justPressed['_TOUCH_JUMP']);
          switchBtn = !!(this.justPressed['KeyV'] || this.justPressed['KeyQ'] || this.justPressed['_TOUCH_SWITCH']);
          turbo = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.keys['KeyE'] || this.touchState.turbo);
          if (this.touchState.dx !== 0) dx = this.touchState.dx;
          if (this.touchState.dy !== 0) dy = this.touchState.dy;
        } else {
          // 2P: Player 1 = WASD + F/G/H + ShiftLeft/E (Turbo)
          if (this.keys['KeyA']) dx -= 1;
          if (this.keys['KeyD']) dx += 1;
          if (this.keys['KeyW']) dy -= 1;
          if (this.keys['KeyS']) dy += 1;
          shoot = !!this.justPressed['KeyF'];
          shootHeld = !!this.keys['KeyF'];
          pass = !!this.justPressed['KeyG'];
          jump = !!(this.justPressed['KeyH'] || this.justPressed['Space']);
          switchBtn = !!this.justPressed['KeyQ'];
          turbo = !!(this.keys['ShiftLeft'] || this.keys['KeyE']);
        }
      } else if (playerSlot === 1 && this.mode === '2p') {
        // 2P: Player 2 = Arrows + J/K/L + ShiftRight/O (Turbo)
        if (this.keys['ArrowLeft']) dx -= 1;
        if (this.keys['ArrowRight']) dx += 1;
        if (this.keys['ArrowUp']) dy -= 1;
        if (this.keys['ArrowDown']) dy += 1;
        shoot = !!(this.justPressed['KeyJ'] || this.justPressed['Numpad1']);
        shootHeld = !!(this.keys['KeyJ'] || this.keys['Numpad1']);
        pass = !!(this.justPressed['KeyK'] || this.justPressed['Numpad2']);
        jump = !!(this.justPressed['KeyL'] || this.justPressed['Numpad3']);
        switchBtn = !!(this.justPressed['KeyU'] || this.justPressed['Numpad0']);
        turbo = !!(this.keys['ShiftRight'] || this.keys['KeyO']);
      }

      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        dx /= mag;
        dy /= mag;
      }
      return { dx, dy, shoot, shootHeld, pass, jump, switchBtn, turbo };
    }

    _loop(timestamp) {
      if (!this.lastTime) this.lastTime = timestamp;
      const dt = Math.min(50, timestamp - this.lastTime);
      this.lastTime = timestamp;
      this.accumulator += dt;

      const STEP = 1000 / 60;
      while (this.accumulator >= STEP) {
        if (this.running && !this.paused) {
          this._update();
        }
        this.justPressed = {};
        this.accumulator -= STEP;
      }

      this._render();
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }

    _update() {
      this.frame++;
      if (this.shakeTimer > 0) this.shakeTimer--;
      if (this.bannerTimer > 0) this.bannerTimer--;

      if (this.mode === 'penalties') {
        this._updatePenalties();
        this._updateParticles();
        return;
      }

      if (this.state === 'kickoff') {
        this.stateTimer--;
        if (this.stateTimer <= 0) {
          this.state = 'playing';
          this.audio.whistle();
        }
        this._updateParticles();
        return;
      }

      if (this.state === 'goal') {
        this.stateTimer--;
        this._updateBall();
        this._updateParticles();
        for (const p of this.players) {
          if (p.state === 'celebrate') {
            p.animTimer += 0.25;
            if (p.z === 0 && Math.random() < 0.08) p.vz = 4.2;
          }
          p.z = Math.max(0, p.z + p.vz);
          if (p.z > 0) p.vz -= GRAVITY;
          else p.vz = 0;
        }
        if (this.stateTimer <= 0 || (this.mode === 'practice' && this.stateTimer <= 82)) {
          const concedingTeam = this.ball.lastGoalTeam === 0 ? 1 : 0;
          this._resetPositions(concedingTeam, true);
          if (this.mode === 'practice') {
            this.state = 'playing';
            this.stateTimer = 0;
            this.superA = 100;
          } else {
            this.state = 'kickoff';
            this.stateTimer = 50;
          }
        }
        return;
      }

      if (this.state === 'gameover') {
        this._updateParticles();
        return;
      }

      // Playing state
      if (this.mode !== 'practice' && this.frame % 60 === 0 && this.timeLeft > 0) {
        this.timeLeft--;
        if (this.timeLeft <= 0) {
          this._endMatch();
          return;
        }
      }

      // Passive super meter charge (instant-ready in Practice mode!)
      this.superA = Math.min(100, this.superA + (this.mode === 'practice' ? 0.9 : 0.045));
      this.superB = Math.min(100, this.superB + 0.045);

      this._assignControlledPlayers();
      this._updatePlayers();
      this._updateBall();
      this._updateProjectiles();
      this._updateHazards();
      this._updateParticles();
      this._updateCamera();
    }

    _endMatch() {
      this.state = 'gameover';
      this.audio.whistle();
      let title = '¡EMPATE!';
      let color = '#facc15';
      if (this.scoreA > this.scoreB) {
        title = `¡GANA ${this.teamA.short}!`;
        color = '#4ade80';
        this.audio.goalFanfare();
      } else if (this.scoreB > this.scoreA) {
        title = `¡GANA ${this.teamB.short}!`;
        color = '#f87171';
      }
      this._showBanner(title, `${this.scoreA} - ${this.scoreB}`, color, 9999);
      if (this.callbacks.onMatchEnd) {
        this.callbacks.onMatchEnd({ scoreA: this.scoreA, scoreB: this.scoreB });
      }
    }

    _assignControlledPlayers() {
      // Ensure team 0 has 1 controlled field player (and team 1 in 2p mode)
      const teamsToControl = this.mode === '2p' ? [0, 1] : [0];
      for (const tIdx of teamsToControl) {
        const input = this._getInput(tIdx);
        const fieldPlayers = this.players.filter((p) => p.teamIdx === tIdx && p.role !== 'gk');
        let current = fieldPlayers.find((p) => p.controlled);

        // If a teammate owns the ball, always control the owner!
        if (this.ball.owner && this.ball.owner.teamIdx === tIdx && this.ball.owner.role !== 'gk') {
          for (const p of fieldPlayers) p.controlled = p === this.ball.owner;
          continue;
        }

        // Manual switch or auto switch if current is stunned
        if (input.switchBtn || !current || (current.stunTimer > 0 && this.ball.owner?.teamIdx !== tIdx)) {
          let best = null;
          let bestDist = Infinity;
          for (const p of fieldPlayers) {
            if (input.switchBtn && p === current) continue;
            if (p.stunTimer > 0) continue;
            const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
            if (d < bestDist) {
              bestDist = d;
              best = p;
            }
          }
          if (best) {
            for (const p of fieldPlayers) p.controlled = p === best;
          }
        }
      }
    }

    _updatePlayers() {
      for (const p of this.players) {
        p.sprinting = false; // Only the currently selected player in _controlPlayer can sprint!
        if (!p.controlled) {
          p.stamina = Math.min(100, (p.stamina || 100) + 0.3);
          if (p.exhausted && p.stamina >= 40) p.exhausted = false;
        }
        if (p.role === 'gk' && p.stunTimer === 0 && p.shockTimer === 0) {
          p.gkStamina = Math.min(100, (p.gkStamina ?? 100) + 0.038);
        }
        if (this.ball.owner !== p) p.shotCharge = 0;
        if (p.landSquash > 0) p.landSquash--;
        if (p.invulnTimer > 0) p.invulnTimer--;
        if (p.aiCooldown > 0) p.aiCooldown--;

        // Shocked / Stunned physics
        if (p.shockTimer > 0) {
          p.shockTimer--;
          p.x += p.vx;
          p.y += p.vy;
          p.z += p.vz;
          if (p.z > 0) p.vz -= GRAVITY;
          else { p.z = 0; p.vz = 0; p.vx *= 0.8; p.vy *= 0.8; }
          this._clampPlayer(p);
          if (p.shockTimer === 0) p.state = 'idle';
          continue;
        }

        if (p.stunTimer > 0) {
          p.stunTimer--;
          p.x += p.vx;
          p.y += p.vy;
          p.z += p.vz;
          if (p.z > 0) {
            p.vz -= GRAVITY;
          } else {
            p.z = 0;
            if (Math.abs(p.vz) > 1.5) {
              p.vz = -p.vz * 0.35;
              const turf = this.stadium.id === 'desert' ? '#eab308' : '#78350f';
              this._spawnParticles(p.x, p.y, 1, turf, 4, 1.8);
              if (p.damageLevel >= 1) this._spawnBlood(p.x, p.y, 2, 5, Math.sign(p.vx) || 1);
            } else p.vz = 0;
            p.vx *= 0.84;
            p.vy *= 0.84;
          }
          this._clampPlayer(p);
          if (p.stunTimer === 0) {
            p.state = 'idle';
            p.invulnTimer = 35;
          }
          continue;
        }

        // Action timers (kick, punch, air_punch, tackle, air_kick, bicycle, gk_rush, gk_punch, dive)
        if (p.stateTimer > 0) {
          p.stateTimer--;
          if (p.state === 'tackle') {
            p.vx *= 0.92;
            p.vy *= 0.92;
            if (this.frame % 2 === 0 && p.stateTimer > 4) {
              this._spawnParticles(p.x - p.facing * 5, p.y, 3, p.team.tackleColor || '#86efac', 3, 2.1);
            }
            const tRange = p.team.tackleEffect === 'shield' ? 27 : 22;
            if (p.stateTimer > 4) this._checkCombatHit(p, tRange, 4.9, 50, 'tackle');
          } else if (p.state === 'punch' || p.state === 'air_punch') {
            if (p.state === 'punch') {
              p.vx *= 0.84;
              p.vy *= 0.84;
            } else {
              p.vx *= 0.95;
              p.vy *= 0.92;
              if (p.airStyle === 'air_thunder' && this.frame % 2 === 0) {
                this._spawnParticles(p.x + (Math.random() - 0.5) * 18, p.y, p.z + 12, '#38bdf8', 2, 2.2);
              } else if (p.airStyle === 'hose_whip' && this.frame % 2 === 0) {
                this._spawnParticles(p.x + p.facing * 18, p.y, p.z + 10, '#38bdf8', 2, 2.5);
              }
            }
            // Active hit window matches the visual strike phase (after anticipation wind-up!)
            if (p.stateTimer <= 17 && p.stateTimer >= 4) {
              const isSpinOrArea = p.airStyle === 'axe_spin' || p.airStyle === 'air_thunder' || p.airStyle === 'hammer_spin' || p.airStyle === 'pan_smash';
              const hitRange = p.airStyle === 'hose_whip' ? 38 : (isSpinOrArea ? 32 : 26);
              this._checkCombatHit(p, hitRange, (p.team.punchKnock || 5.6) * (p.state === 'air_punch' ? 1.15 : 1), 62, 'punch', p.state === 'air_punch' ? 38 : 24);
            }
          } else if (p.state === 'air_kick') {
            p.vx *= 0.96;
            p.vy *= 0.92;
            if (this.frame % 2 === 0) {
              const trailCol = p.airStyle === 'knee_dive' ? '#fb923c' : (p.airStyle === 'spin_kick' ? '#facc15' : '#e0f2fe');
              this._spawnParticles(p.x - p.facing * 8, p.y, p.z + 6, trailCol, 2, 1.9);
            }
            if (p.stateTimer > 3) {
              const kRange = p.airStyle === 'spin_kick' ? 31 : 27;
              this._checkCombatHit(p, kRange, p.airStyle === 'knee_dive' ? 5.8 : 5.2, 56, 'air_kick', 36);
            }
          } else if (p.state === 'gk_rush') {
            p.vx *= 0.94;
            p.vy *= 0.92;
            if (this.frame % 2 === 0) {
              this._spawnParticles(p.x - p.facing * 8, p.y, 6, '#38bdf8', 3, 2.2);
            }
            if (p.stateTimer > 4) {
              this._checkCombatHit(p, 29, 6.2, 58, 'tackle', 28);
            }
          } else if (p.state === 'gk_punch') {
            p.vx *= 0.95;
            p.vy *= 0.92;
            if (this.frame % 2 === 0) {
              this._spawnParticles(p.x + p.facing * 10, p.y, p.z + 14, '#facc15', 2, 2.0);
            }
            if (p.stateTimer > 4) {
              this._checkCombatHit(p, 32, 6.4, 62, 'punch', 38);
              // Also punch-clear loose ball far away from danger!
              if (!this.ball.owner && Math.hypot(this.ball.x - p.x, this.ball.y - p.y) < 34 && Math.abs(this.ball.z - (p.z + 12)) < 32) {
                const clearDir = p.teamIdx === 0 ? 1 : -1;
                this.ball.vx = clearDir * 7.8;
                this.ball.vy = (Math.random() - 0.5) * 3.8;
                this.ball.vz = 4.6;
                this.ball.superType = null;
                this.ball.powerShot = false;
                this.ball.lastTouchTeam = p.teamIdx;
                this.ball.pickupCooldown = 14;
                this.audio.kick();
                this._spawnShockwave(this.ball.x, this.ball.y, this.ball.z + 6, '#facc15', 24);
                this._spawnHitText(p.x, p.y, p.z + 10, '¡PUÑO DESPEJE!', '#facc15');
              }
            }
          } else if (p.state === 'dive') {
            p.vx *= 0.93;
            p.vy *= 0.93;
            if (this.frame % 3 === 0) {
              this._spawnParticles(p.x, p.y, 4, '#e0f2fe', 2, 1.5);
            }
          }
          if (p.stateTimer === 0 && p.z === 0) {
            p.state = 'idle';
            p.airStyle = null;
          }
        } else {
          // Movement & actions
          if (p.controlled) {
            this._controlPlayer(p, this._getInput(p.teamIdx));
          } else if (p.role === 'gk') {
            this._aiGoalkeeper(p);
          } else {
            this._aiFieldPlayer(p);
          }
        }

        // Apply puddle slowdown
        let speedMult = 1.0;
        if (p.z === 0) {
          for (const pud of this.puddles) {
            const dx = (p.x - pud.x) / pud.rx;
            const dy = (p.y - pud.y) / pud.ry;
            if (dx * dx + dy * dy < 1) {
              speedMult = 0.68;
              if ((Math.abs(p.vx) > 0.5 || Math.abs(p.vy) > 0.5) && this.frame % 10 === 0) {
                this._spawnParticles(p.x, p.y, 2, '#60a5fa', 2, 1.4);
              }
            }
          }
        }

        const wasAir = p.z > 0;
        p.x += p.vx * speedMult;
        p.y += p.vy * speedMult;
        p.z += p.vz;

        if (p.z > 0) {
          p.vz -= GRAVITY;
        } else {
          p.z = 0;
          if (wasAir) {
            p.landSquash = 6;
            const dustColor = this.stadium.id === 'desert' ? '#fde047' : '#d6d3d1';
            this._spawnParticles(p.x, p.y, 1, dustColor, 3, 1.4);
            // Heavy dive landing shockwave for Knee Dive or Builder Hammer Slam!
            if (p.airStyle === 'knee_dive' || p.airStyle === 'hammer_spin') {
              this._spawnShockwave(p.x, p.y, 4, p.airStyle === 'knee_dive' ? '#fb923c' : '#facc15', 26);
              this._shake(4, 9);
              this._checkCombatHit(p, 30, 5.4, 52, p.airStyle === 'knee_dive' ? 'air_kick' : 'punch', 24);
            }
          }
          p.vz = 0;
          if (p.state === 'jump' || p.state === 'bicycle' || p.state === 'air_kick' || p.state === 'air_punch') {
            p.state = 'idle';
            p.airStyle = null;
          }
        }

        if (Math.abs(p.vx) > 0.2 || Math.abs(p.vy) > 0.2) {
          p.animTimer += p.exhausted ? 0.13 : 0.24;
        } else {
          p.animTimer = 0;
        }

        this._clampPlayer(p);
      }
    }

    _clampPlayer(p) {
      const minX = p.role === 'gk' ? (p.teamIdx === 0 ? PITCH_LEFT + 6 : PITCH_RIGHT - 135) : PITCH_LEFT + 4;
      const maxX = p.role === 'gk' ? (p.teamIdx === 0 ? PITCH_LEFT + 135 : PITCH_RIGHT - 6) : PITCH_RIGHT - 4;
      p.x = Math.max(minX, Math.min(maxX, p.x));
      p.y = Math.max(PITCH_TOP + 6, Math.min(PITCH_BOTTOM - 4, p.y));
    }

    _controlPlayer(p, input) {
      const isMoving = Math.abs(input.dx) > 0.05 || Math.abs(input.dy) > 0.05;
      const canSprint = !p.exhausted && p.stamina > 0;
      p.sprinting = !!(input.turbo && isMoving && canSprint);

      if (p.sprinting) {
        p.stamina = Math.max(0, p.stamina - 0.62);
        if (p.stamina <= 0) {
          p.exhausted = true;
          p.sprinting = false;
          this._spawnHitText(p.x, p.y, 12, '¡AGOTADO!', '#f87171');
        }
      } else if (isMoving) {
        p.stamina = Math.min(100, p.stamina + (p.exhausted ? 0.30 : 0.28));
      } else {
        p.stamina = Math.min(100, p.stamina + (p.exhausted ? 0.62 : 0.55));
      }

      if (p.exhausted && p.stamina >= 40) {
        p.exhausted = false;
        this._spawnHitText(p.x, p.y, 12, '¡RECUPERADO!', '#4ade80');
      }

      // Exhausted players walk noticeably slower than normal until they recover to 40% stamina!
      const speedFactor = p.exhausted ? 0.56 : (p.sprinting ? 1.38 : 1.0);
      const baseSpeed = 2.6 * p.team.stats.speed * speedFactor * (this.ball.owner === p ? 0.94 : 1.0);
      p.vx = input.dx * baseSpeed;
      p.vy = input.dy * baseSpeed * 0.85;
      if (input.dx > 0.1) p.facing = 1;
      else if (input.dx < -0.1) p.facing = -1;

      if (p.z === 0) {
        p.state = isMoving ? (p.exhausted ? 'walk' : 'run') : 'idle';
        if (p.sprinting) {
          p.animTimer += 0.16; // Turbo leg cycle!
          if (this.frame % 4 === 0) {
            this._spawnParticles(p.x - p.facing * 7, p.y, 2, '#fde047', 2, 1.5);
          }
        }
      }

      // Jump
      if (input.jump && p.z === 0) {
        p.vz = 5.5;
        p.state = 'jump';
        p.airStyle = null;
        this.audio.jump();
      }

      const hasBall = this.ball.owner === p;
      const nearAirBall = !this.ball.owner && Math.hypot(this.ball.x - p.x, this.ball.y - p.y) < 28 && Math.abs(this.ball.z - p.z) < 26;

      // Hold-to-charge Shoot when owning the ball:
      // Tap (<42%) = Normal Shot | Hold (>=42%) = Strong Shot | Max (>=85%) + Super Ready = Profession Super Shot!
      if (hasBall) {
        if (input.shootHeld) {
          p.shotCharge = Math.min(100, (p.shotCharge || 0) + 2.5);
        } else if (p.shotCharge > 0) {
          const charge = p.shotCharge;
          p.shotCharge = 0;
          const isAir = p.z > 6;
          const meter = p.teamIdx === 0 ? this.superA : this.superB;
          const isSuper = (charge >= 85 && meter >= 60) || (isAir && charge >= 55 && meter >= 50);
          const isStrong = !isSuper && charge >= 42;
          this._shootBall(p, input.dx, input.dy, isSuper, isAir, isStrong);
        }
      } else if (input.shoot) {
        if (p.z > 6 && nearAirBall) {
          const meter = p.teamIdx === 0 ? this.superA : this.superB;
          const canSuper = meter >= 60;
          this._shootBall(p, input.dx, input.dy, canSuper, true, !canSuper);
        } else if (p.z === 0) {
          p.state = 'punch';
          p.airStyle = null;
          p.stateTimer = 22;
          p.vx = p.facing * 3.1;
          p.vy = input.dy * 1.3;
          this.audio.punch();
          this._spawnHitText(p.x + p.facing * 12, p.y, p.z + 6, p.team.punchName || '¡GOLPE!', p.team.punchColor || '#facc15');
          this._spawnParticles(p.x + p.facing * 16, p.y, 16, p.team.punchColor || '#facc15', 5, 2.2);
        } else {
          // UNIQUE PROFESSION AIR SPECIAL ATTACKS!
          const prof = p.team.profession;
          const dirX = input.dx !== 0 ? Math.sign(input.dx) : p.facing;
          p.facing = dirX;
          p.state = 'air_punch';
          p.stateTimer = 24;
          p.airAttackCount = (p.airAttackCount || 0) + 1;

          if (prof === 'firefighter') {
            if (p.airAttackCount % 2 === 1) {
              // Spinning Axe Cyclone!
              p.airStyle = 'axe_spin';
              p.vx = dirX * 4.0;
              p.vy = input.dy * 1.6;
              p.vz = Math.max(p.vz, 1.4);
              this.audio.punch();
              this._spawnHitText(p.x, p.y, p.z + 12, '¡GIRO CON HACHA!', '#ef4444');
              this._spawnParticles(p.x, p.y, p.z + 16, '#fef08a', 8, 2.8);
            } else {
              // Firehose Whip + pressurized water blast!
              p.airStyle = 'hose_whip';
              p.vx = dirX * 2.8;
              p.vy = input.dy * 1.2;
              p.vz = Math.max(p.vz, 1.0);
              this.audio.kick();
              this._spawnHitText(p.x + dirX * 14, p.y, p.z + 12, '¡LATIGAZO MANGUERA!', '#38bdf8');
              this._spawnProjectile(p, 'water_whip', dirX * 7.6, input.dy * 2.2, -0.5);
            }
          } else if (prof === 'doctor') {
            // Flying Scalpel Throw!
            p.airStyle = 'scalpel_throw';
            p.vx = dirX * 2.2;
            p.vy = input.dy * 1.2;
            p.vz = Math.max(p.vz, 1.2);
            this.audio.punch();
            this._spawnHitText(p.x + dirX * 12, p.y, p.z + 12, '¡LANZA BISTURÍ!', '#38bdf8');
            this._spawnProjectile(p, 'scalpel', dirX * 8.4, input.dy * 2.4, -0.55);
          } else if (prof === 'builder') {
            // Spinning Sledgehammer Dive Slam!
            p.airStyle = 'hammer_spin';
            p.vx = dirX * 4.3;
            p.vy = input.dy * 1.6;
            p.vz = -1.8;
            this.audio.punch();
            this._spawnHitText(p.x, p.y, p.z + 12, '¡GIRO DE MAZA!', '#facc15');
            this._spawnParticles(p.x, p.y, p.z + 14, '#cbd5e1', 8, 2.6);
          } else if (prof === 'chef') {
            // Aerial Spinning Frying Pan Smash!
            p.airStyle = 'pan_smash';
            p.vx = dirX * 4.1;
            p.vy = input.dy * 1.6;
            p.vz = Math.max(p.vz, 1.3);
            this.audio.postHit();
            this._spawnHitText(p.x, p.y, p.z + 12, '¡SARTENAZO AÉREO!', '#f59e0b');
            this._spawnParticles(p.x + dirX * 12, p.y, p.z + 14, '#facc15', 8, 2.8);
          } else if (prof === 'police') {
            // Mid-air Tactical Pistol Shot!
            p.airStyle = 'pistol_shot';
            p.vx = -dirX * 1.4; // cool recoil!
            p.vy = input.dy * 1.0;
            p.vz = Math.max(p.vz, 1.4);
            this.audio.punch();
            this._spawnHitText(p.x + dirX * 14, p.y, p.z + 12, '¡DISPARO TÁCTICO!', '#60a5fa');
            this._spawnParticles(p.x + dirX * 18, p.y, p.z + 16, '#fef08a', 6, 3.0);
            this._spawnProjectile(p, 'bullet', dirX * 10.2, input.dy * 2.2, -0.45);
          } else if (prof === 'electrician') {
            // Mid-air High-Voltage Electric Discharge!
            p.airStyle = 'air_thunder';
            p.vx = dirX * 3.4;
            p.vy = input.dy * 1.4;
            p.vz = Math.max(p.vz, 1.5);
            this.audio.lightning();
            this._spawnHitText(p.x, p.y, p.z + 14, '¡DESCARGA AÉREA!', '#38bdf8');
            this._spawnShockwave(p.x, p.y, p.z + 14, '#38bdf8', 32);
            this._spawnProjectile(p, 'spark_bolt', dirX * 8.2, input.dy * 2.2, -0.5);
          } else {
            p.airStyle = 'axe_spin';
            p.vx = dirX * 3.8;
            p.vy = input.dy * 1.6;
            p.vz = Math.min(p.vz, 1.4);
            this.audio.punch();
            this._spawnHitText(p.x + p.facing * 12, p.y, p.z + 10, `${p.team.punchName || '¡GOLPE!'} AÉREO`, p.team.punchColor || '#facc15');
          }
        }
      }

      // Pass / Profession Slide Tackle / Varied Aerial Kicks!
      if (input.pass) {
        if (hasBall) {
          p.shotCharge = 0;
          this._passBall(p, input.dx, input.dy);
        } else if (p.z === 0) {
          p.state = 'tackle';
          p.airStyle = null;
          p.stateTimer = 20;
          p.vx = (input.dx !== 0 ? Math.sign(input.dx) : p.facing) * 4.6;
          p.vy = input.dy * 2.1;
          this.audio.kick();
          this._spawnHitText(p.x + p.facing * 10, p.y, p.z + 4, p.team.tackleName || '¡BARRIDA!', p.team.tackleColor || '#38bdf8');
        } else {
          // 3 VARIED AERIAL KICKS: Spinning Kick, Diagonal Knee Dive, or Classic Flying Kick!
          const dirX = input.dx !== 0 ? Math.sign(input.dx) : p.facing;
          p.facing = dirX;
          p.state = 'air_kick';
          p.stateTimer = 22;
          p.airAttackCount = (p.airAttackCount || 0) + 1;

          let kickStyle = 'fly_kick';
          if (input.dy > 0.35 || p.airAttackCount % 3 === 2) {
            kickStyle = 'knee_dive';
          } else if (Math.abs(input.dx) < 0.2 || p.airAttackCount % 3 === 1) {
            kickStyle = 'spin_kick';
          }
          p.airStyle = kickStyle;
          this.audio.kick();

          if (kickStyle === 'knee_dive') {
            p.vx = dirX * 5.2;
            p.vy = input.dy * 2.0;
            p.vz = -2.2; // Diagonal diving knee!
            this._spawnHitText(p.x + dirX * 10, p.y, p.z + 10, '¡RODILLAZO DIAGONAL!', '#fb923c');
          } else if (kickStyle === 'spin_kick') {
            p.vx = dirX * 4.4;
            p.vy = input.dy * 1.8;
            p.vz = Math.max(p.vz, 1.5); // Hurricane spinning kick!
            this._spawnHitText(p.x, p.y, p.z + 12, '¡PATADA GIRATORIA!', '#facc15');
          } else {
            p.vx = dirX * 5.0;
            p.vy = input.dy * 1.8;
            p.vz = Math.max(p.vz, 0.9);
            this._spawnHitText(p.x + dirX * 10, p.y, p.z + 8, '¡PATADA VOLADORA!', '#fde047');
          }
        }
      }
    }

    _spawnShockwave(x, y, z, color = '#ffffff', maxR = 24) {
      this.shockwaves.push({ x, y, z, r: 4, maxR, color, life: 16, maxLife: 16 });
    }

    _checkCombatHit(attacker, range, knockSpeed, stunDuration, attackKind = 'punch', zTolerance = 24) {
      for (const target of this.players) {
        if (target.teamIdx === attacker.teamIdx) continue;
        if (target.stunTimer > 0 || target.shockTimer > 0 || target.invulnTimer > 0) continue;
        const dist = Math.hypot(target.x - attacker.x, (target.y - attacker.y) * 1.3);
        if (dist < range && Math.abs(target.z - attacker.z) < zTolerance) {
          // Goalkeepers CANNOT be knocked down by field players — attackers rebound and get KO'd!
          if (target.role === 'gk') {
            const reboundDir = attacker.x < target.x ? -1 : 1;
            attacker.stateTimer = 0;
            this._knockOutPlayer(
              attacker,
              reboundDir * 3.4,
              (attacker.y - target.y) * 0.08,
              3.1,
              52,
              { bloodCount: 10, label: '¡ARQUERO INTOCABLE!', color: '#38bdf8', dirX: reboundDir }
            );
            this._spawnShockwave(target.x, target.y, target.z + 14, '#38bdf8', 26);
            this.audio.postHit();
            return;
          }

          const isPunch = attackKind === 'punch';
          const isAirKick = attackKind === 'air_kick';
          const bloodAmt = isPunch ? (attacker.team.punchBlood || 14) : (isAirKick ? 14 : (attacker.team.tackleBlood || 12));
          const label = isPunch
            ? (attacker.team.punchName || '¡POW!')
            : isAirKick
              ? '¡PATADÓN!'
              : (attacker.team.tackleName || '¡BARRIDA!');
          const color = isPunch
            ? (attacker.team.punchColor || '#facc15')
            : isAirKick
              ? '#fde047'
              : (attacker.team.tackleColor || '#38bdf8');

          // Tight, punchy knockback so opponents tumble nearby instead of flying across the field!
          const tunedKnock = knockSpeed * 0.46 * attacker.team.stats.tackle;
          this._knockOutPlayer(
            target,
            attacker.facing * tunedKnock,
            (target.y - attacker.y) * 0.06,
            isPunch ? 2.5 : (isAirKick ? 2.9 : 2.1),
            Math.round(stunDuration * 0.82),
            { bloodCount: bloodAmt, label, color, dirX: attacker.facing }
          );
          this._spawnShockwave(target.x, target.y, target.z + 14, color, 20);

          // Special profession status effects!
          if ((isPunch && attacker.team.punchShock) || (!isPunch && !isAirKick && attacker.team.tackleEffect === 'sparks')) {
            target.shockTimer = 34;
            this.audio.lightning();
          }

          if (attacker.teamIdx === 0) this.superA = Math.min(100, this.superA + 12);
          else this.superB = Math.min(100, this.superB + 12);
        }
      }
    }

    _spawnBlood(x, y, z, count = 14, dirX = 0) {
      const shades = ['#dc2626', '#ef4444', '#991b1b', '#b91c1c', '#7f1d1d'];
      for (let i = 0; i < count; i++) {
        const spread = dirX !== 0 ? (Math.random() - 0.5) * 1.5 : Math.random() * Math.PI * 2;
        const baseAng = dirX !== 0 ? (dirX > 0 ? 0 : Math.PI) + spread : spread;
        const spd = 1.2 + Math.random() * 3.4;
        this.particles.push({
          x,
          y,
          z: z + 4,
          vx: Math.cos(baseAng) * spd,
          vy: Math.sin(baseAng) * spd * 0.65,
          vz: 1.4 + Math.random() * 3.0,
          color: shades[i % shades.length],
          size: i % 3 === 0 ? 3 : 2,
          life: 22 + Math.floor(Math.random() * 16),
          isBlood: true
        });
      }
      // Rich organic blood pools + satellite drops on the pitch
      const poolCount = Math.min(4, Math.max(2, Math.floor(count / 5)));
      for (let i = 0; i < poolCount; i++) {
        const drops = [];
        for (let d = 0; d < 3; d++) {
          drops.push([Math.round((Math.random() - 0.5) * 12), Math.round((Math.random() - 0.5) * 7), 1 + (d % 2)]);
        }
        this.bloodDecals.push({
          x: x + dirX * (4 + Math.random() * 14) + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 12,
          w: 3 + Math.floor(Math.random() * 5),
          h: 2 + Math.floor(Math.random() * 3),
          drops,
          life: 620
        });
      }
      if (this.bloodDecals.length > 64) this.bloodDecals.splice(0, this.bloodDecals.length - 64);
    }

    _spawnHitText(x, y, z, text, color = '#facc15') {
      this.hitTexts.push({ x, y, z: z + 28, text, color, life: 38 });
    }

    _knockOutPlayer(p, vx, vy, vz, duration = 55, opts = {}) {
      if (this.ball.owner === p) {
        this.ball.owner = null;
        this.ball.vx = vx * 0.65;
        this.ball.vy = vy * 0.65;
        this.ball.vz = 3.2;
        this.ball.pickupCooldown = 14;
      }
      p.shotCharge = 0;
      p.state = 'stun';
      p.stunTimer = duration;
      p.damageLevel = Math.min(3, (p.damageLevel || 0) + 1);
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      this.audio.hitStun();
      this._shake(6, 13);
      this._spawnParticles(p.x, p.y, p.z + 16, opts.color || '#fef08a', 8, 3.0);
      this._spawnBlood(p.x, p.y, p.z + 15, opts.bloodCount || 14, opts.dirX || Math.sign(vx));
      const fallback = ['¡POW!', '¡CRACK!', '¡BAM!', '¡SMASH!'];
      this._spawnHitText(p.x, p.y, p.z, opts.label || fallback[Math.floor(Math.random() * fallback.length)], opts.color || '#facc15');
    }

    _passBall(p, dx, dy) {
      // Find best teammate in facing direction
      const mates = this.players.filter((m) => m.teamIdx === p.teamIdx && m !== p && m.stunTimer === 0);
      let target = null;
      let bestScore = -Infinity;
      for (const m of mates) {
        const vx = m.x - p.x;
        const vy = m.y - p.y;
        const dist = Math.hypot(vx, vy);
        if (dist < 10) continue;
        const dirDot = (dx !== 0 || dy !== 0) ? (vx * dx + vy * dy) / dist : (vx * p.facing) / dist;
        const score = dirDot * 220 - dist * 0.35 + (m.role === 'gk' ? -90 : 0);
        if (score > bestScore) {
          bestScore = score;
          target = m;
        }
      }

      this.ball.owner = null;
      this.ball.pickupCooldown = 12;
      this.ball.superType = null;
      this.ball.powerShot = false;
      this.ball.lastTouchTeam = p.teamIdx;

      if (target) {
        const ang = Math.atan2(target.y - p.y, target.x - p.x);
        const speed = 6.2;
        this.ball.vx = Math.cos(ang) * speed;
        this.ball.vy = Math.sin(ang) * speed * 0.85;
        this.ball.vz = 2.0;
        p.facing = Math.cos(ang) >= 0 ? 1 : -1;
      } else {
        this.ball.vx = p.facing * 5.8;
        this.ball.vy = dy * 2.5;
        this.ball.vz = 1.8;
      }

      p.state = 'kick';
      p.stateTimer = 10;
      if (p.teamIdx === 0) this.superA = Math.min(100, this.superA + 8);
      else this.superB = Math.min(100, this.superB + 8);
      this.audio.pass();
    }

    _shootBall(p, dx, dy, isSuper, isAir, isStrong = false) {
      const targetGoalX = p.teamIdx === 0 ? PITCH_RIGHT : PITCH_LEFT;
      const goalMidY = (GOAL_TOP + GOAL_BOTTOM) / 2 + (dy * 26);

      const ang = Math.atan2(goalMidY - p.y, targetGoalX - p.x);
      const power = (isSuper ? 9.8 : (isStrong ? 8.4 : (isAir ? 7.7 : 6.7))) * p.team.stats.power;

      this.ball.owner = null;
      this.ball.pickupCooldown = 14;
      this.ball.lastTouchTeam = p.teamIdx;
      this.ball.vx = Math.cos(ang) * power;
      this.ball.vy = Math.sin(ang) * power * 0.72;
      this.ball.vz = isSuper ? 2.4 : (isStrong ? 2.6 : (isAir ? 2.2 : 3.1));
      p.facing = p.teamIdx === 0 ? 1 : -1;
      p.state = isAir ? 'bicycle' : 'kick';
      p.stateTimer = 16;

      if (isSuper) {
        this.ball.superType = p.team.superType;
        this.ball.powerShot = false;
        this.ball.superTimer = 95;
        this.ball.superOwnerTeam = p.teamIdx;
        this.ball.curvePhase = 0;
        this.ball.curveDir = p.y > (GOAL_TOP + GOAL_BOTTOM) / 2 ? -1 : 1;

        if (p.teamIdx === 0) this.superA = Math.max(0, this.superA - 65);
        else this.superB = Math.max(0, this.superB - 65);

        this.audio.superShot();
        this._shake(7, 18);
        this._showBanner(`¡${p.team.superName}!`, p.name, p.team.superColor, 65);
        this._spawnShockwave(this.ball.x, this.ball.y, this.ball.z + 8, p.team.superColor, 36);
        this._spawnParticles(this.ball.x, this.ball.y, this.ball.z + 8, p.team.superColor, 20, 4.4);
      } else if (isStrong) {
        this.ball.superType = null;
        this.ball.powerShot = true;
        this.audio.kick();
        this._shake(3, 8);
        this._spawnHitText(p.x + p.facing * 12, p.y, p.z + 8, '¡TIRO FUERTE!', '#fb923c');
        this._spawnShockwave(this.ball.x, this.ball.y, this.ball.z + 6, '#fb923c', 24);
        this._spawnParticles(this.ball.x, this.ball.y, this.ball.z + 6, '#facc15', 12, 3.2);
      } else {
        this.ball.superType = null;
        this.ball.powerShot = false;
        this.audio.kick();
        this._spawnShockwave(this.ball.x, this.ball.y, this.ball.z + 6, '#ffffff', 18);
        this._spawnParticles(this.ball.x, this.ball.y, this.ball.z + 6, '#ffffff', 7, 2.2);
      }
    }

    _spawnProjectile(owner, kind, vx, vy, vz = 0) {
      this.projectiles.push({
        owner,
        teamIdx: owner.teamIdx,
        kind, // 'scalpel' | 'bullet' | 'spark_bolt' | 'water_whip'
        x: owner.x + owner.facing * 14,
        y: owner.y,
        z: owner.z + 15,
        vx,
        vy,
        vz,
        facing: owner.facing,
        spin: 0,
        life: kind === 'water_whip' ? 22 : (kind === 'bullet' ? 36 : 42)
      });
    }

    _updateProjectiles() {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.x += pr.vx;
        pr.y += pr.vy;
        pr.z += pr.vz;
        pr.spin += 0.45 * pr.facing;
        pr.life--;

        if (pr.kind === 'water_whip' && this.frame % 2 === 0) {
          this._spawnParticles(pr.x, pr.y, pr.z, '#38bdf8', 2, 1.5);
        } else if (pr.kind === 'spark_bolt' && this.frame % 2 === 0) {
          this._spawnParticles(pr.x, pr.y, pr.z, '#fef08a', 2, 1.6);
        }

        // Check collision with opposing players
        let hit = false;
        for (const target of this.players) {
          if (target.teamIdx === pr.teamIdx) continue;
          if (target.stunTimer > 0 || target.shockTimer > 0 || target.invulnTimer > 0) continue;
          const dist = Math.hypot(target.x - pr.x, (target.y - pr.y) * 1.35);
          if (dist < 18 && Math.abs(target.z + 12 - pr.z) < 22) {
            if (target.role === 'gk') {
              // Goalkeeper blocks projectiles!
              this.audio.postHit();
              this._spawnShockwave(target.x, target.y, target.z + 14, '#38bdf8', 20);
              this._spawnHitText(target.x, target.y, target.z + 10, '¡BLOQUEADO!', '#38bdf8');
              hit = true;
              break;
            }
            const dir = Math.sign(pr.vx) || pr.facing;
            const cfg = {
              scalpel: { label: '¡CORTE BISTURÍ!', color: '#ef4444', blood: 20, stun: 52, shock: false },
              bullet: { label: '¡IMPACTO!', color: '#facc15', blood: 18, stun: 56, shock: false },
              spark_bolt: { label: '¡ELECTROCUTADO!', color: '#38bdf8', blood: 8, stun: 48, shock: true },
              water_whip: { label: '¡CHORRO A PRESIÓN!', color: '#38bdf8', blood: 6, stun: 46, shock: false }
            }[pr.kind] || { label: '¡IMPACTO!', color: '#facc15', blood: 12, stun: 48, shock: false };

            this._knockOutPlayer(target, dir * 3.4, (target.y - pr.y) * 0.08, 2.7, cfg.stun, {
              bloodCount: cfg.blood,
              label: cfg.label,
              color: cfg.color,
              dirX: dir
            });
            this._spawnShockwave(target.x, target.y, target.z + 12, cfg.color, 24);
            if (cfg.shock) {
              target.shockTimer = 38;
              this.audio.lightning();
            }
            hit = true;
            break;
          }
        }

        if (hit || pr.life <= 0 || pr.z <= 0 || pr.x < PITCH_LEFT - 10 || pr.x > PITCH_RIGHT + 10) {
          if (!hit && pr.z <= 0) {
            this._spawnParticles(pr.x, pr.y, 2, pr.kind === 'water_whip' ? '#38bdf8' : '#e2e8f0', 4, 1.8);
          }
          this.projectiles.splice(i, 1);
        }
      }
    }

    _aiGoalkeeper(gk) {
      const isLeft = gk.teamIdx === 0;
      const outDir = isLeft ? 1 : -1;
      const baseX = isLeft ? PITCH_LEFT + 18 : PITCH_RIGHT - 18;
      const boxLimitX = isLeft ? PITCH_LEFT + 132 : PITCH_RIGHT - 132;
      const boxTop = GOAL_TOP - 46;
      const boxBottom = GOAL_BOTTOM + 46;

      if (this.ball.owner === gk) {
        // Clear/pass to forward teammate quickly
        if (gk.aiCooldown <= 0) {
          gk.facing = outDir;
          this._passBall(gk, outDir, (Math.random() - 0.5) * 0.8);
          gk.aiCooldown = 28;
        }
        return;
      }

      // 1. AGGRESSIVE BOX DEFENSE: Detect any opponent invading the penalty box!
      let invader = null;
      let invaderDist = Infinity;
      for (const op of this.players) {
        if (op.teamIdx === gk.teamIdx || op.stunTimer > 0 || op.shockTimer > 0) continue;
        const inBoxX = isLeft ? op.x < boxLimitX : op.x > boxLimitX;
        const inBoxY = op.y > boxTop && op.y < boxBottom;
        if (inBoxX && inBoxY) {
          const d = Math.hypot(op.x - gk.x, op.y - gk.y);
          // Prioritize ball carrier inside the box!
          const weight = this.ball.owner === op ? d * 0.45 : d;
          if (weight < invaderDist) {
            invaderDist = weight;
            invader = op;
          }
        }
      }

      // Launch GK Special Attacks against invaders inside the box!
      if (invader && gk.aiCooldown <= 0 && gk.z === 0) {
        const distToInv = Math.hypot(invader.x - gk.x, invader.y - gk.y);
        const ang = Math.atan2(invader.y - gk.y, invader.x - gk.x);

        if (distToInv < 56) {
          gk.facing = Math.cos(ang) >= 0 ? 1 : -1;
          if (invader.z > 8 || (!this.ball.owner && this.ball.z > 10)) {
            // GK SPECIAL 1: Flying Iron Fist Punch!
            gk.state = 'gk_punch';
            gk.stateTimer = 22;
            gk.vx = Math.cos(ang) * 4.5;
            gk.vy = Math.sin(ang) * 2.8;
            gk.vz = 4.6;
            gk.aiCooldown = 46;
            this.audio.punch();
            this._spawnShockwave(gk.x, gk.y, 14, '#facc15', 24);
            this._spawnHitText(gk.x, gk.y, 14, '¡PUÑO DE ARQUERO!', '#facc15');
            return;
          } else {
            // GK SPECIAL 2: Armored Box Rush Charge!
            gk.state = 'gk_rush';
            gk.stateTimer = 20;
            gk.vx = Math.cos(ang) * 5.2;
            gk.vy = Math.sin(ang) * 3.1;
            gk.aiCooldown = 44;
            this.audio.kick();
            this._spawnShockwave(gk.x, gk.y, 10, '#38bdf8', 24);
            this._spawnHitText(gk.x, gk.y, 12, '¡SALIDA DE ARQUERO!', '#38bdf8');
            return;
          }
        }
      }

      // 2. GK SPECIAL 3: Acrobat Dive to stop fast incoming shots to the corners!
      const ballMovingTowardGoal = isLeft ? this.ball.vx < -3.2 : this.ball.vx > 3.2;
      const ballNearGoalX = Math.abs(this.ball.x - baseX) < 115;
      if (!this.ball.owner && ballMovingTowardGoal && ballNearGoalX && gk.z === 0 && gk.aiCooldown <= 0) {
        const dyBall = this.ball.y - gk.y;
        if (Math.abs(dyBall) > 20 && Math.abs(dyBall) < 75) {
          gk.state = 'dive';
          gk.stateTimer = 18;
          gk.vx = outDir * 1.4;
          gk.vy = Math.sign(dyBall) * 4.6;
          gk.vz = 2.6;
          gk.facing = outDir;
          gk.aiCooldown = 36;
          this.audio.jump();
          this._spawnHitText(gk.x, gk.y, 10, '¡VOLADA!', '#38bdf8');
          return;
        }
      }

      // 3. Smart positioning: rush out to close down box invaders or cover goal angle
      const spd = this.difficulty === 'hard' ? 2.85 : 2.35;
      let targetX = baseX;
      let targetY = Math.max(GOAL_TOP + 8, Math.min(GOAL_BOTTOM - 8, this.ball.y));

      if (invader && (this.ball.owner === invader || Math.hypot(this.ball.x - invader.x, this.ball.y - invader.y) < 55)) {
        // Actively charge out to intercept the attacker in the box!
        targetX = invader.x;
        targetY = invader.y;
      } else if (Math.abs(this.ball.x - baseX) < 135) {
        // Narrow the shooting angle
        targetX = baseX + outDir * 24;
      }

      const dx = targetX - gk.x;
      const dy = targetY - gk.y;
      gk.vx = Math.abs(dx) > 3 ? Math.sign(dx) * Math.min(spd, Math.abs(dx)) : 0;
      gk.vy = Math.abs(dy) > 3 ? Math.sign(dy) * Math.min(spd * 0.96, Math.abs(dy)) : 0;
      gk.facing = Math.abs(dx) > 12 ? Math.sign(dx) : outDir;
      gk.state = (Math.abs(gk.vx) > 0.2 || Math.abs(gk.vy) > 0.2) ? 'run' : 'idle';

      // Jump to punch/catch high incoming balls
      if (ballNearGoalX && this.ball.z > 14 && Math.hypot(this.ball.x - gk.x, this.ball.y - gk.y) < 42 && gk.z === 0) {
        gk.vz = 5.0;
        gk.state = 'gk_punch';
        gk.stateTimer = 18;
      }
    }

    _aiFieldPlayer(p) {
      const isLeft = p.teamIdx === 0;
      const attackDir = isLeft ? 1 : -1;
      const targetGoalX = isLeft ? PITCH_RIGHT : PITCH_LEFT;
      const ownGoalX = isLeft ? PITCH_LEFT : PITCH_RIGHT;
      const midY = (PITCH_TOP + PITCH_BOTTOM) / 2;
      const diffMult = this.difficulty === 'hard' ? 1.1 : 0.96;
      const spd = 2.35 * p.team.stats.speed * diffMult;

      // PRACTICE MODE SPARRING AI: keep opponents near the player as active training targets!
      if (this.mode === 'practice' && p.teamIdx === 1) {
        const userP = this.players.find((pl) => pl.teamIdx === 0 && pl.controlled) || this.players[0];
        if (this.ball.owner === p) {
          // Gently pass back toward the middle so the user can test moves smoothly
          if (p.aiCooldown <= 0) {
            this._passBall(p, -1, (Math.random() - 0.5) * 0.5);
            p.aiCooldown = 45;
          }
          return;
        }
        const orbitAngle = this.frame * 0.025 + p.memberIdx * 2.4;
        const desiredX = Math.max(PITCH_LEFT + 140, Math.min(PITCH_RIGHT - 150, userP.x + 85 + Math.cos(orbitAngle) * 45));
        const desiredY = Math.max(PITCH_TOP + 26, Math.min(PITCH_BOTTOM - 26, userP.y + Math.sin(orbitAngle) * 58));
        const dx = desiredX - p.x;
        const dy = desiredY - p.y;
        const d = Math.hypot(dx, dy) || 1;
        p.vx = d > 10 ? (dx / d) * 1.45 : 0;
        p.vy = d > 10 ? (dy / d) * 1.25 : 0;
        p.facing = userP.x >= p.x ? 1 : -1;
        p.state = d > 10 ? 'run' : 'idle';
        return;
      }

      // Subtle teammate separation so AI players NEVER bunch up or get stuck on each other
      let sepX = 0;
      let sepY = 0;
      for (const m of this.players) {
        if (m === p || m.teamIdx !== p.teamIdx || m.role === 'gk') continue;
        const sx = p.x - m.x;
        const sy = p.y - m.y;
        const sd = Math.hypot(sx, sy);
        if (sd > 0.1 && sd < 36) {
          const push = (36 - sd) / 36;
          sepX += (sx / sd) * push * 1.15;
          sepY += (sy / sd) * push * 1.15;
        }
      }

      // 1. IF AI OWNS THE BALL
      if (this.ball.owner === p) {
        const distToGoal = Math.abs(targetGoalX - p.x);

        // Shoot when in range (normal, Strong Shot, or Super Shot!)
        if (distToGoal < 245 && p.aiCooldown <= 0) {
          const meter = p.teamIdx === 0 ? this.superA : this.superB;
          const wantsSuper = meter >= 60 && Math.random() < (this.difficulty === 'hard' ? 0.55 : 0.32);
          const wantsStrong = !wantsSuper && Math.random() < (this.difficulty === 'hard' ? 0.55 : 0.35);
          if (wantsSuper && p.z === 0) {
            p.vz = 5.3;
            p.state = 'jump';
            this.audio.jump();
            p.aiCooldown = 14;
            return;
          }
          this._shootBall(p, attackDir, (Math.random() - 0.5) * 0.9, wantsSuper, p.z > 6, wantsStrong);
          p.aiCooldown = 34;
          return;
        }

        // Mid-air volley/super shoot if jumping with ball
        if (p.z > 10 && distToGoal < 270) {
          const meter = p.teamIdx === 0 ? this.superA : this.superB;
          this._shootBall(p, attackDir, (Math.random() - 0.5) * 0.6, meter >= 55, true, true);
          p.aiCooldown = 38;
          return;
        }

        // Pass or evade if pressured by an opponent
        const nearestOpp = this._findNearestOpponent(p);
        let evadeY = 0;
        if (nearestOpp) {
          const oppDist = Math.hypot(nearestOpp.x - p.x, nearestOpp.y - p.y);
          if (oppDist < 42 && p.aiCooldown <= 0 && Math.random() < 0.08) {
            this._passBall(p, attackDir, 0);
            p.aiCooldown = 26;
            return;
          }
          if (oppDist < 68) {
            evadeY = p.y >= nearestOpp.y ? 0.85 : -0.85;
          }
        }

        // Smart dribble toward goal, weaving around blockers
        const goalDy = Math.abs(midY - p.y) > 26 ? Math.sign(midY - p.y) * 0.55 : 0;
        p.vx = attackDir * spd * 0.95 + sepX * 0.4;
        p.vy = (evadeY !== 0 ? evadeY : goalDy) * spd * 0.72 + sepY * 0.4;
        p.facing = attackDir;
        p.state = 'run';
        return;
      }

      // 2. WITHOUT THE BALL: Active Chasing, Pressing, or Dynamic Off-Ball Support Runs!
      const mates = this.players.filter((m) => m.teamIdx === p.teamIdx && m.role !== 'gk' && m.stunTimer === 0 && m.shockTimer === 0);
      mates.sort((a, b) => Math.hypot(a.x - this.ball.x, a.y - this.ball.y) - Math.hypot(b.x - this.ball.x, b.y - this.ball.y));

      const ownTeamHasBall = !!(this.ball.owner && this.ball.owner.teamIdx === p.teamIdx);
      const oppTeamHasBall = !!(this.ball.owner && this.ball.owner.teamIdx !== p.teamIdx);
      const ballFree = !this.ball.owner;
      const rank = mates.indexOf(p);

      // Chase loose ball or actively press opponent ball-carrier!
      const shouldChase = (!ownTeamHasBall) && (
        rank === 0 ||
        (rank === 1 && (ballFree || Math.hypot(p.x - this.ball.x, p.y - this.ball.y) < 165))
      );

      if (shouldChase) {
        // Predict slightly ahead of moving ball
        const leadX = this.ball.x + this.ball.vx * 6;
        const leadY = this.ball.y + this.ball.vy * 5;
        const dx = leadX - p.x;
        const dy = leadY - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const chaseBoost = rank === 0 ? 1.06 : 0.94;
        p.vx = (dx / dist) * spd * chaseBoost + sepX;
        p.vy = (dy / dist) * spd * 0.85 * chaseBoost + sepY;
        p.facing = dx >= 0 ? 1 : -1;
        p.state = 'run';

        // AI tackles, punches, or jumps to intercept opponent with the ball!
        if (oppTeamHasBall && dist < 38 && p.aiCooldown <= 0 && p.z === 0) {
          const aggro = this.difficulty === 'hard' ? 0.11 : 0.05;
          if (Math.random() < aggro) {
            const r = Math.random();
            if (r < 0.45) {
              p.state = 'tackle';
              p.stateTimer = 20;
              p.vx = p.facing * 4.5;
              p.vy = (dy / dist) * 1.8;
              this.audio.kick();
            } else {
              p.state = 'punch';
              p.stateTimer = 22;
              p.vx = p.facing * 3.1;
              this.audio.punch();
            }
            p.aiCooldown = 44;
          }
        }
        return;
      }

      // 3. DYNAMIC OFF-BALL MOVEMENT (never freeze idle!)
      // Subtle organic weave so teammates always look alive and open passing lanes
      const weaveX = Math.sin(this.frame * 0.032 + p.memberIdx * 2.1) * 26;
      const weaveY = Math.cos(this.frame * 0.04 + p.memberIdx * 1.7) * 24;
      let targetX = this.ball.x;
      let targetY = midY;

      if (ownTeamHasBall) {
        // Offensive support runs: spread into wide lanes & make forward runs ahead of the ball!
        const laneOffset = p.role === 'df' ? -95 : (p.role === 'mf' ? 75 : 155);
        const yLane = p.memberIdx % 2 === 0 ? midY - 78 : midY + 78;
        targetX = this.ball.x + attackDir * laneOffset + weaveX;
        targetY = yLane + weaveY;
      } else {
        // Defensive cover: drop between ball and own goal, marking lanes!
        const coverRatio = p.role === 'df' ? 0.32 : (p.role === 'mf' ? 0.56 : 0.72);
        targetX = ownGoalX + (this.ball.x - ownGoalX) * coverRatio + weaveX * 0.6;
        const yMark = p.role === 'df'
          ? midY + (this.ball.y - midY) * 0.55
          : (p.memberIdx % 2 === 0 ? PITCH_TOP + 58 : PITCH_BOTTOM - 58);
        targetY = yMark + weaveY * 0.7;
      }

      targetX = Math.max(PITCH_LEFT + 72, Math.min(PITCH_RIGHT - 72, targetX));
      targetY = Math.max(PITCH_TOP + 22, Math.min(PITCH_BOTTOM - 22, targetY));

      const dx = targetX - p.x;
      const dy = targetY - p.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 8) {
        const moveScale = Math.min(1, dist / 28);
        p.vx = (dx / dist) * spd * 0.92 * moveScale + sepX;
        p.vy = (dy / dist) * spd * 0.78 * moveScale + sepY;
        p.facing = Math.abs(dx) > 6 ? (dx >= 0 ? 1 : -1) : (this.ball.x >= p.x ? 1 : -1);
        p.state = 'run';
      } else {
        p.vx = sepX * 0.6;
        p.vy = sepY * 0.6;
        p.facing = this.ball.x >= p.x ? 1 : -1;
        p.state = Math.hypot(p.vx, p.vy) > 0.2 ? 'run' : 'idle';
      }
    }

    _findNearestOpponent(p) {
      let best = null;
      let bestD = Infinity;
      for (const o of this.players) {
        if (o.teamIdx === p.teamIdx || o.stunTimer > 0) continue;
        const d = Math.hypot(o.x - p.x, o.y - p.y);
        if (d < bestD) { bestD = d; best = o; }
      }
      return best;
    }

    _updateBall() {
      const b = this.ball;
      if (b.pickupCooldown > 0) b.pickupCooldown--;

      // Record trail
      if (b.superType || Math.hypot(b.vx, b.vy) > 5.5) {
        b.trail.push({ x: b.x, y: b.y, z: b.z, type: b.superType });
        if (b.trail.length > 12) b.trail.shift();
      } else if (b.trail.length > 0) {
        b.trail.shift();
      }

      if (b.owner) {
        const o = b.owner;
        b.x = o.x + o.facing * 10;
        b.y = o.y + 2;
        b.z = o.z;
        b.vx = o.vx;
        b.vy = o.vy;
        b.vz = 0;
        b.superType = null;
        b.powerShot = false;
        // Spin ball visibly while dribbling!
        const dribbleSpd = Math.hypot(o.vx, o.vy);
        if (dribbleSpd > 0.1) {
          b.spin += (o.vx !== 0 ? o.vx : dribbleSpd * o.facing) * 0.28;
          b.spinY = (b.spinY || 0) + o.vy * 0.25;
        }
        return;
      }

      if (b.powerShot && !b.superType) {
        if (this.frame % 2 === 0) {
          this._spawnParticles(b.x, b.y, b.z, '#fb923c', 1, 1.4);
        }
        if (Math.hypot(b.vx, b.vy) < 3.6) {
          b.powerShot = false;
        }
      }

      // Profession Super Shot special trajectories!
      if (b.superType) {
        b.superTimer--;
        b.curvePhase += 0.25;
        if (b.superType === 'firehose') {
          if (this.frame % 2 === 0) {
            this._spawnParticles(b.x, b.y, b.z, '#ff5a00', 2, 1.8);
            this._spawnParticles(b.x, b.y, b.z, '#38bdf8', 1, 1.5);
          }
        } else if (b.superType === 'syringe') {
          // Precision dart with slight toxic wave
          b.vx *= 1.01;
          b.z = Math.max(10, b.z);
          b.vz = 0;
          if (this.frame % 2 === 0) this._spawnParticles(b.x, b.y, b.z, '#4ade80', 2, 1.4);
        } else if (b.superType === 'jackhammer') {
          // Piercing heavy concrete drill!
          b.vx *= 1.015;
          b.z = Math.max(10, b.z);
          b.vz = 0;
          if (this.frame % 2 === 0) this._spawnParticles(b.x, b.y, b.z, '#cbd5e1', 2, 2.0);
        } else if (b.superType === 'pizza') {
          // Wild zig-zag flaming sawblade!
          b.vy = Math.sin(b.curvePhase * 1.3) * 3.5;
          if (b.z < 12) b.vz = 0.6;
          if (this.frame % 2 === 0) this._spawnParticles(b.x, b.y, b.z, '#f59e0b', 2, 1.6);
        } else if (b.superType === 'siren') {
          // Sweeping tactical curve + flashing siren sparks!
          b.vy += Math.sin(b.curvePhase * 0.65) * 0.5 * b.curveDir;
          if (this.frame % 2 === 0) {
            this._spawnParticles(b.x, b.y, b.z, (this.frame >> 2) % 2 === 0 ? '#ef4444' : '#3b82f6', 2, 1.6);
          }
        } else if (b.superType === 'voltage' || b.superType === 'lightning') {
          if (this.frame % 2 === 0) this._spawnParticles(b.x, b.y, b.z, '#38bdf8', 2, 2.4);
          b.vy += (Math.random() - 0.5) * 1.1;
        }

        if (b.superTimer <= 0 || Math.hypot(b.vx, b.vy) < 3.2) {
          b.superType = null;
        }
      }

      b.x += b.vx;
      b.y += b.vy;
      b.z += b.vz;
      b.spin += b.vx * 0.28 + (b.superType ? 0.35 : (b.powerShot ? 0.22 : 0));
      b.spinY = (b.spinY || 0) + b.vy * 0.25;

      if (b.z > 0) {
        b.vz -= GRAVITY * (b.superType ? 0.45 : (b.powerShot ? 0.78 : 1.0));
      } else {
        b.z = 0;
        if (Math.abs(b.vz) > 1.2) {
          b.vz = -b.vz * this.stadium.bounce;
        } else {
          b.vz = 0;
        }
        b.vx *= b.superType ? 0.992 : this.stadium.friction;
        b.vy *= b.superType ? 0.985 : this.stadium.friction;
      }

      // Check goal scoring!
      const inGoalY = b.y > GOAL_TOP + 3 && b.y < GOAL_BOTTOM - 3;
      const underBar = b.z < GOAL_HEIGHT;

      if (this.state === 'playing' && inGoalY && underBar) {
        if (b.x < PITCH_LEFT - 4) {
          this._onGoal(1); // Team B scores on left goal
          return;
        } else if (b.x > PITCH_RIGHT + 4) {
          this._onGoal(0); // Team A scores on right goal
          return;
        }
      }

      // Goalpost collisions
      if (this.state === 'playing' && (b.x <= PITCH_LEFT || b.x >= PITCH_RIGHT)) {
        const hitPost = Math.abs(b.y - GOAL_TOP) < 7 || Math.abs(b.y - GOAL_BOTTOM) < 7;
        const hitBar = inGoalY && Math.abs(b.z - GOAL_HEIGHT) < 7;
        if (hitPost || hitBar) {
          b.vx = -b.vx * 0.72;
          b.vy = (Math.random() - 0.5) * 4;
          b.vz = 3.2;
          b.superType = null;
          b.powerShot = false;
          this.audio.postHit();
          this._shake(5, 10);
          this._spawnParticles(b.x, b.y, b.z, '#ffffff', 10, 3);
        }
      }

      // Keep ball inside pitch walls (arcade bounce style!)
      if (this.state === 'goal') {
        b.x = Math.max(PITCH_LEFT - GOAL_DEPTH + 6, Math.min(PITCH_RIGHT + GOAL_DEPTH - 6, b.x));
        b.y = Math.max(GOAL_TOP + 4, Math.min(GOAL_BOTTOM - 4, b.y));
        b.vx *= 0.85;
        b.vy *= 0.85;
        return;
      }

      if (b.x < PITCH_LEFT && (!inGoalY || !underBar)) {
        b.x = PITCH_LEFT;
        b.vx = Math.abs(b.vx) * 0.7;
        b.superType = null;
        b.powerShot = false;
      }
      if (b.x > PITCH_RIGHT && (!inGoalY || !underBar)) {
        b.x = PITCH_RIGHT;
        b.vx = -Math.abs(b.vx) * 0.7;
        b.superType = null;
        b.powerShot = false;
      }
      if (b.y < PITCH_TOP) {
        b.y = PITCH_TOP;
        b.vy = Math.abs(b.vy) * 0.75;
      }
      if (b.y > PITCH_BOTTOM) {
        b.y = PITCH_BOTTOM;
        b.vy = -Math.abs(b.vy) * 0.75;
      }

      // Player-Ball collision / pickup / GK RESISTANCE & SUPER SHOT KNOCKBACK!
      if (b.pickupCooldown > 0) return;

      for (const p of this.players) {
        if (p.stunTimer > 0 || p.shockTimer > 0) continue;
        const dist = Math.hypot(p.x - b.x, (p.y - b.y) * 1.25);
        const reach = p.role === 'gk' ? 20 : 15;
        const zReach = p.role === 'gk' ? 28 : 20;

        if (dist < reach && Math.abs(b.z - (p.z + 8)) < zReach) {
          const ballSpeed = Math.hypot(b.vx, b.vy);

          // Hostile SUPER SHOT!
          if (b.superType && b.superOwnerTeam !== p.teamIdx) {
            if (p.role === 'gk') {
              const dmg = 46;
              if ((p.gkStamina ?? 100) > 30) {
                p.gkStamina = Math.max(0, (p.gkStamina ?? 100) - dmg);
                b.vx = -b.vx * 0.52;
                b.vy = (Math.random() - 0.5) * 4.2;
                b.vz = 4.0;
                b.superType = null;
                b.powerShot = false;
                b.pickupCooldown = 14;
                this.audio.postHit();
                this._shake(6, 12);
                this._spawnShockwave(p.x, p.y, p.z + 14, '#38bdf8', 30);
                this._spawnParticles(p.x, p.y, p.z + 14, '#38bdf8', 12, 3.2);
                this._spawnHitText(p.x, p.y, p.z, '¡ATAJADÓN!', '#38bdf8');
                this._showBanner('¡ATAJADÓN!', `${p.name} RESISTE`, '#38bdf8', 46);
                if (p.gkStamina === 0) {
                  this._knockOutPlayer(p, Math.sign(-b.vx) * -2.8, 0, 2.2, 26, { bloodCount: 8, label: '¡AL LÍMITE!', color: '#f87171' });
                }
                return;
              } else {
                // GK resistance exhausted -> Super Shot blows right through!
                p.gkStamina = 0;
                const dir = Math.sign(b.vx) || 1;
                const isElectric = b.superType === 'voltage' || b.superType === 'lightning';
                this._knockOutPlayer(p, dir * 3.8, (Math.random() - 0.5) * 1.4, 3.2, 54, {
                  bloodCount: 16,
                  label: '¡ARQUERO VENCIDO!',
                  color: '#ef4444',
                  dirX: dir
                });
                this._spawnShockwave(p.x, p.y, p.z + 12, isElectric ? '#38bdf8' : '#ef4444', 32);
                if (isElectric) {
                  p.shockTimer = 40;
                  this.audio.lightning();
                }
                b.pickupCooldown = 8;
                return;
              }
            } else {
              // Field player hit by hostile Super Shot!
              const dir = Math.sign(b.vx) || 1;
              const isElectric = b.superType === 'voltage' || b.superType === 'lightning';
              const stunLen = b.superType === 'syringe' ? 80 : 58;
              const bloodAmt = (b.superType === 'pizza' || b.superType === 'syringe') ? 24 : 16;
              this._knockOutPlayer(p, dir * 3.8, (Math.random() - 0.5) * 1.6, 3.4, stunLen, {
                bloodCount: bloodAmt,
                label: isElectric ? '¡10.000V!' : (b.superType === 'syringe' ? '¡SEDADO!' : '¡BRUTAL!'),
                color: isElectric ? '#38bdf8' : '#ef4444',
                dirX: dir
              });
              this._spawnShockwave(p.x, p.y, p.z + 12, isElectric ? '#38bdf8' : '#facc15', 30);
              if (isElectric) {
                p.shockTimer = 44;
                this.audio.lightning();
              }
              if (b.superType !== 'jackhammer' && b.superType !== 'firehose') {
                b.vx *= 0.85;
              }
              b.pickupCooldown = 8;
              return;
            }
          }

          // Goalkeeper blocking hostile Strong Shot or Normal fast shot (wears down gkStamina!)
          if (p.role === 'gk' && b.lastTouchTeam !== p.teamIdx && (b.powerShot || ballSpeed > 4.2)) {
            if (b.powerShot) {
              const dmg = 30;
              if ((p.gkStamina ?? 100) > 18) {
                p.gkStamina = Math.max(0, (p.gkStamina ?? 100) - dmg);
                b.vx = -b.vx * 0.45;
                b.vy = (Math.random() - 0.5) * 3.5;
                b.vz = 3.2;
                b.powerShot = false;
                b.pickupCooldown = 12;
                this.audio.kick();
                this._shake(4, 8);
                this._spawnShockwave(p.x, p.y, p.z + 12, '#38bdf8', 22);
                this._spawnHitText(p.x, p.y, p.z, '¡DESPEJE!', '#38bdf8');
                return;
              } else {
                // GK too worn down to stop Strong Shot!
                p.gkStamina = 0;
                const dir = Math.sign(b.vx) || 1;
                this._knockOutPlayer(p, dir * 2.8, (Math.random() - 0.5) * 1.2, 2.4, 42, {
                  bloodCount: 10,
                  label: '¡SIN RESISTENCIA!',
                  color: '#fb923c',
                  dirX: dir
                });
                b.vx *= 0.78;
                b.powerShot = false;
                b.pickupCooldown = 10;
                return;
              }
            } else {
              // Fast normal shot wears down GK stamina by 16
              p.gkStamina = Math.max(0, (p.gkStamina ?? 100) - 16);
              if (p.gkStamina === 0) {
                // Completely exhausted GK fumbles the shot!
                b.vx = -b.vx * 0.36;
                b.vy = (Math.random() - 0.5) * 3.2;
                b.vz = 2.4;
                b.pickupCooldown = 12;
                this.audio.kick();
                this._spawnHitText(p.x, p.y, p.z, '¡REBOTE!', '#f87171');
                return;
              }
              this._spawnHitText(p.x, p.y, p.z, '¡ATAJADA!', '#38bdf8');
            }
          }

          // Normal pickup
          b.owner = p;
          b.lastTouchTeam = p.teamIdx;
          b.superType = null;
          b.powerShot = false;
          if (p.role === 'gk') p.aiCooldown = 28;
          return;
        }
      }
    }

    _onGoal(scoringTeam) {
      this.state = 'goal';
      this.stateTimer = 140;
      this.ball.lastGoalTeam = scoringTeam;
      this.ball.owner = null;
      this.ball.superType = null;

      if (scoringTeam === 0) {
        this.scoreA++;
        this.netRippleRight = 14;
        this.superB = Math.min(100, this.superB + 35); // Catch-up super!
      } else {
        this.scoreB++;
        this.netRippleLeft = 14;
        this.superA = Math.min(100, this.superA + 35);
      }

      const team = scoringTeam === 0 ? this.teamA : this.teamB;
      this._showBanner('¡GOOOOL!', `${team.flag} ${team.name}`, '#facc15', 130);
      this._shake(8, 25);
      this.audio.goalFanfare();

      for (const p of this.players) {
        if (p.teamIdx === scoringTeam) {
          p.state = 'celebrate';
          p.stunTimer = 0;
        }
      }
      this._spawnParticles(this.ball.x, this.ball.y, 16, '#facc15', 28, 4.5);
    }

    _updateHazards() {
      // Random Lightning Strikes anywhere on the pitch (plus water conduction if it hits a puddle!)
      if (this.stadium.hazard === 'lightning') {
        this.hazardTimer--;
        if (this.hazardTimer <= 0) {
          // Pick a random spot near the visible camera area so the player sees and dodges it!
          const minX = Math.max(PITCH_LEFT + 70, this.cameraX + 40);
          const maxX = Math.min(PITCH_RIGHT - 70, this.cameraX + W - 40);
          const tx = minX + Math.random() * Math.max(40, maxX - minX);
          const ty = PITCH_TOP + 20 + Math.random() * (PITCH_BOTTOM - PITCH_TOP - 40);
          this.lightningTargets.push({ x: tx, y: ty, timer: 64, maxTimer: 64 });
          this.hazardTimer = 145 + Math.floor(Math.random() * 110);
        }

        for (const pud of this.puddles) {
          if (pud.electrified > 0) pud.electrified--;
        }

        for (let i = this.lightningTargets.length - 1; i >= 0; i--) {
          const lt = this.lightningTargets[i];
          lt.timer--;
          if (lt.timer <= 0) {
            this.lightningTargets.splice(i, 1);
            // Generate branched lightning geometry once for crisp rendering
            const pts = [];
            let lx = lt.x;
            let ly = 0;
            pts.push([lx, ly]);
            while (ly < lt.y) {
              ly += 20 + Math.random() * 10;
              lx = lt.x + (Math.random() - 0.5) * 32;
              pts.push([lx, Math.min(ly, lt.y)]);
            }
            const branches = [];
            for (let k = 2; k < pts.length - 1; k += 2) {
              const dir = Math.random() < 0.5 ? -1 : 1;
              const bx = pts[k][0] + dir * (22 + Math.random() * 24);
              const by = pts[k][1] + 22 + Math.random() * 24;
              branches.push([pts[k][0], pts[k][1], bx, by]);
            }
            this.lightningBolts.push({ x: lt.x, y: lt.y, life: 24, maxLife: 24, pts, branches });
            this.scorchMarks.push({ x: lt.x, y: lt.y, life: 420 });
            if (this.scorchMarks.length > 16) this.scorchMarks.shift();

            this.audio.lightning();
            this._shake(7, 16);
            this._spawnShockwave(lt.x, lt.y, 2, '#38bdf8', 46);
            this._spawnParticles(lt.x, lt.y, 6, '#38bdf8', 18, 4.0);
            this._spawnParticles(lt.x, lt.y, 4, '#fef08a', 10, 3.2);

            // Check if lightning hit a puddle -> electrify entire puddle!
            let hitPuddle = null;
            for (const pud of this.puddles) {
              const dx = (lt.x - pud.x) / (pud.rx + 18);
              const dy = (lt.y - pud.y) / (pud.ry + 12);
              if (dx * dx + dy * dy < 1.2) {
                pud.electrified = 46;
                hitPuddle = pud;
              }
            }

            // Shock nearby players (or anyone standing in the electrified puddle!)
            for (const p of this.players) {
              const nearStrike = Math.hypot(p.x - lt.x, (p.y - lt.y) * 1.4) < 46;
              let inElecPuddle = false;
              if (hitPuddle) {
                const pdx = (p.x - hitPuddle.x) / (hitPuddle.rx + 8);
                const pdy = (p.y - hitPuddle.y) / (hitPuddle.ry + 6);
                inElecPuddle = pdx * pdx + pdy * pdy < 1.15;
              }
              if (nearStrike || inElecPuddle) {
                this._knockOutPlayer(p, (Math.random() - 0.5) * 2.6, (Math.random() - 0.5) * 1.6, 3.4, 48, {
                  bloodCount: 8,
                  label: inElecPuddle ? '¡AGUA ELÉCTRICA!' : '¡ZAP!!',
                  color: '#38bdf8'
                });
                p.shockTimer = 46;
              }
            }

            // Electrify ball if near strike or in electrified puddle!
            const ballNear = Math.hypot(this.ball.x - lt.x, (this.ball.y - lt.y) * 1.3) < 48;
            if (ballNear) {
              this.ball.owner = null;
              this.ball.superType = 'lightning';
              this.ball.superTimer = 60;
              this.ball.superOwnerTeam = -1;
              this.ball.vx = (Math.random() < 0.5 ? -1 : 1) * 7.5;
              this.ball.vy = (Math.random() - 0.5) * 3.5;
              this.ball.vz = 4.2;
            }
          }
        }
      }

      for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
        this.lightningBolts[i].life--;
        if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
      }

      // Roaming Desert Tornadoes
      for (const t of this.tornadoes) {
        t.phase += 0.24;
        t.x += t.vx;
        t.y += t.vy;
        if (t.x < PITCH_LEFT + 110 || t.x > PITCH_RIGHT - 110) t.vx = -t.vx;
        if (t.y < PITCH_TOP + 20 || t.y > PITCH_BOTTOM - 20) t.vy = -t.vy;

        if (this.frame % 4 === 0) {
          this._spawnParticles(t.x + (Math.random() - 0.5) * 18, t.y, 2, '#d97706', 1, 1.5);
        }

        for (const p of this.players) {
          if (p.role === 'gk' || p.stunTimer > 0) continue;
          if (Math.hypot(p.x - t.x, p.y - t.y) < 24) {
            this._knockOutPlayer(p, (Math.random() - 0.5) * 3.0, (Math.random() - 0.5) * 2.0, 5.4, 52, {
              bloodCount: 4,
              label: '¡TORNADO!',
              color: '#fde68a'
            });
            this.audio.tornado();
          }
        }

        if (!this.ball.owner && Math.hypot(this.ball.x - t.x, this.ball.y - t.y) < 26) {
          this.ball.vx = (Math.random() - 0.5) * 7.0;
          this.ball.vy = (Math.random() - 0.5) * 4.5;
          this.ball.vz = 6.2;
          this.audio.tornado();
        }
      }
    }

    _updateParticles() {
      this.netRippleLeft *= 0.94;
      this.netRippleRight *= 0.94;
      if (this.netRippleLeft < 0.2) this.netRippleLeft = 0;
      if (this.netRippleRight < 0.2) this.netRippleRight = 0;

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.z = Math.max(0, pt.z + pt.vz);
        pt.vz -= GRAVITY * 0.6;
        pt.life--;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life--;
        sw.r += (sw.maxR - sw.r) * 0.28;
        if (sw.life <= 0) this.shockwaves.splice(i, 1);
      }

      for (let i = this.bloodDecals.length - 1; i >= 0; i--) {
        this.bloodDecals[i].life--;
        if (this.bloodDecals[i].life <= 0) this.bloodDecals.splice(i, 1);
      }

      for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
        this.scorchMarks[i].life--;
        if (this.scorchMarks[i].life <= 0) this.scorchMarks.splice(i, 1);
      }

      for (let i = this.hitTexts.length - 1; i >= 0; i--) {
        this.hitTexts[i].z += 0.65;
        this.hitTexts[i].life--;
        if (this.hitTexts[i].life <= 0) this.hitTexts.splice(i, 1);
      }
    }

    _updateCamera() {
      const targetCam = this.ball.x - W / 2;
      const clamped = Math.max(0, Math.min(PITCH_W - W, targetCam));
      this.cameraX += (clamped - this.cameraX) * 0.12;
    }

    // ==================== PENALTY SHOOTOUT MODE ====================
    _startPenaltyMode() {
      this.state = 'penalty';
      this.pen = {
        turn: 0, // 0 = Team A shoots, 1 = Team B shoots
        round: 1,
        resultsA: [],
        resultsB: [],
        phase: 'aim', // 'aim' | 'kick' | 'result'
        aimDir: 0, // -1 left, 0 center, 1 right
        power: 0,
        powerDir: 1,
        gkDir: 0,
        kickerX: W / 2,
        kickerY: 235,
        ballX: W / 2,
        ballY: 222,
        ballScale: 1.0,
        ballTargetX: W / 2,
        ballTargetY: 122,
        ballSuper: false,
        gkX: W / 2,
        gkDive: 0,
        gkStunned: false,
        timer: 0,
        scored: false
      };
      this._showBanner('¡TANDA DE PENALES!', 'Flechas: Dirección · Z/F: Patear', '#facc15', 110);
    }

    _updatePenalties() {
      const pen = this.pen;
      const input = this._getInput(0);

      if (pen.phase === 'aim') {
        pen.power += 0.032 * pen.powerDir;
        if (pen.power >= 1) { pen.power = 1; pen.powerDir = -1; }
        if (pen.power <= 0) { pen.power = 0; pen.powerDir = 1; }

        if (input.dx < -0.2) pen.aimDir = -1;
        else if (input.dx > 0.2) pen.aimDir = 1;
        else if (this.keys['ArrowUp'] || this.keys['KeyW']) pen.aimDir = 0;

        if (pen.turn === 0) {
          // Player shoots!
          if (input.shoot || input.jump) {
            pen.gkDir = [-1, 0, 1][Math.floor(Math.random() * 3)];
            pen.ballSuper = pen.power > 0.82 && pen.power < 0.96;
            this._launchPenaltyKick();
          }
        } else {
          // CPU shoots, Player dives with GK!
          pen.timer++;
          if (pen.timer > 75 || input.shoot || input.pass || input.jump) {
            pen.gkDir = pen.aimDir; // player's chosen dive
            pen.aimDir = [-1, 0, 1][Math.floor(Math.random() * 3)]; // CPU shot dir
            pen.ballSuper = Math.random() < (this.difficulty === 'hard' ? 0.35 : 0.15);
            this._launchPenaltyKick();
          }
        }
      } else if (pen.phase === 'kick') {
        pen.timer++;
        const t = Math.min(1, pen.timer / 26);
        pen.ballX = W / 2 + (pen.ballTargetX - W / 2) * t;
        pen.ballY = 222 + (pen.ballTargetY - 222) * t;
        pen.ballScale = 1.0 - t * 0.42;

        const targetGkX = W / 2 + pen.gkDir * 72;
        pen.gkX += (targetGkX - pen.gkX) * 0.18;
        pen.gkDive = pen.gkDir;

        if (pen.ballSuper && this.frame % 2 === 0) {
          const team = pen.turn === 0 ? this.teamA : this.teamB;
          this._spawnParticles(pen.ballX, pen.ballY, 10, team.superColor, 3, 2.5);
        }

        if (t >= 1) {
          const saved = pen.aimDir === pen.gkDir && !pen.ballSuper;
          pen.scored = !saved;
          if (pen.aimDir === pen.gkDir && pen.ballSuper) {
            pen.gkStunned = true;
            this._shake(8, 20);
            this.audio.hitStun();
          }
          if (pen.scored) {
            this.audio.goalFanfare();
            if (pen.turn === 0) { this.scoreA++; pen.resultsA.push(true); }
            else { this.scoreB++; pen.resultsB.push(true); }
            this._showBanner(pen.ballSuper ? '¡SUPER GOL!' : '¡GOOOL!', '', '#4ade80', 85);
          } else {
            this.audio.postHit();
            if (pen.turn === 0) pen.resultsA.push(false);
            else pen.resultsB.push(false);
            this._showBanner('¡ATAJADA!', '', '#38bdf8', 85);
          }
          pen.phase = 'result';
          pen.timer = 95;
        }
      } else if (pen.phase === 'result') {
        pen.timer--;
        if (pen.timer <= 0) {
          // Check winner after both took equal kicks (5 rounds or sudden death)
          const doneA = pen.resultsA.length;
          const doneB = pen.resultsB.length;
          if (doneA === doneB && doneA >= 5 && this.scoreA !== this.scoreB) {
            this._endMatch();
            return;
          }
          // Early mathematical win within 5 kicks
          if (doneA <= 5 && doneB <= 5) {
            const remA = 5 - doneA;
            const remB = 5 - doneB;
            if (this.scoreA > this.scoreB + remB || this.scoreB > this.scoreA + remA) {
              this._endMatch();
              return;
            }
          }

          pen.turn = pen.turn === 0 ? 1 : 0;
          if (pen.turn === 0) pen.round++;
          pen.phase = 'aim';
          pen.timer = 0;
          pen.aimDir = 0;
          pen.ballX = W / 2;
          pen.ballY = 222;
          pen.ballScale = 1.0;
          pen.gkX = W / 2;
          pen.gkDive = 0;
          pen.gkStunned = false;
          pen.ballSuper = false;
          this._showBanner(
            pen.turn === 0 ? `PATEA ${this.teamA.short}` : `ATAJA ${this.teamA.short}`,
            pen.turn === 0 ? 'Elegí lado y presioná Z/F' : 'Elegí lado para tirarte',
            '#facc15',
            60
          );
        }
      }
    }

    _launchPenaltyKick() {
      const pen = this.pen;
      pen.phase = 'kick';
      pen.timer = 0;
      pen.ballTargetX = W / 2 + pen.aimDir * 78;
      pen.ballTargetY = 116 + (pen.aimDir === 0 ? 16 : 6);
      if (pen.ballSuper) {
        this.audio.superShot();
        this._shake(6, 15);
      } else {
        this.audio.kick();
      }
    }

    // ==================== RENDERING ====================
    _render() {
      const ctx = this.ctx;
      ctx.save();

      if (this.shakeTimer > 0) {
        const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
        const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
        ctx.translate(Math.round(sx), Math.round(sy));
      }

      if (this.state === 'menu') {
        this._renderTitleBackdrop(ctx);
        ctx.restore();
        return;
      }

      if (this.mode === 'penalties') {
        this._renderPenalties(ctx);
        this._renderBanner(ctx);
        ctx.restore();
        return;
      }

      // Draw Sky & Detailed Stadium
      this.renderer.renderStadium(ctx, this);

      // World space
      ctx.save();
      ctx.translate(-Math.round(this.cameraX), 0);

      this.renderer.renderPitch(ctx, this);
      this.renderer.renderScorchMarks(ctx, this.scorchMarks);
      this.renderer.renderBloodDecals(ctx, this.bloodDecals);
      this.renderer.renderPuddles(ctx, this);
      this.renderer.renderLightningTargets(ctx, this);
      this.renderer.renderGoalBack(ctx, this, true);
      this.renderer.renderGoalBack(ctx, this, false);

      // Depth-sorted entities (players + ball + tornadoes)
      const drawables = [];
      for (const p of this.players) drawables.push({ y: p.y, type: 'player', obj: p });
      drawables.push({ y: this.ball.y + 1, type: 'ball', obj: this.ball });
      for (const t of this.tornadoes) drawables.push({ y: t.y, type: 'tornado', obj: t });
      drawables.sort((a, b) => a.y - b.y);

      for (const d of drawables) {
        if (d.type === 'player') this.renderer.renderPlayer(ctx, this, d.obj);
        else if (d.type === 'ball') this.renderer.renderBall(ctx, this, d.obj);
        else if (d.type === 'tornado') this.renderer.renderTornado(ctx, this, d.obj);
      }

      this.renderer.renderProjectiles(ctx, this);
      this.renderer.renderGoalFront(ctx, this, true);
      this.renderer.renderGoalFront(ctx, this, false);
      this.renderer.renderLightning(ctx, this);
      this.renderer.renderShockwaves(ctx, this.shockwaves);
      this.renderer.renderParticles(ctx, this.particles);

      // Comic impact popups (POW!, CRACK!, ZAP!)
      for (const ht of this.hitTexts) {
        this._drawPixelText(ctx, ht.text, ht.x, ht.y - ht.z, ht.color, 10);
      }

      ctx.restore();

      // Screen-space weather overlay (rain in Storm stadium)
      this.renderer.renderWeatherOverlay(ctx, this);

      this._renderHUD(ctx);
      this._renderBanner(ctx);

      if (this.paused) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, W, H);
        this._drawPixelText(ctx, 'PAUSA', W / 2, H / 2 - 6, '#facc15', 22);
        this._drawPixelText(ctx, 'PRESIONA P PARA CONTINUAR', W / 2, H / 2 + 18, '#ffffff', 10);
      }

      ctx.restore();
    }

    _renderTitleBackdrop(ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#1e3a5f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      // Retro grid lines
      ctx.fillStyle = '#2e8b3c';
      ctx.fillRect(0, 175, W, H - 175);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 185, W - 48, 86);
      ctx.beginPath();
      ctx.arc(W / 2, 228, 28, 0, Math.PI * 2);
      ctx.stroke();
      this._drawPixelText(ctx, 'NEKKETSU GOAL 3', W / 2, 76, '#facc15', 24);
      this._drawPixelText(ctx, 'EDICIÓN PROTOTIPO HTML5', W / 2, 102, '#38bdf8', 10);
      this._drawPixelText(ctx, 'CONFIGURA TU PARTIDO ABAJO Y PULSA ¡JUGAR!', W / 2, 146, '#ffffff', 10);
    }

    _renderStadium(ctx) {
      // Sky
      const grad = ctx.createLinearGradient(0, 0, 0, 80);
      grad.addColorStop(0, this.stadium.skyTop);
      grad.addColorStop(1, this.stadium.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, 86);

      // Stands (parallax)
      const offset = -Math.floor(this.cameraX * 0.45) % 32;
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 62, W, 44);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 62, W, 6);

      // Animated pixelated crowd
      const crowdColors = ['#ef4444', '#facc15', '#38bdf8', '#f8fafc', '#22c55e', '#fb923c'];
      for (let row = 0; row < 3; row++) {
        const yBase = 71 + row * 10;
        for (let x = offset - 16; x < W + 16; x += 12) {
          const seed = Math.abs(Math.floor((x - offset) * 7 + row * 31));
          const bob = ((this.frame >> 3) + seed) % 2 === 0 && this.state === 'goal' ? -2 : 0;
          ctx.fillStyle = crowdColors[seed % crowdColors.length];
          ctx.fillRect(x, yBase + bob, 6, 5);
          ctx.fillStyle = '#f6c79c';
          ctx.fillRect(x + 1, yBase - 3 + bob, 4, 3);
        }
      }

      // Ad boards
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 102, W, 12);
      const boardOffset = -Math.floor(this.cameraX) % 128;
      for (let x = boardOffset - 128; x < W + 128; x += 128) {
        ctx.fillStyle = '#e63946';
        ctx.fillRect(x + 2, 104, 58, 8);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + 64, 104, 60, 8);
      }
    }

    _renderPitch(ctx) {
      // Striped grass / sand
      const stripeW = 56;
      for (let x = 0; x < PITCH_W; x += stripeW) {
        ctx.fillStyle = (Math.floor(x / stripeW) % 2 === 0) ? this.stadium.grassA : this.stadium.grassB;
        ctx.fillRect(x, PITCH_TOP - 4, stripeW, H - PITCH_TOP + 8);
      }

      // White field lines
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(PITCH_LEFT, PITCH_TOP, PITCH_RIGHT - PITCH_LEFT, PITCH_BOTTOM - PITCH_TOP);

      // Center line & circle
      const midX = PITCH_W / 2;
      const midY = (PITCH_TOP + PITCH_BOTTOM) / 2;
      ctx.beginPath();
      ctx.moveTo(midX, PITCH_TOP);
      ctx.lineTo(midX, PITCH_BOTTOM);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(midX, midY, 48, 28, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Penalty boxes
      ctx.strokeRect(PITCH_LEFT, GOAL_TOP - 22, 108, (GOAL_BOTTOM - GOAL_TOP) + 44);
      ctx.strokeRect(PITCH_RIGHT - 108, GOAL_TOP - 22, 108, (GOAL_BOTTOM - GOAL_TOP) + 44);
    }

    _renderPuddles(ctx) {
      for (const pud of this.puddles) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(pud.x, pud.y, pud.rx, pud.ry, 0, 0, Math.PI * 2);
        if (pud.telegraph > 0 && (this.frame >> 2) % 2 === 0) {
          ctx.fillStyle = '#facc15';
        } else {
          ctx.fillStyle = 'rgba(30, 64, 120, 0.72)';
        }
        ctx.fill();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    _renderGoalBack(ctx, isLeft) {
      const gx = isLeft ? PITCH_LEFT - GOAL_DEPTH : PITCH_RIGHT;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(gx, GOAL_TOP - GOAL_HEIGHT, GOAL_DEPTH, (GOAL_BOTTOM - GOAL_TOP) + GOAL_HEIGHT);
      // Net lines
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let x = gx; x <= gx + GOAL_DEPTH; x += 6) {
        ctx.beginPath();
        ctx.moveTo(x, GOAL_TOP - GOAL_HEIGHT);
        ctx.lineTo(x, GOAL_BOTTOM);
        ctx.stroke();
      }
      for (let y = GOAL_TOP - GOAL_HEIGHT; y <= GOAL_BOTTOM; y += 8) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + GOAL_DEPTH, y);
        ctx.stroke();
      }
    }

    _renderGoalFront(ctx, isLeft) {
      const postX = isLeft ? PITCH_LEFT : PITCH_RIGHT;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      // Back post & crossbar
      ctx.moveTo(postX, GOAL_TOP);
      ctx.lineTo(postX, GOAL_TOP - GOAL_HEIGHT);
      ctx.lineTo(postX, GOAL_BOTTOM - GOAL_HEIGHT);
      ctx.lineTo(postX, GOAL_BOTTOM);
      ctx.stroke();
    }

    _renderPlayer(ctx, p) {
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      const z = Math.round(p.z);

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Controlled player indicator arrow
      if (p.controlled) {
        const bob = Math.sin(this.frame * 0.2) * 2;
        ctx.fillStyle = p.teamIdx === 0 ? '#facc15' : '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(x, y - z - 34 + bob);
        ctx.lineTo(x - 5, y - z - 41 + bob);
        ctx.lineTo(x + 5, y - z - 41 + bob);
        ctx.closePath();
        ctx.fill();
      }

      ctx.save();
      ctx.translate(x, y - z);

      // Electric shock skeleton flash!
      if (p.shockTimer > 0 && (this.frame >> 1) % 2 === 0) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-7, -26, 14, 24);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-5, -24, 10, 9); // skull
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-3, -21, 2, 2);
        ctx.fillRect(1, -21, 2, 2);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-1, -14, 2, 10); // spine
        ctx.fillRect(-4, -12, 8, 2); // ribs
        ctx.fillRect(-4, -9, 8, 2);
        ctx.restore();
        return;
      }

      if (p.state === 'bicycle') {
        ctx.rotate(p.facing * -2.2);
      } else if (p.stunTimer > 0) {
        ctx.rotate(p.facing * -1.35);
      } else if (p.state === 'tackle') {
        ctx.rotate(p.facing * 0.9);
      }

      ctx.scale(p.facing, 1);

      const legSwing = p.state === 'run' ? Math.sin(p.animTimer) * 4 : 0;
      const jersey = p.role === 'gk' ? p.team.gkColor : p.team.jersey;

      // Legs & Shoes
      ctx.fillStyle = p.team.skin;
      ctx.fillRect(-4 + legSwing, -6, 3, 5);
      ctx.fillRect(1 - legSwing, -6, 3, 5);
      ctx.fillStyle = '#111827';
      ctx.fillRect(-5 + legSwing, -2, 5, 3);
      ctx.fillRect(1 - legSwing, -2, 5, 3);

      // Shorts
      ctx.fillStyle = p.team.shorts;
      ctx.fillRect(-5, -10, 10, 5);

      // Torso / Jersey
      ctx.fillStyle = '#111827';
      ctx.fillRect(-7, -19, 14, 10);
      ctx.fillStyle = jersey;
      ctx.fillRect(-6, -18, 12, 8);
      // Stripe accent
      ctx.fillStyle = p.team.jerseyAccent;
      ctx.fillRect(-2, -18, 4, 8);

      // Arms (punch or celebrate)
      ctx.fillStyle = p.team.skin;
      if (p.state === 'punch') {
        ctx.fillRect(5, -18, 8, 4);
      } else if (p.state === 'celebrate') {
        ctx.fillRect(-8, -24, 3, 8);
        ctx.fillRect(5, -24, 3, 8);
      } else {
        ctx.fillRect(-8, -17, 2, 6);
        ctx.fillRect(6, -17, 2, 6);
      }

      // Kunio-kun iconic big head!
      ctx.fillStyle = '#111827';
      ctx.fillRect(-7, -30, 14, 12);
      ctx.fillStyle = p.team.skin;
      ctx.fillRect(-6, -29, 12, 10);

      // Hair
      ctx.fillStyle = p.team.hair;
      ctx.fillRect(-6, -30, 12, 4);
      ctx.fillRect(-7, -28, 3, 4);

      // Headband
      ctx.fillStyle = p.team.headband;
      ctx.fillRect(-6, -27, 12, 2);

      // Expressive Kunio-kun Face!
      if (p.stunTimer > 0) {
        // Comical popped O_O eyes + open mouth
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2, -25, 4, 4);
        ctx.fillRect(3, -25, 3, 4);
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, -24, 1, 2);
        ctx.fillRect(4, -24, 1, 2);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(0, -20, 4, 2);
      } else {
        // Fierce determined eyes
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, -24, 2, 2);
        ctx.fillRect(4, -24, 2, 2);
        // Angry eyebrows
        ctx.fillRect(-1, -25, 3, 1);
        ctx.fillRect(3, -25, 3, 1);
      }

      ctx.restore();

      // Spinning stun stars above head
      if (p.stunTimer > 0) {
        for (let i = 0; i < 3; i++) {
          const ang = this.frame * 0.2 + (i * Math.PI * 2) / 3;
          const sx = x + Math.cos(ang) * 10;
          const sy = y - z - 24 + Math.sin(ang) * 4;
          ctx.fillStyle = '#facc15';
          ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
        }
      }
    }

    _renderBall(ctx, b) {
      const x = Math.round(b.x);
      const y = Math.round(b.y);
      const z = Math.round(b.z);

      // Trail
      for (let i = 0; i < b.trail.length; i++) {
        const tr = b.trail[i];
        const alpha = (i + 1) / (b.trail.length + 2);
        ctx.fillStyle = tr.type === 'fire' ? `rgba(255, 90, 0, ${alpha})`
          : tr.type === 'lightning' ? `rgba(56, 189, 248, ${alpha})`
          : tr.type === 'piranha' ? `rgba(34, 197, 94, ${alpha})`
          : tr.type === 'banana' ? `rgba(250, 204, 21, ${alpha})`
          : tr.type === 'phantom' ? `rgba(192, 132, 252, ${alpha})`
          : `rgba(255,255,255,${alpha * 0.5})`;
        const r = Math.max(2, Math.floor(alpha * 5));
        ctx.fillRect(Math.round(tr.x) - r / 2, Math.round(tr.y - tr.z) - r / 2 - 4, r, r);
      }

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Phantom flicker
      if (b.superType === 'phantom' && (this.frame >> 2) % 2 === 0) return;

      const by = y - z - 5;

      if (b.superType === 'banana') {
        // Giant spinning banana!
        ctx.save();
        ctx.translate(x, by);
        ctx.rotate(b.spin * 0.5);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-7, -3, 14, 5);
        ctx.fillRect(-5, -5, 10, 3);
        ctx.fillStyle = '#713f12';
        ctx.fillRect(-8, -2, 2, 2);
        ctx.fillRect(6, -2, 2, 2);
        ctx.restore();
      } else if (b.superType === 'piranha') {
        // Pixel Piranha fish!
        ctx.save();
        ctx.translate(x, by);
        ctx.scale(b.vx >= 0 ? 1 : -1, 1);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(-7, -5, 13, 10);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-4, 1, 9, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(2, -3, 3, 3);
        ctx.fillStyle = '#111827';
        ctx.fillRect(4, -2, 1, 1);
        // Tail
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-10, -4, 3, 8);
        ctx.restore();
      } else if (b.superType === 'drill') {
        ctx.save();
        ctx.translate(x, by);
        ctx.scale(b.vx >= 0 ? 1 : -1, 1);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-8, -5, 10, 10);
        ctx.fillRect(2, -3, 5, 6);
        ctx.fillRect(7, -1, 4, 2);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-4, -5, 2, 10);
        ctx.fillRect(0, -4, 2, 8);
        ctx.restore();
      } else if (b.superType === 'fire') {
        ctx.fillStyle = '#ff5a00';
        ctx.fillRect(x - 7, by - 7, 14, 14);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x - 4, by - 4, 8, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 2, by - 2, 4, 4);
      } else if (b.superType === 'lightning') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x - 6, by - 6, 12, 12);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x - 3, by - 3, 6, 6);
      } else {
        // Classic pixel soccer ball
        ctx.fillStyle = '#111827';
        ctx.fillRect(x - 5, by - 5, 10, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 4, by - 4, 8, 8);
        const px = Math.round(Math.cos(b.spin) * 2);
        ctx.fillStyle = '#111827';
        ctx.fillRect(x - 1 + px, by - 2, 3, 3);
      }
    }

    _renderTornado(ctx, t) {
      const x = Math.round(t.x);
      const y = Math.round(t.y);
      for (let i = 0; i < 8; i++) {
        const w = 6 + i * 4;
        const sway = Math.sin(t.phase + i * 0.7) * (2 + i * 0.8);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(226, 232, 240, 0.85)' : 'rgba(148, 163, 184, 0.8)';
        ctx.fillRect(Math.round(x - w / 2 + sway), y - i * 7 - 4, w, 5);
      }
    }

    _renderLightning(ctx) {
      for (const bolt of this.lightningBolts) {
        ctx.strokeStyle = bolt.life % 2 === 0 ? '#ffffff' : '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        let lx = bolt.x;
        let ly = 0;
        ctx.moveTo(lx, ly);
        while (ly < bolt.y) {
          ly += 24;
          lx = bolt.x + (Math.random() - 0.5) * 22;
          ctx.lineTo(lx, Math.min(ly, bolt.y));
        }
        ctx.stroke();
      }
    }

    _renderParticles(ctx) {
      for (const pt of this.particles) {
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y - pt.z), pt.size, pt.size);
      }
    }

    _renderHUD(ctx) {
      // Top retro scoreboard bar
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(0, 0, W, 38);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 37, W, 2);

      // Helper: pick featured player for each team (ball owner if on that team, else controlled/closest)
      const pickFeatured = (tIdx) => {
        if (this.ball && this.ball.owner && this.ball.owner.teamIdx === tIdx) return this.ball.owner;
        const ctrl = this.players.find((p) => p.teamIdx === tIdx && p.controlled);
        if (ctrl) return ctrl;
        const mates = this.players.filter((p) => p.teamIdx === tIdx && p.role !== 'gk');
        if (!mates.length || !this.ball) return null;
        mates.sort((a, b) => Math.hypot(a.x - this.ball.x, a.y - this.ball.y) - Math.hypot(b.x - this.ball.x, b.y - this.ball.y));
        return mates[0];
      };

      const featA = pickFeatured(0);
      const featB = pickFeatured(1);
      const hasBallA = !!(featA && this.ball && this.ball.owner === featA);
      const hasBallB = !!(featB && this.ball && this.ball.owner === featB);

      // --- TEAM A (LEFT) ---
      ctx.fillStyle = this.teamA.jersey;
      ctx.fillRect(8, 5, 10, 10);
      this._drawPixelText(ctx, this.teamA.short, 38, 14, '#ffffff', 10);

      // Super Bar A
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(8, 21, 94, 10);
      ctx.fillStyle = this.superA >= 100 ? ((this.frame >> 2) % 2 === 0 ? '#facc15' : '#ff5a00') : '#38bdf8';
      ctx.fillRect(9, 22, Math.round(92 * (this.superA / 100)), 8);
      this._drawPixelText(ctx, this.superA >= 100 ? 'SUPER LISTO!' : 'SUPER', 55, 29, '#0f172a', 7);

      // Active / Ball-Carrier Card A (Name + Stamina/Cansancio)
      if (featA) {
        const cx = 112;
        ctx.fillStyle = hasBallA ? 'rgba(250, 204, 21, 0.16)' : 'rgba(30, 41, 59, 0.72)';
        ctx.fillRect(cx, 4, 152, 30);
        ctx.strokeStyle = hasBallA ? '#facc15' : '#475569';
        ctx.lineWidth = hasBallA ? 1.5 : 1;
        ctx.strokeRect(cx, 4, 152, 30);

        const tag = hasBallA ? `⚽ ${featA.name}` : featA.name;
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = hasBallA ? '#fef08a' : '#e2e8f0';
        ctx.fillText(tag, cx + 6, 15);

        const stPct = Math.max(0, Math.min(100, featA.stamina || 0));
        ctx.textAlign = 'right';
        ctx.fillStyle = featA.exhausted ? ((this.frame >> 2) % 2 === 0 ? '#ef4444' : '#fef08a') : (stPct < 25 ? '#f87171' : '#94a3b8');
        ctx.font = 'bold 8px monospace';
        ctx.fillText(featA.exhausted ? '¡AGOTADO!' : (stPct < 20 ? 'CANSADO' : `ENERGÍA ${Math.round(stPct)}%`), cx + 146, 15);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx + 6, 20, 140, 8);
        ctx.fillStyle = featA.exhausted ? ((this.frame >> 2) % 2 === 0 ? '#ef4444' : '#991b1b') : (stPct > 55 ? '#22c55e' : stPct > 25 ? '#facc15' : '#ef4444');
        ctx.fillRect(cx + 7, 21, Math.round(138 * (stPct / 100)), 6);
      }

      // --- CENTER SCORE & CLOCK ---
      if (this.mode === 'practice') {
        this._drawPixelText(ctx, `PRÁCTICA`, W / 2, 15, '#38bdf8', 11);
        this._drawPixelText(ctx, `GOLES: ${this.scoreA} · ∞`, W / 2, 30, '#facc15', 9);
      } else {
        const mins = Math.floor(this.timeLeft / 60);
        const secs = String(this.timeLeft % 60).padStart(2, '0');
        this._drawPixelText(ctx, `${this.scoreA} - ${this.scoreB}`, W / 2, 16, '#facc15', 15);
        this._drawPixelText(ctx, `${mins}:${secs}`, W / 2, 31, '#cbd5e1', 10);
      }

      // --- TEAM B (RIGHT) ---
      ctx.fillStyle = this.teamB.jersey;
      ctx.fillRect(W - 18, 5, 10, 10);
      this._drawPixelText(ctx, this.teamB.short, W - 38, 14, '#ffffff', 10);

      // Super Bar B
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(W - 102, 21, 94, 10);
      ctx.fillStyle = this.superB >= 100 ? ((this.frame >> 2) % 2 === 0 ? '#facc15' : '#ff5a00') : '#f43f5e';
      const wB = Math.round(92 * (this.superB / 100));
      ctx.fillRect(W - 9 - wB, 22, wB, 8);
      this._drawPixelText(ctx, this.superB >= 100 ? 'SUPER!' : 'SUPER', W - 55, 29, '#0f172a', 7);

      // Active / Ball-Carrier Card B (Name + Stamina/Cansancio)
      if (featB) {
        const cx = W - 264;
        ctx.fillStyle = hasBallB ? 'rgba(250, 204, 21, 0.16)' : 'rgba(30, 41, 59, 0.72)';
        ctx.fillRect(cx, 4, 152, 30);
        ctx.strokeStyle = hasBallB ? '#facc15' : '#475569';
        ctx.lineWidth = hasBallB ? 1.5 : 1;
        ctx.strokeRect(cx, 4, 152, 30);

        const tag = hasBallB ? `⚽ ${featB.name}` : featB.name;
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = hasBallB ? '#fef08a' : '#e2e8f0';
        ctx.fillText(tag, cx + 6, 15);

        const stPct = Math.max(0, Math.min(100, featB.stamina || 0));
        ctx.textAlign = 'right';
        ctx.fillStyle = stPct < 25 ? '#f87171' : '#94a3b8';
        ctx.font = 'bold 8px monospace';
        ctx.fillText(stPct < 20 ? 'CANSADO' : `${Math.round(stPct)}%`, cx + 146, 15);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx + 6, 20, 140, 8);
        ctx.fillStyle = stPct > 55 ? '#22c55e' : stPct > 25 ? '#facc15' : '#ef4444';
        ctx.fillRect(cx + 7, 21, Math.round(138 * (stPct / 100)), 6);
      }

      // --- BOTTOM-CENTER LIVE TACTICAL MINIMAP / RADAR ---
      const rw = 160;
      const rh = 46;
      const rx = Math.round(W / 2 - rw / 2);
      const ry = H - rh - 6;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      ctx.fillRect(rx - 2, ry - 2, rw + 4, rh + 4);
      ctx.fillStyle = 'rgba(22, 101, 52, 0.65)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx, ry, rw, rh);
      // Halfway line & center circle
      ctx.beginPath();
      ctx.moveTo(rx + rw / 2, ry);
      ctx.lineTo(rx + rw / 2, ry + rh);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx + rw / 2, ry + rh / 2, 7, 0, Math.PI * 2);
      ctx.stroke();
      // Penalty areas on radar
      ctx.strokeRect(rx, ry + 11, 16, rh - 22);
      ctx.strokeRect(rx + rw - 16, ry + 11, 16, rh - 22);

      const mapX = (wx) => rx + ((wx - PITCH_LEFT) / (PITCH_RIGHT - PITCH_LEFT)) * rw;
      const mapY = (wy) => ry + ((wy - PITCH_TOP) / (PITCH_BOTTOM - PITCH_TOP)) * rh;

      // Tornadoes on radar
      for (const t of this.tornadoes) {
        ctx.fillStyle = 'rgba(253, 230, 138, 0.75)';
        ctx.beginPath(); ctx.arc(mapX(t.x), mapY(t.y), 3, 0, Math.PI * 2); ctx.fill();
      }

      // Players on radar
      for (const p of this.players) {
        const px = mapX(p.x);
        const py = mapY(p.y);
        ctx.fillStyle = p.teamIdx === 0 ? this.teamA.jersey : this.teamB.jersey;
        ctx.beginPath();
        ctx.arc(px, py, p.controlled ? 3.5 : 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.controlled ? '#facc15' : '#0f172a';
        ctx.lineWidth = p.controlled ? 1.4 : 0.8;
        ctx.stroke();
      }

      // Ball on radar (pulsing white/gold!)
      if (this.ball) {
        const bx = mapX(this.ball.x);
        const by = mapY(this.ball.y);
        ctx.fillStyle = this.ball.superType ? '#ff5a00' : ((this.frame >> 3) % 2 === 0 ? '#ffffff' : '#fde047');
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();

      // --- PRACTICE MODE LIVE MOVE GUIDE ---
      if (this.mode === 'practice') {
        const profAir = {
          firefighter: 'Giro Hacha / Latigazo Manguera',
          doctor: 'Lanza Bisturí Giratorio',
          builder: 'Giro de Maza en Picada',
          chef: 'Sartenazo Aéreo Giratorio',
          police: 'Disparo Táctico con Pistola',
          electrician: 'Descarga Eléctrica Aérea'
        }[this.teamA.profession] || 'Ataque Aéreo';

        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.fillRect(6, H - 58, 258, 52);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(6, H - 58, 258, 52);

        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#facc15';
        ctx.fillText(`${this.teamA.flag} ${this.teamA.name}  [T: Cambiar · R: Pelota]`, 12, H - 46);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(`Con balón: Mantener A/Z = Fuerte / Súper`, 12, H - 34);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(`Aire + A/Z: ${profAir}`, 12, H - 22);
        ctx.fillStyle = '#fb923c';
        ctx.fillText(`Aire + B/X: Giratoria / Rodillazo / Voladora`, 12, H - 10);
        ctx.restore();
      }
    }

    _renderPenalties(ctx) {
      const pen = this.pen;
      // Sky & crowd
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(0, 0, W, 110);
      ctx.fillStyle = '#2e8b3c';
      ctx.fillRect(0, 110, W, H - 110);

      // Goal (front view!)
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(W / 2 - 110, 72, 220, 86);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(W / 2 - 110, 72, 220, 86);

      // Penalty spot
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(W / 2 - 3, 224, 6, 3);

      // Aim arrow
      if (pen.phase === 'aim') {
        const ax = W / 2 + pen.aimDir * 78;
        ctx.fillStyle = pen.turn === 0 ? '#facc15' : '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(ax, 102);
        ctx.lineTo(ax - 8, 88);
        ctx.lineTo(ax + 8, 88);
        ctx.closePath();
        ctx.fill();

        // Power bar for player kick
        if (pen.turn === 0) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(W / 2 - 70, 256, 140, 14);
          // Sweet spot zone (Super shot!)
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(W / 2 - 68 + Math.round(136 * 0.82), 258, Math.round(136 * 0.14), 10);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(W / 2 - 68, 258, Math.round(136 * pen.power), 10);
          this._drawPixelText(ctx, 'ZONA ROJA = SUPERTIRO!', W / 2, 252, '#ffffff', 8);
        }
      }

      // Goalkeeper
      const gkTeam = pen.turn === 0 ? this.teamB : this.teamA;
      ctx.save();
      ctx.translate(Math.round(pen.gkX), 146);
      if (pen.gkStunned) ctx.rotate(1.6);
      else if (pen.gkDive !== 0) ctx.rotate(pen.gkDive * 0.65);
      ctx.fillStyle = gkTeam.gkColor;
      ctx.fillRect(-10, -24, 20, 16);
      ctx.fillStyle = gkTeam.skin;
      ctx.fillRect(-8, -38, 16, 14);
      ctx.fillStyle = gkTeam.hair;
      ctx.fillRect(-8, -40, 16, 5);
      ctx.fillStyle = '#111827';
      ctx.fillRect(-10, -8, 8, 10);
      ctx.fillRect(2, -8, 8, 10);
      ctx.restore();

      // Ball
      const r = Math.round(9 * pen.ballScale);
      ctx.fillStyle = pen.ballSuper ? '#ff5a00' : '#ffffff';
      ctx.beginPath();
      ctx.arc(Math.round(pen.ballX), Math.round(pen.ballY), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Penalty HUD
      ctx.fillStyle = 'rgba(15,23,42,0.9)';
      ctx.fillRect(0, 0, W, 38);
      this._drawPixelText(ctx, `${this.teamA.short} ${this.scoreA}  -  ${this.scoreB} ${this.teamB.short}`, W / 2, 15, '#facc15', 13);
      this._drawPixelText(ctx, `RONDA ${pen.round}`, W / 2, 31, '#cbd5e1', 9);

      // Scoreboard dots
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = pen.resultsA[i] === true ? '#4ade80' : pen.resultsA[i] === false ? '#ef4444' : '#334155';
        ctx.fillRect(16 + i * 14, 14, 10, 10);
        ctx.fillStyle = pen.resultsB[i] === true ? '#4ade80' : pen.resultsB[i] === false ? '#ef4444' : '#334155';
        ctx.fillRect(W - 84 + i * 14, 14, 10, 10);
      }

      this._renderParticles(ctx);
    }

    _renderBanner(ctx) {
      if (this.bannerTimer <= 0) return;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(W / 2 - 170, 52, 340, 44);
      ctx.strokeStyle = this.bannerColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(W / 2 - 170, 52, 340, 44);
      this._drawPixelText(ctx, this.bannerText, W / 2, 74, this.bannerColor, 16);
      if (this.bannerSub) {
        this._drawPixelText(ctx, this.bannerSub, W / 2, 90, '#ffffff', 9);
      }
    }

    _drawPixelText(ctx, text, x, y, color = '#ffffff', size = 12) {
      ctx.font = `bold ${size}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText(text, Math.round(x) + 1, Math.round(y) + 1);
      ctx.fillStyle = color;
      ctx.fillText(text, Math.round(x), Math.round(y));
    }
  }

  window.Goal3Game = Goal3Game;
})();
