/**
 * Tiny class-name joiner for the local UI primitives. No runtime dependencies
 * (and no Tailwind merge) so the component layer stays inside the bundle
 * budget; callers only pass conflicting classes deliberately.
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
