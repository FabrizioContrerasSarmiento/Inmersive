import { shardGlyphs } from "@/lib/mirrorPuzzle";

export default function Shard({ piece, falseReflection = false }) {
  const base = piece.id.replace("-eco", "");
  return <svg viewBox={piece.box} className="mirror-shard-art" aria-hidden="true">
    <path d={piece.path} className="mirror-shard-glass" />
    <text x={piece.markX} y={piece.markY + 8} textAnchor="middle">{shardGlyphs[base]}</text>
    {falseReflection && <path d={`M${piece.markX - 20} ${piece.markY - 18} l20 20 -8 10 26 12`} className="mirror-false-crack" />}
  </svg>;
}
