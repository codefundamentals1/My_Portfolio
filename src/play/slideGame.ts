export type PuzzleSize = 3 | 4;
export type Direction = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

const directions = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
} as const;

export function neighbor(index: number, direction: Direction, size: PuzzleSize) {
  const [rowChange, columnChange] = directions[direction];
  const row = Math.floor(index / size) + rowChange;
  const column = (index % size) + columnChange;
  return row >= 0 && row < size && column >= 0 && column < size ? row * size + column : -1;
}

export function isDirection(key: string): key is Direction {
  return Object.prototype.hasOwnProperty.call(directions, key);
}

export function isSolved(board: readonly number[]) {
  return board.every((tile, index) => tile === (index + 1) % board.length);
}

export function adjacentTiles(empty: number, size: PuzzleSize) {
  return (Object.keys(directions) as Direction[])
    .map((direction) => neighbor(empty, direction, size))
    .filter((index) => index !== -1);
}

export function slide(board: readonly number[], index: number, size: PuzzleSize) {
  const empty = board.indexOf(0);
  if (!adjacentTiles(empty, size).includes(index)) return board;
  const next = [...board];
  [next[empty], next[index]] = [next[index], next[empty]];
  return next;
}

export function shuffleBoard(size: PuzzleSize): readonly number[] {
  const length = size * size;
  const board = Array.from({ length }, (_, index) => (index + 1) % length);
  let empty = length - 1;
  let previous = -1;

  // Start solved and use legal slides so every generated board can be solved.
  for (let step = 0; step < (size === 3 ? 29 : 81); step += 1) {
    const choices = adjacentTiles(empty, size).filter((index) => index !== previous);
    const next = choices[Math.floor(Math.random() * choices.length)];
    [board[empty], board[next]] = [board[next], board[empty]];
    previous = empty;
    empty = next;
  }
  return board;
}
