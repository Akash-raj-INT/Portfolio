/**
 * 3D Star Collector (Three.js Mini-Game)
 * Control a glowing Power Star on a floating 3D platform with WASD / Arrow Keys
 * or on-screen touch controls to collect coins before the timer runs out.
 */
(function () {
  const container = document.getElementById('star-game-canvas-wrap');
  const canvas = document.getElementById('star-game-canvas');
  if (!container || !canvas || typeof THREE === 'undefined') return;

  const scoreEl = document.getElementById('game-score');
  const bestEl = document.getElementById('game-best');
  const timerEl = document.getElementById('game-timer');
  const overlayEl = document.getElementById('game-overlay');
  const overlayTitleEl = document.getElementById('game-overlay-title');
  const overlayDescEl = document.getElementById('game-overlay-desc');
  const startBtn = document.getElementById('game-start-btn');
  const padBtns = document.querySelectorAll('.game-pad-btn');

  const BEST_KEY = 'akash_star_collector_best';
  const ARENA_HALF = 7.2;
  const ROUND_SECONDS = 30;

  let bestScore = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0;
  if (bestEl) bestEl.textContent = String(bestScore);

  // Scene, Camera, Renderer
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070a12, 0.032);

  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
  camera.position.set(0, 11.5, 13.5);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;

  function resizeRenderer() {
    const w = container.clientWidth || 800;
    const h = container.clientHeight || 440;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resizeRenderer();
  window.addEventListener('resize', resizeRenderer);

  // Lights
  const ambientLight = new THREE.AmbientLight(0x9bb8ff, 0.75);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
  dirLight.position.set(8, 16, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  scene.add(dirLight);

  const rimLight = new THREE.PointLight(0x0099ff, 1.4, 30);
  rimLight.position.set(-8, 5, -8);
  scene.add(rimLight);

  // Floating 3D Platform
  const platformGroup = new THREE.Group();
  const boardSize = ARENA_HALF * 2 + 1.2;

  const platformGeo = new THREE.BoxGeometry(boardSize, 0.9, boardSize);
  const platformMat = new THREE.MeshStandardMaterial({
    color: 0x111a2e,
    roughness: 0.45,
    metalness: 0.35
  });
  const platformMesh = new THREE.Mesh(platformGeo, platformMat);
  platformMesh.position.y = -0.45;
  platformMesh.receiveShadow = true;
  platformGroup.add(platformMesh);

  // Neon Grid Overlay
  const gridHelper = new THREE.GridHelper(boardSize - 0.2, 12, 0x0099ff, 0x1e2d4d);
  gridHelper.position.y = 0.015;
  platformGroup.add(gridHelper);

  // Glowing Edge Frame
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(boardSize + 0.08, 0.94, boardSize + 0.08));
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xfbd000 });
  const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
  edgeLines.position.y = -0.45;
  platformGroup.add(edgeLines);

  scene.add(platformGroup);

  // Ambient floating background stars
  const bgStarGeo = new THREE.BufferGeometry();
  const bgStarCount = 120;
  const bgPositions = new Float32Array(bgStarCount * 3);
  for (let i = 0; i < bgStarCount; i++) {
    bgPositions[i * 3] = (Math.random() - 0.5) * 40;
    bgPositions[i * 3 + 1] = Math.random() * 14 - 4;
    bgPositions[i * 3 + 2] = (Math.random() - 0.5) * 40;
  }
  bgStarGeo.setAttribute('position', new THREE.BufferAttribute(bgPositions, 3));
  const bgStars = new THREE.Points(
    bgStarGeo,
    new THREE.PointsMaterial({ color: 0x88ccff, size: 0.14, transparent: true, opacity: 0.75 })
  );
  scene.add(bgStars);

  // Player: Glowing Power Star / Mario Sphere
  const playerGroup = new THREE.Group();

  const coreGeo = new THREE.OctahedronGeometry(0.62, 1);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfbd000,
    emissive: 0xff8800,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.65
  });
  const playerCore = new THREE.Mesh(coreGeo, coreMat);
  playerCore.castShadow = true;
  playerGroup.add(playerCore);

  const ringGeo = new THREE.TorusGeometry(0.85, 0.06, 12, 32);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.85 });
  const playerRing = new THREE.Mesh(ringGeo, ringMat);
  playerRing.rotation.x = Math.PI / 2;
  playerGroup.add(playerRing);

  const playerLight = new THREE.PointLight(0xfbd000, 1.6, 7);
  playerLight.position.set(0, 0.5, 0);
  playerGroup.add(playerLight);

  playerGroup.position.set(0, 0.75, 0);
  scene.add(playerGroup);

  // Collectibles (Coins + Bonus Red Star)
  const coins = [];
  const coinGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.14, 20);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0xaa6600,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.85
  });

  const bonusMat = new THREE.MeshStandardMaterial({
    color: 0xe52521,
    emissive: 0xff2a00,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.7
  });

  function randomArenaPos(minDistFromPlayer = 2.2) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const x = (Math.random() * 2 - 1) * (ARENA_HALF - 0.8);
      const z = (Math.random() * 2 - 1) * (ARENA_HALF - 0.8);
      const dx = x - playerGroup.position.x;
      const dz = z - playerGroup.position.z;
      if (Math.hypot(dx, dz) >= minDistFromPlayer) {
        return { x, z };
      }
    }
    return { x: (Math.random() * 2 - 1) * (ARENA_HALF - 1), z: (Math.random() * 2 - 1) * (ARENA_HALF - 1) };
  }

  function spawnCoin(isBonus = false) {
    const mesh = new THREE.Mesh(
      isBonus ? new THREE.OctahedronGeometry(0.5, 0) : coinGeo,
      isBonus ? bonusMat : coinMat
    );
    if (!isBonus) mesh.rotation.z = Math.PI / 2;
    mesh.castShadow = true;
    const pos = randomArenaPos(2.4);
    mesh.position.set(pos.x, 0.75, pos.z);
    scene.add(mesh);
    coins.push({ mesh, isBonus, phase: Math.random() * Math.PI * 2 });
  }

  function clearCoins() {
    while (coins.length) {
      const c = coins.pop();
      scene.remove(c.mesh);
    }
  }

  // Burst particles on pickup
  const bursts = [];
  function spawnBurst(x, y, z, color) {
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 6, 6),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
      );
      p.position.set(x, y, z);
      const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.3;
      const speed = 2.5 + Math.random() * 2.5;
      scene.add(p);
      bursts.push({
        mesh: p,
        vx: Math.cos(angle) * speed,
        vy: 2.2 + Math.random() * 2,
        vz: Math.sin(angle) * speed,
        life: 0.45
      });
    }
  }

  // Game State
  let isPlaying = false;
  let score = 0;
  let timeLeft = ROUND_SECONDS;
  let timerInterval = null;

  const velocity = { x: 0, y: 0, z: 0 };
  let isGrounded = true;

  const inputState = { up: false, down: false, left: false, right: false, jump: false };

  function updateHud() {
    if (scoreEl) scoreEl.textContent = String(score);
    if (bestEl) bestEl.textContent = String(bestScore);
    if (timerEl) {
      timerEl.textContent = `${timeLeft}s`;
      timerEl.classList.toggle('low-time', isPlaying && timeLeft <= 5);
    }
  }

  function startGame() {
    isPlaying = true;
    score = 0;
    timeLeft = ROUND_SECONDS;
    velocity.x = 0;
    velocity.y = 0;
    velocity.z = 0;
    isGrounded = true;
    playerGroup.position.set(0, 0.75, 0);

    clearCoins();
    for (let i = 0; i < 5; i++) spawnCoin(false);
    spawnCoin(true);

    if (overlayEl) overlayEl.classList.add('hidden');
    if (window.soundEngine) window.soundEngine.playJump();
    updateHud();

    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (!isPlaying) return;
      timeLeft -= 1;
      if (timeLeft <= 0) {
        timeLeft = 0;
        endGame();
      }
      updateHud();
    }, 1000);
  }

  function endGame() {
    isPlaying = false;
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }

    const isNewBest = score > bestScore;
    if (isNewBest) {
      bestScore = score;
      localStorage.setItem(BEST_KEY, String(bestScore));
      if (typeof window.confetti === 'function') {
        window.confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
      }
    }
    if (window.soundEngine) window.soundEngine.playBoing(1.2);
    updateHud();

    if (overlayTitleEl) {
      overlayTitleEl.textContent = isNewBest ? `New High Score: ${score}!` : `Time's Up! Score: ${score}`;
    }
    if (overlayDescEl) {
      overlayDescEl.textContent = isNewBest
        ? 'Amazing run! You set a new Star Collector record.'
        : `Best score: ${bestScore}. Ready for another 30-second run?`;
    }
    if (startBtn) {
      startBtn.innerHTML = '<i data-lucide="rotate-ccw"></i> Play Again';
      if (window.lucide) window.lucide.createIcons();
    }
    if (overlayEl) overlayEl.classList.remove('hidden');
  }

  if (startBtn) {
    startBtn.addEventListener('click', startGame);
  }

  // Keyboard Controls (active only when playing & not typing in an input)
  function handleKey(e, isDown) {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const k = e.key.toLowerCase();
    let matched = true;
    if (k === 'w' || e.key === 'ArrowUp') inputState.up = isDown;
    else if (k === 's' || e.key === 'ArrowDown') inputState.down = isDown;
    else if (k === 'a' || e.key === 'ArrowLeft') inputState.left = isDown;
    else if (k === 'd' || e.key === 'ArrowRight') inputState.right = isDown;
    else if (e.code === 'Space') inputState.jump = isDown;
    else matched = false;

    if (matched && isPlaying) {
      e.preventDefault();
    }
  }

  window.addEventListener('keydown', (e) => handleKey(e, true));
  window.addEventListener('keyup', (e) => handleKey(e, false));

  // On-Screen Touch / Mouse Controls
  padBtns.forEach((btn) => {
    const dir = btn.dataset.dir;
    if (!dir) return;
    const setDir = (val) => {
      if (dir === 'up') inputState.up = val;
      else if (dir === 'down') inputState.down = val;
      else if (dir === 'left') inputState.left = val;
      else if (dir === 'right') inputState.right = val;
      else if (dir === 'jump') inputState.jump = val;
      btn.classList.toggle('active', val);
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      setDir(true);
    });
    btn.addEventListener('pointerup', () => setDir(false));
    btn.addEventListener('pointerleave', () => setDir(false));
    btn.addEventListener('pointercancel', () => setDir(false));
  });

  // Seed preview coins before first play
  for (let i = 0; i < 4; i++) spawnCoin(false);
  spawnCoin(true);

  // Visibility tracking so off-screen / hidden game doesn't lag scroll
  const panel = document.getElementById('game-panel-star3d');
  let isInViewport = false;
  if ('IntersectionObserver' in window && panel) {
    const observer = new IntersectionObserver(
      (entries) => {
        isInViewport = entries.some((e) => e.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(container);
  } else {
    isInViewport = true;
  }

  // Animation Loop
  let lastTime = performance.now();
  let renderedOnce = false;
  function animate(now) {
    requestAnimationFrame(animate);
    const isHidden = panel && panel.classList.contains('hidden');
    if (renderedOnce && (isHidden || (!isInViewport && !isPlaying))) {
      lastTime = now;
      return;
    }
    renderedOnce = true;
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    // Subtle background motion
    bgStars.rotation.y += dt * 0.04;
    playerCore.rotation.y += dt * 2.2;
    playerCore.rotation.x += dt * 0.9;
    playerRing.rotation.z -= dt * 1.8;

    // Animate coins
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      c.phase += dt * 3.5;
      c.mesh.rotation.y += dt * 3.2;
      c.mesh.position.y = 0.72 + Math.sin(c.phase) * 0.14;
    }

    // Update pickup bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        scene.remove(b.mesh);
        bursts.splice(i, 1);
      } else {
        b.mesh.position.x += b.vx * dt;
        b.mesh.position.y += b.vy * dt;
        b.mesh.position.z += b.vz * dt;
        b.vy -= 9.5 * dt;
        b.mesh.material.opacity = b.life / 0.45;
      }
    }

    if (isPlaying) {
      const speedMode = (document.getElementById('arcade-speed-select') || {}).value || 'medium';
      const speedMult = speedMode === 'slow' ? 0.68 : speedMode === 'fast' ? 1.45 : 1.0;
      const accel = 34 * speedMult;
      const maxSpeed = 9.5 * speedMult;
      const friction = 0.86;

      if (inputState.left) velocity.x -= accel * dt;
      if (inputState.right) velocity.x += accel * dt;
      if (inputState.up) velocity.z -= accel * dt;
      if (inputState.down) velocity.z += accel * dt;

      velocity.x *= Math.pow(friction, dt * 60);
      velocity.z *= Math.pow(friction, dt * 60);

      const speed = Math.hypot(velocity.x, velocity.z);
      if (speed > maxSpeed) {
        velocity.x = (velocity.x / speed) * maxSpeed;
        velocity.z = (velocity.z / speed) * maxSpeed;
      }

      if (inputState.jump && isGrounded) {
        velocity.y = 7.2;
        isGrounded = false;
        if (window.soundEngine) window.soundEngine.playJump();
      }

      velocity.y -= 20 * dt;
      playerGroup.position.x += velocity.x * dt;
      playerGroup.position.y += velocity.y * dt;
      playerGroup.position.z += velocity.z * dt;

      // Ground clamp
      if (playerGroup.position.y <= 0.75) {
        playerGroup.position.y = 0.75;
        velocity.y = 0;
        isGrounded = true;
      }

      // Arena bounds clamp
      if (playerGroup.position.x > ARENA_HALF) {
        playerGroup.position.x = ARENA_HALF;
        velocity.x *= -0.4;
      } else if (playerGroup.position.x < -ARENA_HALF) {
        playerGroup.position.x = -ARENA_HALF;
        velocity.x *= -0.4;
      }
      if (playerGroup.position.z > ARENA_HALF) {
        playerGroup.position.z = ARENA_HALF;
        velocity.z *= -0.4;
      } else if (playerGroup.position.z < -ARENA_HALF) {
        playerGroup.position.z = -ARENA_HALF;
        velocity.z *= -0.4;
      }

      // Coin collision check
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        const dist = playerGroup.position.distanceTo(c.mesh.position);
        if (dist < 1.15) {
          const wasBonus = c.isBonus;
          const pos = c.mesh.position;
          spawnBurst(pos.x, pos.y, pos.z, wasBonus ? 0xff4422 : 0xffd700);
          scene.remove(c.mesh);
          coins.splice(i, 1);

          score += wasBonus ? 3 : 1;
          if (window.soundEngine) window.soundEngine.playCoin();
          updateHud();

          spawnCoin(wasBonus);
        }
      }
    } else {
      // Idle hover animation
      playerGroup.position.y = 0.75 + Math.sin(now * 0.003) * 0.14;
    }

    // Smooth camera follow
    const targetCamX = playerGroup.position.x * 0.32;
    const targetCamZ = 13.5 + playerGroup.position.z * 0.25;
    camera.position.x += (targetCamX - camera.position.x) * 0.08;
    camera.position.z += (targetCamZ - camera.position.z) * 0.08;
    camera.lookAt(playerGroup.position.x * 0.25, 0.3, playerGroup.position.z * 0.25);

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
