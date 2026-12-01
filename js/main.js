/* ==========================================================================
   SUN BRIDGER ENERGY — SCROLL CHOREOGRAPHY, CURVE ANIMATION & INTERACTIONS
   ========================================================================== */

(function () {
  const data = window.SUNBRIDGER_DATA;
  if (!data) return;

  // --- 1. HEADER & MOBILE DRAWER ---
  const header = document.getElementById("siteHeader");
  const globalBar = document.getElementById("globalProgressBar");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mobileDrawer = document.getElementById("mobileDrawer");

  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener("click", () => {
      const open = mobileDrawer.classList.toggle("is-open");
      mobileMenuBtn.setAttribute("aria-expanded", String(open));
      mobileDrawer.setAttribute("aria-hidden", String(!open));
    });
    mobileDrawer.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        mobileDrawer.classList.remove("is-open");
        mobileMenuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // --- 2. NAVIGATION ACCESS & VIDEO-COMPLETION SCROLL GATE ---
  const heroSection = document.getElementById("hero");
  const frameCurrent = document.getElementById("frameCurrent");
  const heroProgressFill = document.getElementById("heroProgressFill");

  function syncHeaderHeight() {
    if (header && header.offsetHeight) {
      document.documentElement.style.setProperty("--header-h", `${header.offsetHeight}px`);
    }
  }
  syncHeaderHeight();
  window.addEventListener("resize", syncHeaderHeight, { passive: true });

  const mobileSceneTag = document.getElementById("mobileSceneTag");
  const mobileSceneText = document.getElementById("mobileSceneText");
  const mobileScenes = [
    { until: 0.22, tag: "01 / 04 • CUSTOM SOLAR DESIGN", text: "Precision rooftop solar engineering tailored for high daily generation." },
    { until: 0.48, tag: "02 / 04 • CERTIFIED EPC INSTALL", text: "Safety-harnessed specialists fitting leak-proof mounting structures." },
    { until: 0.84, tag: "03 / 04 • SUNGROW TELEMETRY", text: "Real-time generation monitoring via iSolarCloud on tablet & mobile." },
    { until: 1.01, tag: "04 / 04 • 25-YR CLEAN ENERGY", text: "Trusted solar power backed by Chennai's dedicated O&M engineering team." }
  ];
  let lastMobileSceneIdx = -1;

  function updateHeroHUD(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    const frame = Math.max(1, Math.min(114, Math.round(clamped * 113) + 1));
    if (frameCurrent) frameCurrent.textContent = String(frame).padStart(3, "0");
    if (heroProgressFill) heroProgressFill.style.width = `${Math.max(4, clamped * 100)}%`;

    if (mobileSceneTag && mobileSceneText) {
      const idx = mobileScenes.findIndex((s) => clamped <= s.until);
      const safeIdx = idx === -1 ? mobileScenes.length - 1 : idx;
      if (safeIdx !== lastMobileSceneIdx) {
        lastMobileSceneIdx = safeIdx;
        mobileSceneTag.textContent = mobileScenes[safeIdx].tag;
        mobileSceneText.textContent = mobileScenes[safeIdx].text;
      }
    }
  }

  if (window.Hero3DController) {
    window.Hero3DController.onProgressChange = updateHeroHUD;
  }

  let navJumpUntil = 0;
  let scrollTickPending = false;

  // Delegated smooth anchor navigation works for both header/mobile/modal links at exact Y coordinates
  document.addEventListener("click", (e) => {
    const anchor = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!anchor) return;
    const targetId = anchor.getAttribute("href");
    if (!targetId || targetId === "#") return;
    const targetEl = document.querySelector(targetId);
    if (!targetEl) return;
    e.preventDefault();
    navJumpUntil = Date.now() + 2600;

    if (mobileDrawer && mobileDrawer.classList.contains("is-open")) {
      mobileDrawer.classList.remove("is-open");
      if (mobileMenuBtn) mobileMenuBtn.setAttribute("aria-expanded", "false");
      mobileDrawer.setAttribute("aria-hidden", "true");
    }

    if (targetId === "#hero") {
      if (window.Hero3DController && window.Hero3DController.snapTo) {
        window.Hero3DController.snapTo(0);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      if (window.Hero3DController && window.Hero3DController.snapTo) {
        window.Hero3DController.snapTo(1);
      }
      const headerH = header ? header.offsetHeight : 58;
      const targetY = Math.max(0, Math.round(targetEl.getBoundingClientRect().top + window.scrollY - headerH - 12));
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  });

  // Prevent overly fast wheel flings (forward & reverse) inside hero for silky slow scrubbing
  window.addEventListener("wheel", (e) => {
    if (!heroSection || e.ctrlKey || Date.now() < navJumpUntil) return;
    const heroTop = heroSection.offsetTop;
    const scrollable = Math.max(1, heroSection.offsetHeight - window.innerHeight);
    const heroExitY = heroTop + scrollable * 0.92;
    if (window.scrollY < heroExitY && Math.abs(e.deltaY) > 78) {
      e.preventDefault();
      window.scrollBy({ top: Math.sign(e.deltaY) * 78, behavior: "instant" });
    }
  }, { passive: false });

  function applyScroll() {
    scrollTickPending = false;
    let sy = window.scrollY;
    const docMax = document.documentElement.scrollHeight - window.innerHeight;
    if (globalBar && docMax > 0) {
      globalBar.style.width = `${Math.min(100, (sy / docMax) * 100)}%`;
    }

    if (heroSection) {
      const top = heroSection.offsetTop;
      const scrollable = Math.max(1, heroSection.offsetHeight - window.innerHeight);
      let rawFrac = (sy - top) / scrollable;
      const controller = window.Hero3DController;

      // Hard lock before hero ends (both desktop & mobile) until video finishes 100% (114/114)
      if (Date.now() >= navJumpUntil && rawFrac > 0.88 && controller && controller.smoothProgress < 0.985) {
        const holdY = top + Math.floor(scrollable * 0.85);
        window.scrollTo({ top: holdY, behavior: "instant" });
        sy = holdY;
        rawFrac = (sy - top) / scrollable;
      }

      const videoClamped = Math.max(0, Math.min(1, rawFrac / 0.82));
      if (Date.now() >= navJumpUntil) {
        if (controller) controller.setProgress(videoClamped);
        updateHeroHUD(controller ? controller.smoothProgress : videoClamped);
      }
    }

    if (header) header.classList.toggle("is-scrolled", sy > 24);
  }
  window.addEventListener("scroll", () => {
    if (!scrollTickPending) {
      scrollTickPending = true;
      requestAnimationFrame(applyScroll);
    }
  }, { passive: true });
  applyScroll();

  // --- 3. PROCESS STICKY TIMELINE ---
  const processItems = document.querySelectorAll(".process-item");
  const processDots = document.querySelectorAll(".step-dot");
  const processActiveBadge = document.getElementById("processActiveBadge");
  const processActiveTitle = document.getElementById("processActiveTitle");

  const processTitles = [
    "CONSULTATION & ASSESSMENT",
    "PROJECT PLANNING & DESIGN",
    "ROOFTOP PREPARATION",
    "INSTALLATION & IMPLEMENTATION",
    "ELECTRICAL INTEGRATION & IV SCAN",
    "ONGOING SUPPORT & MAINTENANCE"
  ];

  function setProcessStep(idx) {
    processItems.forEach((el, i) => el.classList.toggle("is-active", i === idx));
    processDots.forEach((el, i) => el.classList.toggle("is-active", i === idx));
    if (processActiveBadge) processActiveBadge.textContent = `0${idx + 1} / 06`;
    if (processActiveTitle) processActiveTitle.textContent = processTitles[idx] || "";
  }

  processItems.forEach((item) => {
    item.addEventListener("click", () => setProcessStep(Number(item.dataset.stepIndex)));
    item.addEventListener("mouseenter", () => setProcessStep(Number(item.dataset.stepIndex)));
  });
  processDots.forEach((dot) => {
    dot.addEventListener("click", () => setProcessStep(Number(dot.dataset.step)));
  });

  if ("IntersectionObserver" in window) {
    const procObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setProcessStep(Number(entry.target.dataset.stepIndex));
        });
      },
      { rootMargin: "-38% 0px -45% 0px" }
    );
    processItems.forEach((item) => procObserver.observe(item));
  }

  // --- 4. CREATIVE LIVE 5-STATION SOLAR ENERGY FLOW CANVAS ---
  const flowCanvas = document.getElementById("powerCurveCanvas");
  const flowNodes = document.querySelectorAll(".flow-node");
  const flowDetailBar = document.getElementById("flowDetailBar");
  let activeFlowIdx = 0;
  let flowHovered = false;

  function setFlowStage(idx) {
    activeFlowIdx = idx;
    flowNodes.forEach((btn, i) => btn.classList.toggle("is-active", i === idx));
    const item = data.flowStages[idx];
    if (item && flowDetailBar) {
      flowDetailBar.innerHTML = `
        <span class="flow-detail-tag">${item.tag}</span>
        <span class="flow-detail-text">${item.text}</span>
      `;
    }
  }
  flowNodes.forEach((btn, idx) => {
    btn.addEventListener("click", () => { flowHovered = true; setFlowStage(idx); });
    btn.addEventListener("mouseenter", () => { flowHovered = true; setFlowStage(idx); });
    btn.addEventListener("mouseleave", () => { flowHovered = false; });
  });

  if (flowCanvas) {
    const fctx = flowCanvas.getContext("2d");
    let flowDpr = 1;
    function resizeFlow() {
      flowDpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.35 : 1.75);
      flowCanvas.width = Math.max(1, Math.floor(flowCanvas.clientWidth * flowDpr));
      flowCanvas.height = Math.max(1, Math.floor(flowCanvas.clientHeight * flowDpr));
    }
    resizeFlow();
    window.addEventListener("resize", resizeFlow, { passive: true });

    let ft = 0;
    let flowVisible = false;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        flowVisible = entries[0].isIntersecting;
      }, { threshold: 0.05 }).observe(flowCanvas);
    } else {
      flowVisible = true;
    }

    // Auto-cycle softly while visible & unhovered
    setInterval(() => {
      if (flowVisible && !flowHovered && !document.hidden) {
        setFlowStage((activeFlowIdx + 1) % 5);
      }
    }, 3800);

    // Select nearest station directly on canvas click/mousemove
    function pickStation(clientX) {
      const rect = flowCanvas.getBoundingClientRect();
      const rel = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const idx = Math.max(0, Math.min(4, Math.round(((rel - 0.08) / 0.84) * 4)));
      setFlowStage(idx);
    }
    flowCanvas.addEventListener("click", (e) => { flowHovered = true; pickStation(e.clientX); });
    flowCanvas.addEventListener("mousemove", (e) => { flowHovered = true; pickStation(e.clientX); }, { passive: true });
    flowCanvas.addEventListener("mouseleave", () => { flowHovered = false; });

    function drawStationIcon(idx, x, y, sc, isActive, homePulse) {
      fctx.save();
      const lift = isActive ? -5 * sc : 0;
      fctx.translate(x, y + lift);

      // Spotlight badge circle behind station
      const rHalo = (isActive ? 28 : 22) * sc;
      fctx.beginPath();
      fctx.arc(0, 0, rHalo, 0, Math.PI * 2);
      fctx.fillStyle = isActive
        ? (idx <= 1 || idx === 4 ? "rgba(243, 139, 22, 0.14)" : "rgba(0, 92, 169, 0.14)")
        : "rgba(255, 255, 255, 0.85)";
      fctx.strokeStyle = isActive ? (idx <= 1 || idx === 4 ? "#f38b16" : "#005ca9") : "#dde6f2";
      fctx.lineWidth = (isActive ? 2 : 1.2) * sc;
      fctx.fill();
      fctx.stroke();

      fctx.scale(sc, sc);
      if (idx === 0) {
        // Rotating Sunburst Rays + Golden Core
        fctx.save();
        fctx.rotate(ft * 0.45);
        fctx.strokeStyle = "#f38b16";
        fctx.lineWidth = 2.2;
        fctx.lineCap = "round";
        for (let r = 0; r < 8; r++) {
          const a = (r * Math.PI) / 4;
          fctx.beginPath();
          fctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
          fctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
          fctx.stroke();
        }
        fctx.restore();
        fctx.beginPath();
        fctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        fctx.fillStyle = "#ff9d2e";
        fctx.fill();
      } else if (idx === 1) {
        // Isometric Solar PV Module with Animated Glass Reflection Sweep
        fctx.save();
        fctx.beginPath();
        fctx.moveTo(-14, 7); fctx.lineTo(-6, -9); fctx.lineTo(15, -9); fctx.lineTo(7, 7);
        fctx.closePath();
        fctx.fillStyle = "#0a2a60";
        fctx.fill();
        fctx.strokeStyle = "#ffffff";
        fctx.lineWidth = 1.6;
        fctx.stroke();
        // Grid lines
        fctx.strokeStyle = "rgba(180, 220, 255, 0.45)";
        fctx.lineWidth = 1;
        fctx.beginPath();
        fctx.moveTo(-10, -1); fctx.lineTo(11, -1);
        fctx.moveTo(1, -9); fctx.lineTo(-4, 7);
        fctx.stroke();
        // Sweeping glint
        const gx = ((ft * 18) % 34) - 16;
        fctx.beginPath();
        fctx.moveTo(gx, -8); fctx.lineTo(gx + 5, -8); fctx.lineTo(gx - 2, 6); fctx.lineTo(gx - 7, 6);
        fctx.closePath();
        fctx.fillStyle = "rgba(255, 220, 140, 0.35)";
        fctx.fill();
        fctx.restore();
      } else if (idx === 2) {
        // Sungrow Smart Inverter Chassis + Live Pulse Indicator
        fctx.fillStyle = "#ffffff";
        fctx.strokeStyle = "#005ca9";
        fctx.lineWidth = 1.8;
        fctx.beginPath();
        fctx.roundRect ? fctx.roundRect(-11, -13, 22, 26, 4) : fctx.rect(-11, -13, 22, 26);
        fctx.fill();
        fctx.stroke();
        fctx.fillStyle = "#005ca9";
        fctx.fillRect(-10, 0, 20, 4);
        // Alternating DC/AC pulse LED
        fctx.beginPath();
        fctx.arc(0, -6, 2.8, 0, Math.PI * 2);
        fctx.fillStyle = Math.sin(ft * 4) > 0 ? "#f38b16" : "#1877c9";
        fctx.fill();
      } else if (idx === 3) {
        // iSolarCloud Telemetry Hub + Expanding Wireless Rings
        const wave1 = (ft * 0.9) % 1;
        const wave2 = (ft * 0.9 + 0.5) % 1;
        for (const wv of [wave1, wave2]) {
          fctx.beginPath();
          fctx.arc(0, -4, 7 + wv * 13, Math.PI * 1.15, Math.PI * 1.85);
          fctx.strokeStyle = `rgba(24, 119, 201, ${(1 - wv) * 0.75})`;
          fctx.lineWidth = 1.8;
          fctx.stroke();
        }
        fctx.fillStyle = "#005ca9";
        fctx.beginPath();
        fctx.arc(-5, 5, 5.5, 0, Math.PI * 2);
        fctx.arc(4, 4, 6.5, 0, Math.PI * 2);
        fctx.arc(0, 1, 6, 0, Math.PI * 2);
        fctx.fill();
        fctx.fillRect(-5, 4, 10, 6.5);
      } else {
        // Modern Powered Solar Villa with Glowing Windows
        fctx.fillStyle = "#0a1b33";
        fctx.beginPath();
        fctx.moveTo(-14, 1); fctx.lineTo(0, -11); fctx.lineTo(14, 1); fctx.lineTo(11, 1);
        fctx.lineTo(11, 12); fctx.lineTo(-11, 12); fctx.lineTo(-11, 1);
        fctx.closePath();
        fctx.fill();
        // Solar roof stripe
        fctx.strokeStyle = "#48a6ff";
        fctx.lineWidth = 2.2;
        fctx.beginPath();
        fctx.moveTo(1, -9); fctx.lineTo(12, 0);
        fctx.stroke();
        // Glowing amber windows pulsing when AC packets arrive
        const winAlpha = 0.72 + homePulse * 0.28;
        fctx.fillStyle = `rgba(255, 182, 64, ${winAlpha})`;
        fctx.fillRect(-7, 3, 5.5, 5.5);
        fctx.fillRect(1.5, 3, 5.5, 5.5);
      }
      fctx.restore();
    }

    function drawPowerCurve() {
      if (flowVisible && !document.hidden) {
        ft += 0.018;
        const w = flowCanvas.width;
        const h = flowCanvas.height;
        fctx.clearRect(0, 0, w, h);

        const sc = Math.max(0.7, Math.min(1.12, (w / flowDpr) / 960)) * flowDpr;
        const padX = w * 0.08;
        const spanW = w - padX * 2;
        const midY = h * 0.69;
        const amp = h * 0.13;

        // Clean technical coordinate gridlines
        fctx.strokeStyle = "rgba(0, 92, 169, 0.045)";
        fctx.lineWidth = 1;
        for (let gx = 0; gx < 5; gx++) {
          const xLine = padX + (gx / 4) * spanW;
          fctx.beginPath();
          fctx.moveTo(xLine, h * 0.14);
          fctx.lineTo(xLine, h * 0.94);
          fctx.stroke();
        }

        const curveY = (u) =>
          midY - Math.sin(u * Math.PI * 2.1 + 0.35 + ft * 0.35) * amp * 0.55 - Math.cos(u * Math.PI * 3.2 - ft * 0.2) * amp * 0.45;

        // Soft tinted fill under curve
        const gradFill = fctx.createLinearGradient(0, midY - amp, 0, h);
        gradFill.addColorStop(0, "rgba(0, 92, 169, 0.14)");
        gradFill.addColorStop(0.55, "rgba(243, 139, 22, 0.07)");
        gradFill.addColorStop(1, "rgba(255, 255, 255, 0)");
        fctx.beginPath();
        fctx.moveTo(padX, h);
        for (let i = 0; i <= 80; i++) {
          const u = i / 80;
          fctx.lineTo(padX + u * spanW, curveY(u));
        }
        fctx.lineTo(w - padX, h);
        fctx.closePath();
        fctx.fillStyle = gradFill;
        fctx.fill();

        // Secondary delicate harmonic carrier wave
        fctx.strokeStyle = "rgba(0, 92, 169, 0.16)";
        fctx.lineWidth = 1.6 * flowDpr;
        fctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const u = i / 90;
          const x = padX + u * spanW;
          const y = curveY(u) + Math.sin(u * Math.PI * 8 - ft * 2.4) * (amp * 0.26);
          if (i === 0) fctx.moveTo(x, y);
          else fctx.lineTo(x, y);
        }
        fctx.stroke();

        // Wide low-alpha glow underlay + sharp DC->AC primary stroke (zero shadowBlur lag!)
        const lineGrad = fctx.createLinearGradient(padX, 0, w - padX, 0);
        lineGrad.addColorStop(0, "#f38b16");
        lineGrad.addColorStop(0.45, "#f38b16");
        lineGrad.addColorStop(0.55, "#005ca9");
        lineGrad.addColorStop(0.85, "#1877c9");
        lineGrad.addColorStop(1, "#f38b16");

        fctx.lineCap = "round";
        fctx.strokeStyle = "rgba(24, 119, 201, 0.14)";
        fctx.lineWidth = 10 * flowDpr;
        fctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const u = i / 90;
          const x = padX + u * spanW;
          const y = curveY(u);
          if (i === 0) fctx.moveTo(x, y);
          else fctx.lineTo(x, y);
        }
        fctx.stroke();

        fctx.strokeStyle = lineGrad;
        fctx.lineWidth = 3.2 * flowDpr;
        fctx.stroke();

        // Trailing comet energy packets: Amber DC (u < 0.5) -> Royal Blue AC (u >= 0.5)!
        let homePulse = 0;
        const packetCount = 5;
        for (let k = 0; k < packetCount; k++) {
          const headU = (ft * 0.13 + k / packetCount) % 1;
          if (headU > 0.92) homePulse = Math.max(homePulse, Math.sin(((headU - 0.92) / 0.08) * Math.PI));
          for (let tr = 4; tr >= 0; tr--) {
            const pu = Math.max(0, headU - tr * 0.012);
            const px = padX + pu * spanW;
            const py = curveY(pu);
            const isAC = pu >= 0.5;
            const alpha = tr === 0 ? 1 : (5 - tr) * 0.16;
            const radius = (tr === 0 ? 5.2 : 4.2 - tr * 0.65) * flowDpr;
            fctx.beginPath();
            fctx.arc(px, py, radius, 0, Math.PI * 2);
            fctx.fillStyle = isAC ? `rgba(24, 119, 201, ${alpha})` : `rgba(243, 139, 22, ${alpha})`;
            fctx.fill();
          }
        }

        // 5 Floating Animated Icon Stations + Drop Anchors
        const iconBaseY = h * 0.32;
        for (let s = 0; s < 5; s++) {
          const su = s / 4;
          const sx = padX + su * spanW;
          const sy = curveY(su);
          const isActive = s === activeFlowIdx;

          // Dashed beam linking station icon down to curve anchor
          fctx.save();
          fctx.setLineDash([3 * flowDpr, 4 * flowDpr]);
          fctx.strokeStyle = isActive ? "#005ca9" : "rgba(123, 139, 165, 0.35)";
          fctx.lineWidth = 1.3 * flowDpr;
          fctx.beginPath();
          fctx.moveTo(sx, iconBaseY + 22 * sc);
          fctx.lineTo(sx, sy);
          fctx.stroke();
          fctx.restore();

          // Curve node ring
          fctx.beginPath();
          fctx.arc(sx, sy, (isActive ? 7.5 : 5.5) * flowDpr, 0, Math.PI * 2);
          fctx.fillStyle = isActive ? "#f38b16" : "#ffffff";
          fctx.strokeStyle = "#005ca9";
          fctx.lineWidth = 2.4 * flowDpr;
          fctx.fill();
          fctx.stroke();

          drawStationIcon(s, sx, iconBaseY, sc, isActive, homePulse);
        }
      }

      requestAnimationFrame(drawPowerCurve);
    }
    drawPowerCurve();
  }

  // --- 5. COUNT-UP STATS & KINETIC BANNER ---
  const countEls = document.querySelectorAll(".count-up");
  let statsAnimated = false;
  function animateStats() {
    if (statsAnimated) return;
    statsAnimated = true;
    countEls.forEach((el) => {
      const target = Number(el.dataset.target || 0);
      const fmt = el.dataset.format;
      const start = performance.now();
      const dur = 1500;
      function step(now) {
        const t = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = Math.round(target * eased);
        el.textContent = fmt === "k" ? (val / 1000).toFixed(1) + "k" : val.toLocaleString("en-IN");
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  const statsGrid = document.getElementById("statsGrid");
  if (statsGrid && "IntersectionObserver" in window) {
    const statsObs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          animateStats();
          statsObs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    statsObs.observe(statsGrid);
  } else {
    animateStats();
  }

  const kineticWords = document.querySelectorAll(".kinetic-word");
  const kineticDesc = document.getElementById("kineticDesc");
  let kineticIdx = 0;
  function setKinetic(idx) {
    kineticIdx = idx;
    kineticWords.forEach((w, i) => w.classList.toggle("is-active", i === idx));
    if (kineticDesc) kineticDesc.textContent = data.kineticMessages[idx] || "";
  }
  kineticWords.forEach((w) => {
    w.addEventListener("click", () => setKinetic(Number(w.dataset.kinetic)));
    w.addEventListener("mouseenter", () => setKinetic(Number(w.dataset.kinetic)));
  });
  setInterval(() => {
    if (!document.hidden) setKinetic((kineticIdx + 1) % data.kineticMessages.length);
  }, 4500);

  // --- 6. 3D TILT HOVER CARDS (Desktop fine pointer only -> zero touch lag) ---
  const canHoverTilt = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  function attachTilt(el) {
    if (!canHoverTilt) return;
    el.addEventListener("mousemove", (e) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - y) * 9;
      const ry = (x - 0.5) * 11;
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
      el.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-3px)`;
    });
    el.addEventListener("mouseleave", () => {
      el.style.transform = "";
    });
  }
  document.querySelectorAll("[data-tilt]").forEach(attachTilt);

  // --- 7. PRODUCT CATALOG & 3D SPEC MODAL ---
  const productsGrid = document.getElementById("productsGrid");
  const filterBtns = document.querySelectorAll(".filter-btn");
  const specModal = document.getElementById("specModal");
  const specModalContent = document.getElementById("specModalContent");
  const specModalClose = document.getElementById("specModalClose");
  const specModalBackdrop = document.getElementById("specModalBackdrop");
  const quoteProductSelect = document.getElementById("quoteProductSelect");

  function openSpecModal(prod) {
    if (!specModal || !specModalContent) return;
    specModalContent.innerHTML = `
      <div class="modal-grid">
        <div class="modal-img-box">
          <img src="${prod.image}" alt="${prod.name}" decoding="async" />
        </div>
        <div>
          <span class="eyebrow">${prod.categoryLabel}</span>
          <h3 id="specModalTitle" class="section-title modal-prod-title">${prod.name}</h3>
          <p style="color:var(--blue);font-weight:600;margin:6px 0 12px;">${prod.subtitle}</p>
          <p style="color:var(--ink-muted);font-size:14.5px;">${prod.summary}</p>
          <ul class="modal-specs-list">
            ${prod.specs.map((s) => `<li>${s}</li>`).join("")}
          </ul>
          <div style="display:flex;flex-wrap:wrap;gap:12px;">
            <a href="#contact" class="btn-gold" id="modalQuoteBtn">Request Quote for ${prod.name}</a>
            <a href="tel:+917305958738" class="btn-outline">Call +91 73059 58738</a>
          </div>
        </div>
      </div>
    `;
    const modalQuoteBtn = document.getElementById("modalQuoteBtn");
    if (modalQuoteBtn) {
      modalQuoteBtn.addEventListener("click", () => {
        closeSpecModal();
        if (quoteProductSelect) {
          const opt = document.createElement("option");
          opt.value = `${prod.name} (${prod.categoryLabel})`;
          opt.textContent = `${prod.name} — ${prod.categoryLabel}`;
          opt.selected = true;
          quoteProductSelect.appendChild(opt);
        }
      });
    }
    specModal.classList.add("is-open");
    specModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closeSpecModal() {
    if (!specModal) return;
    specModal.classList.remove("is-open");
    specModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  }
  if (specModalClose) specModalClose.addEventListener("click", closeSpecModal);
  if (specModalBackdrop) specModalBackdrop.addEventListener("click", closeSpecModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSpecModal();
  });

  function renderProducts(category = "all") {
    if (!productsGrid) return;
    const list = category === "all" ? data.products : data.products.filter((p) => p.category === category);
    productsGrid.innerHTML = "";
    list.forEach((prod) => {
      const card = document.createElement("article");
      card.className = "product-card";
      card.innerHTML = `
        <div class="product-card__media">
          <span class="product-card__cat">${prod.categoryLabel}</span>
          <img src="${prod.image}" alt="${prod.name}" loading="lazy" decoding="async" />
        </div>
        <div class="product-card__body">
          <h3 class="product-card__title">${prod.name}</h3>
          <div class="product-card__sub">${prod.subtitle}</div>
          <p class="product-card__summary">${prod.summary}</p>
          <div class="product-card__tags">
            ${prod.tags.map((t) => `<span class="spec-pill">${t}</span>`).join("")}
          </div>
          <button type="button" class="product-card__btn">View 3D Specs &amp; Quote</button>
        </div>
      `;
      card.querySelector(".product-card__btn").addEventListener("click", () => openSpecModal(prod));
      attachTilt(card);
      productsGrid.appendChild(card);
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      renderProducts(btn.dataset.filter || "all");
    });
  });

  document.querySelectorAll("[data-quick-filter]").forEach((link) => {
    link.addEventListener("click", () => {
      const cat = link.dataset.quickFilter;
      filterBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.filter === cat));
      renderProducts(cat);
    });
  });
  renderProducts("all");

  // --- 8. ENGINEERING & ABOUT COMPANY TABS (01/04 - 04/04) ---
  const engCounter = document.getElementById("engCounter");
  const engStage = document.getElementById("engStage");
  const engTabs = document.querySelectorAll(".eng-tab");

  function renderEngineering(idx) {
    const item = data.engineeringTabs[idx];
    if (!item || !engStage) return;
    if (engCounter) engCounter.textContent = item.counter;
    engTabs.forEach((t, i) => t.classList.toggle("is-active", i === idx));
    engStage.innerHTML = `
      <div class="eng-copy">
        <h3>${item.title}</h3>
        <p>${item.body}</p>
        <div class="eng-pills">
          ${item.pills.map((p) => `<span class="eng-pill"><strong>${p.num}</strong> ${p.label}</span>`).join("")}
        </div>
      </div>
      <div class="eng-visual">
        <img class="eng-visual__img" src="${item.visualImg}" alt="${item.visualTitle}" loading="lazy" decoding="async" />
        <div class="eng-visual__meta">
          <h4>${item.visualTitle}</h4>
          <p>${item.visualSub}</p>
        </div>
      </div>
    `;
  }
  engTabs.forEach((btn) => {
    btn.addEventListener("click", () => renderEngineering(Number(btn.dataset.eng)));
  });
  renderEngineering(0);

  // --- 9. TESTIMONIALS CAROUSEL ---
  const testimonialCard = document.getElementById("testimonialCard");
  const reviewDots = document.getElementById("reviewDots");
  const prevReviewBtn = document.getElementById("prevReviewBtn");
  const nextReviewBtn = document.getElementById("nextReviewBtn");
  let reviewIdx = 0;

  function renderReview(idx) {
    reviewIdx = (idx + data.testimonials.length) % data.testimonials.length;
    const rev = data.testimonials[reviewIdx];
    if (testimonialCard) {
      testimonialCard.innerHTML = `
        <div class="review-stars">${rev.stars} &nbsp; ${rev.rating}</div>
        <h3 class="review-title">${rev.title}</h3>
        <p class="review-quote">${rev.quote}</p>
        <div class="review-author">— ${rev.author}</div>
      `;
    }
    if (reviewDots) {
      reviewDots.innerHTML = data.testimonials
        .map((_, i) => `<button class="carousel-dot ${i === reviewIdx ? "is-active" : ""}" data-rev="${i}" aria-label="Review ${i + 1}"></button>`)
        .join("");
      reviewDots.querySelectorAll(".carousel-dot").forEach((d) => {
        d.addEventListener("click", () => renderReview(Number(d.dataset.rev)));
      });
    }
  }
  if (prevReviewBtn) prevReviewBtn.addEventListener("click", () => renderReview(reviewIdx - 1));
  if (nextReviewBtn) nextReviewBtn.addEventListener("click", () => renderReview(reviewIdx + 1));
  renderReview(0);

  // --- 10. QUOTE FORM HANDLER ---
  const quoteForm = document.getElementById("quoteForm");
  const formStatus = document.getElementById("formStatus");
  if (quoteForm && formStatus) {
    quoteForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(quoteForm);
      const name = fd.get("name");
      const product = fd.get("product");
      formStatus.textContent = `Thank you, ${name}! Your consultation request for "${product}" is ready. Call +91 73059 58738 or email info@sunbridgerenergy.com for priority scheduling.`;
      quoteForm.reset();
    });
  }

  // --- 11. 3D SCROLL REVEAL OBSERVER ---
  const revealTargets = document.querySelectorAll(
    ".section-head-split, .section-head-center, .about-pillar-card, .about-mission-bar, .stat-cell, .reason-cell, .kinetic-banner, .flow-stage, .eng-stage, .legacy-showcase, .testimonial-carousel, .clients-strip, .closing-hero, .contact-glass-card, .quote-form-card"
  );
  if (revealTargets.length && "IntersectionObserver" in window) {
    document.body.classList.add("js-anim");
    revealTargets.forEach((el) => el.classList.add("reveal-3d"));
    const revObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            revObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: "0px 0px -30px 0px" }
    );
    revealTargets.forEach((el) => revObs.observe(el));
  }
})();
