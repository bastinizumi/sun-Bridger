/* ==========================================================================
   SUN BRIDGER ENERGY — SILENT VIDEO SCROLL SCRUBBING ENGINE
   - Enforces zero audio (MP4 has no audio track + muted lock)
   - Keeps native GPU <video> visible when settled for crispest original clarity
   - Progressive background frame cache (never display:none!) for instant scroll
   - Seamlessly hides the bottom-right Gemini sparkle without cropping or zooming
   ========================================================================== */

(function () {
  const video = document.getElementById("heroVideo");
  const frameCanvas = document.getElementById("heroFrameCanvas");
  const patchCanvas = document.getElementById("heroWatermarkPatch");
  const videoStage = document.getElementById("heroVideoStage");
  const heroSection = document.getElementById("hero");
  if (!video) return;

  const isTouch = window.matchMedia && !window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  video.muted = true;
  video.defaultMuted = true;
  video.volume = 0;
  video.pause();

  if (patchCanvas) {
    patchCanvas.width = 68;
    patchCanvas.height = 58;
  }
  const patchCtx = patchCanvas ? patchCanvas.getContext("2d", { alpha: false }) : null;

  const controller = {
    targetProgress: 0,
    smoothProgress: 0,
    onProgressChange: null,
    setProgress(p) {
      this.targetProgress = Math.max(0, Math.min(1, p));
    },
    snapTo(p) {
      const clamped = Math.max(0, Math.min(1, p));
      this.targetProgress = clamped;
      this.smoothProgress = clamped;
      if (videoStage) {
        videoStage.classList.toggle("is-finale", clamped >= 0.902);
      }
    }
  };
  window.Hero3DController = controller;

  let duration = 0;
  let lastSeekAt = 0;
  let lastMoveAt = 0;
  let lastDrawnIdx = -1;
  let cacheComplete = false;
  let maxCachedIdx = -1;
  let isActivelyScrubbing = false;
  let pendingCrispHandoff = false;
  const targetCount = 96;
  const cachedFrames = new Array(targetCount);

  function updateWatermarkPatch(sourceMedia, srcW, srcH) {
    if (!patchCtx || !sourceMedia || !srcW || !srcH) return;
    try {
      patchCtx.imageSmoothingEnabled = true;
      patchCtx.imageSmoothingQuality = "high";
      const sx = Math.floor(srcW * 0.80);
      const sy = Math.floor(srcH * 0.84);
      const sw = Math.max(16, Math.floor(srcW * 0.085));
      const sh = Math.max(16, Math.floor(srcH * 0.13));
      patchCtx.drawImage(sourceMedia, sx, sy, sw, sh, 0, 0, patchCanvas.width, patchCanvas.height);
    } catch (_) { }
  }

  video.addEventListener("loadeddata", () => {
    if (video.currentTime === 0) {
      try { video.currentTime = 0.001; } catch (_) { }
    }
    if (video.readyState >= 2) {
      updateWatermarkPatch(video, video.videoWidth, video.videoHeight);
    }
  });

  video.addEventListener("seeked", () => {
    if (video.readyState >= 2 && (!frameCanvas || !frameCanvas.classList.contains("is-active"))) {
      updateWatermarkPatch(video, video.videoWidth, video.videoHeight);
    }
    if (pendingCrispHandoff && !isActivelyScrubbing && frameCanvas) {
      pendingCrispHandoff = false;
      frameCanvas.classList.remove("is-active");
      if (video.readyState >= 2) {
        updateWatermarkPatch(video, video.videoWidth, video.videoHeight);
      }
    }
  });

  video.addEventListener("loadedmetadata", () => {
    duration = video.duration || 10;
    video.muted = true;
    video.volume = 0;
    video.pause();
    video.currentTime = 0;
    if (!isTouch && frameCanvas) {
      startDesktopFrameCache();
    }
  });

  // Decode frames fast using off-visual (NOT display:none!) video so Chrome reliably emits frames
  function startDesktopFrameCache() {
    const bufVid = document.createElement("video");
    bufVid.src = video.currentSrc || "assets/hero-story.mp4";
    bufVid.muted = true;
    bufVid.defaultMuted = true;
    bufVid.volume = 0;
    bufVid.playsInline = true;
    bufVid.preload = "auto";
    bufVid.style.position = "fixed";
    bufVid.style.left = "0";
    bufVid.style.top = "0";
    bufVid.style.width = "4px";
    bufVid.style.height = "4px";
    bufVid.style.opacity = "0.001";
    bufVid.style.pointerEvents = "none";
    bufVid.style.zIndex = "-1";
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
      const count = cachedFrames.filter(Boolean).length;
      if (ok && count >= 36 && ctx) {
        cacheComplete = true;
        if (isActivelyScrubbing) {
          frameCanvas.classList.add("is-active");
          drawCachedFrame(controller.smoothProgress, true);
        }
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
            if (!stopped) {
              cachedFrames[bucket] = bmp;
              if (bucket > maxCachedIdx) maxCachedIdx = bucket;
            } else if (bmp.close) {
              bmp.close();
            }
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
        setTimeout(captureStep, 22);
      }
    }

    bufVid.addEventListener("loadeddata", () => {
      bufVid.playbackRate = 3.5;
      const playPromise = bufVid.play();
      if (playPromise && playPromise.catch) {
        playPromise.catch(() => finishCache(false));
      }
      if ("requestVideoFrameCallback" in bufVid) {
        bufVid.requestVideoFrameCallback(captureStep);
      } else {
        setTimeout(captureStep, 22);
      }
    });

    bufVid.addEventListener("error", () => finishCache(false));
    setTimeout(() => {
      if (!cacheComplete && !stopped) {
        finishCache(cachedFrames.filter(Boolean).length >= 36);
      }
    }, 7500);
  }

  function findNearestCached(idx) {
    if (cachedFrames[idx]) return cachedFrames[idx];
    for (let offset = 1; offset <= 5; offset++) {
      if (idx - offset >= 0 && cachedFrames[idx - offset]) return cachedFrames[idx - offset];
      if (idx + offset < targetCount && cachedFrames[idx + offset]) return cachedFrames[idx + offset];
    }
    if (cacheComplete) {
      for (let offset = 6; offset < targetCount; offset++) {
        if (idx - offset >= 0 && cachedFrames[idx - offset]) return cachedFrames[idx - offset];
        if (idx + offset < targetCount && cachedFrames[idx + offset]) return cachedFrames[idx + offset];
      }
    }
    return null;
  }

  function drawCachedFrame(p, force) {
    if (!frameCanvas || !frameCanvas.width) return false;
    const ctx = frameCanvas.getContext("2d", { alpha: false });
    const idx = Math.max(0, Math.min(targetCount - 1, Math.round(p * (targetCount - 1))));
    const bmp = findNearestCached(idx);
    if (!bmp || !ctx) return false;
    if (!force && idx === lastDrawnIdx) return true;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, frameCanvas.width, frameCanvas.height);
    updateWatermarkPatch(bmp, frameCanvas.width, frameCanvas.height);
    lastDrawnIdx = idx;
    return true;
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
      const isMoving = Math.abs(diff) > 0.0012;
      if (isMoving) {
        controller.smoothProgress += diff * 0.28;
        lastMoveAt = now;
      } else {
        controller.smoothProgress = controller.targetProgress;
      }

      isActivelyScrubbing = isMoving || (now - lastMoveAt < 140);
      const p = controller.smoothProgress;
      if (videoStage) {
        videoStage.classList.toggle("is-finale", p >= 0.902);
      }
      const targetTime = duration > 0 ? Math.max(0.001, Math.min(duration - 0.04, p * duration)) : 0;

      const idx = Math.max(0, Math.min(targetCount - 1, Math.round(p * (targetCount - 1))));
      const hasCachedFrameNow = Boolean(frameCanvas && (cacheComplete || (maxCachedIdx >= 4 && findNearestCached(idx))));

      if (hasCachedFrameNow && frameCanvas) {
        if (isActivelyScrubbing) {
          pendingCrispHandoff = false;
          if (drawCachedFrame(p, false)) {
            if (!frameCanvas.classList.contains("is-active")) {
              frameCanvas.classList.add("is-active");
            }
          }
        } else if (duration > 0) {
          if (Math.abs(video.currentTime - targetTime) > 0.03) {
            if (!video.seeking && now - lastSeekAt > 100) {
              pendingCrispHandoff = true;
              video.currentTime = targetTime;
              lastSeekAt = now;
            }
          } else if (!video.seeking && frameCanvas.classList.contains("is-active")) {
            frameCanvas.classList.remove("is-active");
            if (video.readyState >= 2) {
              updateWatermarkPatch(video, video.videoWidth, video.videoHeight);
            }
          }
        }
      } else if (duration > 0) {
        if (!video.seeking && now - lastSeekAt > 36 && Math.abs(video.currentTime - targetTime) > 0.03) {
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
