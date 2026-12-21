interface Props {
  /** Teks kecil di bawah nama, mis. host GitLab. */
  subtitle?: string;
  size?: "sm" | "lg";
}

/** Logo aplikasi (public/logo.svg) dan nama glab-rust. */
export function Logo({ subtitle, size = "sm" }: Props) {
  return (
    <div className={`logo logo-${size}`}>
      <img className="logo-mark" src="/logo.svg" alt="" />
      <div className="logo-text">
        <span className="logo-name">glab-rust</span>
        {subtitle && <span className="logo-subtitle muted">{subtitle}</span>}
      </div>
    </div>
  );
}
