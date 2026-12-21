"use strict";
const el = (id) => document.getElementById(id);
const names = { astar: "A*", bfs: "BFS", dfs: "DFS" };
const notes = {
  astar:
    "Balances moves taken with the remaining tile distances. Finds a shortest path.",
  bfs: "Explores one depth at a time. Finds a shortest path, sometimes after expanding many boards.",
  dfs: "Follows one branch before trying another. Paths can be very long. Use the slider to skip ahead.",
};
let initial = el("entry").value,
  board = initial,
  moves = 0,
  timer,
  worker,
  results = {},
  path,
  step = 0,
  origin;
function display() {
  const gap = board.indexOf("0");
  el("moves").textContent = moves + " manual move" + (moves === 1 ? "" : "s");
  el("board").replaceChildren(
    ...[...board].map((digit, j) => {
      if (digit === "0") return document.createElement("i");
      const tile = document.createElement("button");
      tile.textContent = digit;
      const allowed =
        Math.abs(j - gap) === 3 ||
        (Math.abs(j - gap) === 1 && Math.floor(j / 3) === Math.floor(gap / 3));
      tile.dataset.move = allowed ? "yes" : "no";
      tile.setAttribute("aria-disabled", String(!allowed));
      tile.onclick = () => {
        if (!allowed) return;
        const next = [...board];
        next[gap] = digit;
        next[j] = "0";
        clearSearch();
        board = next.join("");
        moves++;
        display();
        el("notice").textContent =
          board === goal
            ? "Solved! Shuffle to play again."
            : "Choose a green tile to move it.";
        el("board").children[gap].focus({ preventScroll: true });
      };
      return tile;
    }),
  );
}
function pause() {
  clearInterval(timer);
  timer = null;
  el("play").textContent = "Play";
}
function clearSearch() {
  pause();
  if (worker) worker.terminate();
  worker = null;
  results = {};
  path = null;
  el("playback").hidden = true;
  stats();
}
function start(value) {
  clearSearch();
  initial = board = value;
  moves = 0;
  el("entry").value = value;
  display();
  el("notice").textContent =
    board === goal ? "Already solved!" : "Tap a green tile to move it.";
}
function stats() {
  el("stats").replaceChildren(
    ...Object.keys(names).map((key) => {
      const tr = document.createElement("tr"),
        r = results[key];
      const b = document.createElement("button");
      b.textContent = names[key];
      b.disabled = !r || !!worker;
      b.onclick = () => select(key);
      tr.insertCell().append(b);
      if (r && r.path === path) tr.className = "active";
      for (const v of r
        ? [r.path.length - 1, r.expanded, r.ms.toFixed(2)]
        : ["—", "—", "—"])
        tr.insertCell().textContent = v;
      return tr;
    }),
  );
}
function seek(i) {
  step = Math.max(0, Math.min(path.length - 1, i));
  board = path[step];
  display();
  el("positionSlider").value = step;
  el("position").textContent = step + " / " + (path.length - 1);
  el("prev").disabled = step === 0;
  el("next").disabled = step === path.length - 1;
  el("notice").textContent =
    board === goal
      ? "Solved!"
      : "Solution playback · " + names[el("method").value];
  if (step === path.length - 1) pause();
}
function play() {
  if (timer) return pause();
  if (step === path.length - 1) seek(0);
  el("play").textContent = "Pause";
  timer = setInterval(() => seek(step + 1), path.length > 100 ? 80 : 380);
}
function select(key) {
  pause();
  el("method").value = key;
  hint();
  path = results[key].path;
  el("playback").hidden = false;
  el("positionSlider").max = path.length - 1;
  el("play").disabled = path.length === 1;
  seek(0);
  stats();
}
function run(all) {
  const key = el("method").value;
  if (path) board = origin;
  clearSearch();
  origin = board;
  display();
  const todo = all ? Object.keys(names) : [key];
  const fail = () => {
    clearSearch();
    el("notice").textContent =
      "Search unavailable. Open the hosted demo or use a local web server.";
  };
  try {
    worker = new Worker("search.js");
  } catch {
    return fail();
  }
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    results[data.method] = data;
    if (todo.length) {
      stats();
      advance();
      return;
    }
    worker.terminate();
    worker = null;
    select(key);
    if (
      !all &&
      path.length > 1 &&
      path.length < 80 &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      play();
  };
  function advance() {
    const method = todo.shift();
    el("notice").textContent = "Running " + names[method] + "…";
    worker.postMessage({ board: origin, method });
  }
  advance();
}
function hint() {
  el("hint").textContent = notes[el("method").value];
}
el("method").onchange = () => {
  const k = el("method").value;
  if (results[k] && !worker) select(k);
  else {
    if (path) board = origin;
    clearSearch();
    display();
    hint();
    el("notice").textContent = "Ready to search.";
  }
};
el("solve").onclick = () => run(false);
el("compare").onclick = () => run(true);
el("play").onclick = play;
el("prev").onclick = () => {
  pause();
  seek(step - 1);
};
el("next").onclick = () => {
  pause();
  seek(step + 1);
};
el("positionSlider").oninput = (e) => {
  pause();
  seek(Number(e.target.value));
};
el("reset").onclick = () => start(initial);
el("shuffle").onclick = () => {
  let next = goal,
    prev,
    limit = 200;
  do {
    const choices = neighbors(next).filter((x) => x !== prev);
    prev = next;
    next = choices[Math.floor(Math.random() * choices.length)];
  } while (manhattan(next) < 10 && --limit);
  if (!limit) next = "867254301";
  start(next);
};
document.querySelector("form").onsubmit = (e) => {
  e.preventDefault();
  const value = el("entry").value.replace(/[\s,]/g, "");
  if (!solvable(value)) {
    pause();
    el("notice").textContent = "Use each digit 0–8 once in a solvable order.";
    return;
  }
  start(value);
};
hint();
start(initial);
