/**
 * Prototype-only control for inspecting the page states. Not part of the
 * production surface — Phase 2 deletes this component.
 */
import { LAST_SYNC_HOURS } from '../data/records';

export type Scenario =
  | 'ready'
  | 'loading'
  | 'error'
  | 'refresh-failed'
  | 'offline'
  | 'aging'
  | 'stale';

export const SCENARIO_HOURS: Record<Scenario, number> = {
  ready: LAST_SYNC_HOURS,
  loading: LAST_SYNC_HOURS,
  error: LAST_SYNC_HOURS,
  'refresh-failed': LAST_SYNC_HOURS,
  offline: LAST_SYNC_HOURS,
  aging: 40,
  stale: 78,
};

const OPTIONS: { id: Scenario; label: string }[] = [
  { id: 'ready', label: 'Ready' },
  { id: 'loading', label: 'Loading' },
  { id: 'error', label: 'Error' },
  { id: 'refresh-failed', label: 'Refresh failed' },
  { id: 'offline', label: 'Offline' },
  { id: 'aging', label: 'Aging' },
  { id: 'stale', label: 'Stale' },
];

export default function ScenarioSwitch({
  value,
  onChange,
}: {
  value: Scenario;
  onChange: (s: Scenario) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Prototype state"
      className="flex flex-wrap items-center gap-1.5"
    >
      <span className="mr-1 text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
        State
      </span>
      {OPTIONS.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.id)}
            className={
              active
                ? 'rounded-[4px] border border-kumo-line bg-kumo-fill px-2 py-0.5 text-[12px] font-medium text-kumo-strong'
                : 'rounded-[4px] border border-transparent px-2 py-0.5 text-[12px] text-kumo-subtle hover:bg-kumo-tint hover:text-kumo-strong'
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
