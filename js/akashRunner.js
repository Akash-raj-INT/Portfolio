/**
 * Super Akash Runner (Mario-Style Endless Runner)
 * Jump over 404, CORS, and Bug obstacles while collecting Coins & Power Stars.
 * Triggers confetti celebration on 100 coins or a new high score!
 */
(function () {
  const wrap = document.getElementById('runner-canvas-wrap');
  const canvas = document.getElementById('runner-canvas');
  if (!wrap || !canvas) return;

  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('runner-score');
  const coinsEl = document.getElementById('runner-coins');
  const bestEl = document.getElementById('runner-best');
  const overlayEl = document.getElementById('runner-overlay');
  const overlayTitleEl = document.getElementById('runner-overlay-title');
  const overlayDescEl = document.getElementById('runner-overlay-desc');
  const startBtn = document.getElementById('runner-start-btn');
  const jumpBtn = document.getElementById('runner-jump-btn');

  const BEST_KEY = 'akash_runner_best';
  let bestScore = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0;
  if (bestEl) bestEl.textContent = String(bestScore);

  let width = 860;
  let height = 340;
  let groundY = 276;

  function resizeCanvas() {
    const rect = wrap.getBoundingClientRect();
    width = Math.max(320, Math.floor(rect.width || 860));
    height = Math.max(240, Math.floor(rect.height || 340));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundY = height - 56;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Game State
  let isPlaying = false;
  let score = 0;
  let coins = 0;
  let speed = 330;
  let distance = 0;
  let celebrated100 = false;
  let starBoostTimer = 0;
  let spawnObstacleTimer = 1.1;
  let spawnCollectibleTimer = 0.7;

  const player = {
    x: 84,
    y: 0,
    w: 36,
    h: 46,
    vy: 0,
    grounded: true,
    jumpsLeft: 2,
    runFrame: 0
  };

  const obstacles = [];
  const collectibles = [];
  const particles = [];
  const clouds = [
    { x: 120, y: 54, s: 1 },
    { x: 420, y: 78, s: 0.8 },
    { x: 710, y: 46, s: 1.15 }
  ];

  function updateHud() {
    if (scoreEl) scoreEl.textContent = String(Math.floor(score));
    if (coinsEl) coinsEl.textContent = String(coins);
    if (bestEl) bestEl.textContent = String(bestScore);
  }

  function triggerConfetti() {
    if (typeof window.confetti === 'function') {
      window.confetti({ particleCount: 100, spread: 75, origin: { y: 0.65 } });
    }
  }

  function addParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 40,
        life: 0.45,
        color
      });
    }
  }

  function getRunnerSpeedMult() {
    const mode = (document.getElementById('arcade-speed-select') || {}).value || 'medium';
    return mode === 'slow' ? 0.72 : mode === 'fast' ? 1.38 : 1.0;
  }

  function resetGame() {
    isPlaying = true;
    score = 0;
    coins = 0;
    speed = 340 * getRunnerSpeedMult();
    distance = 0;
    celebrated100 = false;
    starBoostTimer = 0;
    spawnObstacleTimer = 1.0;
    spawnCollectibleTimer = 0.6;

    player.y = groundY - player.h;
    player.vy = 0;
    player.grounded = true;
    player.jumpsLeft = 2;

    obstacles.length = 0;
    collectibles.length = 0;
    particles.length = 0;

    if (overlayEl) overlayEl.classList.add('hidden');
    if (window.soundEngine) window.soundEngine.playJump();
    updateHud();
  }

  function endGame() {
    isPlaying = false;
    const finalScore = Math.floor(score);
    const isNewBest = finalScore > bestScore;

    if (isNewBest) {
      bestScore = finalScore;
      localStorage.setItem(BEST_KEY, String(bestScore));
      triggerConfetti();
    }
    if (window.soundEngine) window.soundEngine.playBoing(1.3);
    updateHud();

    if (overlayTitleEl) {
      overlayTitleEl.textContent = isNewBest
        ? `New High Score: ${finalScore}!`
        : `Game Over! Score: ${finalScore}`;
    }
    if (overlayDescEl) {
      overlayDescEl.textContent = `Collected ${coins} coins. Best Score: ${bestScore}. Tap Play Again to run!`;
    }
    if (startBtn) {
      startBtn.innerHTML = '<i data-lucide="rotate-ccw"></i> Play Again';
      if (window.lucide) window.lucide.createIcons();
    }
    if (overlayEl) overlayEl.classList.remove('hidden');
  }

  function doJump() {
    if (!isPlaying) return;
    if (player.jumpsLeft > 0) {
      player.vy = player.grounded ? -640 : -570;
      player.grounded = false;
      player.jumpsLeft -= 1;
      addParticles(player.x + player.w / 2, player.y + player.h, '#fbd000', 6);
      if (window.soundEngine) window.soundEngine.playJump();
    }
  }

  if (startBtn) startBtn.addEventListener('click', resetGame);
  if (jumpBtn) {
    jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      doJump();
    });
  }

  wrap.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#runner-start-btn') || !isPlaying) return;
    doJump();
  });

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!isPlaying) return;

    if (e.code === 'Space' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!e.repeat) doJump();
    }
  });

  function spawnObstacle() {
    const types = [
      { label: '404', w: 46, h: 42, color: '#e52521', accent: '#ff8a80', flying: false },
      { label: 'CORS', w: 54, h: 38, color: '#9333ea', accent: '#d8b4fe', flying: false },
      { label: 'BUG', w: 42, h: 34, color: '#f97316', accent: '#fed7aa', flying: Math.random() < 0.32 }
    ];
    const t = types[Math.floor(Math.random() * types.length)];
    const y = t.flying ? groundY - t.h - 58 : groundY - t.h;
    obstacles.push({
      x: width + 30,
      y,
      w: t.w,
      h: t.h,
      label: t.label,
      color: t.color,
      accent: t.accent,
      bobPhase: Math.random() * Math.PI * 2,
      flying: t.flying
    });
  }

  function spawnCollectible() {
    const isStar = Math.random() < 0.16;
    const yOffset = 34 + Math.random() * 95;
    collectibles.push({
      x: width + 24,
      y: groundY - yOffset,
      r: isStar ? 15 : 12,
      isStar,
      phase: Math.random() * Math.PI * 2
    });
  }

  function drawBackground(dt) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#091124');
    grad.addColorStop(1, '#101d38');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Clouds
    clouds.forEach((c) => {
      c.x -= dt * (isPlaying ? speed * 0.12 : 18);
      if (c.x < -90) c.x = width + 70;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 18 * c.s, 0, Math.PI * 2);
      ctx.arc(c.x + 18 * c.s, c.y - 6 * c.s, 22 * c.s, 0, Math.PI * 2);
      ctx.arc(c.x + 38 * c.s, c.y, 16 * c.s, 0, Math.PI * 2);
      ctx.fill();
    });

    // Ground blocks (Mario brick style)
    ctx.fillStyle = '#1b2b4b';
    ctx.fillRect(0, groundY, width, height - groundY);

    ctx.fillStyle = '#0099ff';
    ctx.fillRect(0, groundY, width, 4);

    const brickW = 40;
    const offset = (distance * 1) % brickW;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = -offset; x < width; x += brickW) {
      ctx.strokeRect(x, groundY + 4, brickW, 24);
      ctx.strokeRect(x + brickW / 2, groundY + 28, brickW, 24);
    }
  }

  function drawPlayer() {
    const px = player.x;
    const py = player.y;

    ctx.save();
    if (starBoostTimer > 0) {
      ctx.shadowColor = '#fbd000';
      ctx.shadowBlur = 18;
    }

    // Body (Blue overalls)
    ctx.fillStyle = starBoostTimer > 0 ? '#fbd000' : '#0066ff';
    ctx.fillRect(px + 6, py + 22, 24, 16);

    // Head
    ctx.fillStyle = '#ffcc99';
    ctx.fillRect(px + 7, py + 9, 22, 15);

    // Cap (Red Mario-style)
    ctx.fillStyle = '#e52521';
    ctx.fillRect(px + 5, py + 2, 26, 9);
    ctx.fillRect(px + 12, py + 7, 22, 4);

    // Eye
    ctx.fillStyle = '#111';
    ctx.fillRect(px + 22, py + 13, 4, 4);

    // Legs (animated)
    ctx.fillStyle = '#7c2d12';
    const swing = player.grounded ? Math.sin(player.runFrame) * 5 : 4;
    ctx.fillRect(px + 8 + swing, py + 38, 8, 8);
    ctx.fillRect(px + 20 - swing, py + 38, 8, 8);

    ctx.restore();
  }

  function drawObstacles() {
    obstacles.forEach((o) => {
      ctx.save();
      ctx.fillStyle = o.color;
      ctx.strokeStyle = o.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(o.x, o.y, o.w, o.h, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.label, o.x + o.w / 2, o.y + o.h / 2 + 1);
      ctx.restore();
    });
  }

  function drawCollectibles() {
    collectibles.forEach((c) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      if (c.isStar) {
        ctx.rotate(c.phase * 0.8);
        ctx.fillStyle = '#fbd000';
        ctx.shadowColor = '#fbd000';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const outer = (i * 2 * Math.PI) / 5 - Math.PI / 2;
          const inner = outer + Math.PI / 5;
          ctx.lineTo(Math.cos(outer) * c.r, Math.sin(outer) * c.r);
          ctx.lineTo(Math.cos(inner) * (c.r * 0.48), Math.sin(inner) * (c.r * 0.48));
        }
        ctx.closePath();
        ctx.fill();
      } else {
        const scaleX = Math.max(0.28, Math.abs(Math.cos(c.phase)));
        ctx.scale(scaleX, 1);
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawParticles() {
    particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / 0.45);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  player.y = groundY - player.h;

  const panel = document.getElementById('game-panel-runner');
  let isInViewport = false;
  if ('IntersectionObserver' in window && panel) {
    const observer = new IntersectionObserver(
      (entries) => {
        isInViewport = entries.some((e) => e.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(wrap);
  } else {
    isInViewport = true;
  }

  let lastTime = performance.now();
  let renderedOnce = false;
  function loop(now) {
    requestAnimationFrame(loop);
    const isHidden = panel && panel.classList.contains('hidden');
    if (renderedOnce && (isHidden || (!isInViewport && !isPlaying))) {
      lastTime = now;
      return;
    }
    renderedOnce = true;
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (isPlaying) {
      const mult = getRunnerSpeedMult();
      speed = Math.min(620 * mult, speed + dt * 7.5 * mult);
      distance += speed * dt;
      score += dt * 14;
      if (starBoostTimer > 0) starBoostTimer -= dt;

      // Player physics
      player.vy += 1750 * dt;
      player.y += player.vy * dt;
      if (player.y >= groundY - player.h) {
        player.y = groundY - player.h;
        player.vy = 0;
        player.grounded = true;
        player.jumpsLeft = 2;
      }
      player.runFrame += dt * 16;

      // Spawns
      spawnObstacleTimer -= dt;
      if (spawnObstacleTimer <= 0) {
        spawnObstacle();
        spawnObstacleTimer = Math.max(0.68, 1.45 - (speed - 340) / 500) + Math.random() * 0.45;
      }

      spawnCollectibleTimer -= dt;
      if (spawnCollectibleTimer <= 0) {
        spawnCollectible();
        spawnCollectibleTimer = 0.55 + Math.random() * 0.65;
      }

      // Move obstacles & check collisions
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i];
        o.x -= speed * dt;
        if (o.flying) {
          o.bobPhase += dt * 4;
          o.y += Math.sin(o.bobPhase) * 0.5;
        }

        // Forgiving hitbox
        const hitX = player.x + 6 < o.x + o.w - 4 && player.x + player.w - 6 > o.x + 4;
        const hitY = player.y + 4 < o.y + o.h - 4 && player.y + player.h - 4 > o.y + 4;
        if (hitX && hitY) {
          if (starBoostTimer > 0) {
            addParticles(o.x + o.w / 2, o.y + o.h / 2, o.color, 10);
            obstacles.splice(i, 1);
            score += 25;
            if (window.soundEngine) window.soundEngine.playBoing(0.9);
            continue;
          } else {
            endGame();
            break;
          }
        }

        if (o.x + o.w < -20) obstacles.splice(i, 1);
      }

      // Move collectibles & check pickups
      for (let i = collectibles.length - 1; i >= 0; i--) {
        const c = collectibles[i];
        c.x -= speed * dt;
        c.phase += dt * 4.5;

        const cx = player.x + player.w / 2;
        const cy = player.y + player.h / 2;
        if (Math.hypot(cx - c.x, cy - c.y) < c.r + 22) {
          if (c.isStar) {
            score += 50;
            starBoostTimer = 4.0;
            addParticles(c.x, c.y, '#fbd000', 12);
          } else {
            coins += 1;
            score += 10;
            addParticles(c.x, c.y, '#ffd700', 8);
            if (coins >= 100 && !celebrated100) {
              celebrated100 = true;
              triggerConfetti();
            }
          }
          if (window.soundEngine) window.soundEngine.playCoin();
          collectibles.splice(i, 1);
          continue;
        }

        if (c.x < -30) collectibles.splice(i, 1);
      }

      updateHud();
    } else {
      player.y = groundY - player.h;
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    drawBackground(dt);
    drawCollectibles();
    drawObstacles();
    drawPlayer();
    drawParticles();
  }

  requestAnimationFrame(loop);
})();

// Arcade Game Dropdown Switcher
(function () {
  const selectEl = document.getElementById('arcade-game-select');
  const starPanel = document.getElementById('game-panel-star3d');
  const runnerPanel = document.getElementById('game-panel-runner');
  const snakePanel = document.getElementById('game-panel-snake');
  const subtitleEl = document.getElementById('arcade-game-subtitle');
  if (!selectEl || !starPanel || !runnerPanel || !snakePanel) return;

  const subtitles = {
    star3d:
      'Steer the glowing Power Star with <strong>WASD / Arrow Keys</strong> (and <strong>Space</strong> to jump) to collect Golden Coins (+1) &amp; Red Stars (+3) before time runs out!',
    runner:
      'Press <strong>Space / ↑</strong> (or tap on mobile) to double-jump over <strong>404</strong>, <strong>CORS</strong>, and <strong>Bugs</strong> while collecting Coins &amp; Power Stars! Hit <strong>100 coins</strong> or a high score for confetti.',
    snake:
      'Steer the neon snake with <strong>WASD / Arrow Keys</strong> (or swipe / D-pad) to collect <strong>Golden Coins</strong> &amp; <strong>Coffee Cups</strong> without hitting walls or your tail!'
  };

  selectEl.addEventListener('change', () => {
    const val = selectEl.value;
    starPanel.classList.toggle('hidden', val !== 'star3d');
    runnerPanel.classList.toggle('hidden', val !== 'runner');
    snakePanel.classList.toggle('hidden', val !== 'snake');
    if (subtitleEl && subtitles[val]) {
      subtitleEl.innerHTML = subtitles[val];
    }
    window.dispatchEvent(new Event('resize'));
  });
})();
