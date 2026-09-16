export function Icon({ name, className = "", size }: { name: string; className?: string; size?: number }) {
  return (
    <span className={`ic ${className}`} style={size ? { fontSize: size } : undefined}>
      {name}
    </span>
  );
}
