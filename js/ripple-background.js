(function () {
  'use strict';

  /**
   * @typedef {Object} RippleBackgroundOptions
   * @property {number} [animationDuration=4000]
   * @property {number} [targetRadius=300]
   * @property {string[]} [colors]
   * @property {number} [initialCycle=2]
   * @property {number} [speedScale=2.55]
   * @property {number} [centerEasing=0.14]
   * @property {number} [outerLagDecay=0.006]
   * @property {number} [mouseEasing=0.2]
   */

  /**
   * 初始化 Ripple 背景动画。
   * @param {HTMLCanvasElement} canvas
   * @param {RippleBackgroundOptions} [options]
   * @returns {{ destroy: () => void, setOptions: (partial: Partial<RippleBackgroundOptions>) => void }}
   */
  function createRippleBackground(canvas, options) {
    if (!canvas) throw new Error('createRippleBackground: canvas is required');
    if (!window.paper || !window.paper.PaperScope) {
      throw new Error('createRippleBackground: paper.js not found (paper-full.min.js)');
    }

    /** @type {RippleBackgroundOptions} */
    var opts = Object.assign(
      {
        animationDuration: 4000,
        targetRadius: 300,
        colors: ['#4a48d4', '#c476e8', '#ff1665', '#f9704b', '#ffd086'],
        initialCycle: 2,
        speedScale: 2.55,
        centerEasing: 0.14,
        outerLagDecay: 0.006,
        mouseEasing: 0.2
      },
      options || {}
    );

    var paperScope = new window.paper.PaperScope();
    paperScope.setup(canvas);

    var animationId = null;
    var lastTimestamp = null;
    var virtualElapsed = opts.initialCycle * opts.colors.length * opts.animationDuration;

    var lastMousePosForSpeed = { x: 0, y: 0 };
    var mousePosition = { x: 0, y: 0 };
    var currentMousePos = { x: 0, y: 0 };

    var resizeTimeout = null;
    var isPaused = false;

    /** @type {{ startTime: number, colorIndex: number, shape: any, pos: {x:number,y:number} }[]} */
    var circles = [];

    function stopAnimation() {
      if (animationId) cancelAnimationFrame(animationId);
      animationId = null;
      isPaused = true;
    }

    function startAnimation() {
      if (animationId) cancelAnimationFrame(animationId);
      animationId = requestAnimationFrame(animate);
      isPaused = false;
    }

    function updateCanvasSize() {
      var container = canvas.parentElement;
      var width = container.clientWidth;
      var height = container.clientHeight;

      canvas.width = width;
      canvas.height = height;

      if (paperScope && paperScope.view) {
        paperScope.view.viewSize = new paperScope.Size(width, height);
      }
    }

    function ensureCircles(stage) {
      if (circles.length === 0) {
        for (var i = 0; i <= stage; i++) {
          circles.push({
            startTime: i * opts.animationDuration,
            colorIndex: i % opts.colors.length,
            shape: null,
            pos: { x: currentMousePos.x, y: currentMousePos.y }
          });
        }
      } else if (stage > circles.length - 1) {
        for (var j = circles.length; j <= stage; j++) {
          circles.push({
            startTime: j * opts.animationDuration,
            colorIndex: j % opts.colors.length,
            shape: null,
            pos: { x: currentMousePos.x, y: currentMousePos.y }
          });
        }
      }
    }

    function animate(timestamp) {
      if (!lastTimestamp) {
        lastTimestamp = timestamp;
        lastMousePosForSpeed = { x: mousePosition.x, y: mousePosition.y };
      }

      var deltaTime = timestamp - lastTimestamp;
      // 标签页切后台/恢复时，有些浏览器会给出非常大的时间跨度；限制单帧步进，避免异常跳变
      if (deltaTime > 100) deltaTime = 100;
      lastTimestamp = timestamp;

      var dxSpeed = mousePosition.x - lastMousePosForSpeed.x;
      var dySpeed = mousePosition.y - lastMousePosForSpeed.y;
      var dist = Math.hypot(dxSpeed, dySpeed);
      var currentSpeed = deltaTime > 0 ? dist / deltaTime : 0;

      var speedFactor = 1 + currentSpeed * opts.speedScale;
      lastMousePosForSpeed = { x: mousePosition.x, y: mousePosition.y };

      virtualElapsed += deltaTime * speedFactor;
      var elapsed = virtualElapsed;

      var stage = Math.floor(elapsed / opts.animationDuration);
      ensureCircles(stage);

      var dx = mousePosition.x - currentMousePos.x;
      var dy = mousePosition.y - currentMousePos.y;
      currentMousePos.x += dx * opts.mouseEasing;
      currentMousePos.y += dy * opts.mouseEasing;

      // 绘制：反向遍历，配合 sendToBack 让大圈在底层
      circles
        .slice()
        .reverse()
        .forEach(function (circle) {
          var circleElapsed = elapsed - circle.startTime;
          if (circleElapsed < 0) return;

          var circleProgress = circleElapsed / opts.animationDuration;
          var circleStage = Math.floor(circleProgress);
          var stageProgress = circleProgress - circleStage;

          var radius = (circleStage + stageProgress) * opts.targetRadius;

          if (circle.shape) {
            circle.shape.remove();
          }

          if (!circle.pos) circle.pos = { x: currentMousePos.x, y: currentMousePos.y };

          // 外圈更“重”：radius 越大，easing 越小 -> 拖尾更长
          var myEasing = opts.centerEasing / (1 + radius * opts.outerLagDecay);

          circle.pos.x += (mousePosition.x - circle.pos.x) * myEasing;
          circle.pos.y += (mousePosition.y - circle.pos.y) * myEasing;

          var shape = new paperScope.Path.Circle({
            center: new paperScope.Point(circle.pos.x, circle.pos.y),
            radius: radius
          });

          shape.blendMode = 'normal';
          shape.fillColor = opts.colors[circle.colorIndex];
          shape.sendToBack();

          circle.shape = shape;
        });

      // 显式触发一次绘制，确保在后台恢复后 Paper.js 仍持续重绘
      try {
        if (paperScope && paperScope.view) paperScope.view.draw();
      } catch (_) {}

      animationId = requestAnimationFrame(animate);
    }

    function handleMouseMove(event) {
      var rect = canvas.getBoundingClientRect();
      mousePosition = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
      };
    }

    function handleResize() {
      if (resizeTimeout) clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(function () {
        updateCanvasSize();
        // 不强制重建 circles：保持时间连续
      }, 100);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        stopAnimation();
        // 让恢复后的第一帧 deltaTime = 0
        lastTimestamp = null;
        return;
      }

      // 恢复可见时，重置时间基线并确保尺寸正确
      updateCanvasSize();
      lastTimestamp = null;
      lastMousePosForSpeed = { x: mousePosition.x, y: mousePosition.y };
      startAnimation();
    }

    // init
    updateCanvasSize();
    mousePosition = { x: 0, y: paperScope.view.size.height };
    currentMousePos = { x: 0, y: paperScope.view.size.height };
    lastMousePosForSpeed = { x: mousePosition.x, y: mousePosition.y };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    startAnimation();

    return {
      setOptions: function (partial) {
        opts = Object.assign({}, opts, partial || {});
      },
      destroy: function () {
        stopAnimation();
        if (resizeTimeout) clearTimeout(resizeTimeout);
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('resize', handleResize);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        try {
          if (paperScope && paperScope.project) paperScope.project.clear();
        } catch (_) {}
      }
    };
  }

  window.RippleBackground = {
    create: createRippleBackground
  };
})();
