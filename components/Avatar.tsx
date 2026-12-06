/* Cartoon kid in a round muted disc. */
export function Avatar({ src, size = 36 }: { src: string; size?: number }) {
  return (
    <span className="sp-avatar" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" />
    </span>
  );
}
