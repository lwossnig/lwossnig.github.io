import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../assets/js/fractal.js', import.meta.url), 'utf8');
const particleCount = Number.parseInt(process.argv[2] || '1200', 10);
assert(Number.isInteger(particleCount) && particleCount > 0, 'particle count must be a positive integer');
const expectedJuliaNames = [
  'Filled Julia · Basilica',
  'Filled Julia · Douady rabbit',
  'Filled Julia · Period-4 rosette',
];

function generate() {
  const messages = [];
  let messageListener = null;
  const self = {
    postMessage(message, transferables = []) {
      assert.equal(
        new Set(transferables).size,
        transferables.length,
        'worker transfer list contains a duplicate buffer',
      );
      messages.push(structuredClone(message, { transfer: transferables }));
    },
    addEventListener(type, listener) {
      if (type === 'message') messageListener = listener;
    },
  };
  const context = vm.createContext({ self });
  vm.runInContext(source, context, { filename: 'assets/js/fractal.js' });
  assert.equal(typeof messageListener, 'function', 'worker message listener was not registered');
  messageListener({
    data: { type: 'init', particleCount, generateRest: true },
  });
  return { messages, messageListener };
}

function stageHash(stage) {
  return createHash('sha256')
    .update(Buffer.from(stage.buffer, stage.byteOffset, stage.byteLength))
    .digest('hex');
}

function juliaStructureMetrics(stage) {
  const angleBins = Array.from({ length: 36 }, () => new Set());
  const occupiedCells = new Set();
  let centralPoints = 0;
  for (let offset = 0; offset < stage.length; offset += 2) {
    const x = stage[offset];
    const y = stage[offset + 1];
    const angle = (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2);
    const angleIndex = Math.min(35, Math.floor(angle / (Math.PI * 2) * 36));
    const radiusIndex = Math.min(23, Math.floor(Math.hypot(x, y) / Math.SQRT2 * 24));
    angleBins[angleIndex].add(radiusIndex);
    const gridX = Math.min(39, Math.floor((x + 1) * 20));
    const gridY = Math.min(39, Math.floor((y + 1) * 20));
    occupiedCells.add(`${gridX},${gridY}`);
    if (Math.hypot(x, y) < 0.5) centralPoints += 1;
  }
  return {
    occupiedCells: occupiedCells.size,
    layeredAngles: angleBins.filter((bins) => bins.size >= 8).length,
    centralFraction: centralPoints / (stage.length / 2),
  };
}

