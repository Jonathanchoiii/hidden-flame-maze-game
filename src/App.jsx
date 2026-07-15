import { useMemo, useRef, useState } from "react";
import mascot from "./assets/xiaotanhuo.png";

const BOARD_SIZE = 10;
const REWARD_COUNT = 5;
const MIN_ROUTE_LENGTH = 30;
const MAX_ROUTE_LENGTH = 58;
const MAX_ROUTE_ATTEMPTS = 700;
const WALL_COLOR = "rgba(0, 0, 0, 0.8)";

const fallbackRoute = [
  [0, 0],
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 3],
  [1, 4],
  [1, 5],
  [2, 5],
  [2, 6],
  [2, 7],
  [2, 8],
  [3, 8],
  [3, 9],
  [4, 9],
  [4, 8],
  [4, 7],
  [4, 6],
  [4, 5],
  [4, 4],
  [4, 3],
  [5, 3],
  [6, 3],
  [6, 4],
  [6, 5],
  [6, 6],
  [7, 6],
  [8, 6],
  [8, 5],
  [9, 5],
  [9, 4],
  [9, 3],
  [9, 2],
  [8, 2],
  [8, 1],
  [7, 1],
  [6, 1],
];

const toKey = (row, col) => `${row}-${col}`;
const fromKey = (key) => key.split("-").map(Number);

const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function ResetIcon() {
  return (
    <svg className="action-icon reset-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.35-5.65" />
      <path d="M18 3.8v4.8h-4.8" />
    </svg>
  );
}

function VolumeIcon({ muted }) {
  return (
    <svg className="action-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9.5v5h4l5 4v-13l-5 4H4z" />
      {muted ? (
        <>
          <path d="M17 9l4 4" />
          <path d="M21 9l-4 4" />
        </>
      ) : (
        <>
          <path d="M16 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 6a8 8 0 0 1 0 12" />
        </>
      )}
    </svg>
  );
}

function StartFlagIcon() {
  return (
    <svg className="start-flag" viewBox="0 0 24 24" aria-hidden="true">
      <path className="flag-pole" d="M8 20V4" />
      <path className="flag-banner" d="M8 5h9l-2.1 3L17 11H8z" />
      <path className="flag-base" d="M5.5 20h7" />
    </svg>
  );
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const next = Math.floor(Math.random() * (index + 1));
    [result[index], result[next]] = [result[next], result[index]];
  }
  return result;
}

function inBoard(row, col) {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

function neighbors([row, col]) {
  return directions
    .map(([rowStep, colStep]) => [row + rowStep, col + colStep])
    .filter(([nextRow, nextCol]) => inBoard(nextRow, nextCol));
}

function makeEdgeKey(a, b) {
  return [toKey(...a), toKey(...b)].sort().join("|");
}

function buildOpenEdges(paths) {
  const edges = new Set();
  paths.forEach((path) => {
    path.slice(0, -1).forEach((cell, index) => {
      edges.add(makeEdgeKey(cell, path[index + 1]));
    });
  });
  return edges;
}

function boardCells() {
  return Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => [
    Math.floor(index / BOARD_SIZE),
    index % BOARD_SIZE,
  ]);
}

function openNeighborCount(openEdges, cell) {
  return neighbors(cell).filter((next) => openEdges.has(makeEdgeKey(cell, next))).length;
}

function addOpenEdge(openEdges, from, to) {
  openEdges.add(makeEdgeKey(from, to));
}

function isAdjacent([rowA, colA], [rowB, colB]) {
  return Math.abs(rowA - rowB) + Math.abs(colA - colB) === 1;
}

function canMove(openEdges, from, to) {
  return isAdjacent(from, to) && openEdges.has(makeEdgeKey(from, to));
}

function edgeCells() {
  const cells = [];
  for (let index = 0; index < BOARD_SIZE; index += 1) {
    cells.push([0, index], [BOARD_SIZE - 1, index], [index, 0], [index, BOARD_SIZE - 1]);
  }
  return cells;
}

