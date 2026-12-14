/**
 * Brand palette for the prototype. Copied from `../../ui/src/lib/colors.ts`
 * (the single source of truth) — the category hues are brand-derived and used
 * for data, not decoration.
 */
import type { Category } from '../data/records';

export const TGPC = {
  green: '#00cc66',
  greenDark: '#00b359',
  red: '#ef4444',
  grey: '#9ca3af',
  blue: '#2563eb',
  ink: '#111827',
  muted: '#6b7280',
  border: '#e5e7eb',
} as const;

export const CATEGORY_COLORS: Record<Category, string> = {
  BPharm: '#2563eb',
  DPharm: '#00cc66',
  MPharm: '#111827',
  PharmD: '#ef4444',
  QC: '#00b359',
  QP: '#9ca3af',
};
