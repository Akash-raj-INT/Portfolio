/**
 * Neon Snake 64 (Dev Edition)
 * Classic Snake on a glowing N64 grid — collect Golden Coins & Coffee Cups
 * to grow longer without hitting walls or your tail.
 */
(function () {
  const panel = document.getElementById('game-panel-snake');
  const wrap = document.getElementById('snake-canvas-wrap');
  const canvas = document.getElementById('snake-canvas');
  if (!panel || !wrap || !canvas) return;

  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('snake-score');
  const lengthEl = document.getElementById('snake-length');
  const bestEl = document.getElementById('snake-best');
  const overlayEl = document.getElementById('snake-overlay');
  const overlayTitleEl = document.getElementById('snake-overlay-title');
  const overlayDescEl = document.getElementById('snake-overlay-desc');
  const startBtn = document.getElementById('snake-start-btn');
  const padBtns = document.querySelectorAll('.snake-pad-btn');

  const BEST_KEY = 'akash_neon_snake_best';
  let bestScore = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0;
  if (bestEl) bestEl.textContent = String(bestScore);

  const COLS = 22;
  const ROWS = 14;
  let cellSize = 32;

  function resizeCanvas() {
    const rect = wrap.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width || 704));
    const h = Math.max(220, Math.floor(rect.height || 380));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cellSize = Math.floor(Math.min(w / COLS, h / ROWS));
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  let isPlaying = false;
  let score = 0;
  let snake = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = { x: 14, y: 7, type: 'coin' };
  let tickMs = 125;
  let lastTick = 0;
  let coffeeBonus = 0;

  function updateHud() {
    if (scoreEl) scoreEl.textContent = String(score);
    if (lengthEl) lengthEl.textContent = String(snake.length || 3);
    if (bestEl) bestEl.textContent = String(bestScore);
  }

  function spawnFood() {
    const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
    const free = [];
    for (let x = 0; x < COLS; x++) {
      for (let y = 0; y < ROWS; y++) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (!free.length) return;
    const pick = free[Math.floor(Math.random() * free.length)];
    food = {
      x: pick.x,
      y: pick.y,
      type: Math.random() < 0.25 ? 'coffee' : 'coin'
    };
  }

  function getBaseSnakeTick() {
    const mode = (document.getElementById('arcade-speed-select') || {}).value || 'medium';
    return mode === 'slow' ? 175 : mode === 'fast' ? 82 : 125;
  }

  function startGame() {
    isPlaying = true;
    score = 0;
    tickMs = getBaseSnakeTick();
    coffeeBonus = 0;
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    snake = [
      { x: 6, y: 7 },
      { x: 5, y: 7 },
      { x: 4, y: 7 }
    ];
    spawnFood();
    lastTick = performance.now();

    if (overlayEl) overlayEl.classList.add('hidden');
    if (window.soundEngine) window.soundEngine.playJump();
    updateHud();
  }

  function endGame() {
    isPlaying = false;
    const isNewBest = score > bestScore;
    if (isNewBest) {
      bestScore = score;
      localStorage.setItem(BEST_KEY, String(bestScore));
      if (typeof window.confetti === 'function') {
        window.confetti({ particleCount: 95, spread: 70, origin: { y: 0.65 } });
      }
    }
    if (window.soundEngine) window.soundEngine.playBoing(1.2);
    updateHud();

    if (overlayTitleEl) {
      overlayTitleEl.textContent = isNewBest ? `New High Score: ${score}!` : `Game Over! Score: ${score}`;
    }
    if (overlayDescEl) {
      overlayDescEl.textContent = `Snake Length: ${snake.length}. Best Score: ${bestScore}. Play again!`;
    }
    if (startBtn) {
      startBtn.innerHTML = '<i data-lucide="rotate-ccw"></i> Play Again';
      if (window.lucide) window.lucide.createIcons();
    }
    if (overlayEl) overlayEl.classList.remove('hidden');
  }

  function setDirection(nx, ny) {
    if (!isPlaying) return;
    if (nx === -dir.x && ny === -dir.y) return;
    nextDir = { x: nx, y: ny };
  }

  if (startBtn) startBtn.addEventListener('click', startGame);

  const speedSelectEl = document.getElementById('arcade-speed-select');
  if (speedSelectEl) {
    speedSelectEl.addEventListener('change', () => {
      if (isPlaying) tickMs = getBaseSnakeTick();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (panel.classList.contains('hidden') || !isPlaying) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const k = e.key.toLowerCase();
    let handled = true;
    if (k === 'w' || e.key === 'ArrowUp') setDirection(0, -1);
    else if (k === 's' || e.key === 'ArrowDown') setDirection(0, 1);
    else if (k === 'a' || e.key === 'ArrowLeft') setDirection(-1, 0);
    else if (k === 'd' || e.key === 'ArrowRight') setDirection(1, 0);
    else handled = false;

    if (handled) e.preventDefault();
  });

  padBtns.forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const d = btn.dataset.snakeDir;
      if (d === 'up') setDirection(0, -1);
      else if (d === 'down') setDirection(0, 1);
      else if (d === 'left') setDirection(-1, 0);
      else if (d === 'right') setDirection(1, 0);
    });
  });

  // Swipe support on canvas
  let touchStart = null;
  wrap.addEventListener(
    'touchstart',
    (e) => {
      if (!isPlaying || !e.touches.length) return;
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    { passive: true }
  );
  wrap.addEventListener(
    'touchend',
    (e) => {
      if (!touchStart || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStart.x;
      const dy = e.changedTouches[0].clientY - touchStart.y;
      touchStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) setDirection(dx > 0 ? 1 : -1, 0);
      else setDirection(0, dy > 0 ? 1 : -1);
    },
    { passive: true }
  );

  function step() {
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // Wall collision
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      endGame();
      return;
    }

    // Self collision
    if (snake.some((seg) => seg.x === head.x && seg.y === head.y)) {
      endGame();
      return;
    }

    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
      if (food.type === 'coffee') {
        score += 25;
        coffeeBonus = 1;
        tickMs = Math.max(72, tickMs - 4);
      } else {
        score += 10 + (coffeeBonus > 0 ? 5 : 0);
        tickMs = Math.max(76, tickMs - 1.5);
      }
      if (window.soundEngine) window.soundEngine.playCoin();
      spawnFood();
      updateHud();
    } else {
      snake.pop();
    }
  }

  function draw(now) {
    const rect = wrap.getBoundingClientRect();
    const w = rect.width || 704;
    const h = rect.height || 380;
    const boardW = COLS * cellSize;
    const boardH = ROWS * cellSize;
    const ox = Math.floor((w - boardW) / 2);
    const oy = Math.floor((h - boardH) / 2);

    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, w, h);

    // Neon N64 Grid
    ctx.fillStyle = '#0b1224';
    ctx.fillRect(ox, oy, boardW, boardH);

    ctx.strokeStyle = 'rgba(0, 153, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(ox + x * cellSize, oy);
      ctx.lineTo(ox + x * cellSize, oy + boardH);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(ox, oy + y * cellSize);
      ctx.lineTo(ox + boardW, oy + y * cellSize);
      ctx.stroke();
    }

    ctx.strokeStyle = '#fbd000';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, boardW, boardH);

    // Food (Golden Coin or Coffee Cup)
    const fx = ox + food.x * cellSize + cellSize / 2;
    const fy = oy + food.y * cellSize + cellSize / 2;
    const pulse = 1 + Math.sin(now * 0.007) * 0.1;

    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(pulse, pulse);
    if (food.type === 'coffee') {
      // Coffee Cup
      ctx.fillStyle = '#d97706';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 12;
      ctx.fillRect(-cellSize * 0.28, -cellSize * 0.2, cellSize * 0.52, cellSize * 0.46);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cellSize * 0.25, 0, cellSize * 0.13, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(-cellSize * 0.22, -cellSize * 0.26, cellSize * 0.4, 3);
    } else {
      // Golden Coin
      ctx.fillStyle = '#ffd700';
      ctx.shadowColor = '#fbd000';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, cellSize * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    // Snake
    snake.forEach((seg, idx) => {
      const sx = ox + seg.x * cellSize + 2;
      const sy = oy + seg.y * cellSize + 2;
      const sz = cellSize - 4;
      const isHead = idx === 0;

      ctx.save();
      ctx.fillStyle = isHead ? '#00e5ff' : idx % 2 === 0 ? '#0099ff' : '#2563eb';
      if (isHead) {
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      ctx.roundRect(sx, sy, sz, sz, isHead ? 7 : 5);
      ctx.fill();

      if (isHead) {
        ctx.fillStyle = '#060a14';
        const eyeSize = Math.max(2.5, cellSize * 0.1);
        ctx.fillRect(sx + sz * 0.24, sy + sz * 0.26, eyeSize, eyeSize);
        ctx.fillRect(sx + sz * 0.62, sy + sz * 0.26, eyeSize, eyeSize);
      }
      ctx.restore();
    });
  }

  // Initial preview snake
  snake = [
    { x: 6, y: 7 },
    { x: 5, y: 7 },
    { x: 4, y: 7 }
  ];

  let isInViewport = false;
  if ('IntersectionObserver' in window) {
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

  let renderedOnce = false;
  function loop(now) {
    requestAnimationFrame(loop);
    if (renderedOnce && (panel.classList.contains('hidden') || (!isInViewport && !isPlaying))) {
      return;
    }
    renderedOnce = true;
    if (isPlaying && now - lastTick >= tickMs) {
      lastTick = now;
      step();
    }
    draw(now);
  }
  requestAnimationFrame(loop);
})();
