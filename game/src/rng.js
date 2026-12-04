// Seeded randomness (splitmix32): the same seed always builds the same star system,
// which is what makes the screenshot scenes repeatable.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x9e3779b9) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    z = (z ^ (z >>> 15)) >>> 0;
    return z / 4294967296;
  };
}

/** Pick one element of `list` using `rand`. */
export function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

/** A value in [min, max) from `rand`. */
export function range(rand, min, max) {
  return min + rand() * (max - min);
}