function transformCell([row, col], variant) {
  const max = BOARD_SIZE - 1;
  switch (variant) {
    case 1:
      return [col, max - row];
    case 2:
      return [max - row, max - col];
    case 3:
      return [max - col, row];
    case 4:
      return [row, max - col];
    case 5:
      return [max - row, col];
    case 6:
      return [col, row];
    case 7:
      return [max - col, max - row];
    default:
      return [row, col];
  }
}

function fallbackTransformedRoute() {
  const variant = randomInt(0, 7);
  return fallbackRoute.map((cell) => transformCell(cell, variant));
}

function createRoute(level) {
  const levelBonus = Math.min(level - 1, 8);
  const desiredLength = Math.min(
    MAX_ROUTE_LENGTH,
    randomInt(MIN_ROUTE_LENGTH + levelBonus * 2, MIN_ROUTE_LENGTH + 10 + levelBonus * 3),
  );

  for (let attempt = 0; attempt < MAX_ROUTE_ATTEMPTS; attempt += 1) {
    const start = shuffle(edgeCells())[0];
    const route = [start];
    const visited = new Set([toKey(...start)]);

    while (route.length < desiredLength) {
      const current = route.at(-1);
      const candidates = shuffle(neighbors(current))
        .filter((cell) => !visited.has(toKey(...cell)))
        .map((cell) => {
          const onward = neighbors(cell).filter(
            (next) => !visited.has(toKey(...next)),
          ).length;
          const centerBias =
            5 - Math.abs(4.5 - cell[0]) * 0.28 - Math.abs(4.5 - cell[1]) * 0.28;
          return { cell, weight: Math.max(1, onward * 2 + centerBias) };
        });

      const viable =
        route.length < desiredLength - 5
          ? candidates.filter(({ weight }) => weight > 3)
          : candidates;

      if (!viable.length) break;

      const weightTotal = viable.reduce((sum, item) => sum + item.weight, 0);
      let roll = Math.random() * weightTotal;
      const chosen = viable.find((item) => {
        roll -= item.weight;
        return roll <= 0;
      }) ?? viable.at(-1);

      route.push(chosen.cell);
      visited.add(toKey(...chosen.cell));
    }

    if (route.length >= desiredLength) {
      return route;
    }
  }

  return fallbackTransformedRoute();
}

function pickRewardCells(route) {
  const pickedIndexes = new Set();
  [0.18, 0.38, 0.58, 0.78].forEach((ratio) => {
    pickedIndexes.add(Math.max(1, Math.floor((route.length - 1) * ratio)));
  });
  pickedIndexes.add(route.length - 1);

  return [...pickedIndexes]
    .sort((a, b) => a - b)
    .slice(-REWARD_COUNT)
    .map((index) => route[index]);
}

function createBranchPaths(route, level) {
  const occupied = new Set(route.map(([row, col]) => toKey(row, col)));
  const usedAnchors = new Set();
  const branches = [];
  const branchTarget = Math.min(15, 7 + level);

  for (let attempt = 0; attempt < branchTarget * 12 && branches.length < branchTarget; attempt += 1) {
    const anchorIndex = randomInt(1, route.length - 2);
    if (usedAnchors.has(anchorIndex)) continue;

    const anchor = route[anchorIndex];
    const branch = [anchor];
    const local = new Set();
    const branchLength = randomInt(2, Math.min(6, 3 + Math.floor(level / 2)));

    for (let step = 0; step < branchLength; step += 1) {
      const current = branch.at(-1);
      const candidates = shuffle(neighbors(current)).filter((cell) => {
        const key = toKey(...cell);
        return !occupied.has(key) && !local.has(key);
      });

      if (!candidates.length) break;

      const next = candidates[0];
      local.add(toKey(...next));
      branch.push(next);
    }

    if (branch.length > 2) {
      branches.push(branch);
      usedAnchors.add(anchorIndex);
      local.forEach((key) => occupied.add(key));
    }
  }

  return branches;
}

