export function PenguinSpinner({ size = 80 }: { size?: number }) {
  // The original PNG has a large transparent canvas and an off-centre mascot.
  // Frame the artwork without altering the user's original file.
  // Centre the visible artwork's alpha-weighted centroid (626, 511), rather
  // than the transparent canvas or the streak's bounding box.
  return <span className="worky-penguin-spinner" style={{ width: size, height: size }} aria-hidden="true">
    <span className="worky-penguin-orbit">
      <span className="worky-penguin-orbit-mascot">
        <svg viewBox="26 -89 1200 1200" focusable="false">
          <image href="/brand/pengu-loading.png" width="2048" height="2048" />
        </svg>
      </span>
    </span>
  </span>;
}
