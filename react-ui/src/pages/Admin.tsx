import { useState } from 'react';
import { ArrowsClockwiseIcon, ChartBarIcon, DatabaseIcon, LinkIcon, LockIcon } from '@phosphor-icons/react';
import { Input } from '@cloudflare/kumo';
import PageHeader from '../components/PageHeader';

const BEHIND = [
  { icon: ChartBarIcon, title: 'Usage report', body: 'Searches, refiners and exports per day, with slow-query flags.' },
  { icon: DatabaseIcon, title: 'Contact lookup', body: 'Address, phone and email for one registration number, logged per lookup.' },
  { icon: LinkIcon, title: 'Link health', body: 'Broken or redirected notice and dispatch files, queued for re-scrape.' },
  { icon: ArrowsClockwiseIcon, title: 'Refresh', body: 'Trigger a pipeline sync and watch it report back.' },
];

export default function Admin() {
  const [key, setKey] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-7">
      <PageHeader
        title="Admin"
        description="Staff-only tools for the council: usage reporting, contact lookup and link health."
        meta={
          <span className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
            Restricted
          </span>
        }
      />

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setMessage(
              'Not wired in this prototype — the live page verifies the key on the server and never ships the link list to an unauthenticated client.'
            );
          }}
          className="rounded-[6px] border border-kumo-hairline p-5"
        >
          <div className="grid size-8 place-items-center rounded-[4px] border border-kumo-hairline text-kumo-subtle">
            <LockIcon size={15} />
          </div>
          <h2 className="mt-3 text-[15px] font-semibold text-kumo-strong">Staff access required</h2>
          <p className="mt-1 max-w-md text-[13px] leading-5 text-kumo-subtle">
            Enter the access key issued to your council account. Contact details are served only to
            an authenticated session and every lookup is recorded.
          </p>

          <label className="mt-4 block max-w-sm">
            <span className="text-[10px] uppercase tracking-[0.12em] text-kumo-subtle">
              Access key
            </span>
            <Input
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="••••••••••••"
              autoComplete="off"
              className="mt-1 h-8 w-full px-2 text-[12px]"
            />
          </label>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={key.trim() === ''}
              className="h-8 rounded-[4px] bg-tgpc-green px-3 text-[12px] font-semibold text-tgpc-ink transition-colors hover:bg-tgpc-green-dark disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
            >
              Unlock
            </button>
            <span className="text-[11px] text-kumo-subtle">Prototype · not authenticated</span>
          </div>

          {message && (
            <p role="status" className="mt-3 max-w-md text-[12px] leading-5 text-kumo-subtle">
              {message}
            </p>
          )}
        </form>

        <aside className="rounded-[6px] border border-kumo-hairline">
          <p className="border-b border-kumo-hairline px-4 py-2 text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
            Behind the gate
          </p>
          <ul className="divide-y divide-kumo-hairline">
            {BEHIND.map((item) => (
              <li key={item.title} className="flex gap-3 px-4 py-3">
                <item.icon size={15} className="mt-0.5 shrink-0 text-kumo-subtle" />
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-kumo-strong">{item.title}</p>
                  <p className="mt-0.5 text-[11px] leading-4 text-kumo-subtle">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