function createOpenEdges(paths, level) {
  const openEdges = buildOpenEdges(paths);
  const cells = boardCells();

  shuffle(cells).forEach((cell) => {
    if (openNeighborCount(openEdges, cell) > 0) return;

    const options = shuffle(neighbors(cell)).filter(
      (next) => openNeighborCount(openEdges, next) < 3,
    );
    const next = options[0] ?? shuffle(neighbors(cell))[0];
    if (next) {
      addOpenEdge(openEdges, cell, next);
    }
  });

  const extraOpenings = 42 + Math.min(level, 10) * 8;
  for (let attempt = 0; attempt < extraOpenings; attempt += 1) {
    const cell = cells[randomInt(0, cells.length - 1)];
    if (openNeighborCount(openEdges, cell) >= 3) continue;

    const options = shuffle(neighbors(cell)).filter(
      (next) =>
        openNeighborCount(openEdges, next) < 3 &&
        !openEdges.has(makeEdgeKey(cell, next)),
    );

    if (!options.length) continue;

    const openChance = Math.min(0.82, 0.46 + level * 0.035);
    if (Math.random() < openChance) {
      addOpenEdge(openEdges, cell, options[0]);
    }
  }

  cells.forEach((cell) => {
    if (openNeighborCount(openEdges, cell) > 0) return;

    const next = shuffle(neighbors(cell)).find(
      (candidate) => openNeighborCount(openEdges, candidate) < 3,
    );
    if (next) {
      addOpenEdge(openEdges, cell, next);
    }
  });

  return openEdges;
}

function createGame(level) {
  const route = createRoute(level);
  const rewardCells = pickRewardCells(route);
  const branchPaths = createBranchPaths(route, level);
  const openEdges = createOpenEdges([route, ...branchPaths], level);
  const rewardKeys = rewardCells.map(([row, col]) => toKey(row, col));

  return {
    branchPaths,
    finalRewardKey: rewardKeys.at(-1),
    level,
    openEdges,
    rewardCells,
    rewardKeys,
    route,
    start: route[0],
    startKey: toKey(...route[0]),
  };
}

function getWallStyle(openEdges, row, col) {
  const current = [row, col];
  const openTop = row > 0 && canMove(openEdges, current, [row - 1, col]);
  const openRight = col < BOARD_SIZE - 1 && canMove(openEdges, current, [row, col + 1]);
  const openBottom = row < BOARD_SIZE - 1 && canMove(openEdges, current, [row + 1, col]);
  const openLeft = col > 0 && canMove(openEdges, current, [row, col - 1]);

  return {
    "--wall-top": openTop ? "0" : "1px",
    "--wall-right": openRight ? "0" : "1px",
    "--wall-bottom": openBottom ? "0" : "1px",
    "--wall-left": openLeft ? "0" : "1px",
    "--wall-top-color": openTop ? "transparent" : WALL_COLOR,
    "--wall-right-color": openRight ? "transparent" : WALL_COLOR,
    "--wall-bottom-color": openBottom ? "transparent" : WALL_COLOR,
    "--wall-left-color": openLeft ? "transparent" : WALL_COLOR,
  };
}

function getCellFromPointer(event, board) {
  const rect = board.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
    return null;
  }

  const col = Math.min(BOARD_SIZE - 1, Math.floor((x / rect.width) * BOARD_SIZE));
  const row = Math.min(BOARD_SIZE - 1, Math.floor((y / rect.height) * BOARD_SIZE));
  return [row, col];
}

function pathToPolyline(path) {
  return path
    .map((key) => {
      const [row, col] = fromKey(key);
      return `${(col + 0.5) * 10},${(row + 0.5) * 10}`;
    })
    .join(" ");
}

