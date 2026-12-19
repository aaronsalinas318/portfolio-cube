type Point = readonly [number, number];

interface SkeletonFace {
  id: string;
  fill: string;
  origin: Point;
  u: Point;
  v: Point;
}

interface SkeletonTile {
  key: string;
  points: string;
  fill: string;
  delay: string;
}

const TILE_INSET = 0.025;

const SKELETON_FACES: readonly SkeletonFace[] = [
  {
    id: 'U',
    fill: 'var(--cat-tooling)',
    origin: [120, 32],
    u: [80, 45],
    v: [-80, 45],
  },
  {
    id: 'F',
    fill: 'var(--cat-web)',
    origin: [40, 77],
    u: [80, 45],
    v: [0, 90],
  },
  {
    id: 'R',
    fill: 'var(--cat-open-source)',
    origin: [120, 122],
    u: [80, -45],
    v: [0, 90],
  },
];

function pointAt(face: SkeletonFace, su: number, sv: number): Point {
  return [
    face.origin[0] + face.u[0] * su + face.v[0] * sv,
    face.origin[1] + face.u[1] * su + face.v[1] * sv,
  ];
}

function pointsAttribute(points: readonly Point[]): string {
  return points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
}

const SKELETON_TILES: readonly SkeletonTile[] = SKELETON_FACES.flatMap((face, faceIndex) => {
  const tiles: SkeletonTile[] = [];

  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const u0 = (col + TILE_INSET) / 3;
      const u1 = (col + 1 - TILE_INSET) / 3;
      const v0 = (row + TILE_INSET) / 3;
      const v1 = (row + 1 - TILE_INSET) / 3;

      tiles.push({
        key: `${face.id}-${row}-${col}`,
        points: pointsAttribute([
          pointAt(face, u0, v0),
          pointAt(face, u1, v0),
          pointAt(face, u1, v1),
          pointAt(face, u0, v1),
        ]),
        fill: face.fill,
        delay: `${-((row + col + faceIndex) * 110)}ms`,
      });
    }
  }

  return tiles;
});

interface CubeSkeletonProps {
  overlay?: boolean;
}

export default function CubeSkeleton({ overlay = false }: CubeSkeletonProps) {
  return (
    <div
      className={overlay ? 'cube-skeleton cube-skeleton--overlay' : 'cube-skeleton'}
      role="status"
      aria-live="polite"
    >
      <svg
        className="cube-skeleton__cube"
        viewBox="0 0 240 244"
        aria-hidden="true"
        focusable="false"
      >
        <polygon
          className="cube-skeleton__body"
          points="120,32 200,77 200,167 120,212 40,167 40,77"
        />
        {SKELETON_TILES.map((tile) => (
          <polygon
            key={tile.key}
            className="cube-skeleton__tile"
            points={tile.points}
            fill={tile.fill}
            style={{ animationDelay: tile.delay }}
          />
        ))}
      </svg>
      <p className="cube-skeleton__label">Loading 3D cube</p>
    </div>
  );
}
