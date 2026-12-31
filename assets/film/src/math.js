export const TAU = 2*Math.PI;
export const clamp = x => Math.max(0, Math.min(1, x));
export function hash(i, salt = 0) {
  let a = Math.imul(i+1, 0x9e3779b1) ^ Math.imul(salt+73, 0x85ebca77);
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}

// Counting sort in a Hilbert atlas. Stable indices within each small cell.
const atlas = new Uint16Array(65536);
for (let i = 0; i < atlas.length; i++) {
  let x = i & 255, y = i >> 8, d = 0;
  for (let s = 128; s; s >>= 1) {
    const u = x&s ? 1 : 0, v = y&s ? 1 : 0;
    d += s*s*((3*u)^v);
    if (!v) {
      if (u) { x = 255-x; y = 255-y; }
      [x,y] = [y,x];
    }
  }
  atlas[i] = d;
}
export function ordered(data, stride, offset = 0) {
  const keys = new Uint16Array(data.length/stride), count = new Uint32Array(65536);
  for (let i = 0; i < keys.length; ++i) {
    const k = i*stride+offset;
    const x = Math.min(255, Math.max(0, 128+data[k]*110))|0;
    const y = Math.min(255, Math.max(0, 128+data[k+1]*110))|0;
    count[keys[i] = atlas[x+(y<<8)]]++;
  }
  let sum = 0;
  for (let i = 0; i < count.length; i++) {
    const n = count[i];
    count[i] = sum;
    sum += n;
  }
  const sorted = new Float32Array(data.length);
  for (let i = 0; i < keys.length; ++i) {
    let j = count[keys[i]]++*stride;
    for (let k = 0; k < stride; ++k) sorted[j++] = data[i*stride+k];
  }
  // Slow devices draw only the first part of the list. Deal the sorted list
  // into 64 hands, so that every first part covers the whole shape.
  const dealt = new Float32Array(data.length), n = keys.length;
  let at = 0;
  for (let hand = 0; hand < 64; ++hand)
    for (let i = hand*39%64; i < n; i += 64, at += stride)
      dealt.set(sorted.subarray(i*stride, (i+1)*stride), at);
  return dealt;
}
