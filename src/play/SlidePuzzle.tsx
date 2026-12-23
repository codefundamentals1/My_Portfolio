import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { CircleCheck, Shuffle } from "lucide-react";
import { faces } from "@/components/portfolio/portfolioAssets";
import { adjacentTiles, isDirection, isSolved, neighbor, shuffleBoard, slide, type PuzzleSize } from "./slideGame";

const sizes: PuzzleSize[] = [3, 4];

function newRound(size: PuzzleSize) {
  return { size, board: shuffleBoard(size), moves: 0 };
}

function photoPosition(tile: number, size: PuzzleSize) {
  const column = (tile - 1) % size;
  const row = Math.floor((tile - 1) / size);
  const step = 100 / (size - 1);
  return `${column * step}% ${row * step}%`;
}

export function SlidePuzzle() {
  const [round, setRound] = useState(() => newRound(3));
  const boardRef = useRef<HTMLDivElement>(null);
  const { board, size, moves } = round;
  const solved = isSolved(board);
  const movable = adjacentTiles(board.indexOf(0), size);

  function move(index: number) {
    setRound((current) => {
      if (isSolved(current.board)) return current;
      const next = slide(current.board, index, current.size);
      return next === current.board ? current : { ...current, board: next, moves: current.moves + 1 };
    });
  }

  function moveWithKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (!isDirection(event.key)) return;
    event.preventDefault();
    move(neighbor(board.indexOf(0), event.key, size));
  }

  return (
    <section className="station" aria-labelledby="puzzle-title">
      <header className="station-heading">
        <div>
          <h1 id="puzzle-title">Slide Puzzle</h1>
          <p>Slide the tiles to reassemble the portrait.</p>
        </div>
      </header>

      <div className="puzzle-layout" style={{ "--puzzle-photo": `url("${faces.rest}")` } as CSSProperties}>
        <figure className="puzzle-preview">
          <img src={faces.rest} alt="Completed portrait of Anish Raja" width="112" height="112" />
          <figcaption>Reference photo</figcaption>
        </figure>
        <div className="puzzle-playfield">
          <div
            ref={boardRef}
            className="puzzle-board"
            style={{ "--puzzle-size": size } as CSSProperties}
            data-solved={solved}
            role="group"
            aria-label={`${size} by ${size} puzzle board`}
            aria-describedby="puzzle-help"
            tabIndex={0}
            onKeyDown={moveWithKeys}
          >
            {board.map((tile, index) => (
              tile === 0 ? (
                solved ? (
                  <div className="puzzle-tile" key={index} style={{ backgroundPosition: "100% 100%" }} aria-hidden="true" />
                ) : (
                  <div className="puzzle-gap" key={index} role="img" aria-label="Empty space" />
                )
              ) : (
                <button
                  key={index}
                  type="button"
                  className="puzzle-tile"
                  aria-label={`Photo piece from row ${Math.floor((tile - 1) / size) + 1}, column ${(tile - 1) % size + 1}`}
                  disabled={solved || !movable.includes(index)}
                  style={{ backgroundPosition: photoPosition(tile, size) }}
                  onClick={() => {
                    move(index);
                    boardRef.current?.focus();
                  }}
                />
              )
            ))}
          </div>
        </div>

        <aside className="studio-controls puzzle-controls" aria-label="Puzzle controls">
          <fieldset>
            <legend>Board size</legend>
            <div className="pose-controls">
              {sizes.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  className="arcade-button"
                  aria-pressed={choice === size}
                  onClick={() => {
                    if (choice !== size) setRound(newRound(choice));
                  }}
                >
                  {choice} × {choice}
                </button>
              ))}
            </div>
          </fieldset>
          <dl className="puzzle-score"><dt>Moves</dt><dd>{moves}</dd></dl>
          <button type="button" className="arcade-button primary" onClick={() => setRound(newRound(size))}>
            <Shuffle size={16} aria-hidden="true" /> New puzzle
          </button>
          <p id="puzzle-help">Tap a tile beside the gap, or focus the board and use the arrow keys to move the gap.</p>
          <div className="puzzle-result" role="status">
            {solved && <><CircleCheck size={18} aria-hidden="true" /> Solved in {moves} {moves === 1 ? "move" : "moves"}!</>}
          </div>
        </aside>
      </div>
    </section>
  );
}
