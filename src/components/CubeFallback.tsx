export interface CubeFallbackProps {
  title?: string;
  message?: string;
}

export default function CubeFallback({
  title = '3D view unavailable',
  message = 'This browser or device could not start WebGL, so the interactive cube cannot be shown.',
}: CubeFallbackProps) {
  return (
    <div className="cube-fallback" role="status">
      <p className="cube-fallback__title">{title}</p>
      <p className="cube-fallback__message">{message}</p>
    </div>
  );
}
