import { useId, type CSSProperties } from "react";
import { pointKey, type Board as Grid, type Cell, type Direction, type Light, type Orientation } from "@/lib/prism-relay/optics";
import type { trace } from "@/lib/prism-relay/optics";
import styles from "./prism-relay.module.css";

const cellSize = 80;
const signal: Record<Light, string> = { white: "#bceeea", cyan: "#8fe6e1", amber: "#e6b96d" };
const angles: Record<Direction, number> = { east: 0, south: 90, west: 180, north: 270 };
const beamColors = ["white", "cyan", "amber"] as const;

function Optic({ cell, lit, coloredReceivers }: { cell: Cell; lit: boolean; coloredReceivers: boolean }) {
  switch (cell.kind) {
    case "source":
      return (
        <g transform={`rotate(${angles[cell.direction]})`}>
          <path d="M-23-9h6m-6 9h6m-6 9h6" className={styles.sourceVents} />
          <path d="M-14-15h19l9 8v14l-9 8h-19z" className={styles.opticHousing} />
          <path d="M12-8v16" stroke={signal[cell.color]} strokeWidth="3" />
          <circle r="4.5" fill={signal[cell.color]} />
        </g>
      );
    case "receiver": {
      const color = cell.color === "white" ? (coloredReceivers ? "#e8edf2" : signal.amber) : signal[cell.color];
      return (
        <g style={{ color }}>
          <rect x="-21" y="-21" width="42" height="42" rx="7" transform="rotate(45)" className={styles.receiverHousing} />
          <circle r="14" className={styles.receiverRing} data-lit={lit} />
          {lit ? <path d="m-6 0 4 4 8-8" className={styles.receiverCheck} /> : <circle r="3.5" fill="currentColor" opacity=".75" />}
        </g>
      );
    }
    case "prism":
      return (
        <g>
          <path d="M0-24 22 15H-22Z" className={styles.prismGlass} />
          <path d="M0-24v24l22 15M0 0l-22 15" className={styles.prismEdges} />
          <circle r="3" fill={signal.white} />
        </g>
      );
    case "blocker":
      return (
        <g>
          <rect x="-18" y="-18" width="36" height="36" rx="5" className={styles.opticHousing} />
          <path d="m-11 4 15-15m-15 22 22-22M-4 11 11-4" className={styles.sourceVents} />
        </g>
      );
    default:
      return null;
  }
}

export function Board({ level, orientations, result, complete, onRotate }: {
  level: Grid;
  orientations: readonly Orientation[];
  result: ReturnType<typeof trace>;
  complete: boolean;
  onRotate: (index: number) => void;
}) {
  const width = level.columns * cellSize;
  const height = level.rows * cellSize;
  const description = useId();
  const coloredReceivers = level.cells.some((cell) => cell.kind === "receiver" && cell.color !== "white");
  const mirrors = level.cells.filter((cell) => cell.kind === "mirror");
  const mirrorPositions = new Set(mirrors.map((cell) => pointKey(cell.at)));

  return (
    <div className={styles.instrument} data-complete={complete}>
      <div className={styles.grid} role="group" aria-label="Optical circuit" aria-describedby={description} style={{ aspectRatio: `${width} / ${height}` }}>
        <div hidden id={description}>
          {level.cells.map((cell) => {
            if (cell.kind === "mirror") return null;
            const location = `row ${cell.at[1] + 1}, column ${cell.at[0] + 1}`;
            const label = cell.kind === "source" ? `${cell.color} source facing ${cell.direction}`
              : cell.kind === "receiver" ? `${cell.color} receiver ${result.lit.has(pointKey(cell.at)) ? "lit" : "unlit"}` : cell.kind;
            return <span key={pointKey(cell.at)}>{label} at {location}. </span>;
          })}
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className={styles.boardDrawing} aria-hidden="true">
          <defs>
            <pattern id="prism-grid" width={cellSize} height={cellSize} patternUnits="userSpaceOnUse">
              <path d={`M0 ${cellSize}V0H${cellSize}`} className={styles.gridLine} />
              <circle r="2.5" className={styles.gridPoint} />
            </pattern>
          </defs>
          <rect width={width} height={height} fill="url(#prism-grid)" />
          {beamColors.map((color) => {
            const path = result.beams.filter((beam) => beam.color === color)
              .map(({ from, to }) => `M${(from[0] + 0.5) * cellSize} ${(from[1] + 0.5) * cellSize} L${(to[0] + 0.5) * cellSize} ${(to[1] + 0.5) * cellSize}`)
              .join(" ");
            if (!path) return null;
            return (
              <g key={color} style={{ color: signal[color] }}>
                <path d={path} className={styles.beamHalo} />
                <path d={path} className={styles.beam} />
              </g>
            );
          })}
          {level.cells.map((cell) => (
            <g key={pointKey(cell.at)} transform={`translate(${(cell.at[0] + 0.5) * cellSize} ${(cell.at[1] + 0.5) * cellSize})`}>
              <Optic cell={cell} lit={result.lit.has(pointKey(cell.at))} coloredReceivers={coloredReceivers} />
            </g>
          ))}
        </svg>
        {mirrors.map((cell) => (
          <button
            key={cell.index}
            type="button"
            className={styles.mirror}
            style={{
              "--x": `${(cell.at[0] + 0.5) / level.columns * 100}%`,
              "--y": `${(cell.at[1] + 0.5) / level.rows * 100}%`,
              "--cell": `${100 / level.columns}%`,
              "--hit-top": mirrorPositions.has(pointKey([cell.at[0], cell.at[1] - 1])) ? "0px" : "5px",
              "--hit-right": mirrorPositions.has(pointKey([cell.at[0] + 1, cell.at[1]])) ? "0px" : "5px",
              "--hit-bottom": mirrorPositions.has(pointKey([cell.at[0], cell.at[1] + 1])) ? "0px" : "5px",
              "--hit-left": mirrorPositions.has(pointKey([cell.at[0] - 1, cell.at[1]])) ? "0px" : "5px",
            } as CSSProperties}
            aria-label={`Rotate mirror ${cell.index + 1}, row ${cell.at[1] + 1}, column ${cell.at[0] + 1}, ${orientations[cell.index] === "/" ? "slash" : "backslash"}`}
            disabled={complete}
            onClick={() => onRotate(cell.index)}
          >
            <svg viewBox={level.columns >= 7 ? "4 4 72 72" : "0 0 80 80"} aria-hidden="true">
              <rect x="17" y="17" width="46" height="46" rx="7" className={styles.mirrorHousing} />
              <path d="M24 28v-4h4m24 0h4v4M24 52v4h4m24 0h4v-4" className={styles.mirrorCorners} />
              <g className={styles.mirrorTilt} data-slash={orientations[cell.index] === "/"}>
                <path d="M25 25l30 30" className={styles.mirrorEdge} />
                <path d="M25 25l30 30" className={styles.mirrorFace} />
              </g>
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}
