export function PenguinSpinner({ size = 80 }: { size?: number }) {
  // The original PNG has a large transparent canvas and an off-centre mascot.
  // Frame the artwork without altering the user's original file.
  return <svg width={size} height={size} viewBox="107 124 1000 1000" className="worky-penguin-spinner" aria-hidden="true" focusable="false">
    <image href="/brand/pengu-loading.png" width="2048" height="2048" />
  </svg>;
}
