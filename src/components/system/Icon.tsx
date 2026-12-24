// One icon family for the whole app.
//
// The complaint that started this was that the icons were not organised: the
// screens drew from more than one set, at more than one weight and size, so
// nothing lined up. Every icon now comes from here: Material Symbols Rounded,
// as path data (ms-icons.ts), because the project rule is that the app draws
// no downloaded font and an icon font is a downloaded font. Same family, same
// 24px grid, same optical weight, nothing fetched at runtime.
import type React from 'react';
import { MS_ICONS } from './ms-icons';

export type IconName = keyof typeof MS_ICONS;

export function Icon({
  name,
  size = 24,
  fill = false,
  className = '',
  label,
  style,
  color,
}: {
  name: IconName;
  size?: number;
  /** The filled cut of the same symbol, for a selected state. */
  fill?: boolean;
  className?: string;
  /** When the icon carries meaning on its own, say what it means. */
  label?: string;
  style?: React.CSSProperties;
  /** The ink, when a row tints its icon. Kept as a prop so a call site that
      already spoke in colours did not have to change. */
  color?: string;
}) {
  const filled = fill ? MS_ICONS[`${name}_fill` as IconName] : undefined;
  const path = filled ?? MS_ICONS[name];
  if (!path) return null;
  return (
    <svg
      viewBox="0 -960 960 960"
      width={size}
      height={size}
      fill="currentColor"
      className={className}
      style={color ? { color, ...style } : style}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      focusable="false"
    >
      <path d={path} />
    </svg>
  );
}
