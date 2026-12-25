import { ASCII_SCENES, type Frame, type ScenePiece } from './index';

interface LoadedScene {
  index: number;
  cols: number;
  rows: number;
  fps: number;
  still: number;
  frame: Frame;
  colorBuf: Uint8Array;
  palLum: Float32Array;
  stepBuf: Uint8Array;
  lumBuf: Float32Array;
}

interface Ripple {
  x: number;
  y: number;
  born: number;
  power: number;
}

export interface BackdropController {
  nextScene: () => void;
  redraw: () => void;
  destroy: () => void;
}

const CYCLE_SEC = 18;
const FADE_SEC = 2.6;
const MANUAL_FADE_SEC = 0.9;
const PREFETCH_AHEAD_SEC = 6;

const parsePaletteLuminance = (palette?: readonly string[]): Float32Array => {
  if (!palette?.length) return new Float32Array([1]);
  const out = new Float32Array(palette.length);
  for (let i = 0; i < palette.length; i++) {
    const hex = palette[i] ?? '#ffffff';
    const clean = hex.startsWith('#') ? hex.slice(1) : hex;
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    out[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  return out;
};

const smoothstep = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

const charToStep = (code: number): number => {
  if (code <= 32) return 0;
  if (code === 183) return 1; // ·
  if (code === 8226) return 2; // •
  if (code === 9679) return 3; // ●
  return 1;
};

const formatSceneLabel = (idx: number): string => {
  const num = String(idx + 1).padStart(2, '0');
  const total = String(ASCII_SCENES.length).padStart(2, '0');
  return `[${num}/${total} ${ASCII_SCENES[idx]?.name ?? 'scene'}]`;
};

export function initAsciiBackdrop(
  canvas: HTMLCanvasElement,
  sceneBtn: HTMLButtonElement | null,
  options: {
    isDarkNow: () => boolean;
    reduceMotion: boolean;
  },
): BackdropController {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      nextScene: () => {},
      redraw: () => {},
      destroy: () => {},
    };
  }

  const root = document.documentElement;
  const isCoarsePointer = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const totalScenes = ASCII_SCENES.length;

  const cache = new Map<number, LoadedScene>();
  const inflight = new Map<number, Promise<LoadedScene>>();
  const ripples: Ripple[] = [];

  // Cached halftone dot sprite sheet (3 dot radii in current theme ink)
  const spriteCanvas = document.createElement('canvas');
  const spriteCtx = spriteCanvas.getContext('2d');
  let spriteRgb = '';
  let spriteCellPx = 0;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let mx = -9999;
  let my = -9999;
  let smx = -9999;
  let smy = -9999;
  let prevX = -9999;
  let prevY = -9999;
  let pointerEnergy = 0;

  let clock = 0;
  let currentIdx = 0;
  let currentScene: LoadedScene | null = null;
  let currentStartClock = 0;

  let nextIdx = -1;
  let nextSceneObj: LoadedScene | null = null;
  let fadeStartClock = -1;
  let fadeDuration = FADE_SEC;
  let nextStartClock = 0;
  let requestedTarget = -1;

  let raf = 0;
  let lastTs = performance.now();
  let lastDraw = 0;
  let destroyed = false;

  const setLabel = (idx: number) => {
    if (sceneBtn) sceneBtn.textContent = formatSceneLabel(idx);
  };

  const loadScene = (idx: number): Promise<LoadedScene> => {
    const safeIdx = ((idx % totalScenes) + totalScenes) % totalScenes;
    const hit = cache.get(safeIdx);
    if (hit) return Promise.resolve(hit);
    const pending = inflight.get(safeIdx);
    if (pending) return pending;

    const entry = ASCII_SCENES[safeIdx]!;
    const promise = entry
      .load()
      .then((mod: ScenePiece) => {
        const { cols, rows, fps, palette, still } = mod.meta;
        const cellCount = cols * rows;
        const loaded: LoadedScene = {
          index: safeIdx,
          cols,
          rows,
          fps: fps || 15,
          still: still ?? 0.5,
          frame: mod.default(),
          colorBuf: new Uint8Array(cellCount),
          palLum: parsePaletteLuminance(palette),
          stepBuf: new Uint8Array(cellCount),
          lumBuf: new Float32Array(cellCount),
        };
        cache.set(safeIdx, loaded);
        return loaded;
      })
      .finally(() => {
        inflight.delete(safeIdx);
      });

    inflight.set(safeIdx, promise);
    return promise;
  };

  const ensureSprites = (rgb: string, cellCss: number) => {
    const cellPx = Math.max(4, Math.ceil(cellCss * dpr));
    if (spriteRgb === rgb && spriteCellPx === cellPx) return;
    spriteRgb = rgb;
    spriteCellPx = cellPx;

    spriteCanvas.width = cellPx * 3;
    spriteCanvas.height = cellPx;
    if (!spriteCtx) return;
    spriteCtx.clearRect(0, 0, spriteCanvas.width, spriteCanvas.height);
    spriteCtx.fillStyle = `rgb(${rgb})`;

    const ratios = [0.16, 0.28, 0.42];
    const half = cellPx / 2;
    for (let i = 0; i < 3; i++) {
      const radius = Math.max(0.75, cellPx * ratios[i]!);
      spriteCtx.beginPath();
      spriteCtx.arc(i * cellPx + half, half, radius, 0, Math.PI * 2);
      spriteCtx.fill();
    }
  };

  const computeSceneFrame = (scene: LoadedScene, sec: number) => {
    const { cols, rows, colorBuf, palLum, stepBuf, lumBuf } = scene;
    stepBuf.fill(0);
    lumBuf.fill(0);

    const text = scene.frame(sec, { color: colorBuf, paper: !options.isDarkNow() });
    let r = 0;
    let c = 0;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      if (code === 10) {
        r++;
        c = 0;
        if (r >= rows) break;
        continue;
      }
      if (c < cols) {
        const k = r * cols + c;
        const step = charToStep(code);
        if (step > 0) {
          stepBuf[k] = step;
          lumBuf[k] = palLum[colorBuf[k]!] ?? 0.5;
        }
      }
      c++;
    }
  };

  const drawSceneLayer = (
    scene: LoadedScene,
    weight: number,
    dark: boolean,
    maxAlpha: number,
    applyPointerFx: boolean,
  ) => {
    if (weight <= 0.005) return;
    const { cols, rows, stepBuf, lumBuf } = scene;
    // Object-fit: cover so 200x100 scenes fill the entire viewport edge-to-edge.
    const cellCss = Math.max(width / cols, height / rows);
    const drawW = cols * cellCss;
    const drawH = rows * cellCss;
    const offsetX = (width - drawW) / 2;
    const offsetY = (height - drawH) / 2;

    const rgb = getComputedStyle(root).getPropertyValue('--ascii-rgb').trim() || (dark ? '229, 229, 229' : '10, 10, 10');
    ensureSprites(rgb, cellCss);

    const cStart = Math.max(0, Math.floor(-offsetX / cellCss));
    const cEnd = Math.min(cols, Math.ceil((width - offsetX) / cellCss));
    const rStart = Math.max(0, Math.floor(-offsetY / cellCss));
    const rEnd = Math.min(rows, Math.ceil((height - offsetY) / cellCss));
    const gamma = dark ? 0.72 : 0.86;
    const sp = spriteCellPx;

    for (let r = rStart; r < rEnd; r++) {
      const py = offsetY + r * cellCss;
      const cy = py + cellCss * 0.5;
      const rowOff = r * cols;

      for (let c = cStart; c < cEnd; c++) {
        const k = rowOff + c;
        let step = stepBuf[k]!;
        let alpha = 0;

        if (step > 0) {
          const lum = lumBuf[k]!;
          const intensity = 0.2 + 0.8 * Math.pow(lum, gamma);
          alpha = intensity * maxAlpha;
        }

        if (applyPointerFx) {
          const px = offsetX + c * cellCss;
          const cx = px + cellCss * 0.5;

          if (mx > -1000) {
            const dist = Math.hypot(cx - smx, cy - smy);
            const radius = isCoarsePointer ? 175 + pointerEnergy * 60 : 140;
            if (dist < radius) {
              const falloff = 1 - dist / radius;
              if (isCoarsePointer) {
                const ring = Math.sin(dist * 0.075 - clock * 3.0) * 0.5 + 0.5;
                const wake = falloff * falloff * (0.38 + pointerEnergy * 0.35) * (0.4 + ring * 0.6);
                alpha += wake * 0.32;
                if (wake > 0.16) {
                  const wakeStep = wake > 0.56 ? 3 : wake > 0.32 ? 2 : 1;
                  if (wakeStep > step) step = wakeStep;
                }
              } else if (step > 0) {
                alpha += falloff * falloff * 0.18;
              }
            }
          }

          for (let i = 0; i < ripples.length; i++) {
            const rp = ripples[i]!;
            const age = clock - rp.born;
            const waveR = age * 240;
            const dist = Math.hypot(cx - rp.x, cy - rp.y);
            const band = Math.abs(dist - waveR);
            if (band < 44) {
              const fade = Math.max(0, 1 - age / 2.0) * rp.power;
              const crest = (1 - band / 44) * fade;
              alpha += crest * 0.45;
              if (crest > 0.2) {
                const rippleStep = crest > 0.65 ? 3 : crest > 0.4 ? 2 : 1;
                if (rippleStep > step) step = rippleStep;
              }
            }
          }
        }

        if (step === 0 || alpha <= 0.02) continue;
        const clamped = Math.min(0.84, alpha) * weight;
        if (clamped <= 0.015) continue;

        ctx.globalAlpha = clamped;
        ctx.drawImage(
          spriteCanvas,
          (step - 1) * sp,
          0,
          sp,
          sp,
          offsetX + c * cellCss,
          py,
          cellCss,
          cellCss,
        );
      }
    }
    ctx.globalAlpha = 1;
  };

  const renderFrame = (sec: number) => {
    if (destroyed || root.dataset.bg === 'off' || !currentScene) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    for (let i = ripples.length - 1; i >= 0; i--) {
      if (sec - ripples[i]!.born > 2.1) ripples.splice(i, 1);
    }

    if (mx > -1000) {
      smx += (mx - smx) * 0.14;
      smy += (my - smy) * 0.14;
    }
    pointerEnergy *= 0.92;

    const dark = options.isDarkNow();
    const maxAlpha = dark ? 0.68 : 0.6;

    const sceneAge = options.reduceMotion
      ? currentScene.still
      : Math.max(0, sec - currentStartClock) + 0.5;
    computeSceneFrame(currentScene, sceneAge);

    let blend = 0;
    if (nextSceneObj && fadeStartClock >= 0) {
      blend = smoothstep((sec - fadeStartClock) / fadeDuration);
      const nextAge = options.reduceMotion
        ? nextSceneObj.still
        : Math.max(0, sec - nextStartClock) + 0.5;
      computeSceneFrame(nextSceneObj, nextAge);
    }

    drawSceneLayer(currentScene, 1 - blend, dark, maxAlpha, true);
    if (nextSceneObj && blend > 0) {
      drawSceneLayer(nextSceneObj, blend, dark, maxAlpha, true);
    }

    if (nextSceneObj && blend >= 1) {
      currentScene = nextSceneObj;
      currentIdx = nextSceneObj.index;
      currentStartClock = nextStartClock;
      nextSceneObj = null;
      nextIdx = -1;
      fadeStartClock = -1;
      requestedTarget = -1;
      setLabel(currentIdx);
    }
  };

  const startTransition = (targetIdx: number, duration: number) => {
    const safeIdx = ((targetIdx % totalScenes) + totalScenes) % totalScenes;
    requestedTarget = safeIdx;
    setLabel(safeIdx);

    loadScene(safeIdx)
      .then((loaded) => {
        if (destroyed || requestedTarget !== safeIdx) return;

        if (!currentScene) {
          currentScene = loaded;
          currentIdx = safeIdx;
          currentStartClock = clock;
          requestedTarget = -1;
          renderFrame(clock);
          return;
        }

        if (currentIdx === safeIdx && !nextSceneObj) {
          requestedTarget = -1;
          return;
        }

        if (options.reduceMotion) {
          currentScene = loaded;
          currentIdx = safeIdx;
          currentStartClock = clock;
          nextSceneObj = null;
          nextIdx = -1;
          fadeStartClock = -1;
          requestedTarget = -1;
          renderFrame(clock);
          return;
        }

        // If already mid-fade into another scene, promote the farther-along scene cleanly.
        if (nextSceneObj && fadeStartClock >= 0 && (clock - fadeStartClock) / fadeDuration > 0.5) {
          currentScene = nextSceneObj;
          currentIdx = nextSceneObj.index;
          currentStartClock = nextStartClock;
        }

        nextIdx = safeIdx;
        nextSceneObj = loaded;
        fadeStartClock = clock;
        nextStartClock = clock;
        fadeDuration = duration;
        renderFrame(clock);
      })
      .catch((err) => {
        if (requestedTarget === safeIdx) {
          requestedTarget = -1;
          setLabel(nextIdx >= 0 ? nextIdx : currentIdx);
        }
        console.warn('ascii.rest backdrop failed to load scene:', err);
      });
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    if (currentScene) renderFrame(clock);
  };

  const spawnRipple = (x: number, y: number, power = 1) => {
    ripples.push({ x, y, born: clock, power });
    if (ripples.length > 6) ripples.shift();
  };

  const updatePointer = (x: number, y: number, isTouch = false) => {
    mx = x;
    my = y;
    if (smx < -1000) {
      smx = x;
      smy = y;
    }
    if (prevX > -1000) {
      const speed = Math.hypot(x - prevX, y - prevY);
      pointerEnergy = Math.min(0.9, pointerEnergy + speed * (isTouch ? 0.018 : 0.006));
      if (isTouch && speed > 22) spawnRipple(x, y, 0.45);
    }
    prevX = x;
    prevY = y;
  };

  const onPointerMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY, e.pointerType === 'touch');
  const onPointerDown = (e: PointerEvent) => {
    const isTouch = e.pointerType === 'touch' || isCoarsePointer;
    updatePointer(e.clientX, e.clientY, isTouch);
    if (isTouch) spawnRipple(e.clientX, e.clientY, 0.9);
  };
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    updatePointer(t.clientX, t.clientY, true);
    spawnRipple(t.clientX, t.clientY, 0.9);
  };
  const onTouchMove = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    updatePointer(t.clientX, t.clientY, true);
  };
  const onPointerLeave = () => {
    mx = -9999;
    my = -9999;
    prevX = -9999;
    prevY = -9999;
  };

  const nextScene = () => {
    const base = nextIdx >= 0 ? nextIdx : requestedTarget >= 0 ? requestedTarget : currentIdx;
    startTransition((base + 1) % totalScenes, MANUAL_FADE_SEC);
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave, { passive: true });
  sceneBtn?.addEventListener('click', nextScene);

  setLabel(0);
  loadScene(0)
    .then((scene) => {
      if (destroyed || requestedTarget >= 0) return;
      currentScene = scene;
      currentIdx = 0;
      currentStartClock = clock;
      renderFrame(clock);
    })
    .catch((err) => {
      console.warn('ascii.rest backdrop failed to load initial scene:', err);
    });

  const tick = (now: number) => {
    if (destroyed) return;
    const minInterval = nextSceneObj ? 33 : 66; // ~30fps during cross-fade, ~15fps steady state
    if (!document.hidden && now - lastDraw >= minInterval) {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      lastDraw = now;
      if (!options.reduceMotion) {
        clock += dt;
        const elapsedInScene = clock - currentStartClock;
        const upcomingIdx = (currentIdx + 1) % totalScenes;
        if (!nextSceneObj && requestedTarget < 0 && elapsedInScene >= CYCLE_SEC - PREFETCH_AHEAD_SEC) {
          void loadScene(upcomingIdx);
        }
        if (currentScene && !nextSceneObj && requestedTarget < 0 && elapsedInScene >= CYCLE_SEC) {
          startTransition(upcomingIdx, FADE_SEC);
        }
      }
      renderFrame(clock);
    }
    if (!options.reduceMotion) {
      raf = requestAnimationFrame(tick);
    }
  };

  if (!options.reduceMotion) {
    raf = requestAnimationFrame(tick);
  }

  return {
    nextScene,
    redraw: () => {
      spriteRgb = ''; // Force sprite ink rebuild on theme changes
      renderFrame(clock);
    },
    destroy: () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      sceneBtn?.removeEventListener('click', nextScene);
    },
  };
}
