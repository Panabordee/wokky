export function PenguinSpinner({ size = 80 }: { size?: number }) {
  // The original canvas supplies the invisible orbit centre. Rotate the whole
  // drawing together so the head leads and the streak follows around it.
  return <span className="worky-penguin-spinner" style={{ width: size, height: size }} aria-hidden="true">
    <svg viewBox="0 0 2048 2048" focusable="false">
      <image href="/brand/pengu-loading.png" width="2048" height="2048" />
    </svg>
  </span>;
}
