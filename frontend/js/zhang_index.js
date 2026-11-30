/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 * 说明：首页交互 —— Canvas 粒子背景动画 + 鼠标视差联动
 */
(function zhang_initIndexPage() {
  const zhang_canvas = document.getElementById('zhang_canvas');

  if (!zhang_canvas || !zhang_canvas.getContext) {
    console.error('[zhang] 当前浏览器不支持 Canvas，背景动画已跳过');
    return;
  }

  const zhang_ctx = zhang_canvas.getContext('2d');
  const zhang_motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const zhang_palette = ['76, 201, 240', '167, 139, 250', '59, 130, 246'];

  let zhang_width = 0;
  let zhang_height = 0;
  let zhang_particles = [];
  let zhang_frameId = 0;

  const zhang_pointer = { x: -9999, y: -9999, active: false };

  // 根据屏幕尺寸计算粒子数量，兼顾性能
  function zhang_getParticleCount() {
    const zhang_area = zhang_width * zhang_height;
    return Math.max(36, Math.min(110, Math.round(zhang_area / 16000)));
  }

  function zhang_createParticles() {
    const zhang_count = zhang_getParticleCount();
    zhang_particles = [];

    for (let zhang_i = 0; zhang_i < zhang_count; zhang_i += 1) {
      zhang_particles.push({
        x: Math.random() * zhang_width,
        y: Math.random() * zhang_height,
        vx: (Math.random() - 0.5) * 0.32,
        vy: (Math.random() - 0.5) * 0.32,
        r: Math.random() * 1.4 + 0.9,
        color: zhang_palette[Math.floor(Math.random() * zhang_palette.length)],
        alpha: Math.random() * 0.4 + 0.45
      });
    }
  }

  function zhang_resize() {
    const zhang_ratio = Math.min(window.devicePixelRatio || 1, 2);
    zhang_width = window.innerWidth;
    zhang_height = window.innerHeight;

    zhang_canvas.width = Math.round(zhang_width * zhang_ratio);
    zhang_canvas.height = Math.round(zhang_height * zhang_ratio);
    zhang_canvas.style.width = `${zhang_width}px`;
    zhang_canvas.style.height = `${zhang_height}px`;

    zhang_ctx.setTransform(zhang_ratio, 0, 0, zhang_ratio, 0, 0);
    zhang_createParticles();
  }

  function zhang_draw() {
    zhang_ctx.clearRect(0, 0, zhang_width, zhang_height);

    // 粒子位移
    for (let zhang_i = 0; zhang_i < zhang_particles.length; zhang_i += 1) {
      const zhang_p = zhang_particles[zhang_i];
      zhang_p.x += zhang_p.vx;
      zhang_p.y += zhang_p.vy;

      if (zhang_p.x < -20) zhang_p.x = zhang_width + 20;
      if (zhang_p.x > zhang_width + 20) zhang_p.x = -20;
      if (zhang_p.y < -20) zhang_p.y = zhang_height + 20;
      if (zhang_p.y > zhang_height + 20) zhang_p.y = -20;

      zhang_ctx.beginPath();
      zhang_ctx.arc(zhang_p.x, zhang_p.y, zhang_p.r, 0, Math.PI * 2);
      zhang_ctx.fillStyle = `rgba(${zhang_p.color}, ${zhang_p.alpha})`;
      zhang_ctx.fill();
    }

    // 粒子之间连线
    for (let zhang_i = 0; zhang_i < zhang_particles.length; zhang_i += 1) {
      const zhang_a = zhang_particles[zhang_i];

      for (let zhang_j = zhang_i + 1; zhang_j < zhang_particles.length; zhang_j += 1) {
        const zhang_b = zhang_particles[zhang_j];
        const zhang_dx = zhang_a.x - zhang_b.x;
        const zhang_dy = zhang_a.y - zhang_b.y;
        const zhang_dist = Math.hypot(zhang_dx, zhang_dy);

        if (zhang_dist < 132) {
          zhang_ctx.beginPath();
          zhang_ctx.moveTo(zhang_a.x, zhang_a.y);
          zhang_ctx.lineTo(zhang_b.x, zhang_b.y);
          zhang_ctx.strokeStyle = `rgba(120, 170, 255, ${(1 - zhang_dist / 132) * 0.2})`;
          zhang_ctx.lineWidth = 0.8;
          zhang_ctx.stroke();
        }
      }

      // 鼠标附近的粒子与指针连线
      if (zhang_pointer.active) {
        const zhang_mdx = zhang_a.x - zhang_pointer.x;
        const zhang_mdy = zhang_a.y - zhang_pointer.y;
        const zhang_mdist = Math.hypot(zhang_mdx, zhang_mdy);

        if (zhang_mdist < 190) {
          zhang_ctx.beginPath();
          zhang_ctx.moveTo(zhang_a.x, zhang_a.y);
          zhang_ctx.lineTo(zhang_pointer.x, zhang_pointer.y);
          zhang_ctx.strokeStyle = `rgba(76, 201, 240, ${(1 - zhang_mdist / 190) * 0.34})`;
          zhang_ctx.lineWidth = 0.9;
          zhang_ctx.stroke();
        }
      }
    }
  }

  function zhang_loop() {
    zhang_draw();
    zhang_frameId = window.requestAnimationFrame(zhang_loop);
  }

  function zhang_start() {
    window.cancelAnimationFrame(zhang_frameId);
    zhang_frameId = window.requestAnimationFrame(zhang_loop);
  }

  function zhang_stop() {
    window.cancelAnimationFrame(zhang_frameId);
    zhang_frameId = 0;
  }

  function zhang_applyMotionPreference() {
    if (zhang_motionQuery.matches) {
      zhang_stop();
      zhang_draw();
    } else {
      zhang_start();
    }
  }

  let zhang_resizeTimer = 0;

  window.addEventListener('resize', () => {
    window.clearTimeout(zhang_resizeTimer);
    zhang_resizeTimer = window.setTimeout(() => {
      zhang_resize();
      if (zhang_motionQuery.matches) {
        zhang_draw();
      }
    }, 160);
  });

  window.addEventListener('pointermove', (zhang_event) => {
    zhang_pointer.x = zhang_event.clientX;
    zhang_pointer.y = zhang_event.clientY;
    zhang_pointer.active = true;
  });

  window.addEventListener('pointerleave', () => {
    zhang_pointer.active = false;
    zhang_pointer.x = -9999;
    zhang_pointer.y = -9999;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      zhang_stop();
    } else {
      zhang_applyMotionPreference();
    }
  });

  if (typeof zhang_motionQuery.addEventListener === 'function') {
    zhang_motionQuery.addEventListener('change', zhang_applyMotionPreference);
  }

  zhang_resize();
  zhang_applyMotionPreference();

  console.log('[zhang] 首页加载完成：canvas 粒子动画已启动');
})();
