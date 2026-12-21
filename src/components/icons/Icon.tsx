import { ICONS, type IconName } from "./iconData";

interface Props {
  name: IconName;
  size?: number;
  className?: string;
}

/**
 * Icon Lucide dari icons-in-motion. Animasi jalan saat elemen induk
 * dengan class `anim-hover` di-hover atau difokus (lihat styles/icons.css).
 */
export function Icon({ name, size = 18, className = "" }: Props) {
  return (
    <svg
      className={`icon a-${name} ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // Data statis hasil generate, bukan input user.
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}

export type { IconName };
