export interface CubeFallbackProps {
  title?: string;
  message?: string;
}

export default function CubeFallback({
  title = '3D view unavailable',
  message = 'This browser could not start WebGL. The project list below has every project, and all links still work.',
}: CubeFallbackProps) {
  return (
    <div className="cube-fallback" role="status">
      <p className="cube-fallback__title">{title}</p>
      <p className="cube-fallback__message">{message}</p>
      <a className="cube-fallback__link" href="#projects">
        Browse the project list
      </a>
    </div>
  );
}
