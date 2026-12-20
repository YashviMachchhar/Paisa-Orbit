import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export type ThemeMode = "dark" | "light";

interface CompoundHorizonBackgroundProps {
  savingsRatePct: number;
  growthFactor: number; // 0..1 from Time Machine scrubber
  theme: ThemeMode;
}

// Dark Mode: Espresso & Velvet Noir
const _darkBackdrop = new THREE.Color("#18110E");
const _darkNavy = new THREE.Color("#142F40");
const _darkChampagne = new THREE.Color("#E7DECD");
const _darkMulberry = new THREE.Color("#A6445D");
const _darkTeal = new THREE.Color("#62929E");

// Light Mode: Champagne Silk & Velvet
const _lightBackdrop = new THREE.Color("#E7DECD");
const _lightSilk = new THREE.Color("#F3ECE0");
const _lightOlive = new THREE.Color("#393A10");
const _lightMulberry = new THREE.Color("#A6445D");
const _lightTeal = new THREE.Color("#62929E");

// Interpolated runtime scratch colors (zero GC in animation loop)
const _curBackdrop = new THREE.Color();
const _curHorizonLow = new THREE.Color();
const _curHorizonHigh = new THREE.Color();
const _curWireColor = new THREE.Color();
const _curMoteA = new THREE.Color();
const _curMoteB = new THREE.Color();

