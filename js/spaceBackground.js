/**
 * Ambient Space Background Layer
 * Renders twinkling stars, drifting mini planets, a swirling black hole,
 * flying spaceships with thruster trails, and a floating astronaut that
 * smoothly enter and exit across the website background.
 */
(function () {
  const canvas = document.getElementById('space-bg-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let width = window.innerWidth;
  let height = window.innerHeight;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Twinkling Stars
  const stars = Array.from({ length: 85 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 0.7 + Math.random() * 1.6,
    phase: Math.random() * Math.PI * 2,
    speed: 1.2 + Math.random() * 2.2,
    color: Math.random() < 0.2 ? '#fbd000' : Math.random() < 0.45 ? '#7dd3fc' : '#ffffff'
  }));

  // Drifting Mini Planets (come & go across viewport)
  const planets = [
    { x: width * 0.15, y: height * 0.22, r: 16, vx: 11, vy: 3, color1: '#38bdf8', color2: '#1d4ed8', ring: true },
    { x: width * 0.82, y: height * 0.65, r: 12, vx: -9, vy: 4, color1: '#fb7185', color2: '#9f1239', ring: false },
    { x: width * 0.45, y: height * 0.82, r: 10, vx: 7, vy: -3, color1: '#a78bfa', color2: '#4c1d95', ring: false }
  ];

  // Swirling Black Hole
  const blackHole = {
    x: width * 0.75,
    y: height * 0.24,
    r: 18,
    vx: -6,
    vy: 2.5,
    angle: 0
  };

  // Spaceship (flies across periodically)
  const ship = {
    x: -80,
    y: height * 0.3,
    vx: 68,
    vy: -12,
    angle: -0.15,
    cooldown: 1.5
  };

  // Floating Astronaut (drifts & tumbles gently)
  const astronaut = {
    x: width + 60,
    y: height * 0.55,
    vx: -24,
    vy: -6,
    rot: 0,
    rotSpeed: 0.35,
    cooldown: 3
  };

  function wrapOrRespawn(obj, margin, resetFn) {
    if (
      obj.x < -margin ||
      obj.x > width + margin ||
      obj.y < -margin ||
      obj.y > height + margin
    ) {
      resetFn(obj);
    }
  }

  function drawStars(now) {
    stars.forEach((s) => {
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.001 * s.speed + s.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x % width, s.y % height, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawPlanets(dt) {
    planets.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      wrapOrRespawn(p, 50, (o) => {
        o.x = o.vx > 0 ? -40 : width + 40;
        o.y = Math.random() * height;
      });

      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.translate(p.x, p.y);

      const grad = ctx.createRadialGradient(-p.r * 0.3, -p.r * 0.3, p.r * 0.15, 0, 0, p.r);
      grad.addColorStop(0, p.color1);
      grad.addColorStop(1, p.color2);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();

      if (p.ring) {
        ctx.strokeStyle = 'rgba(251, 208, 0, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.65, p.r * 0.42, -0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawBlackHole(dt) {
    blackHole.x += blackHole.vx * dt;
    blackHole.y += blackHole.vy * dt;
    blackHole.angle += dt * 1.4;

    wrapOrRespawn(blackHole, 70, (o) => {
      o.x = width + 55;
      o.y = 80 + Math.random() * (height - 160);
    });

    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.translate(blackHole.x, blackHole.y);

    // Accretion glow
    const glow = ctx.createRadialGradient(0, 0, blackHole.r * 0.5, 0, 0, blackHole.r * 2.1);
    glow.addColorStop(0, 'rgba(139, 92, 246, 0.7)');
    glow.addColorStop(0.5, 'rgba(249, 115, 22, 0.35)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, blackHole.r * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Swirling ring
    ctx.rotate(blackHole.angle);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, blackHole.r * 1.5, blackHole.r * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Event horizon core
    ctx.fillStyle = '#02040a';
    ctx.beginPath();
    ctx.arc(0, 0, blackHole.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSpaceship(dt) {
    if (ship.cooldown > 0) {
      ship.cooldown -= dt;
      return;
    }

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    if (ship.x > width + 80 || ship.x < -90 || ship.y < -80 || ship.y > height + 80) {
      const fromLeft = Math.random() < 0.5;
      ship.x = fromLeft ? -60 : width + 60;
      ship.y = 80 + Math.random() * (height - 160);
      const speed = 58 + Math.random() * 35;
      ship.vx = fromLeft ? speed : -speed;
      ship.vy = (Math.random() - 0.5) * 24;
      ship.angle = Math.atan2(ship.vy, ship.vx);
      ship.cooldown = 3 + Math.random() * 4;
      return;
    }

    ctx.save();
    ctx.globalAlpha = 0.68;
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    // Thruster flame
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.lineTo(-22 - Math.random() * 5, 0);
    ctx.lineTo(-12, 3);
    ctx.closePath();
    ctx.fill();

    // Ship hull
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-10, -7);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-10, 7);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(2, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawAstronaut(dt) {
    if (astronaut.cooldown > 0) {
      astronaut.cooldown -= dt;
      return;
    }

    astronaut.x += astronaut.vx * dt;
    astronaut.y += astronaut.vy * dt;
    astronaut.rot += astronaut.rotSpeed * dt;

    if (astronaut.x < -70 || astronaut.x > width + 70 || astronaut.y < -70 || astronaut.y > height + 70) {
      const fromRight = Math.random() < 0.5;
      astronaut.x = fromRight ? width + 50 : -50;
      astronaut.y = 100 + Math.random() * (height - 200);
      astronaut.vx = fromRight ? -(18 + Math.random() * 14) : 18 + Math.random() * 14;
      astronaut.vy = (Math.random() - 0.5) * 12;
      astronaut.cooldown = 4 + Math.random() * 4;
      return;
    }

    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.translate(astronaut.x, astronaut.y);
    ctx.rotate(astronaut.rot);

    // Backpack
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-9, -4, 5, 10);

    // Suit body
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-5, -4, 10, 11, 3);
    ctx.fill();

    // Helmet
    ctx.beginPath();
    ctx.arc(0, -8, 6, 0, Math.PI * 2);
    ctx.fill();

    // Gold Visor
    ctx.fillStyle = '#fbd000';
    ctx.beginPath();
    ctx.arc(1.5, -8, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-4, 7, 3, 5);
    ctx.fillRect(1, 7, 3, 5);

    ctx.restore();
  }

  let last = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    if (now - last < 32) return;
    const dt = Math.min((now - last) / 1000, 0.06);
    last = now;

    ctx.clearRect(0, 0, width, height);
    drawStars(now);
    drawPlanets(dt);
    drawBlackHole(dt);
    drawSpaceship(dt);
    drawAstronaut(dt);
  }

  requestAnimationFrame(animate);
})();
