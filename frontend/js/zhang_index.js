/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 * 说明：首页赛博背景 —— 透视网格 + 代码雨 + 随机故障切片
 */
(function zhang_initIndexPage() {
  const zhang_canvas = document.getElementById('zhang_canvas');

  if (!zhang_canvas || !zhang_canvas.getContext) {
    console.error('[zhang] 当前浏览器不支持 Canvas，背景动画已跳过');
    return;
  }

  const zhang_ctx = zhang_canvas.getContext('2d');
  const zhang_motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const zhang_glyphs = '01アイウエオカキクケコサシスセソタチツテトナニヌネノABCDEF<>/{}[]#$%&*';

  let zhang_width = 0;
  let zhang_height = 0;
  let zhang_ratio = 1;
  let zhang_columns = [];
  let zhang_gridOffset = 0;
  let zhang_frameId = 0;
  let zhang_lastTime = 0;

  let zhang_glitchUntil = 0;
  let zhang_nextGlitch = 2400;

  function zhang_randomGlyph() {
    return zhang_glyphs.charAt(Math.floor(Math.random() * zhang_glyphs.length));
  }

  // 生成代码雨列
  function zhang_createColumns() {
    const zhang_columnWidth = 26;
    const zhang_count = Math.max(12, Math.floor(zhang_width / zhang_columnWidth));
    zhang_columns = [];

    for (let zhang_i = 0; zhang_i < zhang_count; zhang_i += 1) {
      zhang_columns.push({
        x: zhang_i * zhang_columnWidth + zhang_columnWidth / 2,
        y: Math.random() * zhang_height,
        speed: Math.random() * 1.5 + 0.55,
        alpha: Math.random() * 0.14 + 0.07,
        magenta: Math.random() < 0.16
      });
    }
  }

  function zhang_resize() {
    zhang_ratio = Math.min(window.devicePixelRatio || 1, 2);
    zhang_width = window.innerWidth;
    zhang_height = window.innerHeight;

    zhang_canvas.width = Math.round(zhang_width * zhang_ratio);
    zhang_canvas.height = Math.round(zhang_height * zhang_ratio);
    zhang_canvas.style.width = `${zhang_width}px`;
    zhang_canvas.style.height = `${zhang_height}px`;

    zhang_ctx.setTransform(zhang_ratio, 0, 0, zhang_ratio, 0, 0);
    zhang_createColumns();
  }

  // 代码雨
  function zhang_drawRain() {
    zhang_ctx.font = '13px "Cascadia Mono", Consolas, monospace';
    zhang_ctx.textAlign = 'center';

    for (let zhang_i = 0; zhang_i < zhang_columns.length; zhang_i += 1) {
      const zhang_col = zhang_columns[zhang_i];
      zhang_col.y += zhang_col.speed;

      if (zhang_col.y > zhang_height + 40) {
        zhang_col.y = -20;
        zhang_col.speed = Math.random() * 1.5 + 0.55;
        zhang_col.alpha = Math.random() * 0.14 + 0.07;
      }

      const zhang_text = zhang_randomGlyph();
      const zhang_headColor = zhang_col.magenta
        ? `rgba(255, 45, 149, ${zhang_col.alpha + 0.16})`
        : `rgba(120, 250, 255, ${zhang_col.alpha + 0.16})`;

      zhang_ctx.fillStyle = zhang_headColor;
      zhang_ctx.fillText(zhang_text, zhang_col.x, zhang_col.y);

      // 拖尾
      zhang_ctx.fillStyle = zhang_col.magenta
        ? `rgba(255, 45, 149, ${zhang_col.alpha * 0.45})`
        : `rgba(0, 240, 255, ${zhang_col.alpha * 0.45})`;
      zhang_ctx.fillText(zhang_text, zhang_col.x, zhang_col.y - 18);
      zhang_ctx.fillText(zhang_text, zhang_col.x, zhang_col.y - 36);
    }
  }

  // 透视网格
  function zhang_drawGrid() {
    const zhang_horizon = zhang_height * 0.68;
    const zhang_centerX = zhang_width / 2;
    const zhang_depth = zhang_height - zhang_horizon;

    // 射线
    for (let zhang_i = -14; zhang_i <= 14; zhang_i += 1) {
      const zhang_endX = zhang_centerX + zhang_i * (zhang_width / 7);
      const zhang_fade = 1 - Math.abs(zhang_i) / 16;

      zhang_ctx.beginPath();
      zhang_ctx.moveTo(zhang_centerX, zhang_horizon);
      zhang_ctx.lineTo(zhang_endX, zhang_height + 40);
      zhang_ctx.strokeStyle = `rgba(0, 200, 255, ${0.14 * zhang_fade})`;
      zhang_ctx.lineWidth = 1;
      zhang_ctx.stroke();
    }

    // 横向扫描线
    const zhang_total = 26;
    for (let zhang_i = 0; zhang_i < zhang_total; zhang_i += 1) {
      const zhang_t = ((zhang_i + zhang_gridOffset) % zhang_total) / zhang_total;
      const zhang_y = zhang_horizon + zhang_depth * Math.pow(zhang_t, 2.3);
      const zhang_alpha = 0.03 + zhang_t * 0.2;

      zhang_ctx.beginPath();
      zhang_ctx.moveTo(0, zhang_y);
      zhang_ctx.lineTo(zhang_width, zhang_y);
      zhang_ctx.strokeStyle = `rgba(120, 220, 255, ${zhang_alpha})`;
      zhang_ctx.lineWidth = 1;
      zhang_ctx.stroke();
    }

    // 地平线
    const zhang_gradient = zhang_ctx.createLinearGradient(0, 0, zhang_width, 0);
    zhang_gradient.addColorStop(0, 'rgba(0, 240, 255, 0)');
    zhang_gradient.addColorStop(0.5, 'rgba(0, 240, 255, 0.35)');
    zhang_gradient.addColorStop(1, 'rgba(255, 45, 149, 0)');

    zhang_ctx.beginPath();
    zhang_ctx.moveTo(0, zhang_horizon);
    zhang_ctx.lineTo(zhang_width, zhang_horizon);
    zhang_ctx.strokeStyle = zhang_gradient;
    zhang_ctx.lineWidth = 1.4;
    zhang_ctx.stroke();
  }

  // 随机故障切片
  function zhang_drawGlitch(zhang_now) {
    if (zhang_now > zhang_nextGlitch) {
      zhang_glitchUntil = zhang_now + 180;
      zhang_nextGlitch = zhang_now + 2600 + Math.random() * 4200;
    }

    if (zhang_now > zhang_glitchUntil) {
      return;
    }

    const zhang_slices = 3 + Math.floor(Math.random() * 3);

    for (let zhang_i = 0; zhang_i < zhang_slices; zhang_i += 1) {
      const zhang_y = Math.random() * zhang_height;
      const zhang_h = 1 + Math.random() * 3;
      const zhang_color = Math.random() < 0.5 ? '0, 240, 255' : '255, 45, 149';

      zhang_ctx.fillStyle = `rgba(${zhang_color}, ${0.1 + Math.random() * 0.14})`;
      zhang_ctx.fillRect(0, zhang_y, zhang_width, zhang_h);
    }
  }

  function zhang_draw(zhang_now) {
    zhang_ctx.clearRect(0, 0, zhang_width, zhang_height);

    zhang_drawRain();
    zhang_drawGrid();
    zhang_drawGlitch(zhang_now);
  }

  function zhang_loop(zhang_now) {
    const zhang_delta = zhang_lastTime ? Math.min(zhang_now - zhang_lastTime, 60) : 16;
    zhang_lastTime = zhang_now;

    zhang_gridOffset += zhang_delta * 0.006;
    zhang_draw(zhang_now);

    zhang_frameId = window.requestAnimationFrame(zhang_loop);
  }

  function zhang_start() {
    window.cancelAnimationFrame(zhang_frameId);
    zhang_lastTime = 0;
    zhang_frameId = window.requestAnimationFrame(zhang_loop);
  }

  function zhang_stop() {
    window.cancelAnimationFrame(zhang_frameId);
    zhang_frameId = 0;
  }

  function zhang_applyMotionPreference() {
    if (zhang_motionQuery.matches) {
      zhang_stop();
      zhang_draw(0);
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
        zhang_draw(0);
      }
    }, 160);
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

  console.log('[zhang] 背景动画已启动：赛博网格 + 代码雨');
})();
