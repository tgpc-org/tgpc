<script lang="ts">
  import type { PharmacistRecord } from '#lib/types.js';
  import { CATEGORY_COLORS } from '#lib/colors.js';

  let {
    rows,
    onopen
  }: {
    rows: PharmacistRecord[];
    onopen: (_reg: string) => void;
  } = $props();

  function initials(name: string | null | undefined): string {
    if (!name) return '—';
    return name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '—';
  }

  function statusTint(status: string): string {
    return status === 'Active' ? 'rgba(0,204,102,0.14)' : 'rgba(239,68,68,0.12)';
  }

  function statusDot(status: string): string {
    return status === 'Active' ? '#00cc66' : '#ef4444';
  }

  /** Category colour as a dot: the hues themselves fail AA as small text. */
  function categoryDot(cat: string): string {
    const c = CATEGORY_COLORS[cat as keyof typeof CATEGORY_COLORS];
    if (!c || c === '#111827') return 'var(--t-ink)';
    return c;
  }
</script>

{#snippet statusBadge(status: string)}
  <span class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider" style="background:{statusTint(status)};color:var(--t-ink)">
    <span class="h-1.5 w-1.5 rounded-full shrink-0" style="background:{statusDot(status)}"></span>{status}
  </span>
{/snippet}

{#snippet categoryBadge(cat: string)}
  <span class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold uppercase tracking-wider text-[0.65rem]" style="background:color-mix(in srgb, {categoryDot(cat)} 16%, transparent);color:var(--t-ink)">
    <span class="h-1.5 w-1.5 rounded-full shrink-0" style="background:{categoryDot(cat)}"></span>{cat}
  </span>
{/snippet}

<div class="space-y-2" data-testid="mobile-results">
  {#each rows as r (r.registration_number)}
    <!-- 'relative' + the button's stretched ::after make the whole card the tap
         target: the bare RPC text was only ~21px tall, under the 24px WCAG
         2.5.8 minimum and far under the 44px app guideline. A button (not a
         link) because a record opens in the drawer and has no page URL. No
         other interactive element lives inside a card, so the overlay is safe. -->
    <div class="relative flex gap-3 p-3 rounded-xl border border-[var(--t-surface)] bg-[var(--t-surface-3)] text-[0.875rem]" style="content-visibility:auto;contain-intrinsic-size:150px">
      <div class="relative w-12 h-14 rounded-md bg-[var(--t-surface)] flex items-center justify-center text-[0.875rem] font-semibold text-[var(--t-muted)] flex-shrink-0" aria-hidden="true">
        {initials(r.name)}
        <img src={r.photo_sig ? `/api/photo/${r.registration_number}?sig=${r.photo_sig}` : `/api/photo/${r.registration_number}`} alt="" onerror={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')} loading="lazy" decoding="async" width="48" height="58" class="absolute inset-0 w-full h-full rounded-md object-cover" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center justify-between gap-2">
          <button type="button" onclick={() => onopen(r.registration_number)} class="inline-flex items-center h-6 text-[var(--t-link)] hover:underline cursor-pointer tabular-nums font-semibold bg-transparent border-0 p-0 after:content-[''] after:absolute after:inset-0 after:rounded-xl" aria-label="Open profile for {r.registration_number}">{r.registration_number}</button>
          {#if r.status}
            <span class="flex-shrink-0">{@render statusBadge(r.status)}</span>
          {/if}
        </div>
        <div class="mt-1 text-[var(--t-ink)] font-medium leading-snug">{r.name}</div>
        <div class="mt-0.5 text-[var(--t-muted)] text-[0.8rem] leading-snug">{r.father_name || '—'}</div>
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 text-[0.75rem]">
          {@render categoryBadge(r.category)}
          {#if r.gender}<span class="text-[var(--t-muted)]">{r.gender}</span>{/if}
          {#if r.validity_date}<span class="text-[var(--t-muted)]">Valid till <span class="tabular-nums">{r.validity_date}</span></span>{/if}
        </div>
      </div>
    </div>
  {/each}
</div>
