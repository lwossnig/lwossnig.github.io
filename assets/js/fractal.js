(() => {
  'use strict';

  const IS_GENERATION_WORKER = typeof document === 'undefined'
    && typeof self !== 'undefined'
    && typeof self.postMessage === 'function';

  const MAX_PARTICLE_COUNT = 30000;
  const DEFAULT_PARTICLE_COUNT = 20000;
  const MOBILE_PARTICLE_COUNT = 12000;
  const SEED_HOLD_SECONDS = 0.45;
  const BUILD_SECONDS = 11.5;
  const FULL_HOLD_SECONDS = 1.8;
  const TRANSITION_SECONDS = 3.3;
  const SHAPE_SECONDS = SEED_HOLD_SECONDS + BUILD_SECONDS + FULL_HOLD_SECONDS + TRANSITION_SECONDS;
  const DEFAULT_STAGE_SCALES = [0.2, 0.36, 0.6, 0.82, 1, 1];
  const CURVE_TENSION = 0.34;
  const LOCAL_HOLD_RADIUS = 96;
  const CURIOSITY_RADIUS = 210;
  const STORAGE_KEY = 'leonard-fractal-motion';
  const GREEN_TONE_MATERIALS = Object.freeze({
    editorial: Object.freeze({
      low: Object.freeze([115, 164, 130]),
      mid: Object.freeze([172, 206, 170]),
      high: Object.freeze([229, 248, 210]),
    }),
    mint: Object.freeze({
      low: Object.freeze([42, 121, 87]),
      mid: Object.freeze([62, 207, 142]),
      high: Object.freeze([185, 240, 213]),
    }),
    signal: Object.freeze({
      low: Object.freeze([37, 112, 55]),
      mid: Object.freeze([30, 215, 96]),
      high: Object.freeze([190, 241, 201]),
    }),
    interface: Object.freeze({
      low: Object.freeze([47, 104, 58]),
      mid: Object.freeze([63, 185, 80]),
      high: Object.freeze([196, 230, 201]),
    }),
    sage: Object.freeze({
      low: Object.freeze([83, 110, 89]),
      mid: Object.freeze([134, 185, 142]),
      high: Object.freeze([211, 230, 214]),
    }),
  });
  let shapeNames = [];
  let formationSettings = [];

  const field = IS_GENERATION_WORKER ? null : document.querySelector('[data-living-field]');
  let canvas = field?.querySelector('canvas');
  const toggle = IS_GENERATION_WORKER ? null : document.querySelector('[data-field-toggle]');
  const stateText = toggle?.querySelector('[data-field-state]');
  const actionText = toggle?.querySelector('[data-field-action]');
  const countText = toggle?.querySelector('[data-field-count]');
  if (!IS_GENERATION_WORKER && (!field || !canvas || !toggle || !stateText || !actionText)) return;

  // The background film draws with its own clock and uses this engine for the
  // first seconds. Where the film cannot run, this engine works alone.
  const external = Boolean(field) && (field.hasAttribute('data-external-clock')
    || (field.hasAttribute('data-film') && filmCanRun()));
  function filmCanRun() {
    const cores = navigator.hardwareConcurrency || 4;
    return document.documentElement.dataset.palette === 'mono'
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      && cores > 2
      && !(cores <= 4 && navigator.deviceMemory <= 4)
      && navigator.connection?.saveData !== true
      && 'noModule' in HTMLScriptElement.prototype
      && typeof WebGL2RenderingContext !== 'undefined'
      && typeof Worker !== 'undefined'
      && 'transferControlToOffscreen' in HTMLCanvasElement.prototype;
  }
  // The worker loads the same version of this file.
  const workerURL = IS_GENERATION_WORKER ? null
    : new URL(`./fractal-worker.js${new URL(document.currentScript.src).search}`, document.currentScript.src);
  const motionQuery = IS_GENERATION_WORKER
    ? null
    : window.matchMedia('(prefers-reduced-motion: reduce)');
  function chooseParticleCount() {
    const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const cores = navigator.hardwareConcurrency || 4;
    const memory = navigator.deviceMemory;
    const savesData = navigator.connection?.saveData === true;
    const screenArea = window.innerWidth * window.innerHeight;
    const explicitlyLowEnd = cores <= 4 && memory !== undefined && memory <= 4;
    if (motionQuery.matches) return MOBILE_PARTICLE_COUNT;
    const largeDesktop = !coarsePointer
      && !savesData
      && !motionQuery.matches
      && window.innerWidth >= 1400
      && screenArea >= 1500000
      && cores >= 6
      && !explicitlyLowEnd;

    if (largeDesktop) return MAX_PARTICLE_COUNT;
    if (coarsePointer || window.innerWidth < 768) {
      return explicitlyLowEnd ? 9000 : MOBILE_PARTICLE_COUNT;
    }
    return DEFAULT_PARTICLE_COUNT;
  }

  let PARTICLE_COUNT = IS_GENERATION_WORKER ? 0 : chooseParticleCount();
  const particleCountDisplay = IS_GENERATION_WORKER ? '' : PARTICLE_COUNT.toLocaleString('en-GB');
  const particleCountSpoken = `${particleCountDisplay}-pearl fractal field`;
  const positions = IS_GENERATION_WORKER ? null : new Float32Array(PARTICLE_COUNT * 2);
  const velocities = IS_GENERATION_WORKER ? null : new Float32Array(PARTICLE_COUNT * 2);
  const seeds = IS_GENERATION_WORKER ? null : new Float32Array(PARTICLE_COUNT);
  const motionBasis = IS_GENERATION_WORKER ? null : new Float32Array(PARTICLE_COUNT * 6);
  const pointer = { active: false, x: 0, y: 0 };

  let width = 1;
  let height = 1;
  let dpr = 1;
  let formations = [];
  let renderer = null;
  let fallbackContext = null;
  let rafId = 0;
  let lastFrame = 0;
  let simulationTime = 0;
  let lastStatusUpdate = 0;
  let paused = false;
  let explicitPreference = null;
  let currentStatus = '';
  let formationMetrics = [];
  let positionsReady = false;
  let pausedState = null;
  let fieldReady = false;
  let generationWorker = null;
  let restGenerationRequested = false;

  if (countText) countText.textContent = `${particleCountDisplay} metal pearls`;

  const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
  const smoother = (value) => value * value * value * (value * (value * 6 - 15) + 10);
  const mix = (from, to, amount) => from + (to - from) * amount;
  const activeGreenToneMaterial = () => {
    if (IS_GENERATION_WORKER) return GREEN_TONE_MATERIALS.editorial;
    return GREEN_TONE_MATERIALS[document.documentElement.dataset.greenTone]
      || GREEN_TONE_MATERIALS.editorial;
  };

  function hash32(value) {
    let x = value >>> 0;
    x ^= x >>> 16;
    x = Math.imul(x, 0x7feb352d);
    x ^= x >>> 15;
    x = Math.imul(x, 0x846ca68b);
    x ^= x >>> 16;
    return x >>> 0;
  }

  function randomFor(particleId, level, salt = 0x51f15e) {
    const value = salt
      ^ Math.imul(particleId + 1, 0x9e3779b1)
      ^ Math.imul(level + 1, 0x85ebca77);
    return hash32(value) / 4294967296;
  }

  function rotateHilbert(size, x, y, rx, ry) {
    let nextX = x;
    let nextY = y;
    if (ry === 0) {
      if (rx === 1) {
        nextX = size - 1 - nextX;
        nextY = size - 1 - nextY;
      }
      const swap = nextX;
      nextX = nextY;
      nextY = swap;
    }
    return [nextX, nextY];
  }

  function hilbertKey(point) {
    const gridSize = 1024;
    let x = clamp(Math.round((point.x + 1) * 0.5 * (gridSize - 1)), 0, gridSize - 1);
    let y = clamp(Math.round((point.y + 1) * 0.5 * (gridSize - 1)), 0, gridSize - 1);
    let key = 0;
    for (let scale = gridSize / 2; scale > 0; scale /= 2) {
      const rx = (x & scale) > 0 ? 1 : 0;
      const ry = (y & scale) > 0 ? 1 : 0;
      key += scale * scale * ((3 * rx) ^ ry);
      [x, y] = rotateHilbert(scale, x, y, rx, ry);
    }
    return key;
  }

  function normalisePoints(points) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    points.forEach((point) => {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    });

    const centerX = (minX + maxX) * 0.5;
    const centerY = (minY + maxY) * 0.5;
    const halfWidth = Math.max(0.0001, (maxX - minX) * 0.5);
    const halfHeight = Math.max(0.0001, (maxY - minY) * 0.5);
    const extent = Math.max(halfWidth, halfHeight);
    points.forEach((point) => {
      point.x = (point.x - centerX) / extent;
      point.y = (point.y - centerY) / extent;
    });
    return points;
  }

  function normaliseAndOrder(points, existingOrder = null) {
    normalisePoints(points);
    let order = existingOrder;
    if (!order) {
      const keys = new Uint32Array(PARTICLE_COUNT);
      order = new Array(PARTICLE_COUNT);
      for (let index = 0; index < PARTICLE_COUNT; index += 1) {
        keys[index] = hilbertKey(points[index]);
        order[index] = index;
      }
      order.sort((a, b) => keys[a] - keys[b] || a - b);
    }

    const target = new Float32Array(PARTICLE_COUNT * 2);
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const point = points[order[index]];
      target[index * 2] = point.x;
      target[index * 2 + 1] = point.y;
    }
    return { target, order };
  }

  function makeFormationStages(makePoints, levels) {
    const full = normaliseAndOrder(makePoints(levels[levels.length - 1]));
    const residualFractions = [0.06, 0.08, 0.12, 0.18];
    const stages = levels.slice(0, -1).map((level, stageIndex) => {
      const target = normaliseAndOrder(makePoints(level), full.order).target;
      const residual = residualFractions[stageIndex] || 0;
      for (let offset = 0; offset < target.length; offset += 1) {
        target[offset] = mix(target[offset], full.target[offset], residual);
      }
      return target;
    });
    stages.push(full.target);
    stages.push(full.target);
    return stages;
  }

  function juliaCriticalOrbit(cReal, cImaginary, length) {
    const points = new Array(length);
    let x = 0;
    let y = 0;
    for (let index = 0; index < length; index += 1) {
      points[index] = { x, y };
      const nextX = x * x - y * y + cReal;
      y = 2 * x * y + cImaginary;
      x = nextX;
    }
    return points;
  }

  function juliaOrbitProfile(initialX, initialY, cReal, cImaginary, cycle, options) {
    let x = initialX;
    let y = initialY;
    let settleIteration = -1;
    const attractionRadiusSquared = options.attractionRadius ** 2;
    for (let iteration = 0; iteration < options.iterations; iteration += 1) {
      if (x * x + y * y > 4) return null;
      if (settleIteration < 0) {
        for (let cycleIndex = 0; cycleIndex < cycle.length; cycleIndex += 1) {
          const dx = x - cycle[cycleIndex].x;
          const dy = y - cycle[cycleIndex].y;
          if (dx * dx + dy * dy <= attractionRadiusSquared) {
            settleIteration = iteration;
            break;
          }
        }
      }
      const nextX = x * x - y * y + cReal;
      y = 2 * x * y + cImaginary;
      x = nextX;
    }
    return { settleIteration };
  }

  function juliaFilledPoints(cReal, cImaginary, rotation, options) {
    const cycle = juliaCriticalOrbit(cReal, cImaginary, options.criticalPeriod);
    const cosine = Math.cos(rotation);
    const sine = Math.sin(rotation);
    const points = [];
    // A uniform base keeps the filled Julia body visually connected. Extra
    // samples on attraction-time bands and slow-settling edges reveal nested
    // internal structure without breaking the form into separate islands.
    const baseCount = Math.round(PARTICLE_COUNT * 0.55);
    const bandCount = Math.round(PARTICLE_COUNT * 0.3);
    const categoryCounts = [baseCount, bandCount, PARTICLE_COUNT - baseCount - bandCount];
    const categorySalts = [options.salt, options.salt ^ 0x51b7a3, options.salt ^ 0xa93e17];
    const [minX, maxX, minY, maxY] = options.bounds;
    const alphaX = 0.7548776662466927;
    const alphaY = 0.5698402909980532;

    for (let category = 0; category < categoryCounts.length; category += 1) {
      const count = categoryCounts[category];
      const salt = categorySalts[category];
      const shiftX = randomFor(0, category, salt);
      const shiftY = randomFor(1, category, salt);
      let accepted = 0;
      let candidate = 0;
      const filteredCandidateBudget = Math.max(12000, count * 80);
      const totalCandidateBudget = filteredCandidateBudget + Math.max(12000, count * 80);
      while (accepted < count) {
        if (candidate >= totalCandidateBudget) {
          throw new Error(`Unable to sample a bounded Julia body for category ${category}.`);
        }
        const u = (shiftX + (candidate + 1) * alphaX) % 1;
        const v = (shiftY + (candidate + 1) * alphaY) % 1;
        const x = mix(minX, maxX, u);
        const y = mix(minY, maxY, v);
        const profile = juliaOrbitProfile(x, y, cReal, cImaginary, cycle, options);
        candidate += 1;
        if (!profile) continue;
        const useCategoryFilter = candidate <= filteredCandidateBudget;
        if (useCategoryFilter && category === 1) {
          if (profile.settleIteration < 0 || profile.settleIteration % 5 > 1) continue;
        } else if (useCategoryFilter && category === 2) {
          if (profile.settleIteration >= 0
              && profile.settleIteration < options.edgeSettleIteration) continue;
        }
        points.push({
          x: x * cosine - y * sine,
          y: x * sine + y * cosine,
        });
        accepted += 1;
      }
    }
    return points;
  }

  function juliaConnectedStages(cReal, cImaginary, rotation = 0, options = {}) {
    const radialPowers = options.radialPowers || [1.18, 1.13, 1.08, 1.035];
    const twists = options.twists || [0.08, 0.05, 0.03, 0.01];
    if (radialPowers.length !== 4 || twists.length !== 4) {
      throw new Error('Julia growth profiles must define four build stages.');
    }
    const finalPoints = juliaFilledPoints(cReal, cImaginary, rotation, {
      iterations: 84,
      attractionRadius: 0.065,
      edgeSettleIteration: 10,
      ...options,
    });
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    finalPoints.forEach((point) => {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    });
    const centerX = (minX + maxX) * 0.5;
    const centerY = (minY + maxY) * 0.5;
    let maximumRadius = 0;
    finalPoints.forEach((point) => {
      maximumRadius = Math.max(maximumRadius, Math.hypot(point.x - centerX, point.y - centerY));
    });
    maximumRadius = Math.max(0.000001, maximumRadius);
    // These are continuous, topology-preserving deformations of the same final
    // body. Pearls refine locally as the shared stage scale grows, instead of
    // jumping between distant inverse branches.
    const pointSets = radialPowers.map((radialPower, stageIndex) => {
      const twist = twists[stageIndex];
      return finalPoints.map((point) => {
        const dx = point.x - centerX;
        const dy = point.y - centerY;
        const radius = Math.hypot(dx, dy);
        const normalisedRadius = radius / maximumRadius;
        const warpedRadius = maximumRadius * (normalisedRadius ** radialPower);
        const angle = Math.atan2(dy, dx) + twist * (1 - normalisedRadius);
        return {
          x: centerX + Math.cos(angle) * warpedRadius,
          y: centerY + Math.sin(angle) * warpedRadius,
        };
      });
    });
    pointSets.push(finalPoints);
    return finaliseSharedFrameStages(pointSets);
  }

  function finaliseSharedFrameStages(pointSets) {
    const finalPoints = pointSets[pointSets.length - 1];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    finalPoints.forEach((point) => {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    });
    const centerX = (minX + maxX) * 0.5;
    const centerY = (minY + maxY) * 0.5;
    const extent = Math.max(0.0001, (maxX - minX) * 0.5, (maxY - minY) * 0.5);
    pointSets.forEach((points) => {
      points.forEach((point) => {
        point.x = (point.x - centerX) / extent;
        point.y = (point.y - centerY) / extent;
      });
    });

    const keys = new Uint32Array(PARTICLE_COUNT);
    const order = new Array(PARTICLE_COUNT);
    for (let particle = 0; particle < PARTICLE_COUNT; particle += 1) {
      keys[particle] = hilbertKey(finalPoints[particle]);
      order[particle] = particle;
    }
    order.sort((left, right) => keys[left] - keys[right] || left - right);
    const stages = pointSets.map((points) => {
      const target = new Float32Array(PARTICLE_COUNT * 2);
      for (let particle = 0; particle < PARTICLE_COUNT; particle += 1) {
        const point = points[order[particle]];
        target[particle * 2] = point.x;
        target[particle * 2 + 1] = point.y;
      }
      return target;
    });
    stages.push(stages[stages.length - 1]);
    return stages;
  }

  function sierpinskiPoints(depth) {
    const points = new Array(PARTICLE_COUNT);
    const rootThree = Math.sqrt(3);
    const vertices = [[0, 0], [1, 0], [0.5, rootThree / 2]];
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      let localX = randomFor(index, 0, 0xd8173a);
      let localY = randomFor(index, 0, 0x6e42b1);
      if (localX + localY > 1) {
        localX = 1 - localX;
        localY = 1 - localY;
      }
      let x = localX + localY * 0.5;
      let y = localY * rootThree / 2;
      for (let level = depth - 1; level >= 0; level -= 1) {
        const vertex = vertices[Math.min(2, Math.floor(randomFor(index, level, 0x17a2d3) * 3))];
        x = (x + vertex[0]) * 0.5;
        y = (y + vertex[1]) * 0.5;
      }
      points[index] = { x, y };
    }
    return points;
  }

  function barnsleyPoints(iterations) {
    const points = new Array(PARTICLE_COUNT);
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      let x = (randomFor(index, 0, 0x13ac71) - 0.5) * 0.18;
      let y = randomFor(index, 0, 0x71da23) * 0.18;
      for (let level = iterations - 1; level >= 0; level -= 1) {
        const choice = randomFor(index, level, 0x4b1d9f);
        const previousX = x;
        const previousY = y;
        if (choice < 0.01) {
          x = 0;
          y = 0.16 * previousY;
        } else if (choice < 0.86) {
          x = 0.85 * previousX + 0.04 * previousY;
          y = -0.04 * previousX + 0.85 * previousY + 1.6;
        } else if (choice < 0.93) {
          x = 0.2 * previousX - 0.26 * previousY;
          y = 0.23 * previousX + 0.22 * previousY + 1.6;
        } else {
          x = -0.15 * previousX + 0.28 * previousY;
          y = 0.26 * previousX + 0.24 * previousY + 0.44;
        }
      }
      points[index] = { x, y };
    }
    return points;
  }

  function heighwayPoints(levels) {
    let curve = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
    for (let level = 0; level < levels; level += 1) {
      const pivot = curve[curve.length - 1];
      const next = curve.slice();
      for (let index = curve.length - 2; index >= 0; index -= 1) {
        const dx = curve[index].x - pivot.x;
        const dy = curve[index].y - pivot.y;
        next.push({ x: pivot.x - dy, y: pivot.y + dx });
      }
      curve = next;
    }

    const segmentCount = curve.length - 1;
    const points = new Array(PARTICLE_COUNT);
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const position = (index / (PARTICLE_COUNT - 1)) * segmentCount;
      const segment = Math.min(segmentCount - 1, Math.floor(position));
      const amount = position - segment;
      points[index] = {
        x: mix(curve[segment].x, curve[segment + 1].x, amount),
        y: mix(curve[segment].y, curve[segment + 1].y, amount),
      };
    }
    return points;
  }

  function gosperPoints(depth) {
    const rules = {
      A: 'A-B--B+A++AA+B-',
      B: '+A-BB--B-A++A+B',
    };
    let word = 'A';
    for (let level = 0; level < depth; level += 1) {
      let next = '';
      for (let index = 0; index < word.length; index += 1) {
        const symbol = word[index];
        next += rules[symbol] || symbol;
      }
      word = next;
    }

    const turn = Math.PI / 3;
    let x = 0;
    let y = 0;
    let heading = 0;
    const curve = [{ x: 0, y: 0 }];
    for (let index = 0; index < word.length; index += 1) {
      const symbol = word[index];
      if (symbol === 'A' || symbol === 'B') {
        x += Math.cos(heading);
        y += Math.sin(heading);
        curve.push({ x, y });
      } else if (symbol === '+') {
        heading += turn;
      } else if (symbol === '-') {
        heading -= turn;
      }
    }

    const correction = depth * Math.atan(Math.sqrt(3) / 5);
    const cosine = Math.cos(correction);
    const sine = Math.sin(correction);
    curve.forEach((point) => {
      const sourceX = point.x;
      point.x = sourceX * cosine - point.y * sine;
      point.y = sourceX * sine + point.y * cosine;
    });

    const segmentCount = curve.length - 1;
    const points = new Array(PARTICLE_COUNT);
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const position = (index / (PARTICLE_COUNT - 1)) * segmentCount;
      const segment = Math.min(segmentCount - 1, Math.floor(position));
      const amount = position - segment;
      points[index] = {
        x: mix(curve[segment].x, curve[segment + 1].x, amount),
        y: mix(curve[segment].y, curve[segment + 1].y, amount),
      };
    }
    return points;
  }

  function hilbertPoint(index, size) {
    let x = 0;
    let y = 0;
    let value = index;
    for (let scale = 1; scale < size; scale *= 2) {
      const rx = 1 & (value >> 1);
      const ry = 1 & (value ^ rx);
      [x, y] = rotateHilbert(scale, x, y, rx, ry);
      x += scale * rx;
      y += scale * ry;
      value >>= 2;
    }
    return { x, y };
  }

  function hilbertPoints(order) {
    const side = 2 ** order;
    const curve = new Array(side * side);
    for (let index = 0; index < curve.length; index += 1) {
      curve[index] = hilbertPoint(index, side);
    }

    const segmentCount = curve.length - 1;
    const points = new Array(PARTICLE_COUNT);
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const position = (index / (PARTICLE_COUNT - 1)) * segmentCount;
      const segment = Math.min(segmentCount - 1, Math.floor(position));
      const amount = position - segment;
      points[index] = {
        x: mix(curve[segment].x, curve[segment + 1].x, amount),
        y: mix(curve[segment].y, curve[segment + 1].y, amount),
      };
    }
    return points;
  }

  function resamplePolyline(curve) {
    const cumulative = new Float64Array(curve.length);
    for (let index = 1; index < curve.length; index += 1) {
      const dx = curve[index].x - curve[index - 1].x;
      const dy = curve[index].y - curve[index - 1].y;
      cumulative[index] = cumulative[index - 1] + Math.hypot(dx, dy);
    }

    const totalLength = cumulative[cumulative.length - 1];
    const points = new Array(PARTICLE_COUNT);
    if (totalLength < 0.000001) {
      for (let index = 0; index < PARTICLE_COUNT; index += 1) {
        points[index] = { x: curve[0].x, y: curve[0].y };
      }
      return points;
    }

    let segment = 0;
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const distance = (index / Math.max(1, PARTICLE_COUNT - 1)) * totalLength;
      while (segment < curve.length - 2 && cumulative[segment + 1] < distance) segment += 1;
      const segmentLength = Math.max(0.000001, cumulative[segment + 1] - cumulative[segment]);
      const amount = clamp((distance - cumulative[segment]) / segmentLength, 0, 1);
      points[index] = {
        x: mix(curve[segment].x, curve[segment + 1].x, amount),
        y: mix(curve[segment].y, curve[segment + 1].y, amount),
      };
    }
    return points;
  }

  function expandLSystem(axiom, rules, depth) {
    let word = axiom;
    for (let level = 0; level < depth; level += 1) {
      let next = '';
      for (let index = 0; index < word.length; index += 1) {
        next += rules[word[index]] || word[index];
      }
      word = next;
    }
    return word;
  }

  function turtleCurvePoints(axiom, rules, depth, turn, drawSymbols) {
    const word = expandLSystem(axiom, rules, depth);
    const drawable = new Set(drawSymbols);
    const curve = [{ x: 0, y: 0 }];
    let x = 0;
    let y = 0;
    let heading = 0;
    for (let index = 0; index < word.length; index += 1) {
      const symbol = word[index];
      if (drawable.has(symbol)) {
        x += Math.cos(heading);
        y += Math.sin(heading);
        curve.push({ x, y });
      } else if (symbol === '+') {
        heading += turn;
      } else if (symbol === '-') {
        heading -= turn;
      }
    }
    return resamplePolyline(curve);
  }

  function kochSnowflakePoints(depth) {
    return turtleCurvePoints(
      'F--F--F',
      { F: 'F+F--F+F' },
      depth,
      Math.PI / 3,
      'F',
    );
  }

  function sierpinskiArrowheadPoints(depth) {
    return turtleCurvePoints(
      'A',
      { A: 'B-A-B', B: 'A+B+A' },
      depth,
      Math.PI / 3,
      'AB',
    );
  }

  function generationCdf(maxDepth, growth) {
    const weights = new Float64Array(maxDepth + 1);
    let total = 0;
    for (let depth = 0; depth <= maxDepth; depth += 1) {
      total += growth ** depth;
      weights[depth] = total;
    }
    for (let depth = 0; depth <= maxDepth; depth += 1) weights[depth] /= total;
    return weights;
  }

  function generationFor(value, cdf) {
    for (let depth = 0; depth < cdf.length; depth += 1) {
      if (value <= cdf[depth]) return depth;
    }
    return cdf.length - 1;
  }

  const CANOPY_MAX_DEPTH = 10;
  const CANOPY_DEPTH_CDF = generationCdf(CANOPY_MAX_DEPTH, 1.32);
  const CANOPY_BRANCH_RATIO = 0.7;
  const CANOPY_BRANCH_ANGLE = 31 * Math.PI / 180;

  function binaryCanopyPoints(requestedDepth) {
    const points = new Array(PARTICLE_COUNT);
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const targetDepth = generationFor(randomFor(index, 0, 0x5a9731), CANOPY_DEPTH_CDF);
      const activeDepth = Math.min(targetDepth, requestedDepth);
      let startX = 0;
      let startY = -1;
      let endX = 0;
      let endY = 0;
      let heading = Math.PI / 2;
      let length = 1;
      for (let depth = 1; depth <= activeDepth; depth += 1) {
        startX = endX;
        startY = endY;
        const direction = randomFor(index, depth, 0x3d61af) < 0.5 ? -1 : 1;
        heading += direction * CANOPY_BRANCH_ANGLE;
        length *= CANOPY_BRANCH_RATIO;
        endX = startX + Math.cos(heading) * length;
        endY = startY + Math.sin(heading) * length;
      }
      const amount = randomFor(index, 0, 0x8bc2e7);
      points[index] = {
        x: mix(startX, endX, amount),
        y: mix(startY, endY, amount),
      };
    }
    return points;
  }

  const H_TREE_MAX_DEPTH = 5;
  const H_TREE_DEPTH_CDF = generationCdf(H_TREE_MAX_DEPTH, 2);

  function hTreePoints(requestedDepth) {
    const points = new Array(PARTICLE_COUNT);
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const targetDepth = generationFor(randomFor(index, 0, 0xc13f57), H_TREE_DEPTH_CDF);
      const activeDepth = Math.min(targetDepth, requestedDepth);
      let centerX = 0;
      let centerY = 0;
      let size = 1;
      for (let depth = 1; depth <= activeDepth; depth += 1) {
        const corner = Math.min(3, Math.floor(randomFor(index, depth, 0x7e419d) * 4));
        centerX += (corner & 1 ? 1 : -1) * size;
        centerY += (corner & 2 ? 1 : -1) * size;
        size *= 0.5;
      }

      const bar = Math.min(2, Math.floor(randomFor(index, 0, 0x2a69d5) * 3));
      const amount = randomFor(index, 0, 0xf41783) * 2 - 1;
      if (bar === 0) {
        points[index] = { x: centerX + amount * size, y: centerY };
      } else {
        points[index] = {
          x: centerX + (bar === 1 ? -size : size),
          y: centerY + amount * size,
        };
      }
    }
    return points;
  }

  function sierpinskiCarpetPoints(depth) {
    const offsets = [
      [-1, -1], [0, -1], [1, -1],
      [-1, 0], [1, 0],
      [-1, 1], [0, 1], [1, 1],
    ];
    const points = new Array(PARTICLE_COUNT);
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      let x = 0;
      let y = 0;
      let scale = 1;
      for (let level = 0; level < depth; level += 1) {
        scale /= 3;
        const choice = Math.min(7, Math.floor(randomFor(index, level, 0x9c71e5) * 8));
        x += offsets[choice][0] * scale;
        y += offsets[choice][1] * scale;
      }
      x += (randomFor(index, 10, 0xa6c2d9) * 2 - 1) * scale * 0.46;
      y += (randomFor(index, 11, 0x73e51b) * 2 - 1) * scale * 0.46;
      points[index] = { x, y };
    }
    return points;
  }

  function apollonianCircles(circleCount) {
    const tau = Math.PI * 2;
    const bend = 1 + 2 / Math.sqrt(3);
    const radius = 1 / bend;
    const offset = 1 - radius;
    const outer = { k: -1, x: 0, y: 0, r: 1, index: 0, parentIndex: 0 };
    const inner = [0, 1, 2].map((index) => ({
      k: bend,
      x: offset * Math.cos(-Math.PI / 2 + (tau * index) / 3),
      y: offset * Math.sin(-Math.PI / 2 + (tau * index) / 3),
      r: radius,
      index: index + 1,
      parentIndex: 0,
    }));
    const circles = [outer, ...inner];
    const gaps = [];
    let serial = 0;

    function reflectedCircle(a, b, c, old) {
      const k = 2 * (a.k + b.k + c.k) - old.k;
      const weightedX = 2 * (a.k * a.x + b.k * b.x + c.k * c.x) - old.k * old.x;
      const weightedY = 2 * (a.k * a.y + b.k * b.y + c.k * c.y) - old.k * old.y;
      return { k, x: weightedX / k, y: weightedY / k, r: Math.abs(1 / k) };
    }

    function addGap(a, b, c, old) {
      const candidate = reflectedCircle(a, b, c, old);
      if (candidate.k <= 0 || candidate.r < 0.000001
          || !Number.isFinite(candidate.x + candidate.y + candidate.r)) return;
      gaps.push({ a, b, c, old, candidate, serial });
      serial += 1;
    }

    addGap(inner[0], inner[1], inner[2], outer);
    addGap(outer, inner[1], inner[2], inner[0]);
    addGap(outer, inner[0], inner[2], inner[1]);
    addGap(outer, inner[0], inner[1], inner[2]);

    while (circles.length < circleCount && gaps.length) {
      gaps.sort((left, right) => right.candidate.r - left.candidate.r || left.serial - right.serial);
      const gap = gaps.shift();
      const circle = gap.candidate;
      const parent = [gap.a, gap.b, gap.c]
        .filter((candidate) => candidate.k > 0 && candidate.r > circle.r)
        .sort((left, right) => right.r - left.r || left.index - right.index)[0];
      circle.index = circles.length;
      circle.parentIndex = parent?.index ?? 0;
      circles.push(circle);
      addGap(gap.b, gap.c, circle, gap.a);
      addGap(gap.a, gap.c, circle, gap.b);
      addGap(gap.a, gap.b, circle, gap.c);
    }
    return circles;
  }

  function finalisePrebuiltStages(pointSets) {
    const full = normaliseAndOrder(pointSets[pointSets.length - 1]);
    const residualFractions = [0.06, 0.08, 0.12, 0.18];
    const stages = pointSets.slice(0, -1).map((points, stageIndex) => {
      const target = normaliseAndOrder(points, full.order).target;
      const residual = residualFractions[stageIndex] || 0;
      for (let offset = 0; offset < target.length; offset += 1) {
        target[offset] = mix(target[offset], full.target[offset], residual);
      }
      return target;
    });
    stages.push(full.target);
    stages.push(full.target);
    return stages;
  }

  function apollonianStages(circleLimits) {
    const circles = apollonianCircles(circleLimits[circleLimits.length - 1]);
    const minimum = 6;
    const remaining = PARTICLE_COUNT - minimum * circles.length;
    const weights = circles.map((circle, index) => (
      Math.pow(circle.r, 0.82) * (index === 0 ? 0.42 : 1)
    ));
    const weightSum = weights.reduce((sum, value) => sum + value, 0);
    const exact = weights.map((weight) => (remaining * weight) / weightSum);
    const counts = exact.map((value) => minimum + Math.floor(value));
    let left = PARTICLE_COUNT - counts.reduce((sum, value) => sum + value, 0);
    const order = circles.map((_, index) => index).sort((a, b) => (
      (exact[b] % 1) - (exact[a] % 1) || a - b
    ));
    for (let index = 0; index < left; index += 1) counts[order[index]] += 1;

    const pointSets = circleLimits.map(() => new Array(PARTICLE_COUNT));
    let particle = 0;
    for (let circleIndex = 0; circleIndex < circles.length; circleIndex += 1) {
      const circle = circles[circleIndex];
      const phase = randomFor(circleIndex, 0, 0xa90117) * Math.PI * 2;
      for (let local = 0; local < counts[circleIndex]; local += 1) {
        const angle = phase + (local / counts[circleIndex]) * Math.PI * 2;
        for (let stageIndex = 0; stageIndex < circleLimits.length; stageIndex += 1) {
          const activeLimit = circleLimits[stageIndex];
          let activeIndex = circleIndex;
          while (activeIndex >= activeLimit) {
            const parentIndex = circles[activeIndex].parentIndex;
            if (parentIndex === activeIndex) break;
            activeIndex = parentIndex;
          }
          const activeCircle = circles[activeIndex];
          pointSets[stageIndex][particle] = {
            x: activeCircle.x + Math.cos(angle) * activeCircle.r,
            y: activeCircle.y + Math.sin(angle) * activeCircle.r,
          };
        }
        particle += 1;
      }
    }
    return finalisePrebuiltStages(pointSets);
  }

  // Diffusion-limited aggregation (Witten and Sander, 1981). Grains walk at
  // random and stick where they touch. One grain grows into a branching tree.
  function brownianStages(limits) {
    const nodeCount = Math.round(PARTICLE_COUNT * 0.5);
    const size = 1024;
    const middle = size / 2;
    const grid = new Int32Array(size * size).fill(-1);
    const coarse = new Uint8Array(128 * 128);
    const x = new Float32Array(nodeCount);
    const y = new Float32Array(nodeCount);
    const parent = new Int32Array(nodeCount);
    let draws = 0;
    const random = () => hash32(Math.imul(draws++, 0x9e3779b1) ^ 0x3c6ef372) / 4294967296;
    const occupy = (index) => {
      const i = Math.round(x[index] + middle);
      const j = Math.round(y[index] + middle);
      grid[j * size + i] = index;
      for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) {
        const c = clamp((i >> 3) + a, 0, 127);
        const d = clamp((j >> 3) + b, 0, 127);
        coarse[d * 128 + c] = 1;
      }
    };
    occupy(0);
    let reach = 1;
    for (let index = 1; index < nodeCount; index += 1) {
      const start = reach + 6;
      let angle = random() * Math.PI * 2;
      let px = Math.cos(angle) * start;
      let py = Math.sin(angle) * start;
      for (;;) {
        const far = Math.hypot(px, py);
        if (far > start * 1.6 + 30) {
          // A walk that leaves comes back on the circle around the cluster.
          angle = Math.atan2(py, px) + 2 * Math.atan((far - start) / (far + start) * Math.tan((random() - 0.5) * Math.PI));
          px = Math.cos(angle) * start;
          py = Math.sin(angle) * start;
          continue;
        }
        const i = Math.round(px + middle);
        const j = Math.round(py + middle);
        let step = 1;
        if (far > reach + 4) step = Math.max(1, far - reach - 2);
        else if (!coarse[(j >> 3) * 128 + (i >> 3)]) step = 7;
        else {
          let hit = -1;
          let nearest = 2.9;
          for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) {
            const other = grid[(j + b) * size + i + a];
            if (other < 0) continue;
            const distance = (px - x[other]) ** 2 + (py - y[other]) ** 2;
            if (distance < nearest) { nearest = distance; hit = other; }
          }
          if (hit >= 0) {
            const length = Math.sqrt(nearest) || 1;
            const k = Math.max(1.02, Math.min(1.3, length)) / length;
            x[index] = x[hit] + (px - x[hit]) * k;
            y[index] = y[hit] + (py - y[hit]) * k;
            parent[index] = hit;
            break;
          }
        }
        angle = random() * Math.PI * 2;
        px += Math.cos(angle) * step;
        py += Math.sin(angle) * step;
      }
      occupy(index);
      reach = Math.max(reach, Math.hypot(x[index], y[index]));
      if (reach > middle - 20) reach = middle - 20;
    }
    // Branches that carry more of the tree are thicker.
    const mass = new Float32Array(nodeCount).fill(1);
    for (let index = nodeCount - 1; index > 0; index -= 1) mass[parent[index]] += mass[index];
    const weight = new Float64Array(nodeCount);
    let total = 0;
    for (let index = 0; index < nodeCount; index += 1) {
      total += mass[index] ** 0.62 - 0.9;
      weight[index] = total;
    }
    const extra = PARTICLE_COUNT - nodeCount;
    const owner = new Int32Array(PARTICLE_COUNT);
    let cursor = 0;
    for (let particle = 0; particle < PARTICLE_COUNT; particle += 1) {
      if (particle < nodeCount) owner[particle] = particle;
      else {
        const goal = ((particle - nodeCount + 0.5) / extra) * total;
        while (weight[cursor] < goal) cursor += 1;
        owner[particle] = cursor;
      }
    }
    const pointSets = limits.map((limit) => {
      const last = Math.max(3, Math.round(limit * nodeCount));
      return Array.from(owner, (node, particle) => {
        let at = node;
        while (at >= last) at = parent[at];
        const width = limit < 0.01 ? 0.7 : 0.16 * Math.min(12, mass[node]) ** 0.5 + 0.11 * Math.log2(1 + mass[at] * limit);
        const turn = randomFor(particle, 0, 0x71c3) * Math.PI * 2;
        const spread = width * Math.sqrt(randomFor(particle, 1, 0x71c3)) * (particle < nodeCount && limit > 0.01 ? 0.35 : 1);
        return { x: x[at] + Math.cos(turn) * spread, y: y[at] + Math.sin(turn) * spread };
      });
    });
    return finalisePrebuiltStages(pointSets);
  }

  function measureFormation(target) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const offset = index * 2;
      minX = Math.min(minX, target[offset]);
      maxX = Math.max(maxX, target[offset]);
      minY = Math.min(minY, target[offset + 1]);
      maxY = Math.max(maxY, target[offset + 1]);
    }
    return { width: maxX - minX, height: maxY - minY };
  }

  function formationFrame(index) {
    const metric = formationMetrics[index];
    const setting = formationSettings[index] || {};
    const rotate = setting.rotateOnWide === true && width > height * 1.12;
    const sourceWidth = rotate ? metric.height : metric.width;
    const sourceHeight = rotate ? metric.width : metric.height;
    const readableWidthScale = (width * 0.92) / Math.max(0.0001, sourceWidth);
    const readableHeightScale = (height * 0.88) / Math.max(0.0001, sourceHeight);
    const readableScale = Math.min(readableWidthScale, readableHeightScale);
    const coverScale = Math.max(
      (width * 1.06) / Math.max(0.0001, sourceWidth),
      (height * 1.06) / Math.max(0.0001, sourceHeight),
    );
    const finalScale = Math.min(
      coverScale,
      readableScale * 1.65,
      Math.max(readableScale * 1.2, Math.sqrt(readableScale * coverScale) * 1.08),
    );
    return { rotate, readableScale, finalScale };
  }

  function formationTransform(index, recursiveScale = 1) {
    const frame = formationFrame(index);
    const physicalScale = frame.readableScale * recursiveScale;
    return {
      rotate: frame.rotate,
      scaleX: (physicalScale * 2) / width,
      scaleY: (physicalScale * 2) / height,
      driftX: Math.sin(simulationTime * 0.09 + index * 2.1) * 0.055,
      driftY: Math.cos(simulationTime * 0.07 + index * 1.7) * 0.038,
    };
  }

  function stageScaleFor(formationIndex, stageIndex) {
    const scales = formationSettings[formationIndex]?.stageScales || DEFAULT_STAGE_SCALES;
    if (stageIndex === scales.length - 1) {
      const frame = formationFrame(formationIndex);
      return frame.finalScale / Math.max(0.0001, frame.readableScale);
    }
    return scales[Math.min(scales.length - 1, stageIndex)] ?? 1;
  }

  function assembledState(formationIndex) {
    const finalStage = formations[formationIndex].length - 1;
    const finalScale = stageScaleFor(formationIndex, finalStage);
    return {
      current: formationIndex,
      mode: 'hold',
      fromFormation: formationIndex,
      toFormation: formationIndex,
      fromStage: finalStage,
      toStage: finalStage,
      fromScale: finalScale,
      toScale: finalScale,
      blend: 0,
    };
  }

  function waitingState(preferredFormation) {
    for (let offset = 0; offset < formations.length; offset += 1) {
      const candidate = (preferredFormation - offset + formations.length) % formations.length;
      if (formations[candidate]) return { ...assembledState(candidate), waiting: true };
    }
    return null;
  }

  function stateForCurrentViewport(state) {
    return {
      ...state,
      fromScale: stageScaleFor(state.fromFormation, state.fromStage),
      toScale: stageScaleFor(state.toFormation, state.toStage),
    };
  }

  function buildCurveState(state) {
    if (state.mode !== 'build') return null;
    const stages = formations[state.current];
    const finalStage = stages.length - 1;
    const previousStage = Math.max(0, state.fromStage - 1);
    const followingStage = Math.min(finalStage, state.toStage + 1);
    const amount = state.blend;
    const amountSquared = amount * amount;
    const amountCubed = amountSquared * amount;
    const incomingTension = state.fromStage === 0 ? 0 : CURVE_TENSION;
    const outgoingTension = state.toStage === finalStage ? 0 : CURVE_TENSION;
    return {
      previousTarget: stages[previousStage],
      followingTarget: stages[followingStage],
      previousTransform: formationTransform(
        state.current,
        stageScaleFor(state.current, previousStage),
      ),
      followingTransform: formationTransform(
        state.current,
        stageScaleFor(state.current, followingStage),
      ),
      h00: 2 * amountCubed - 3 * amountSquared + 1,
      h10: (amountCubed - 2 * amountSquared + amount) * incomingTension,
      h01: -2 * amountCubed + 3 * amountSquared,
      h11: (amountCubed - amountSquared) * outgoingTension,
    };
  }

  function particleTransitionBlend(state, seed) {
    if (state.mode !== 'transition') return state.blend;
    return smoother(clamp((state.blend - seed * 0.08) / 0.92, 0, 1));
  }

  function snapToState(state = formationState()) {
    const fromTarget = formations[state.fromFormation][state.fromStage];
    const toTarget = formations[state.toFormation][state.toStage];
    const fromTransform = formationTransform(state.fromFormation, state.fromScale);
    const toTransform = formationTransform(state.toFormation, state.toScale);
    const buildCurve = buildCurveState(state);
    for (let particle = 0; particle < PARTICLE_COUNT; particle += 1) {
      const offset = particle * 2;
      const fromSourceX = fromTarget[offset];
      const fromSourceY = fromTarget[offset + 1];
      const toSourceX = toTarget[offset];
      const toSourceY = toTarget[offset + 1];
      const fromX = (fromTransform.rotate ? fromSourceY : fromSourceX)
        * fromTransform.scaleX + fromTransform.driftX;
      const fromY = (fromTransform.rotate ? -fromSourceX : fromSourceY)
        * fromTransform.scaleY + fromTransform.driftY;
      const toX = (toTransform.rotate ? toSourceY : toSourceX)
        * toTransform.scaleX + toTransform.driftX;
      const toY = (toTransform.rotate ? -toSourceX : toSourceY)
        * toTransform.scaleY + toTransform.driftY;
      if (buildCurve) {
        const previousSourceX = buildCurve.previousTarget[offset];
        const previousSourceY = buildCurve.previousTarget[offset + 1];
        const followingSourceX = buildCurve.followingTarget[offset];
        const followingSourceY = buildCurve.followingTarget[offset + 1];
        const previousX = (
          buildCurve.previousTransform.rotate ? previousSourceY : previousSourceX
        ) * buildCurve.previousTransform.scaleX + buildCurve.previousTransform.driftX;
        const previousY = (
          buildCurve.previousTransform.rotate ? -previousSourceX : previousSourceY
        ) * buildCurve.previousTransform.scaleY + buildCurve.previousTransform.driftY;
        const followingX = (
          buildCurve.followingTransform.rotate ? followingSourceY : followingSourceX
        ) * buildCurve.followingTransform.scaleX + buildCurve.followingTransform.driftX;
        const followingY = (
          buildCurve.followingTransform.rotate ? -followingSourceX : followingSourceY
        ) * buildCurve.followingTransform.scaleY + buildCurve.followingTransform.driftY;
        positions[offset] = buildCurve.h00 * fromX
          + buildCurve.h10 * (toX - previousX)
          + buildCurve.h01 * toX
          + buildCurve.h11 * (followingX - fromX);
        positions[offset + 1] = buildCurve.h00 * fromY
          + buildCurve.h10 * (toY - previousY)
          + buildCurve.h01 * toY
          + buildCurve.h11 * (followingY - fromY);
      } else {
        const blend = particleTransitionBlend(state, seeds[particle]);
        positions[offset] = mix(fromX, toX, blend);
        positions[offset + 1] = mix(fromY, toY, blend);
      }
      velocities[offset] = 0;
      velocities[offset + 1] = 0;
    }
    positionsReady = true;
  }

  function createShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader) || 'Unknown shader error';
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }

  function createWebGLRenderer(gl) {
    const vertexSource = `
      precision highp float;
      attribute vec2 a_position;
      attribute float a_seed;
      uniform vec2 u_pointer;
      uniform vec2 u_resolution;
      uniform float u_pointer_active;
      uniform float u_hold_radius;
      uniform float u_dpr;
      uniform float u_time;
      uniform float u_glow_pass;
      varying float v_seed;
      varying float v_hover;
      varying float v_glow;

      void main() {
        vec2 pixelDelta = (a_position - u_pointer) * u_resolution * 0.5;
        float pointerDistance = length(pixelDelta);
        v_hover = u_pointer_active * (1.0 - smoothstep(u_hold_radius * 0.45, u_hold_radius, pointerDistance));
        v_seed = a_seed;
        v_glow = u_glow_pass;
        float pulse = 0.92 + 0.08 * sin(u_time * 0.8 + a_seed * 37.0);
        float baseSize = mix(1.65, 3.65, fract(a_seed * 19.71)) * pulse;
        baseSize *= 1.0 + v_hover * 0.72;
        gl_PointSize = baseSize * u_dpr * mix(1.0, 3.8, u_glow_pass);
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

    const fragmentSource = `
      precision mediump float;
      uniform float u_dark_theme;
      uniform float u_monochrome_palette;
      uniform float u_blue_palette;
      uniform vec3 u_green_tone_low;
      uniform vec3 u_green_tone_mid;
      uniform vec3 u_green_tone_high;
      varying float v_seed;
      varying float v_hover;
      varying float v_glow;

      void main() {
        vec2 point = gl_PointCoord * 2.0 - 1.0;
        float radiusSquared = dot(point, point);
        if (radiusSquared > 1.0) discard;

        float tone = fract(v_seed * 8.173);
        vec3 brandForest = vec3(0.000, 0.471, 0.294);
        vec3 softForestMetal = u_green_tone_low;
        vec3 paleForestMetal = u_green_tone_mid;
        vec3 limePearl = u_green_tone_high;
        vec3 ink = vec3(0.106, 0.098, 0.090);
        vec3 graphite = vec3(0.271, 0.255, 0.239);
        vec3 titanium = vec3(0.467, 0.451, 0.427);
        vec3 greenDarkBase = tone < 0.34 ? softForestMetal : (tone < 0.67 ? paleForestMetal : limePearl);
        vec3 greenLightBase = tone < 0.34 ? ink : (tone < 0.67 ? graphite : titanium);
        vec3 greenBase = mix(greenLightBase, greenDarkBase, u_dark_theme);

        vec3 blackChrome = vec3(0.080, 0.078, 0.075);
        vec3 monoGraphite = vec3(0.250, 0.245, 0.235);
        vec3 monoTitanium = vec3(0.455, 0.447, 0.431);
        vec3 gunmetal = vec3(0.330, 0.324, 0.312);
        vec3 silver = vec3(0.630, 0.618, 0.594);
        vec3 paleSilver = vec3(0.850, 0.835, 0.804);
        vec3 monoLightBase = tone < 0.34 ? blackChrome : (tone < 0.67 ? monoGraphite : monoTitanium);
        vec3 monoDarkBase = tone < 0.34 ? gunmetal : (tone < 0.67 ? silver : paleSilver);
        vec3 monoBase = mix(monoLightBase, monoDarkBase, u_dark_theme);

        vec3 blueBlackChrome = vec3(0.063, 0.090, 0.125);
        vec3 blueSteel = vec3(0.169, 0.231, 0.306);
        vec3 blueTitanium = vec3(0.337, 0.412, 0.494);
        vec3 stormSteel = vec3(0.243, 0.325, 0.420);
        vec3 mineralSilver = vec3(0.471, 0.569, 0.678);
        vec3 iceSteel = vec3(0.737, 0.784, 0.831);
        vec3 blueLightBase = tone < 0.34 ? blueBlackChrome : (tone < 0.67 ? blueSteel : blueTitanium);
        vec3 blueDarkBase = tone < 0.34 ? stormSteel : (tone < 0.67 ? mineralSilver : iceSteel);
        vec3 blueBase = mix(blueLightBase, blueDarkBase, u_dark_theme);
        vec3 base = mix(mix(greenBase, monoBase, u_monochrome_palette), blueBase, u_blue_palette);

        if (v_glow > 0.5) {
          float glow = pow(1.0 - radiusSquared, 2.8);
          gl_FragColor = vec4(base, glow * (0.008 + v_hover * 0.05) * u_dark_theme);
          return;
        }

        float normalZ = sqrt(max(0.0, 1.0 - radiusSquared));
        vec3 normal = normalize(vec3(point.x, -point.y, normalZ));
        vec3 light = normalize(vec3(-0.62, 0.72, 0.84));
        float diffuse = max(dot(normal, light), 0.0);
        float specularPower = mix(mix(24.0, 28.0, u_monochrome_palette), 27.0, u_blue_palette);
        float fresnelPower = mix(mix(2.2, 2.4, u_monochrome_palette), 2.35, u_blue_palette);
        float specular = pow(max(dot(reflect(-light, normal), vec3(0.0, 0.0, 1.0)), 0.0), specularPower);
        float fresnel = pow(1.0 - normalZ, fresnelPower);
        float environmentBand = 0.5 + 0.5 * sin((normal.y + v_seed) * 13.0);
        vec3 colour = base * (0.24 + diffuse * 0.72);
        vec3 neutralSpecular = mix(vec3(0.76, 0.74, 0.70), vec3(0.97, 0.96, 0.94), u_dark_theme);
        vec3 blueSpecular = mix(vec3(0.78, 0.84, 0.91), vec3(0.96, 0.98, 1.0), u_dark_theme);
        colour += mix(neutralSpecular, blueSpecular, u_blue_palette) * specular * mix(0.72, 0.98, u_dark_theme);
        vec3 greenEnvironment = mix(mix(graphite, brandForest, environmentBand), mix(softForestMetal, paleForestMetal, environmentBand), u_dark_theme);
        vec3 monoEnvironment = mix(mix(monoGraphite, monoTitanium, environmentBand), mix(gunmetal, paleSilver, environmentBand), u_dark_theme);
        vec3 blueEnvironment = mix(mix(blueSteel, blueTitanium, environmentBand), mix(stormSteel, iceSteel, environmentBand), u_dark_theme);
        vec3 environment = mix(mix(greenEnvironment, monoEnvironment, u_monochrome_palette), blueEnvironment, u_blue_palette);
        float fresnelStrength = mix(0.18, 0.26, u_dark_theme);
        fresnelStrength = mix(fresnelStrength, mix(0.18, 0.20, u_dark_theme), u_monochrome_palette);
        fresnelStrength = mix(fresnelStrength, mix(0.16, 0.22, u_dark_theme), u_blue_palette);
        colour += environment * fresnel * fresnelStrength;
        vec3 greenHover = mix(ink, vec3(1.0), u_dark_theme);
        vec3 monoHover = mix(monoGraphite, vec3(1.0), u_dark_theme);
        vec3 blueHover = mix(vec3(0.094, 0.153, 0.224), vec3(0.902, 0.937, 0.973), u_dark_theme);
        vec3 hoverTarget = mix(mix(greenHover, monoHover, u_monochrome_palette), blueHover, u_blue_palette);
        float hoverStrength = mix(mix(0.20, 0.18, u_monochrome_palette), 0.18, u_blue_palette);
        colour = mix(colour, hoverTarget, v_hover * hoverStrength);
        float alpha = (1.0 - smoothstep(0.72, 1.0, radiusSquared)) * mix(0.82 + normalZ * 0.15, 0.66 + normalZ * 0.28, u_dark_theme);
        gl_FragColor = vec4(colour, alpha);
      }
    `;

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program) || 'Unknown program link error';
      gl.deleteProgram(program);
      throw new Error(message);
    }

    const exposedBuffer = external && gl.createBuffer();
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions.byteLength, gl.DYNAMIC_DRAW);

    const seedBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);

    const locations = {
      position: gl.getAttribLocation(program, 'a_position'),
      seed: gl.getAttribLocation(program, 'a_seed'),
      pointer: gl.getUniformLocation(program, 'u_pointer'),
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      pointerActive: gl.getUniformLocation(program, 'u_pointer_active'),
      holdRadius: gl.getUniformLocation(program, 'u_hold_radius'),
      dpr: gl.getUniformLocation(program, 'u_dpr'),
      time: gl.getUniformLocation(program, 'u_time'),
      glowPass: gl.getUniformLocation(program, 'u_glow_pass'),
      darkTheme: gl.getUniformLocation(program, 'u_dark_theme'),
      monochromePalette: gl.getUniformLocation(program, 'u_monochrome_palette'),
      bluePalette: gl.getUniformLocation(program, 'u_blue_palette'),
      greenToneLow: gl.getUniformLocation(program, 'u_green_tone_low'),
      greenToneMid: gl.getUniformLocation(program, 'u_green_tone_mid'),
      greenToneHigh: gl.getUniformLocation(program, 'u_green_tone_high'),
    };

    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    return {
      resize() {
        gl.viewport(0, 0, canvas.width, canvas.height);
      },
      draw(size = 1, hover = 1, exposed = null) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);

        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
        gl.enableVertexAttribArray(locations.position);
        gl.vertexAttribPointer(locations.position, 2, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
        gl.enableVertexAttribArray(locations.seed);
        gl.vertexAttribPointer(locations.seed, 1, gl.FLOAT, false, 0, 0);

        if (exposed) {
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, exposedBuffer);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, exposed, gl.STREAM_DRAW);
        }
        gl.uniform2f(locations.pointer, pointer.x, pointer.y);
        gl.uniform2f(locations.resolution, width, height);
        gl.uniform1f(locations.pointerActive, pointer.active ? hover : 0);
        gl.uniform1f(locations.holdRadius, LOCAL_HOLD_RADIUS);
        gl.uniform1f(locations.dpr, dpr * size);
        gl.uniform1f(locations.time, simulationTime);
        const greenToneMaterial = activeGreenToneMaterial();
        gl.uniform3f(
          locations.greenToneLow,
          greenToneMaterial.low[0] / 255,
          greenToneMaterial.low[1] / 255,
          greenToneMaterial.low[2] / 255,
        );
        gl.uniform3f(
          locations.greenToneMid,
          greenToneMaterial.mid[0] / 255,
          greenToneMaterial.mid[1] / 255,
          greenToneMaterial.mid[2] / 255,
        );
        gl.uniform3f(
          locations.greenToneHigh,
          greenToneMaterial.high[0] / 255,
          greenToneMaterial.high[1] / 255,
          greenToneMaterial.high[2] / 255,
        );
        gl.uniform1f(locations.darkTheme, document.documentElement.dataset.theme === 'dark' ? 1 : 0);
        gl.uniform1f(locations.monochromePalette, document.documentElement.dataset.palette === 'mono' ? 1 : 0);
        gl.uniform1f(locations.bluePalette, document.documentElement.dataset.palette === 'blue' ? 1 : 0);

        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(locations.glowPass, 1);
        if (exposed) gl.drawElements(gl.POINTS, exposed.length, gl.UNSIGNED_SHORT, 0);
        else gl.drawArrays(gl.POINTS, 0, PARTICLE_COUNT);

        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(locations.glowPass, 0);
        if (exposed) gl.drawElements(gl.POINTS, exposed.length, gl.UNSIGNED_SHORT, 0);
        else gl.drawArrays(gl.POINTS, 0, PARTICLE_COUNT);
      },
    };
  }

  function initialiseRenderer() {
    const options = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    };
    const gl = canvas.getContext('webgl', options) || canvas.getContext('experimental-webgl', options);
    if (gl) {
      renderer = createWebGLRenderer(gl);
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        initialiseFallback('Fractal field · static after graphics reset');
        resize();
        setPaused(true, false);
      });
      return;
    }

    initialiseFallback('Sierpiński triangle · static fallback');
  }

  function initialiseFallback(status) {
    if (!fallbackContext) {
      const replacement = document.createElement('canvas');
      replacement.setAttribute('aria-hidden', 'true');
      canvas.replaceWith(replacement);
      canvas = replacement;
      fallbackContext = canvas.getContext('2d', { alpha: true });
    }
    renderer = null;
    toggle.disabled = true;
    toggle.setAttribute('aria-label', `Static ${particleCountSpoken}`);
    actionText.textContent = 'Static';
    updateStatus(status);
  }

  function resize() {
    const rect = field.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.25 : 1.75);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    renderer?.resize();
    if (!fieldReady) return;
    if (!positionsReady || paused || (!renderer && fallbackContext)) {
      if (pausedState) pausedState = stateForCurrentViewport(pausedState);
      snapToState(pausedState || formationState());
    }
    render();
  }

  function updateStatus(value) {
    if (external || value === currentStatus) return;
    currentStatus = value;
    stateText.textContent = value;
  }

  function formationState() {
    const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const scrollProgress = external ? 0 : clamp(window.scrollY / scrollable, 0, 1);
    const journey = (
      initialFormationIndex + simulationTime / SHAPE_SECONDS + scrollProgress * 0.22
    ) % formations.length;
    const current = Math.floor(journey);
    const next = (current + 1) % formations.length;
    const phase = (journey - current) * SHAPE_SECONDS;
    if (!formations[current]) return waitingState(current);
    const finalStage = formations[current].length - 1;
    const seedScale = stageScaleFor(current, 0);

    if (phase < SEED_HOLD_SECONDS) {
      return {
        current,
        mode: 'seed',
        fromFormation: current,
        toFormation: current,
        fromStage: 0,
        toStage: 0,
        fromScale: seedScale,
        toScale: seedScale,
        blend: 0,
      };
    }

    if (phase < SEED_HOLD_SECONDS + BUILD_SECONDS) {
      const build = clamp((phase - SEED_HOLD_SECONDS) / BUILD_SECONDS, 0, 1);
      const stageJourney = build * finalStage;
      const fromStage = Math.min(finalStage, Math.floor(stageJourney));
      const toStage = Math.min(finalStage, fromStage + 1);
      const localProgress = stageJourney - fromStage;
      return {
        current,
        mode: 'build',
        fromFormation: current,
        toFormation: current,
        fromStage,
        toStage,
        fromScale: stageScaleFor(current, fromStage),
        toScale: stageScaleFor(current, toStage),
        blend: localProgress,
      };
    }

    if (phase < SEED_HOLD_SECONDS + BUILD_SECONDS + FULL_HOLD_SECONDS) {
      const finalScale = stageScaleFor(current, finalStage);
      return {
        current,
        mode: 'hold',
        fromFormation: current,
        toFormation: current,
        fromStage: finalStage,
        toStage: finalStage,
        fromScale: finalScale,
        toScale: finalScale,
        blend: 0,
      };
    }

    const transition = clamp(
      (phase - SEED_HOLD_SECONDS - BUILD_SECONDS - FULL_HOLD_SECONDS) / TRANSITION_SECONDS,
      0,
      1,
    );
    if (!formations[next]) return { ...assembledState(current), waiting: true };
    return {
      current,
      mode: 'transition',
      fromFormation: current,
      toFormation: next,
      fromStage: finalStage,
      toStage: 0,
      fromScale: stageScaleFor(current, finalStage),
      toScale: stageScaleFor(next, 0),
      blend: transition,
    };
  }

  function updatePhysics(deltaSeconds, now) {
    const step = Math.min(2, deltaSeconds * 60);
    const previousSimulationTime = simulationTime;
    simulationTime += deltaSeconds;
    let state = formationState();
    if (!state) return;
    if (state.waiting) {
      simulationTime = previousSimulationTime;
      state = formationState() || state;
      if (state.waiting) state = { ...state, waiting: false };
    }
    const fromTarget = formations[state.fromFormation][state.fromStage];
    const toTarget = formations[state.toFormation][state.toStage];
    const fromTransform = formationTransform(state.fromFormation, state.fromScale);
    const toTransform = formationTransform(state.toFormation, state.toScale);
    const buildCurve = buildCurveState(state);
    const transitionEnergy = Math.sin(state.blend * Math.PI);
    const damping = Math.pow(state.mode === 'transition' ? 0.86 : 0.88, step);
    const spring = state.mode === 'transition' ? 0.024 : 0.018;
    const curveTimeSin = Math.sin(simulationTime * 0.72);
    const curveTimeCos = Math.cos(simulationTime * 0.72);
    const flowXTimeSin = Math.sin(simulationTime * 0.17);
    const flowXTimeCos = Math.cos(simulationTime * 0.17);
    const flowYTimeSin = Math.sin(simulationTime * 0.19);
    const flowYTimeCos = Math.cos(simulationTime * 0.19);
    let heldCount = 0;

    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const offset = index * 2;
      const seed = seeds[index];
      const fromSourceX = fromTarget[offset];
      const fromSourceY = fromTarget[offset + 1];
      const toSourceX = toTarget[offset];
      const toSourceY = toTarget[offset + 1];
      const fromX = (fromTransform.rotate ? fromSourceY : fromSourceX)
        * fromTransform.scaleX + fromTransform.driftX;
      const fromY = (fromTransform.rotate ? -fromSourceX : fromSourceY)
        * fromTransform.scaleY + fromTransform.driftY;
      const toX = (toTransform.rotate ? toSourceY : toSourceX)
        * toTransform.scaleX + toTransform.driftX;
      const toY = (toTransform.rotate ? -toSourceX : toSourceY)
        * toTransform.scaleY + toTransform.driftY;
      let targetX;
      let targetY;
      if (buildCurve) {
        const previousSourceX = buildCurve.previousTarget[offset];
        const previousSourceY = buildCurve.previousTarget[offset + 1];
        const followingSourceX = buildCurve.followingTarget[offset];
        const followingSourceY = buildCurve.followingTarget[offset + 1];
        const previousX = (
          buildCurve.previousTransform.rotate ? previousSourceY : previousSourceX
        ) * buildCurve.previousTransform.scaleX + buildCurve.previousTransform.driftX;
        const previousY = (
          buildCurve.previousTransform.rotate ? -previousSourceX : previousSourceY
        ) * buildCurve.previousTransform.scaleY + buildCurve.previousTransform.driftY;
        const followingX = (
          buildCurve.followingTransform.rotate ? followingSourceY : followingSourceX
        ) * buildCurve.followingTransform.scaleX + buildCurve.followingTransform.driftX;
        const followingY = (
          buildCurve.followingTransform.rotate ? -followingSourceX : followingSourceY
        ) * buildCurve.followingTransform.scaleY + buildCurve.followingTransform.driftY;
        targetX = buildCurve.h00 * fromX
          + buildCurve.h10 * (toX - previousX)
          + buildCurve.h01 * toX
          + buildCurve.h11 * (followingX - fromX);
        targetY = buildCurve.h00 * fromY
          + buildCurve.h10 * (toY - previousY)
          + buildCurve.h01 * toY
          + buildCurve.h11 * (followingY - fromY);
      } else {
        const blend = particleTransitionBlend(state, seed);
        targetX = mix(fromX, toX, blend);
        targetY = mix(fromY, toY, blend);
      }
      const dx = targetX - positions[offset];
      const dy = targetY - positions[offset + 1];

      if (pointer.active) {
        const pixelX = (positions[offset] - pointer.x) * width * 0.5;
        const pixelY = (positions[offset + 1] - pointer.y) * height * 0.5;
        const distanceSquared = pixelX * pixelX + pixelY * pixelY;

        if (distanceSquared < LOCAL_HOLD_RADIUS * LOCAL_HOLD_RADIUS) {
          velocities[offset] *= Math.pow(0.22, step);
          velocities[offset + 1] *= Math.pow(0.22, step);
          heldCount += 1;
          continue;
        }

        if (distanceSquared < CURIOSITY_RADIUS * CURIOSITY_RADIUS) {
          const distance = Math.max(1, Math.sqrt(distanceSquared));
          const influence = 1 - (distance - LOCAL_HOLD_RADIUS) / (CURIOSITY_RADIUS - LOCAL_HOLD_RADIUS);
          velocities[offset] += (-pixelY / height) * influence * 0.0015 * step;
          velocities[offset + 1] += (pixelX / width) * influence * 0.0015 * step;
        }
      }

      const motionOffset = index * 6;
      const curve = (
        motionBasis[motionOffset] * curveTimeCos
        + motionBasis[motionOffset + 1] * curveTimeSin
      ) * transitionEnergy * 0.025;
      const flowX = (
        motionBasis[motionOffset + 2] * flowXTimeCos
        - motionBasis[motionOffset + 3] * flowXTimeSin
      ) * 0.000035;
      const flowY = (
        motionBasis[motionOffset + 4] * flowYTimeCos
        + motionBasis[motionOffset + 5] * flowYTimeSin
      ) * 0.000035;
      velocities[offset] = velocities[offset] * damping + (dx - dy * curve) * spring * step + flowX * step;
      velocities[offset + 1] = velocities[offset + 1] * damping + (dy + dx * curve) * spring * step + flowY * step;
      positions[offset] += velocities[offset] * step;
      positions[offset + 1] += velocities[offset + 1] * step;
    }

    if (now - lastStatusUpdate > 180) {
      lastStatusUpdate = now;
      if (heldCount > 0) {
        updateStatus(`Holding ${heldCount.toLocaleString('en-GB')} pearls`);
      } else if (state.mode === 'seed') {
        updateStatus(`${shapeNames[state.current]} · seed`);
      } else if (state.mode === 'build') {
        updateStatus(`${shapeNames[state.current]} · recursing ${state.toStage + 1}/${formations[state.current].length}`);
      } else if (state.mode === 'hold') {
        updateStatus(`${shapeNames[state.current]} · assembled`);
      } else {
        updateStatus(`${shapeNames[state.toFormation]} · forming`);
      }
    }
  }

  function renderFallback() {
    if (!fallbackContext) return;
    fallbackContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    fallbackContext.clearRect(0, 0, width, height);
    const darkTheme = document.documentElement.dataset.theme === 'dark';
    const monochromePalette = document.documentElement.dataset.palette === 'mono';
    const bluePalette = document.documentElement.dataset.palette === 'blue';
    const greenToneMaterial = activeGreenToneMaterial();
    const greenDarkColours = [greenToneMaterial.low, greenToneMaterial.mid, greenToneMaterial.high]
      .map((colour, index) => `rgba(${colour.join(',')},${['.66', '.62', '.56'][index]})`);
    fallbackContext.globalCompositeOperation = darkTheme ? 'lighter' : 'source-over';
    const colours = bluePalette
      ? (darkTheme
        ? ['rgba(62,83,107,.68)', 'rgba(120,145,173,.64)', 'rgba(188,200,212,.58)']
        : ['rgba(16,23,32,.72)', 'rgba(43,59,78,.66)', 'rgba(86,105,126,.60)'])
      : monochromePalette
        ? (darkTheme
        ? ['rgba(84,83,80,.64)', 'rgba(161,158,151,.6)', 'rgba(217,213,205,.56)']
        : ['rgba(20,20,19,.72)', 'rgba(64,62,60,.66)', 'rgba(116,114,110,.6)'])
        : (darkTheme
          ? greenDarkColours
          : ['rgba(27,25,23,.70)', 'rgba(69,65,61,.64)', 'rgba(119,115,109,.58)']);
    for (let tone = 0; tone < 3; tone += 1) {
      fallbackContext.fillStyle = colours[tone];
      for (let index = tone; index < PARTICLE_COUNT; index += 3) {
        const offset = index * 2;
        const x = (positions[offset] * 0.5 + 0.5) * width;
        const y = (1 - (positions[offset + 1] * 0.5 + 0.5)) * height;
        fallbackContext.fillRect(x, y, 1.35, 1.35);
      }
    }
    fallbackContext.globalCompositeOperation = 'source-over';
  }

  function render() {
    if (renderer) renderer.draw();
    else renderFallback();
  }

  function frame(now) {
    if (!fieldReady || paused || document.hidden || !renderer) return;
    const deltaSeconds = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 1 / 60;
    lastFrame = now;
    updatePhysics(deltaSeconds, now);
    render();
    rafId = requestAnimationFrame(frame);
  }

  function updateToggle() {
    if (!fieldReady) {
      toggle.disabled = true;
      toggle.setAttribute('aria-pressed', 'false');
      toggle.setAttribute('aria-label', `Preparing the ${particleCountSpoken}`);
      actionText.textContent = 'Preparing';
      return;
    }
    if (!renderer) {
      toggle.disabled = true;
      toggle.setAttribute('aria-pressed', 'false');
      toggle.setAttribute('aria-label', `Static ${particleCountSpoken}`);
      actionText.textContent = 'Static';
      return;
    }
    toggle.disabled = false;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', `${paused ? 'Resume' : 'Pause'} the ${particleCountSpoken}`);
    actionText.textContent = paused ? 'Resume' : 'Pause';
  }

  function setPaused(nextPaused, persist, stateOverride = null) {
    paused = nextPaused;
    pausedState = paused && fieldReady ? (stateOverride || formationState()) : null;
    if (persist) {
      explicitPreference = paused ? 'paused' : 'running';
      try {
        localStorage.setItem(STORAGE_KEY, explicitPreference);
      } catch (_) {
        // Motion preference still applies for this visit when storage is unavailable.
      }
    }
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    lastFrame = 0;
    if (!paused) requestRemainingFormations();
    updateToggle();
    if (!fieldReady) return;
    if (!renderer) {
      paused = true;
      render();
      return;
    }
    if (paused) {
      snapToState(pausedState);
      render();
      updateStatus(`${shapeNames[pausedState.current]} · paused`);
    } else if (renderer && !document.hidden) {
      rafId = requestAnimationFrame(frame);
    }
  }

  function readMotionPreference() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'paused' || stored === 'running') explicitPreference = stored;
    } catch (_) {
      explicitPreference = null;
    }
    return explicitPreference ? explicitPreference === 'paused' : motionQuery.matches;
  }

  const formationDefinitions = [
    {
      name: 'Sierpiński triangle',
      makePoints: sierpinskiPoints,
      levels: [1, 2, 4, 7, 11],
    },
    {
      name: 'Koch snowflake',
      makePoints: kochSnowflakePoints,
      levels: [0, 1, 2, 4, 6],
    },
    {
      name: 'Apollonian gasket',
      levels: [4, 12, 40, 128, 420],
      makeStages: () => apollonianStages([4, 12, 40, 128, 420]),
    },
    {
      name: 'Binary canopy',
      makePoints: binaryCanopyPoints,
      levels: [0, 2, 4, 7, 10],
      rotateOnWide: true,
    },
    {
      name: 'Sierpiński carpet',
      makePoints: sierpinskiCarpetPoints,
      levels: [1, 2, 3, 5, 8],
    },
    {
      name: 'Hilbert curve',
      makePoints: hilbertPoints,
      levels: [1, 2, 3, 4, 6],
    },
    {
      name: 'Recursive H-tree',
      makePoints: hTreePoints,
      levels: [0, 1, 2, 4, 5],
    },
    {
      name: 'Gosper flowsnake',
      makePoints: gosperPoints,
      levels: [1, 2, 3, 4, 5],
    },
    {
      name: 'Sierpiński arrowhead',
      makePoints: sierpinskiArrowheadPoints,
      levels: [0, 2, 4, 6, 8],
      rotateOnWide: true,
    },
    {
      name: 'Barnsley fern',
      makePoints: barnsleyPoints,
      levels: [2, 4, 7, 11, 18],
      rotateOnWide: true,
    },
    {
      name: 'Heighway dragon',
      makePoints: heighwayPoints,
      levels: [2, 5, 8, 11, 14],
      rotateOnWide: true,
    },
    {
      name: 'Filled Julia · Basilica',
      levels: [4, 7, 13, 25, 50],
      makeStages: () => juliaConnectedStages(
        -1,
        0,
        0,
        {
          criticalPeriod: 2,
          bounds: [-1.75, 1.75, -1.25, 1.25],
          attractionRadius: 0.07,
          salt: 0x1ba51c,
        },
      ),
      stageScales: [0.2, 0.4, 0.63, 0.84, 1, 1],
    },
    {
      // Film only: replaces the Douady rabbit, which looked like the rosette.
      name: 'Brownian tree',
      levels: [0.0035, 0.024, 0.11, 0.38, 1],
      makeStages: () => brownianStages([0.0035, 0.024, 0.11, 0.38, 1]),
    },
    {
      name: 'Filled Julia · Period-4 rosette',
      levels: [4, 7, 13, 25, 50],
      makeStages: () => juliaConnectedStages(
        0.282271390766914,
        0.530060617578526,
        -8 * Math.PI / 180,
        {
          criticalPeriod: 4,
          bounds: [-1.6, 1.55, -1.35, 1.85],
          attractionRadius: 0.055,
          salt: 0x4e0517,
        },
      ),
      stageScales: [0.2, 0.4, 0.63, 0.84, 1, 1],
    },
  ];
  shapeNames = formationDefinitions.map((definition) => definition.name);
  formationSettings = formationDefinitions.map((definition) => ({
    rotateOnWide: definition.rotateOnWide === true,
    stageScales: definition.stageScales || DEFAULT_STAGE_SCALES,
  }));

  function normalisePathname(pathname) {
    const trimmed = String(pathname || '/').replace(/^\/+|\/+$/g, '');
    return trimmed ? `/${trimmed}/` : '/';
  }

  function initialFormationIndexForPath(pathname) {
    // Keep the primary routes intentionally distinct. This lets each page enter
    // through its own part of the same deterministic formation journey rather
    // than resetting to the Sierpiński triangle on every navigation.
    const primaryRoutes = {
      '/': 0,
      '/about/': 2,
      '/work/': 5,
      '/interests/': 4,
      '/writing/': 7,
      '/research/': 11,
    };
    const path = normalisePathname(pathname);
    if (Object.prototype.hasOwnProperty.call(primaryRoutes, path)) {
      return primaryRoutes[path];
    }

    // Detail pages retain a stable, path-derived entry point without needing a
    // central list whenever a new section is added.
    let pathHash = 2166136261;
    for (let index = 0; index < path.length; index += 1) {
      pathHash ^= path.charCodeAt(index);
      pathHash = Math.imul(pathHash, 16777619);
    }
    return hash32(pathHash) % formationDefinitions.length;
  }

  const initialFormationIndex = IS_GENERATION_WORKER
    ? 0
    : initialFormationIndexForPath(external ? '/' : window.location.pathname);

  function generateFormation(index) {
    const definition = formationDefinitions[index];
    const stages = definition.makeStages
      ? definition.makeStages()
      : makeFormationStages(definition.makePoints, definition.levels);
    return {
      index,
      name: definition.name,
      stages,
      metric: measureFormation(stages[stages.length - 1]),
    };
  }

  if (IS_GENERATION_WORKER) {
    const generated = new Set();
    let workerInitialFormationIndex = 0;

    function validFormationIndex(value) {
      const requested = Number(value);
      if (!Number.isInteger(requested)) return 0;
      return ((requested % formationDefinitions.length) + formationDefinitions.length)
        % formationDefinitions.length;
    }

    function postFormation(index) {
      if (generated.has(index)) return;
      const result = generateFormation(index);
      generated.add(index);
      const buffers = [...new Set(result.stages.map((stage) => stage.buffer))];
      self.postMessage({ type: 'formation', ...result }, buffers);
    }

    function generateRemaining() {
      for (let index = 0; index < formationDefinitions.length; index += 1) {
        postFormation(index);
      }
      self.postMessage({ type: 'complete' });
    }

    self.addEventListener('message', (event) => {
      const message = event.data || {};
      try {
        if (message.type === 'init') {
          PARTICLE_COUNT = Math.max(1, Number(message.particleCount) || DEFAULT_PARTICLE_COUNT);
          workerInitialFormationIndex = validFormationIndex(message.initialFormationIndex);
          postFormation(workerInitialFormationIndex);
          if (message.generateRest === true) generateRemaining();
        } else if (message.type === 'generate-rest') {
          generateRemaining();
        }
      } catch (error) {
        self.postMessage({
          type: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      }
    });
    return;
  }

  formations = new Array(formationDefinitions.length).fill(null);
  formationMetrics = new Array(formationDefinitions.length).fill(null);
  for (let index = 0; index < PARTICLE_COUNT; index += 1) {
    seeds[index] = hash32(index + 101) / 4294967296;
    const motionOffset = index * 6;
    motionBasis[motionOffset] = Math.sin(seeds[index] * 41);
    motionBasis[motionOffset + 1] = Math.cos(seeds[index] * 41);
    motionBasis[motionOffset + 2] = Math.cos(seeds[index] * 83);
    motionBasis[motionOffset + 3] = Math.sin(seeds[index] * 83);
    motionBasis[motionOffset + 4] = Math.sin(seeds[index] * 71);
    motionBasis[motionOffset + 5] = Math.cos(seeds[index] * 71);
  }

  function acceptFormation(result) {
    const { index, stages, metric } = result;
    if (!Number.isInteger(index) || index < 0 || index >= formations.length || !stages?.length) return;
    formations[index] = stages;
    formationMetrics[index] = metric;
    if (external) {
      fieldReady = true;
      pending[index].resolve();
      return;
    }
    if (index !== initialFormationIndex || fieldReady) return;

    fieldReady = true;
    const shouldPause = paused || !renderer;
    const initialState = shouldPause ? assembledState(initialFormationIndex) : null;
    paused = shouldPause;
    pausedState = initialState;
    resize();
    setPaused(shouldPause, false, initialState);
  }

  function generateSynchronously(includeRest) {
    if (!formations[initialFormationIndex]) {
      acceptFormation(generateFormation(initialFormationIndex));
    }
    if (includeRest) {
      for (let index = 0; index < formationDefinitions.length; index += 1) {
        if (!formations[index]) acceptFormation(generateFormation(index));
      }
    }
  }

  function requestRemainingFormations() {
    if (restGenerationRequested) return;
    restGenerationRequested = true;
    if (generationWorker) {
      generationWorker.postMessage({ type: 'generate-rest' });
    } else {
      generateSynchronously(true);
    }
  }

  function startFormationGeneration(generateRest) {
    restGenerationRequested = generateRest;
    if (typeof Worker !== 'undefined') {
      try {
        generationWorker = new Worker(workerURL);
        generationWorker.addEventListener('message', (event) => {
          const message = event.data || {};
          if (message.type === 'formation') {
            acceptFormation(message);
          } else if (message.type === 'error') {
            generationWorker?.terminate();
            generationWorker = null;
            generateSynchronously(restGenerationRequested);
          }
        });
        generationWorker.addEventListener('error', () => {
          generationWorker?.terminate();
          generationWorker = null;
          generateSynchronously(restGenerationRequested);
        }, { once: true });
        generationWorker.postMessage({
          type: 'init',
          particleCount: PARTICLE_COUNT,
          generateRest,
          initialFormationIndex,
        });
        return;
      } catch (_) {
        generationWorker = null;
      }
    }
    generateSynchronously(generateRest);
  }

  try {
    initialiseRenderer();
  } catch (_) {
    initialiseFallback('Sierpiński triangle · static fallback');
  }

  const pending = external && shapeNames.map(() => {
    let resolve;
    const ready = new Promise(done => { resolve = done; });
    return { ready, resolve };
  });
  if (external) {
    paused = true;
    window.__field = {
      names: shapeNames, seconds: SHAPE_SECONDS, count: PARTICLE_COUNT,
      pathIndex: initialFormationIndexForPath, positions, seeds,
      // The rest of the figures is only computed when a page needs it.
      ready(index) {
        if (!formations[index]) requestRemainingFormations();
        return pending[index].ready;
      },
      available: index => Boolean(formations[index]),
      // Centre and half size of the first piece on the screen.
      seedBox(index) {
        const m = measureFormation(formations[index][0]);
        const f = formationTransform(index, stageScaleFor(index, 0));
        const w = f.rotate ? m.height : m.width;
        const h = f.rotate ? m.width : m.height;
        return [f.driftX, f.driftY, w * 0.5 * f.scaleX, h * 0.5 * f.scaleY];
      },
      get animated() { return Boolean(renderer); },
      snap(time) {
        simulationTime = time;
        snapToState();
      },
      step(time, delta, now) {
        simulationTime = time - delta;
        updatePhysics(delta, now);
      },
      paint(time, size = 1, hover = 1, exposed = null) {
        simulationTime = time;
        if (renderer) renderer.draw(size, hover, exposed);
        else renderFallback();
      },
      resize() { fieldReady = false; resize(); fieldReady = true; },
    };
    resize();
    startFormationGeneration(false);
  }

  if (!external) toggle.addEventListener('click', () => setPaused(!paused, true));
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    pointer.active = true;
    pointer.x = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointer.y = 1 - (event.clientY / Math.max(1, window.innerHeight)) * 2;
  }, { passive: true });
  window.addEventListener('pointerleave', () => {
    pointer.active = false;
  }, { passive: true });
  window.addEventListener('blur', () => {
    pointer.active = false;
  });
  if (external) return;
  window.addEventListener('site-theme-change', () => {
    if (fieldReady) render();
  });
  window.addEventListener('site-green-tone-change', () => {
    if (fieldReady) render();
  });
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      lastFrame = 0;
    } else if (fieldReady && !paused && renderer) {
      rafId = requestAnimationFrame(frame);
    }
  });
  motionQuery.addEventListener?.('change', (event) => {
    if (explicitPreference !== null) return;
    const stateOverride = event.matches && fieldReady
      ? assembledState(formationState().current)
      : null;
    setPaused(event.matches, false, stateOverride);
  });

  const startPaused = readMotionPreference() || !renderer;
  paused = startPaused;
  resize();
  updateToggle();
  startFormationGeneration(!startPaused && Boolean(renderer));
})();