function pointConnectivity(stage) {
  const pointCount = stage.length / 2;
  const radius = 1.75 / Math.sqrt(pointCount);
  const radiusSquared = radius * radius;
  const parent = new Int32Array(pointCount);
  const componentSizes = new Uint32Array(pointCount);
  const degrees = new Uint16Array(pointCount);
  const buckets = new Map();
  const find = (value) => {
    let root = value;
    while (parent[root] !== root) root = parent[root];
    while (parent[value] !== value) {
      const next = parent[value];
      parent[value] = root;
      value = next;
    }
    return root;
  };
  const union = (left, right) => {
    let leftRoot = find(left);
    let rightRoot = find(right);
    if (leftRoot === rightRoot) return;
    if (componentSizes[leftRoot] < componentSizes[rightRoot]) {
      [leftRoot, rightRoot] = [rightRoot, leftRoot];
    }
    parent[rightRoot] = leftRoot;
    componentSizes[leftRoot] += componentSizes[rightRoot];
  };

  for (let point = 0; point < pointCount; point += 1) {
    parent[point] = point;
    componentSizes[point] = 1;
    const x = stage[point * 2];
    const y = stage[point * 2 + 1];
    const cellX = Math.floor((x + 1) / radius);
    const cellY = Math.floor((y + 1) / radius);
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const neighbours = buckets.get(`${cellX + dx},${cellY + dy}`);
        if (!neighbours) continue;
        for (const neighbour of neighbours) {
          const deltaX = x - stage[neighbour * 2];
          const deltaY = y - stage[neighbour * 2 + 1];
          if (deltaX * deltaX + deltaY * deltaY > radiusSquared) continue;
          union(point, neighbour);
          degrees[point] += 1;
          degrees[neighbour] += 1;
        }
      }
    }
    const key = `${cellX},${cellY}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(point);
    else buckets.set(key, [point]);
  }

  let largest = 0;
  let isolated = 0;
  for (let point = 0; point < pointCount; point += 1) {
    if (parent[point] === point) largest = Math.max(largest, componentSizes[point]);
    if (degrees[point] === 0) isolated += 1;
  }
  return { largestShare: largest / pointCount, isolatedShare: isolated / pointCount };
}

function stageMotion(from, to) {
  const distances = [];
  const horizontalDistances = [];
  let horizontalCrossings = 0;
  for (let offset = 0; offset < from.length; offset += 2) {
    distances.push(Math.hypot(to[offset] - from[offset], to[offset + 1] - from[offset + 1]));
    horizontalDistances.push(Math.abs(to[offset] - from[offset]));
    if (Math.abs(from[offset]) > 0.02 && Math.abs(to[offset]) > 0.02
        && Math.sign(from[offset]) !== Math.sign(to[offset])) horizontalCrossings += 1;
  }
  distances.sort((left, right) => left - right);
  horizontalDistances.sort((left, right) => left - right);
  return {
    mean: distances.reduce((sum, distance) => sum + distance, 0) / distances.length,
    p90: distances[Math.floor(distances.length * 0.9)],
    p90Horizontal: horizontalDistances[Math.floor(horizontalDistances.length * 0.9)],
    horizontalCrossingFraction: horizontalCrossings / distances.length,
  };
}

function validateFormation(message) {
  assert.equal(message.stages.length, 6, `${message.name}: expected six stages`);
  assert.strictEqual(
    message.stages[4],
    message.stages[5],
    `${message.name}: final assembled stage should be reused for the hold`,
  );

  message.stages.forEach((stage, stageIndex) => {
    assert.equal(
      Object.prototype.toString.call(stage),
      '[object Float32Array]',
      `${message.name}: stage ${stageIndex} must be a Float32Array`,
    );
    assert.equal(
      stage.length,
      particleCount * 2,
      `${message.name}: stage ${stageIndex} has the wrong particle count`,
    );
    for (let offset = 0; offset < stage.length; offset += 1) {
      assert(Number.isFinite(stage[offset]), `${message.name}: non-finite coordinate`);
      assert(Math.abs(stage[offset]) <= 1.00001, `${message.name}: coordinate escaped framing`);
    }
  });

  const finalStage = message.stages[4];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let offset = 0; offset < finalStage.length; offset += 2) {
    minX = Math.min(minX, finalStage[offset]);
    maxX = Math.max(maxX, finalStage[offset]);
    minY = Math.min(minY, finalStage[offset + 1]);
    maxY = Math.max(maxY, finalStage[offset + 1]);
  }
  const width = maxX - minX;
  const height = maxY - minY;
  assert(Math.abs(width - message.metric.width) < 0.00001, `${message.name}: width metric drift`);
  assert(Math.abs(height - message.metric.height) < 0.00001, `${message.name}: height metric drift`);
  assert(Math.max(width, height) > 1.99, `${message.name}: final stage does not fill its frame`);

  if (!expectedJuliaNames.includes(message.name)) return;
  // Final targets are Hilbert-ordered for smooth cross-shape morphs, so array
  // adjacency no longer represents adjacency in the source geometry.
  const unique = new Set();
  for (let offset = 0; offset < finalStage.length; offset += 2) {
    unique.add(`${Math.round(finalStage[offset] * 1e5)},${Math.round(finalStage[offset + 1] * 1e5)}`);
  }
  assert(
    unique.size >= particleCount * 0.82,
    `${message.name}: final structure collapsed onto too few points (${unique.size}/${particleCount})`,
  );
  const structure = juliaStructureMetrics(finalStage);
  assert(
    structure.layeredAngles >= 5 && structure.centralFraction >= 0.05,
    `${message.name}: final stage is missing internal layers`,
  );
  message.stages.slice(0, 5).forEach((stage, stageIndex) => {
    const connectivity = pointConnectivity(stage);
    assert(
      connectivity.largestShare >= 0.95 && connectivity.isolatedShare <= 0.01,
      `${message.name}: stage ${stageIndex} is not one connected pearl body`,
    );
  });
  message.stages.slice(0, 4).forEach((stage, stageIndex) => {
    const motion = stageMotion(stage, message.stages[stageIndex + 1]);
    assert(
      motion.p90 <= 0.2 && motion.p90Horizontal <= 0.16,
      `${message.name}: stage ${stageIndex} moves pearls too far across the frame`,
    );
    assert(
      motion.horizontalCrossingFraction <= 0.02,
      `${message.name}: stage ${stageIndex} swaps too many pearls left-to-right`,
    );
  });
  for (let stageIndex = 0; stageIndex < 4; stageIndex += 1) {
    assert.notEqual(
      stageHash(message.stages[stageIndex]),
      stageHash(message.stages[stageIndex + 1]),
      `${message.name}: adjacent recursive stages are identical`,
    );
  }
}

const firstRun = generate();
const formationMessages = firstRun.messages.filter((message) => message.type === 'formation');
assert.equal(formationMessages.length, 15, 'expected fifteen generated formations');
assert.deepEqual(
  formationMessages.map((message) => message.index),
  Array.from({ length: 15 }, (_, index) => index),
  'formations arrived out of sequence',
);
assert.equal(
  firstRun.messages.filter((message) => message.type === 'complete').length,
  1,
  'worker did not complete exactly once',
);
assert.equal(
  firstRun.messages.filter((message) => message.type === 'error').length,
  0,
  'worker reported a generation error',
);
formationMessages.forEach(validateFormation);

const beforeRepeat = firstRun.messages.filter((message) => message.type === 'formation').length;
firstRun.messageListener({ data: { type: 'generate-rest' } });
assert.equal(
  firstRun.messages.filter((message) => message.type === 'formation').length,
  beforeRepeat,
  'repeat generation emitted duplicate formations',
);

const secondRun = generate();
const secondJulia = secondRun.messages
  .filter((message) => message.type === 'formation' && expectedJuliaNames.includes(message.name));
const firstJulia = formationMessages.filter((message) => expectedJuliaNames.includes(message.name));
assert.equal(firstJulia.length, expectedJuliaNames.length, 'missing Julia formations');
assert.equal(secondJulia.length, expectedJuliaNames.length, 'second run is missing Julia formations');
assert.equal(
  new Set(firstJulia.map((message) => stageHash(message.stages[4]))).size,
  expectedJuliaNames.length,
  'Julia formations are not geometrically distinct',
);
for (let index = 0; index < firstJulia.length; index += 1) {
  assert.equal(
    stageHash(firstJulia[index].stages[4]),
    stageHash(secondJulia[index].stages[4]),
    `${firstJulia[index].name}: generation is not deterministic`,
  );
}

console.log(`Validated ${formationMessages.length} deterministic pearl formations, including ${expectedJuliaNames.length} Julia sets.`);
