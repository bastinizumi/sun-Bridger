/* ==========================================================================
   SUN BRIDGER ENERGY — ULTRA-LIGHT NATIVE WEBGL CINEMA STAGE (0 KB Dependencies)
   - Imperceptible quintic optical cross-dissolves across all 5 HD solar scenes
   - DPR-capped & offscreen-paused for 60fps zero-lag mobile/desktop performance
   ========================================================================== */

(function () {
  const canvas = document.getElementById("hero3dCanvas");
  const flareEl = document.getElementById("heroSunFlare");
  const heroSection = document.getElementById("hero");
  if (!canvas) return;

  const isTouch = window.matchMedia && !window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const controller = {
    targetProgress: 0,
    smoothProgress: 0,
    mouseX: 0,
    mouseY: 0,
    smoothMouseX: 0,
    smoothMouseY: 0,
    onProgressChange: null,
    setProgress(p) {
      this.targetProgress = Math.max(0, Math.min(1, p));
    }
  };
  window.Hero3DController = controller;

  if (!isTouch) {
    window.addEventListener("mousemove", (e) => {
      controller.mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      controller.mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      if (flareEl) {
        flareEl.style.transform = `translate3d(${controller.mouseX * -14}px, ${controller.mouseY * -8}px, 0)`;
      }
    }, { passive: true });
  }

  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" })
          || canvas.getContext("experimental-webgl");

  const scenePaths = [
    "assets/hero-v1.jpg", // 0: Dispatch Hub
    "assets/hero-v2.jpg", // 1: Solar Home + Delivery Van
    "assets/hero-v3.jpg", // 2: Rooftop Crew
    "assets/hero-v4.jpg", // 3: Sungrow Inverter + White EV
    "assets/hero-v5.jpg"  // 4: Golden Sunset Solar Estate
  ];

  // Lightweight timeline state: 4 long, imperceptible overlapping quintic dissolves
  function getStageState(rawP) {
    const p = Math.max(0, Math.min(1, rawP));
    const segLen = 0.25;
    const idx = Math.min(3, Math.floor(p / segLen));
    const u = Math.max(0, Math.min(1, (p - idx * segLen) / segLen));
    const rawT = Math.max(0, Math.min(1, (u - 0.08) / 0.92));
    // Quintic S-curve (zero velocity & zero acceleration at endpoints -> invisible cut!)
    const blend = rawT * rawT * rawT * (rawT * (rawT * 6 - 15) + 10);
    return { idxA: idx, idxB: idx + 1, u, blend };
  }

  const shotMotion = [
    { z0: 1.00, z1: 1.12, px0: -0.022, py0: -0.008, px1: 0.028, py1: 0.010 },
    { z0: 1.11, z1: 1.00, px0: 0.032, py0: 0.006, px1: -0.024, py1: -0.006 },
    { z0: 1.00, z1: 1.11, px0: -0.026, py0: 0.012, px1: 0.024, py1: -0.010 },
    { z0: 1.01, z1: 1.11, px0: -0.030, py0: 0.004, px1: 0.024, py1: -0.004 },
    { z0: 1.12, z1: 1.00, px0: 0.018, py0: -0.010, px1: 0.000, py1: 0.004 }
  ];

  let isHeroVisible = true;
  if ("IntersectionObserver" in window && heroSection) {
    new IntersectionObserver((entries) => {
      isHeroVisible = entries[0].isIntersecting;
    }, { threshold: 0.01 }).observe(heroSection);
  }

  // Graceful Canvas2D fallback if WebGL is unavailable
  if (!gl) {
    const ctx = canvas.getContext("2d");
    const imgs = scenePaths.map((s) => { const im = new Image(); im.src = s; return im; });
    function fallbackTick() {
      if (isHeroVisible && ctx) {
        controller.smoothProgress += (controller.targetProgress - controller.smoothProgress) * 0.055;
        const w = canvas.width = Math.max(1, Math.floor(canvas.clientWidth));
        const h = canvas.height = Math.max(1, Math.floor(canvas.clientHeight));
        const st = getStageState(controller.smoothProgress);
        const imA = imgs[st.idxA];
        const imB = imgs[st.idxB];
        ctx.clearRect(0, 0, w, h);
        if (imA && imA.complete && imA.naturalWidth) { ctx.globalAlpha = 1; ctx.drawImage(imA, 0, 0, w, h); }
        if (imB && imB.complete && imB.naturalWidth) { ctx.globalAlpha = st.blend; ctx.drawImage(imB, 0, 0, w, h); }
        ctx.globalAlpha = 1;
        if (typeof controller.onProgressChange === "function") controller.onProgressChange(controller.smoothProgress);
      }
      requestAnimationFrame(fallbackTick);
    }
    requestAnimationFrame(fallbackTick);
    return;
  }

  // --- NATIVE WEBGL1 SHADERS ---
  function compileShader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function createProgram(vsSrc, fsSrc) {
    const vs = compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }

  const stageVS = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const stageFS = `
    precision mediump float;
    varying vec2 vUv;
    uniform sampler2D uTexA;
    uniform sampler2D uTexB;
    uniform float uIndexA;
    uniform float uIndexB;
    uniform float uBlend;
    uniform float uTime;
    uniform float uZoomA;
    uniform float uZoomB;
    uniform vec2 uPanA;
    uniform vec2 uPanB;
    uniform vec2 uParallax;
    uniform float uAspect;
    uniform float uTexAspect;

    vec2 makeCoverUv(vec2 screenUv, float zoom, vec2 pan) {
      vec2 c = screenUv - 0.5;
      if (uAspect > uTexAspect) {
        c.y *= (uTexAspect / uAspect);
      } else {
        c.x *= (uAspect / uTexAspect);
      }
      c = c / (zoom * 1.06);
      c += pan;
      return clamp(c + 0.5, 0.002, 0.998);
    }

    float getDepthMask(vec2 uv, float idx) {
      float floorSlope = smoothstep(0.62, 0.04, uv.y);
      if (idx < 0.5) {
        float door = 1.0 - smoothstep(0.08, 0.42, length(uv - vec2(0.75, 0.52)));
        return clamp(floorSlope * 0.85 + smoothstep(0.55, 0.95, uv.x) * 0.35 - door * 0.65, 0.0, 1.0);
      } else if (idx < 1.5) {
        float vanArea = 1.0 - smoothstep(0.08, 0.32, length((uv - vec2(0.82, 0.28)) * vec2(1.0, 1.4)));
        return clamp(floorSlope * 0.82 + vanArea * 0.45, 0.0, 1.0);
      } else if (idx < 2.5) {
        return clamp(smoothstep(0.75, 0.1, uv.y) * 0.9, 0.0, 1.0);
      } else if (idx < 3.5) {
        float evArea = 1.0 - smoothstep(0.10, 0.36, length((uv - vec2(0.62, 0.32)) * vec2(0.85, 1.35)));
        return clamp(floorSlope * 0.75 + evArea * 0.48, 0.0, 1.0);
      }
      float carArea = 1.0 - smoothstep(0.08, 0.28, length((uv - vec2(0.85, 0.25)) * vec2(1.0, 1.4)));
      return clamp(floorSlope * 0.8 + carArea * 0.35, 0.0, 1.0);
    }

    vec2 getSunUv(float idx) {
      if (idx < 0.5) return vec2(0.76, 0.72);
      if (idx < 1.5) return vec2(0.17, 0.54);
      if (idx < 2.5) return vec2(0.18, 0.74);
      if (idx < 3.5) return vec2(0.74, 0.74);
      return vec2(0.25, 0.60);
    }

    float sdSegment(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
      return length(pa - ba * h);
    }

    vec3 renderShot(sampler2D tex, float idx, float zoom, vec2 pan, vec2 screenUv) {
      vec2 baseUv = makeCoverUv(screenUv, zoom, pan);
      float depth = getDepthMask(baseUv, idx);
      vec2 sampleUv = clamp(baseUv + uParallax * mix(-0.010, 0.032, depth), 0.002, 0.998);
      vec3 col = texture2D(tex, sampleUv).rgb;

      vec2 sunPos = getSunUv(idx);
      vec2 toSun = sampleUv - sunPos;
      float ang = atan(toSun.y, toSun.x + 0.0001);
      float rays = 0.5 + 0.5 * sin(ang * 14.0 + uTime * 0.45) * cos(ang * 7.0 - uTime * 0.28);
      col += vec3(1.0, 0.66, 0.26) * exp(-length(toSun) * 2.6) * (0.08 + 0.12 * rays);

      if ((idx > 0.5 && idx < 2.5) || idx > 3.5) {
        float diag = sampleUv.x * 0.7 + sampleUv.y * 0.95;
        float sweepCenter = fract(uTime * 0.18) * 2.2 - 0.3;
        float roofMask = smoothstep(0.40, 0.62, sampleUv.y) * smoothstep(0.86, 0.66, sampleUv.y)
                       * smoothstep(0.28, 0.45, sampleUv.x) * smoothstep(0.88, 0.70, sampleUv.x);
        float dSweep = (diag - sweepCenter) * 10.0;
        col += vec3(0.45, 0.78, 1.0) * exp(-(dSweep * dSweep)) * roofMask * 0.12;
      }

      if (idx > 2.5 && idx < 3.5) {
        vec2 p0 = vec2(0.16, 0.49);
        vec2 p1 = vec2(0.245, 0.48);
        vec2 p2 = vec2(0.25, 0.24);
        vec2 p3 = vec2(0.36, 0.21);
        vec2 p4 = vec2(0.43, 0.42);
        float invGlow = exp(-length((sampleUv - p0) * vec2(1.0, 1.4)) * 28.0);
        col += vec3(0.12, 0.62, 1.0) * invGlow * (0.35 + 0.3 * sin(uTime * 3.0));

        float dMin = min(
          min(sdSegment(sampleUv, p0, p1), sdSegment(sampleUv, p1, p2)),
          min(sdSegment(sampleUv, p2, p3), sdSegment(sampleUv, p3, p4))
        );
        col += vec3(0.18, 0.68, 1.0) * exp(-dMin * 165.0) * 0.32;

        float phase = fract(uTime * 0.58);
        vec2 orbPos = phase < 0.25 ? mix(p0, p1, phase / 0.25)
                    : phase < 0.50 ? mix(p1, p2, (phase - 0.25) / 0.25)
                    : phase < 0.75 ? mix(p2, p3, (phase - 0.50) / 0.25)
                    : mix(p3, p4, (phase - 0.75) / 0.25);
        float orbGlow = exp(-length((sampleUv - orbPos) * vec2(uTexAspect, 1.0)) * 55.0);
        float portGlow = exp(-length((sampleUv - p4) * vec2(uTexAspect, 1.0)) * 45.0) * (0.45 + 0.45 * sin(uTime * 4.5));
        col += vec3(1.0, 0.62, 0.16) * (orbGlow * 0.85 + portGlow * 0.5);
      }

      return col;
    }

    void main() {
      float b = uBlend;
      vec2 uvA = vUv + vec2(-0.012 * b, 0.004 * b);
      vec2 uvB = vUv + vec2(0.012 * (1.0 - b), -0.004 * (1.0 - b));

      vec3 colA = renderShot(uTexA, uIndexA, uZoomA, uPanA, uvA);
      vec3 colB = renderShot(uTexB, uIndexB, uZoomB, uPanB, uvB);

      vec3 finalCol = mix(colA, colB, b);
      // Soft golden sunlit veil bridging the transition invisibly
      finalCol += vec3(1.0, 0.76, 0.42) * sin(b * 3.14159265) * 0.065;

      gl_FragColor = vec4(finalCol, 1.0);
    }
  `;

  const ptVS = `
    attribute vec3 aPt;
    uniform float uTime;
    uniform float uScrollShift;
    varying float vAlpha;
    void main() {
      float x = mod(aPt.x + uTime * aPt.z * 0.04 + uScrollShift + 1.0, 2.0) - 1.0;
      float y = aPt.y + sin(uTime * 0.9 + aPt.x * 6.0) * 0.025;
      gl_Position = vec4(x, y, 0.0, 1.0);
      gl_PointSize = 7.0 + aPt.z * 7.0;
      vAlpha = 0.28 + aPt.z * 0.35;
    }
  `;

  const ptFS = `
    precision mediump float;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float glow = smoothstep(1.0, 0.0, d);
      glow = glow * glow;
      gl_FragColor = vec4(1.0, 0.84, 0.48, glow * vAlpha);
    }
  `;

  const prog = createProgram(stageVS, stageFS);
  const ptProg = createProgram(ptVS, ptFS);
  if (!prog) return;

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const ptCount = 42;
  const ptData = new Float32Array(ptCount * 3);
  for (let i = 0; i < ptCount; i++) {
    ptData[i * 3] = (Math.random() - 0.5) * 2.0;
    ptData[i * 3 + 1] = (Math.random() - 0.5) * 1.8;
    ptData[i * 3 + 2] = 0.3 + Math.random() * 0.7;
  }
  const ptBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf);
  gl.bufferData(gl.ARRAY_BUFFER, ptData, gl.STATIC_DRAW);

  const uLoc = {
    aPos: gl.getAttribLocation(prog, "aPos"),
    uTexA: gl.getUniformLocation(prog, "uTexA"),
    uTexB: gl.getUniformLocation(prog, "uTexB"),
    uIndexA: gl.getUniformLocation(prog, "uIndexA"),
    uIndexB: gl.getUniformLocation(prog, "uIndexB"),
    uBlend: gl.getUniformLocation(prog, "uBlend"),
    uTime: gl.getUniformLocation(prog, "uTime"),
    uZoomA: gl.getUniformLocation(prog, "uZoomA"),
    uZoomB: gl.getUniformLocation(prog, "uZoomB"),
    uPanA: gl.getUniformLocation(prog, "uPanA"),
    uPanB: gl.getUniformLocation(prog, "uPanB"),
    uParallax: gl.getUniformLocation(prog, "uParallax"),
    uAspect: gl.getUniformLocation(prog, "uAspect"),
    uTexAspect: gl.getUniformLocation(prog, "uTexAspect")
  };

  const ptLoc = ptProg ? {
    aPt: gl.getAttribLocation(ptProg, "aPt"),
    uTime: gl.getUniformLocation(ptProg, "uTime"),
    uScrollShift: gl.getUniformLocation(ptProg, "uScrollShift")
  } : null;

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const textures = scenePaths.map((src) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([14, 30, 56, 255]));

    const img = new Image();
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    };
    img.src = src;
    return tex;
  });

  let viewAspect = 16 / 9;
  function handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.15 : 1.5);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    viewAspect = Math.max(0.4, canvas.clientWidth / Math.max(1, canvas.clientHeight));
  }
  handleResize();
  window.addEventListener("resize", handleResize, { passive: true });

  const startMs = performance.now();

  function renderFrame(now) {
    if (isHeroVisible && !document.hidden) {
      const elapsed = (now - startMs) * 0.001;

      // Silky buttery scroll inertia (0.055) prevents abrupt jumps on coarse mouse wheels!
      const prevSmooth = controller.smoothProgress;
      controller.smoothProgress += (controller.targetProgress - controller.smoothProgress) * 0.055;
      const scrollVel = (controller.smoothProgress - prevSmooth) * 35.0;

      controller.smoothMouseX += (controller.mouseX - controller.smoothMouseX) * 0.06;
      controller.smoothMouseY += (controller.mouseY - controller.smoothMouseY) * 0.06;

      const p = controller.smoothProgress;
      const st = getStageState(p);
      const mA = shotMotion[st.idxA];
      const mB = shotMotion[st.idxB];
      const drift = Math.sin(elapsed * 0.35) * 0.005;

      const zA = mA.z0 + (mA.z1 - mA.z0) * st.u + drift;
      const zB = mB.z0 + (mB.z1 - mB.z0) * st.u + drift;
      const pxA = mA.px0 + (mA.px1 - mA.px0) * st.u;
      const pyA = mA.py0 + (mA.py1 - mA.py0) * st.u;
      const pxB = mB.px0 + (mB.px1 - mB.px0) * st.u;
      const pyB = mB.py0 + (mB.py1 - mB.py0) * st.u;

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(uLoc.aPos);
      gl.vertexAttribPointer(uLoc.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[st.idxA]);
      gl.uniform1i(uLoc.uTexA, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures[st.idxB]);
      gl.uniform1i(uLoc.uTexB, 1);

      gl.uniform1f(uLoc.uIndexA, st.idxA);
      gl.uniform1f(uLoc.uIndexB, st.idxB);
      gl.uniform1f(uLoc.uBlend, st.blend);
      gl.uniform1f(uLoc.uTime, elapsed);
      gl.uniform1f(uLoc.uZoomA, zA);
      gl.uniform1f(uLoc.uZoomB, zB);
      gl.uniform2f(uLoc.uPanA, pxA, pyA);
      gl.uniform2f(uLoc.uPanB, pxB, pyB);
      gl.uniform2f(
        uLoc.uParallax,
        controller.smoothMouseX * 0.85 + Math.sin(p * Math.PI * 3.0) * 0.25 + scrollVel * 0.18,
        controller.smoothMouseY * -0.65 + Math.cos(p * Math.PI * 2.0) * 0.15
      );
      gl.uniform1f(uLoc.uAspect, viewAspect);
      gl.uniform1f(uLoc.uTexAspect, 16 / 9);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (ptProg && ptLoc) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.useProgram(ptProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf);
        gl.enableVertexAttribArray(ptLoc.aPt);
        gl.vertexAttribPointer(ptLoc.aPt, 3, gl.FLOAT, false, 0, 0);
        gl.uniform1f(ptLoc.uTime, elapsed);
        gl.uniform1f(ptLoc.uScrollShift, p * 0.85);
        gl.drawArrays(gl.POINTS, 0, ptCount);
        gl.disable(gl.BLEND);
      }

      if (typeof controller.onProgressChange === "function") {
        controller.onProgressChange(p);
      }
    }
    requestAnimationFrame(renderFrame);
  }
  requestAnimationFrame(renderFrame);
})();
