"use strict";
// A board is a nine-character string. 0 represents the empty square.
const goal = "123456780";
function neighbors(state) {
  const i = state.indexOf("0");
  return [-3, 3, -1, 1]
    .map((d) => i + d)
    .filter(
      (j) =>
        j >= 0 &&
        j < 9 &&
        (Math.abs(i - j) === 3 || Math.floor(j / 3) === Math.floor(i / 3)),
    )
    .map((j) => {
      const a = [...state];
      [a[i], a[j]] = [a[j], a[i]];
      return a.join("");
    });
}
function solvable(state) {
  if ([...state].sort().join("") !== "012345678") return false;
  let inversions = 0;
  for (let i = 0; i < 8; i++)
    for (let j = i + 1; j < 9; j++)
      if (state[j] !== "0" && state[i] > state[j]) inversions++;
  return inversions % 2 === 0;
}
function manhattan(state) {
  let total = 0;
  for (let i = 0; i < 9; i++) {
    const j = Number(state[i]) - 1;
    if (j >= 0)
      total +=
        Math.abs((i % 3) - (j % 3)) +
        Math.abs(Math.floor(i / 3) - Math.floor(j / 3));
  }
  return total;
}
// Stable search order matches the Python heap (f, distance, board).
function before(a, b) {
  return (
    a.f < b.f || (a.f === b.f && (a.g < b.g || (a.g === b.g && a.id < b.id)))
  );
}
function push(heap, x) {
  let i = heap.length;
  while (i) {
    const parent = (i - 1) >> 1;
    if (!before(x, heap[parent])) break;
    heap[i] = heap[parent];
    i = parent;
  }
  heap[i] = x;
}
function pop(heap) {
  const top = heap[0],
    end = heap.pop();
  if (heap.length) {
    let i = 0;
    while (i * 2 + 1 < heap.length) {
      let j = i * 2 + 1;
      if (j + 1 < heap.length && before(heap[j + 1], heap[j])) j++;
      if (!before(heap[j], end)) break;
      heap[i] = heap[j];
      i = j;
    }
    heap[i] = end;
  }
  return top;
}
function solve(initial, method) {
  if (!solvable(initial))
    throw Error("Enter a solvable permutation of the nine tiles.");
  const informed = method === "astar";
  const queue = [{ id: initial, g: 0, f: 0 }],
    parent = new Map([[initial, null]]),
    best = new Map([[initial, 0]]);
  let head = 0,
    expanded = 0;
  while (head < queue.length) {
    const { id, g } = informed
      ? pop(queue)
      : method === "dfs"
        ? queue.pop()
        : queue[head++];
    if (g !== best.get(id)) continue;
    if (id === goal) {
      const path = [];
      for (let s = id; s !== null; s = parent.get(s)) path.push(s);
      return { path: path.reverse(), expanded };
    }
    expanded++;
    for (const next of neighbors(id)) {
      if (best.has(next) && (!informed || best.get(next) <= g + 1)) continue;
      parent.set(next, id);
      best.set(next, g + 1);
      if (informed)
        push(queue, { id: next, g: g + 1, f: g + 1 + manhattan(next) });
      else queue.push({ id: next, g: g + 1 });
    }
  }
  throw Error("Could not find a solution.");
}
if (typeof module !== "undefined")
  module.exports = { goal, solve, neighbors, solvable, manhattan };
if (typeof importScripts === "function")
  self.onmessage = ({ data }) => {
    const start = performance.now();
    const result = solve(data.board, data.method);
    self.postMessage({
      ...result,
      ms: performance.now() - start,
      method: data.method,
    });
  };
