export default function Avatar({
  name,
  color,
  size,
  photo,
  className,
}: {
  name: string;
  color: string;
  size: 'sm' | 'lg';
  photo: string | null;
  className?: string;
}) {
  return (
    <span className={`avatar avatar-${size}${className ? ` ${className}` : ''}`} style={{ background: color }}>
      {photo ? <img src={photo} alt="" /> : (name || '我').trim().slice(0, 1)}
    </span>
  );
}