export function CompoundHorizonBackground({
  savingsRatePct,
  growthFactor,
  theme,
}: CompoundHorizonBackgroundProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const reactiveRef = useRef({
    savingsRatePct,
    growthFactor,
    theme,
    dirtyForReducedMotion: false,
  });

  if (
    reactiveRef.current.savingsRatePct !== savingsRatePct ||
    reactiveRef.current.growthFactor !== growthFactor ||
    reactiveRef.current.theme !== theme
  ) {
    reactiveRef.current.savingsRatePct = savingsRatePct;
    reactiveRef.current.growthFactor = growthFactor;
    reactiveRef.current.theme = theme;
    reactiveRef.current.dirtyForReducedMotion = true;
  }

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;

    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement("canvas");
      const gl =
        probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
      if (!gl) {
        setWebglFailed(true);
        return;
      }
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || "");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
        gpu,
      );
    } catch {
      setWebglFailed(true);
      return;
    }

    if (isSoftwareGl) {
      document.documentElement.classList.add("no-backdrop-blur");
    } else {
      document.documentElement.classList.remove("no-backdrop-blur");
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const initialIsLight = reactiveRef.current.theme === "light";
    const initialBg = initialIsLight ? _lightBackdrop : _darkBackdrop;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setClearColor(initialBg, 1);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.pointerEvents = "none";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = initialBg.clone();
    const fog = new THREE.FogExp2(initialBg.getHex(), 0.038);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.1,
      120,
    );
    const baseCamX = -0.5;
    const baseCamY = 3.15;
    const baseCamZ = 15.6;
    camera.position.set(baseCamX, baseCamY, baseCamZ);
    camera.lookAt(0, 0.15, 0);

    // Root container for gentle parallax tilt
    const horizonRoot = new THREE.Group();
    scene.add(horizonRoot);

    // --- 1. Undulating Topographic Compound-Growth Terrain Mesh ---
    const isMobileViewport = window.innerWidth < 768;
    const segX = isMobileViewport ? 46 : 84;
    const segZ = isMobileViewport ? 30 : 52;

    const terrainGeo = new THREE.PlaneGeometry(42, 24, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);

    const terrainMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSlopeGain: { value: 1.85 },
        uColorLow: { value: _darkNavy.clone() },
        uColorHigh: { value: _darkTeal.clone() },
        uFogColor: { value: initialBg.clone() },
        uFogDensity: { value: 0.038 },
        uOpacity: { value: 0.44 },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uSlopeGain;

        varying float vElevation;
        varying float vFogDepth;
        varying float vXNorm;
        varying float vZNorm;

        void main() {
          vec3 pos = position;
          float xNorm = clamp((pos.x + 21.0) / 42.0, 0.0, 1.0);
          float zNorm = clamp((pos.z + 12.0) / 24.0, 0.0, 1.0);

          float compoundCurve = pow(xNorm, 2.15) * uSlopeGain;
          float waveA = sin(pos.x * 0.32 + uTime * 0.62) * cos(pos.z * 0.36 - uTime * 0.42) * 0.68;
          float waveB = sin(pos.x * 0.68 - uTime * 0.38 + pos.z * 0.48) * 0.25;

          pos.y += compoundCurve + waveA + waveB;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          vElevation = clamp((pos.y + 1.0) / (uSlopeGain + 1.6), 0.0, 1.0);
          vFogDepth = -mvPosition.z;
          vXNorm = xNorm;
          vZNorm = zNorm;

          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColorLow;
        uniform vec3 uColorHigh;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uOpacity;

        varying float vElevation;
        varying float vFogDepth;
        varying float vXNorm;
        varying float vZNorm;

        void main() {
          vec3 col = mix(uColorLow, uColorHigh, smoothstep(0.08, 0.92, vElevation * 0.72 + vXNorm * 0.28));
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.94));
          float edgeFade =
            smoothstep(0.0, 0.14, vXNorm) *
            smoothstep(1.0, 0.86, vXNorm) *
            smoothstep(0.0, 0.12, vZNorm) *
            smoothstep(1.0, 0.88, vZNorm);
          gl_FragColor = vec4(col, uOpacity * edgeFade);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.position.set(0, -3.2, -2.2);
    terrainMesh.rotation.x = 0.08;
    horizonRoot.add(terrainMesh);

    const terrainWireMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSlopeGain: { value: 1.85 },
        uWireColor: { value: _darkChampagne.clone() },
        uFogColor: { value: initialBg.clone() },
        uFogDensity: { value: 0.038 },
        uOpacity: { value: 0.24 },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uSlopeGain;

        varying float vFogDepth;
        varying float vXNorm;
        varying float vZNorm;

        void main() {
          vec3 pos = position;
          float xNorm = clamp((pos.x + 21.0) / 42.0, 0.0, 1.0);
          float zNorm = clamp((pos.z + 12.0) / 24.0, 0.0, 1.0);

          float compoundCurve = pow(xNorm, 2.15) * uSlopeGain;
          float waveA = sin(pos.x * 0.32 + uTime * 0.62) * cos(pos.z * 0.36 - uTime * 0.42) * 0.68;
          float waveB = sin(pos.x * 0.68 - uTime * 0.38 + pos.z * 0.48) * 0.25;

          pos.y += compoundCurve + waveA + waveB + 0.03;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          vFogDepth = -mvPosition.z;
          vXNorm = xNorm;
          vZNorm = zNorm;

          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uWireColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uOpacity;

        varying float vFogDepth;
        varying float vXNorm;
        varying float vZNorm;

        void main() {
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          vec3 col = mix(uWireColor, uFogColor, clamp(fogFactor, 0.0, 0.95));
          float edgeFade =
            smoothstep(0.0, 0.12, vXNorm) *
            smoothstep(1.0, 0.88, vXNorm) *
            smoothstep(0.0, 0.1, vZNorm) *
            smoothstep(1.0, 0.9, vZNorm);
          gl_FragColor = vec4(col, uOpacity * edgeFade);
        }
      `,
      transparent: true,
      depthWrite: false,
      wireframe: true,
    });

    const terrainWireMesh = new THREE.Mesh(terrainGeo, terrainWireMat);
    terrainWireMesh.position.copy(terrainMesh.position);
    terrainWireMesh.rotation.copy(terrainMesh.rotation);
    horizonRoot.add(terrainWireMesh);

    // --- 2. Rising Compounding SIP Motes ---
    const moteCount = isMobileViewport ? 650 : 1500;
    const motePositions = new Float32Array(moteCount * 3);
    const moteSeeds = new Float32Array(moteCount);
    const moteNorms = new Float32Array(moteCount);
    const moteBias = new Float32Array(moteCount);

    for (let i = 0; i < moteCount; i++) {
      const i3 = i * 3;
      motePositions[i3] = (Math.random() - 0.5) * 36;
      motePositions[i3 + 1] = -3.0 + Math.random() * 10.5;
      motePositions[i3 + 2] = -10.0 + Math.random() * 14.0;
      moteSeeds[i] = Math.random() * Math.PI * 2;
      moteNorms[i] = i / moteCount;
      moteBias[i] = Math.random();
    }

    const moteGeometry = new THREE.BufferGeometry();
    moteGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(motePositions, 3),
    );
    moteGeometry.setAttribute("aSeed", new THREE.BufferAttribute(moteSeeds, 1));
    moteGeometry.setAttribute("aNorm", new THREE.BufferAttribute(moteNorms, 1));
    moteGeometry.setAttribute("aBias", new THREE.BufferAttribute(moteBias, 1));

    const initialBlending = initialIsLight
      ? THREE.NormalBlending
      : THREE.AdditiveBlending;

    const moteMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: {
          value: isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
        },
        uColorA: { value: _darkChampagne.clone() },
        uColorB: { value: _darkTeal.clone() },
        uFogColor: { value: initialBg.clone() },
        uFogDensity: { value: 0.038 },
        uActiveRatio: { value: 0.72 },
        uLightMode: { value: initialIsLight ? 1.0 : 0.0 },
      },
      vertexShader: `
        attribute float aSeed;
        attribute float aNorm;
        attribute float aBias;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uActiveRatio;

        varying float vAlpha;
        varying float vBias;
        varying float vFogDepth;

        void main() {
          vec3 pos = position;
          float cycle = mod(pos.y + uTime * 0.35 + aSeed, 10.5) - 3.0;
          pos.y = cycle;
          pos.x += sin(uTime * 0.4 + aSeed) * 0.35;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          vFogDepth = -mvPosition.z;

          float densityMask = 1.0 - smoothstep(uActiveRatio - 0.12, uActiveRatio + 0.02, aNorm);
          float shimmer = 0.7 + 0.3 * sin(uTime * 1.5 + aSeed * 4.0);
          float heightFade = smoothstep(-3.0, -1.2, pos.y) * smoothstep(7.5, 4.5, pos.y);

          vAlpha = densityMask * shimmer * heightFade;
          vBias = aBias;

          float size = (24.0 * (0.65 + aBias * 0.8) * densityMask) * uPixelRatio / max(1.0, -mvPosition.z);
          gl_PointSize = clamp(size, 0.0, 20.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uLightMode;

        varying float vAlpha;
        varying float vBias;
        varying float vFogDepth;

        void main() {
          if (vAlpha <= 0.01) discard;
          vec2 d = gl_PointCoord - vec2(0.5);
          float dist = length(d);
          if (dist > 0.5) discard;

          float glow = pow(1.0 - dist * 2.0, mix(2.0, 1.4, uLightMode));
          vec3 col = mix(uColorA, uColorB, vBias);

          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.94));

          float alphaMax = mix(0.78, 0.58, uLightMode);
          gl_FragColor = vec4(col, glow * vAlpha * alphaMax);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: initialBlending,
    });

    const motes = new THREE.Points(moteGeometry, moteMaterial);
    horizonRoot.add(motes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let targetPointerX = 0;
    let targetPointerY = 0;
    let dampedPointerX = 0;
    let dampedPointerY = 0;
    let smoothedVitality = 0.45;
    let smoothedLightBlend = initialIsLight ? 1.0 : 0.0;
    let currentUsingNormalBlend = initialIsLight;
    let accumulatedPhase = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      targetPointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetPointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h);
      moteMaterial.uniforms.uPixelRatio.value = dpr;
      if (reducedMotion) {
        renderer.render(scene, camera);
      }
    };
    window.addEventListener("resize", onResize);

    function applyReactiveState(dt: number, animateMotion: boolean) {
      const { savingsRatePct: sr, growthFactor: gf, theme: activeTheme } =
        reactiveRef.current;

      const targetLight = activeTheme === "light" ? 1.0 : 0.0;
      smoothedLightBlend = animateMotion
        ? THREE.MathUtils.damp(smoothedLightBlend, targetLight, 4.5, dt)
        : targetLight;

      const savingsNorm = THREE.MathUtils.clamp((sr + 5) / 55, 0, 1);
      const targetVitality = THREE.MathUtils.clamp(
        savingsNorm * 0.6 + gf * 0.55,
        0,
        1,
      );
      smoothedVitality = animateMotion
        ? THREE.MathUtils.damp(smoothedVitality, targetVitality, 3.0, dt)
        : targetVitality;

      if (animateMotion) {
        dampedPointerX = THREE.MathUtils.damp(
          dampedPointerX,
          targetPointerX,
          4.0,
          dt,
        );
        dampedPointerY = THREE.MathUtils.damp(
          dampedPointerY,
          targetPointerY,
          4.0,
          dt,
        );
      }

      const speedMult = 0.6 + smoothedVitality * 1.45;
      if (animateMotion) {
        accumulatedPhase += dt * speedMult;
      }

      const shouldUseNormal = smoothedLightBlend > 0.45;
      if (shouldUseNormal !== currentUsingNormalBlend) {
        currentUsingNormalBlend = shouldUseNormal;
        moteMaterial.blending = shouldUseNormal
          ? THREE.NormalBlending
          : THREE.AdditiveBlending;
        moteMaterial.needsUpdate = true;
      }

      // Smoothly interpolate backdrop & fog (#18110E <-> #E7DECD)
      _curBackdrop.copy(_darkBackdrop).lerp(_lightBackdrop, smoothedLightBlend);
      (scene.background as THREE.Color).copy(_curBackdrop);
      fog.color.copy(_curBackdrop);
      renderer.setClearColor(_curBackdrop, 1);

      // Theme-synced terrain & mote colors
      _curHorizonLow.copy(_darkNavy).lerp(_lightSilk, smoothedLightBlend);
      _curHorizonHigh.copy(_darkTeal).lerp(_lightOlive, smoothedLightBlend);
      _curWireColor.copy(_darkChampagne).lerp(_lightMulberry, smoothedLightBlend);
      _curMoteA.copy(_darkChampagne).lerp(_lightMulberry, smoothedLightBlend);
      _curMoteB.copy(_darkTeal).lerp(_lightOlive, smoothedLightBlend);

      // Gentle mouse-move camera parallax
      camera.position.x = baseCamX + dampedPointerX * 1.1;
      camera.position.y = baseCamY - dampedPointerY * 0.55;
      camera.lookAt(0, 0.15, 0);

      horizonRoot.rotation.y = dampedPointerX * 0.08;
      horizonRoot.rotation.x = dampedPointerY * 0.04;

      // Compound curve climbs and steepens with savings rate & Time Machine scrub
      const slopeGain = 1.65 + smoothedVitality * 3.35;
      terrainMat.uniforms.uTime.value = accumulatedPhase;
      terrainMat.uniforms.uSlopeGain.value = slopeGain;
      terrainMat.uniforms.uColorLow.value.copy(_curHorizonLow);
      terrainMat.uniforms.uColorHigh.value.copy(_curHorizonHigh);
      terrainMat.uniforms.uFogColor.value.copy(_curBackdrop);
      terrainMat.uniforms.uOpacity.value = 0.38 + smoothedLightBlend * 0.14;

      terrainWireMat.uniforms.uTime.value = accumulatedPhase;
      terrainWireMat.uniforms.uSlopeGain.value = slopeGain;
      terrainWireMat.uniforms.uWireColor.value.copy(_curWireColor);
      terrainWireMat.uniforms.uFogColor.value.copy(_curBackdrop);
      terrainWireMat.uniforms.uOpacity.value = 0.22 + smoothedLightBlend * 0.12;

      // Rising SIP motes
      moteMaterial.uniforms.uTime.value = accumulatedPhase;
      moteMaterial.uniforms.uColorA.value.copy(_curMoteA);
      moteMaterial.uniforms.uColorB.value.copy(_curMoteB);
      moteMaterial.uniforms.uFogColor.value.copy(_curBackdrop);
      moteMaterial.uniforms.uActiveRatio.value = 0.55 + smoothedVitality * 0.45;
      moteMaterial.uniforms.uLightMode.value = smoothedLightBlend;
    }

    let frameId = 0;
    let isDisposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (isDisposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (isDisposed || document.hidden) return;

      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (reducedMotion) {
        if (reactiveRef.current.dirtyForReducedMotion) {
          reactiveRef.current.dirtyForReducedMotion = false;
          applyReactiveState(0, false);
          renderer.render(scene, camera);
        }
        frameId = window.setTimeout(tick, 200);
        return;
      }

      applyReactiveState(dt, true);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    const onVisibilityChange = () => {
      if (!document.hidden && !isDisposed) {
        lastTime = performance.now();
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        tick();
      } else {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      reactiveRef.current.dirtyForReducedMotion = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      lastTime = performance.now();
      tick();
    };
    motionQuery.addEventListener("change", onMotionChange);

    applyReactiveState(0.016, !reducedMotion);
    renderer.render(scene, camera);
    if (!document.hidden) {
      if (reducedMotion) {
        frameId = window.setTimeout(tick, 200);
      } else if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      motionQuery.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);

      terrainGeo.dispose();
      terrainMat.dispose();
      terrainWireMat.dispose();
      moteGeometry.dispose();
      moteMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-colors duration-300"
        style={{
          background:
            theme === "light"
              ? "radial-gradient(circle at 72% 36%, rgba(166, 68, 93, 0.12), transparent 44%), radial-gradient(circle at 22% 78%, rgba(98, 146, 158, 0.14), transparent 48%), linear-gradient(160deg, #F3ECE0 0%, #E7DECD 100%)"
              : "radial-gradient(circle at 72% 36%, rgba(166, 68, 93, 0.16), transparent 44%), radial-gradient(circle at 22% 78%, rgba(20, 47, 64, 0.45), transparent 52%), #18110E",
        }}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    />
  );
}
