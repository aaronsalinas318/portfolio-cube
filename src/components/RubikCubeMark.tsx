interface RubikCubeMarkProps {
  className?: string;
}

const GRID_LINES = [
  // Top face
  'M8.67 7 L19.67 13',
  'M12.33 5 L23.33 11',
  'M8.67 11 L19.67 5',
  'M12.33 13 L23.33 7',
  // Left face
  'M8.67 11 L8.67 24',
  'M12.33 13 L12.33 26',
  'M5 13.33 L16 19.33',
  'M5 17.67 L16 23.67',
  // Right face
  'M19.67 13 L19.67 26',
  'M23.33 11 L23.33 24',
  'M16 19.33 L27 15.33',
  'M16 23.67 L27 19.67',
] as const;

export default function RubikCubeMark({ className }: RubikCubeMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="var(--color-cube-core)"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 3 L27 9 L16 15 L5 9 Z" fill="var(--cat-tooling)" />
      <path d="M5 9 L16 15 L16 28 L5 22 Z" fill="var(--cat-web)" />
      <path d="M16 15 L27 9 L27 22 L16 28 Z" fill="var(--cat-open-source)" />
      {GRID_LINES.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}
