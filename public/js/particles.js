(() => {
  const storageKey = 'redbag_particles';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const button = document.querySelector('#particles-toggle, #admin-particles-toggle');
  const savedPreference = localStorage.getItem(storageKey);
  let enabled = savedPreference === 'on' || (savedPreference !== 'off' && !reducedMotion);
  let canvas;
  let context;
  let frame = 0;
  let lastSpawn = 0;
  let lastPoint = null;
  const particles = [];

  function updateButton() {
    if (!button) return;
    button.setAttribute('aria-pressed', String(enabled));
    if (button.id === 'admin-particles-toggle') {
      button.textContent = `Zarracha effekti: ${enabled ? 'yoqilgan' : 'o‘chirilgan'}`;
    } else {
      button.textContent = `✦ ${enabled ? 'Effects on' : 'Effects off'}`;
    }
  }

  function stop() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    particles.length = 0;
    if (context && canvas) context.clearRect(0, 0, canvas.width, canvas.height);
    if (canvas) canvas.remove();
    canvas = null;
    context = null;
  }

  function resize() {
    if (!canvas || !context) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * scale);
    canvas.height = Math.round(window.innerHeight * scale);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function animate() {
    frame = 0;
    if (!canvas || !context) return;
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.life -= 0.035;
      if (particle.life <= 0) {
        particles.splice(index, 1);
        continue;
      }
      context.globalAlpha = particle.life * 0.72;
      context.fillStyle = '#ff3548';
      context.shadowBlur = 7;
      context.shadowColor = '#ff253a';
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size * particle.life, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.shadowBlur = 0;
    if (particles.length) frame = window.requestAnimationFrame(animate);
  }

  function pointerMove(event) {
    if (!enabled || event.pointerType === 'touch') return;
    const now = performance.now();
    if (now - lastSpawn < 28) return;
    if (lastPoint && Math.hypot(event.clientX - lastPoint.x, event.clientY - lastPoint.y) < 5) return;
    lastSpawn = now;
    lastPoint = { x: event.clientX, y: event.clientY };
    if (particles.length >= 32) particles.splice(0, particles.length - 31);
    particles.push({
      x: event.clientX,
      y: event.clientY,
      vx: (Math.random() - 0.5) * 0.55,
      vy: -0.2 - Math.random() * 0.45,
      life: 1,
      size: 1.5 + Math.random() * 1.4
    });
    if (!frame) frame = window.requestAnimationFrame(animate);
  }

  function setEnabled(value, persist = true) {
    enabled = Boolean(value);
    if (persist) localStorage.setItem(storageKey, enabled ? 'on' : 'off');
    updateButton();
    if (enabled && !canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'mouse-particles';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      context = canvas.getContext('2d');
      resize();
      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('pointermove', pointerMove, { passive: true });
    } else if (!enabled && canvas) {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', pointerMove);
      stop();
    }
  }

  if (button) {
    button.title = reducedMotion
      ? 'Harakatni kamaytirish yoqilgan; xohlasangiz, zarrachalarni bu yerdan qo‘lda yoqing.'
      : 'Sichqoncha zarrachalarini yoqish yoki o‘chirish';
    button.addEventListener('click', () => setEnabled(!enabled));
  }
  setEnabled(enabled, false);
})();
