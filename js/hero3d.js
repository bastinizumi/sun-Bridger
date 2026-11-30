/* ==========================================================================
   SUN BRIDGER ENERGY — SILENT VIDEO SCROLL SCRUBBING ENGINE
   - Enforces zero audio (MP4 has no audio track + muted lock)
   - Smoothly scrubs hero-story.mp4 purely on scroll (forward & backward)
   - Uses background sequential frame-cache on desktop for zero-lag reverse scrub
   ========================================================================== */

(function () {
  const video = document.getElementById("heroVideo");
  const frameCanvas = document.getElementById("heroFrameCanvas");
  const heroSection = document.getElementById("hero");
  if (!video) return;

  const isTouch = window.matchMedia && !window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  video.muted = true;
  video.defaultMuted = true;
  video.volume = 0;
  video.pause();

  const controller = {
    targetProgress: 0,
    smoothProgress: 0,
    onProgressChange: null,
    setProgress(p) {
      this.targetProgress = Math.max(0, Math.min(1, p));
    }
  };
  window.Hero3DController = controller;

  let duration = 0;
  let lastSeekAt = 0;
  let lastDrawnIdx = -1;
  let cacheReady = false;
  const cachedFrames = [];

  video.addEventListener("loadeddata", () => {
    if (video.currentTime === 0) {
      try { video.currentTime = 0.001; } catch (_) { }
    }
  });

  video.addEventListener("loadedmetadata", () => {
    duration = video.duration || 10;
    video.muted = true;
    video.volume = 0;
    video.pause();
    video.currentTime = 0;
    if (!isTouch && window.innerWidth >= 820 && frameCanvas) {
      startDesktopFrameCache();
    }
  });

  // Sequentially buffer ~68 crisp forward-decoded frames once so reverse scrubbing is instant!
  function startDesktopFrameCache() {
    const targetCount = 68;
    const bufVid = document.createElement("video");
    bufVid.src = video.currentSrc || "assets/hero-story.mp4";
    bufVid.muted = true;
    bufVid.defaultMuted = true;
    bufVid.volume = 0;
    bufVid.playsInline = true;
    bufVid.preload = "auto";
    bufVid.style.display = "none";
    document.body.appendChild(bufVid);

    const ctx = frameCanvas.getContext("2d", { alpha: false });
    let stopped = false;

    function finishCache(ok) {
      if (stopped) return;
      stopped = true;
      bufVid.pause();
      bufVid.removeAttribute("src");
      bufVid.load();
      bufVid.remove();
      if (ok && cachedFrames.length >= 36 && ctx) {
        cacheReady = true;
        frameCanvas.classList.add("is-ready");
        video.classList.add("is-hidden");
        drawCachedFrame(controller.smoothProgress, true);
      } else {
        cachedFrames.forEach((bmp) => bmp && bmp.close && bmp.close());
        cachedFrames.length = 0;
      }
    }

    function captureStep() {
      if (stopped) return;
      const vw = bufVid.videoWidth;
      const vh = bufVid.videoHeight;
      if (vw && vh && bufVid.duration) {
        if (frameCanvas.width !== vw || frameCanvas.height !== vh) {
          frameCanvas.width = vw;
          frameCanvas.height = vh;
        }
        const bucket = Math.min(
          targetCount - 1,
          Math.floor((bufVid.currentTime / Math.max(0.1, bufVid.duration)) * targetCount)
        );
        if (!cachedFrames[bucket] && typeof createImageBitmap === "function") {
          createImageBitmap(bufVid).then((bmp) => {
            if (!stopped) cachedFrames[bucket] = bmp;
            else if (bmp.close) bmp.close();
          }).catch(() => { });
        }
      }
      if (bufVid.ended || bufVid.currentTime >= (bufVid.duration || 10) - 0.08) {
        setTimeout(() => finishCache(true), 120);
        return;
      }
      if ("requestVideoFrameCallback" in bufVid) {
        bufVid.requestVideoFrameCallback(captureStep);
      } else {
        setTimeout(captureStep, 36);
      }
    }

    bufVid.addEventListener("loadeddata", () => {
      bufVid.playbackRate = 3.0;
      const playPromise = bufVid.play();
      if (playPromise && playPromise.catch) {
        playPromise.catch(() => finishCache(false));
      }
      if ("requestVideoFrameCallback" in bufVid) {
        bufVid.requestVideoFrameCallback(captureStep);
      } else {
        setTimeout(captureStep, 36);
      }
    });

    bufVid.addEventListener("error", () => finishCache(false));
    setTimeout(() => {
      if (!cacheReady && !stopped) finishCache(cachedFrames.length >= 42);
    }, 9000);
  }

  function findNearestFrame(idx) {
    if (cachedFrames[idx]) return cachedFrames[idx];
    for (let offset = 1; offset < cachedFrames.length; offset++) {
      if (idx - offset >= 0 && cachedFrames[idx - offset]) return cachedFrames[idx - offset];
      if (idx + offset < cachedFrames.length && cachedFrames[idx + offset]) return cachedFrames[idx + offset];
    }
    return null;
  }

  function drawCachedFrame(p, force) {
    if (!cacheReady || !frameCanvas) return;
    const ctx = frameCanvas.getContext("2d", { alpha: false });
    const idx = Math.max(0, Math.min(cachedFrames.length - 1, Math.round(p * (cachedFrames.length - 1))));
    if (!force && idx === lastDrawnIdx) return;
    const bmp = findNearestFrame(idx);
    if (bmp && ctx) {
      ctx.drawImage(bmp, 0, 0, frameCanvas.width, frameCanvas.height);
      // Clean soft patch over bottom-right AI sparkle corner before edge overscan
      const cw = frameCanvas.width;
      const ch = frameCanvas.height;
      ctx.save();
      ctx.filter = "blur(6px)";
      ctx.drawImage(
        bmp,
        Math.floor(cw * 0.78),
        Math.floor(ch * 0.80),
        Math.floor(cw * 0.11),
        Math.floor(ch * 0.16),
        Math.floor(cw * 0.89),
        Math.floor(ch * 0.82),
        Math.ceil(cw * 0.12),
        Math.ceil(ch * 0.19)
      );
      ctx.restore();
      lastDrawnIdx = idx;
    }
  }

  let isHeroVisible = true;
  if ("IntersectionObserver" in window && heroSection) {
    new IntersectionObserver((entries) => {
      isHeroVisible = entries[0].isIntersecting;
    }, { threshold: 0.01 }).observe(heroSection);
  }

  function tick(now) {
    if (isHeroVisible && !document.hidden) {
      const diff = controller.targetProgress - controller.smoothProgress;
      if (Math.abs(diff) > 0.0004) {
        controller.smoothProgress += diff * 0.12;
      } else {
        controller.smoothProgress = controller.targetProgress;
      }

      const p = controller.smoothProgress;

      if (cacheReady) {
        drawCachedFrame(p, false);
      } else if (duration > 0) {
        const targetTime = Math.max(0, Math.min(duration - 0.04, p * duration));
        if (!video.seeking && now - lastSeekAt > 42 && Math.abs(video.currentTime - targetTime) > 0.03) {
          video.currentTime = targetTime;
          lastSeekAt = now;
        }
      }

      if (typeof controller.onProgressChange === "function") {
        controller.onProgressChange(p);
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
