export interface CubeFallbackProps {
  title?: string;
  message?: string;
}

export default function CubeFallback({
  title = '3D view unavailable',
  message = 'This browser or device could not start WebGL. The project list below has every project, and every link still works.',
}: CubeFallbackProps) {
  return (
    <div className="cube-fallback" role="status">
      <p className="cube-fallback__title">{title}</p>
      <p className="cube-fallback__message">{message}</p>
      <a className="cube-fallback__link" href="#projects-heading">
        Jump to the project list
      </a>
    </div>
  );
}