export function App() {
  const initialGameRef = useRef(null);
  if (initialGameRef.current == null) {
    initialGameRef.current = createGame(1);
  }

  const boardRef = useRef(null);
  const activePointerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const [game, setGame] = useState(initialGameRef.current);
  const pathRef = useRef([initialGameRef.current.startKey]);
  const [path, setPath] = useState([initialGameRef.current.startKey]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [toast, setToast] = useState("");
  const [hintKey, setHintKey] = useState(null);
  const [bumpKey, setBumpKey] = useState(null);
  const [completed, setCompleted] = useState(false);
  const [muted, setMuted] = useState(false);

  const pathSet = useMemo(() => new Set(path), [path]);
  const collectedCount = game.rewardKeys.filter((key) => pathSet.has(key)).length;
  const isComplete = completed || collectedCount === game.rewardKeys.length;
  const cells = useMemo(
    () =>
      Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({
        row: Math.floor(index / BOARD_SIZE),
        col: index % BOARD_SIZE,
      })),
    [],
  );

  const showToast = (message) => {
    if (!message) {
      setToast("");
      window.clearTimeout(toastTimerRef.current);
      return;
    }

    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 1600);
  };

  function applyGame(nextGame, message = "") {
    activePointerRef.current = null;
    pathRef.current = [nextGame.startKey];
    setGame(nextGame);
    setPath([nextGame.startKey]);
    setIsDrawing(false);
    setHintKey(null);
    setBumpKey(null);
    setCompleted(false);
    showToast(message);
  }

  function startGame(level, message = "") {
    applyGame(createGame(level), message);
  }

  function resetDrawing() {
    activePointerRef.current = null;
    pathRef.current = [game.startKey];
    setPath([game.startKey]);
    setIsDrawing(false);
    setHintKey(null);
    setBumpKey(null);
    setCompleted(false);
    showToast("重新画线");
  }

  function commitPath(nextPath) {
    pathRef.current = nextPath;
    setPath(nextPath);
    const nextSet = new Set(nextPath);
    const nextCount = game.rewardKeys.filter((key) => nextSet.has(key)).length;
    if (nextCount === game.rewardKeys.length && nextPath.at(-1) === game.finalRewardKey) {
      activePointerRef.current = null;
      setIsDrawing(false);
      setCompleted(true);
      showToast("全部找到啦！");
    }
  }

  function tryAddCell(cell) {
    const currentPath = pathRef.current;
    const currentPathSet = new Set(currentPath);
    const key = toKey(...cell);
    const lastKey = currentPath.at(-1);
    if (key === lastKey || completed) return;

    const lastCell = fromKey(lastKey);
    const previousKey = currentPath.at(-2);

    if (key === previousKey) {
      commitPath(currentPath.slice(0, -1));
      return;
    }

    if (currentPathSet.has(key)) {
      setBumpKey(key);
      showToast("一笔路线不能交叉回绕");
      window.setTimeout(() => setBumpKey(null), 260);
      return;
    }

    if (!isAdjacent(lastCell, cell)) return;

    if (!canMove(game.openEdges, lastCell, cell)) {
      setBumpKey(key);
      showToast("这里有墙，绕一下");
      window.setTimeout(() => setBumpKey(null), 260);
      return;
    }

    const nextPath = [...currentPath, key];
    if (game.rewardKeys.includes(key)) {
      setHintKey(null);
    }
    commitPath(nextPath);
  }

  function handlePointerDown(event) {
    if (!boardRef.current || completed) return;
    const cell = getCellFromPointer(event, boardRef.current);
    if (!cell) return;

    const key = toKey(...cell);
    if (key !== game.startKey) {
      showToast("要从绿色起点开始一笔连接");
      setBumpKey(key);
      window.setTimeout(() => setBumpKey(null), 260);
      return;
    }

    event.preventDefault();
    activePointerRef.current = event.pointerId;
    boardRef.current.setPointerCapture(event.pointerId);
    setPath([game.startKey]);
    pathRef.current = [game.startKey];
    setCompleted(false);
    setIsDrawing(true);
    setHintKey(null);
    showToast("别松手，沿着通道滑动");
  }

  function handlePointerMove(event) {
    if (!isDrawing || activePointerRef.current !== event.pointerId || !boardRef.current) {
      return;
    }

    event.preventDefault();
    const cell = getCellFromPointer(event, boardRef.current);
    if (cell) {
      tryAddCell(cell);
    }
  }

  function handlePointerUp(event) {
    if (activePointerRef.current !== event.pointerId) return;

    activePointerRef.current = null;
    setIsDrawing(false);
    boardRef.current?.releasePointerCapture(event.pointerId);

    if (!isComplete) {
      showToast("松手了，这一笔没有完成");
    }
  }

  function showHint() {
    const nextReward = game.rewardKeys.find((key) => !pathSet.has(key));
    if (!nextReward) {
      showToast("小炭火都找到了");
      return;
    }

    setHintKey(nextReward);
    showToast("发光的格子是下一只小炭火");
    window.setTimeout(() => setHintKey(null), 1800);
  }

  function undoStep() {
    const currentPath = pathRef.current;
    if (currentPath.length <= 1 || completed) {
      showToast("已经回到起点了");
      return;
    }
    commitPath(currentPath.slice(0, -1));
    showToast("撤回一步");
  }

  return (
    <main className="mobile-prototype">
      <section className="game-shell" aria-label="走迷宫找小炭火">
        <header className="game-header">
          <div className="score-pill" aria-live="polite">
            <img src={mascot} alt="" />
            <span>小炭火</span>
            <strong>{collectedCount}</strong>
            <span>/{game.rewardKeys.length}</span>
          </div>

          <div className="level-title">
            <span>·</span>
            <strong>关卡 {game.level}</strong>
            <span>·</span>
          </div>

          <div className="round-actions" aria-label="游戏设置">
            <button type="button" onClick={resetDrawing} aria-label="重新画线">
              <ResetIcon />
            </button>
            <button
              type="button"
              onClick={() => setMuted(!muted)}
              aria-label={muted ? "打开音乐" : "关闭音乐"}
            >
              <VolumeIcon muted={muted} />
            </button>
          </div>
        </header>

        <div className="mission-pill">画线找出所有<span>小炭火!</span></div>

        <div className="board-frame">
          <div
            ref={boardRef}
            className={`maze-board${isDrawing ? " drawing" : ""}`}
            role="application"
            aria-label="10乘10迷宫棋盘，从绿色起点一笔连接小炭火"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {cells.map(({ row, col }) => {
              const key = toKey(row, col);
              const hasReward = game.rewardKeys.includes(key);
              const isCollected = pathSet.has(key);
              const isStart = key === game.startKey;

              return (
                <div
                  key={key}
                  className={`maze-cell${isStart ? " start-cell" : ""}${
                    hasReward ? " reward-cell" : ""
                  }${hasReward && isCollected ? " collected" : ""}${
                    key === hintKey ? " hint-cell" : ""
                  }${key === bumpKey ? " bump-cell" : ""}`}
                  style={getWallStyle(game.openEdges, row, col)}
                >
                  {isStart && <StartFlagIcon />}
                  {hasReward && (
                    <img
                      className="flame-token"
                      src={mascot}
                      alt={isCollected ? "已找到小炭火" : "隐藏的小炭火"}
                      draggable="false"
                    />
                  )}
                </div>
              );
            })}

            <svg className="path-layer" viewBox="0 0 100 100" aria-hidden="true">
              <polyline className="path-glow" points={pathToPolyline(path)} />
              <polyline className="path-line" points={pathToPolyline(path)} />
              <circle
                className="path-head"
                cx={(fromKey(path.at(-1))[1] + 0.5) * 10}
                cy={(fromKey(path.at(-1))[0] + 0.5) * 10}
                r="2.5"
              />
            </svg>
          </div>
        </div>

        <footer className="game-controls">
          <button type="button" className="control primary" onClick={showHint}>
            提示
            <span>3</span>
          </button>
          <button type="button" className="control" onClick={undoStep}>
            撤回
          </button>
        </footer>

        {toast && <div className="toast">{toast}</div>}

        {isComplete && (
          <div className="modal-backdrop">
            <section className="result-panel" aria-live="polite">
              <img src={mascot} alt="小炭火" />
              <h2>找齐了!</h2>
              <p>下一关会重新生成起点、路线和岔路。</p>
              <button type="button" onClick={() => startGame(game.level + 1)}>
                进入下一关
              </button>
            </section>
          </div>
        )}
      </section>
    </main>
  );
}
