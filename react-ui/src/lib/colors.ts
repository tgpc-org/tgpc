/**
 * Brand palette for the portal.
 *
 * The canonical guidelines live in `../BrandColors.md`; the category hues
 * below are brand-derived and used for data, not decoration.
 */
import type { Category } from './types.ts';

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
  DPharm: '#067647',
  MPharm: '#6941c6',
  PharmD: '#c11574',
  QC: '#dc6803',
  QP: '#64748b',
};
