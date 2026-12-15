/**
 * Contact details section for the profile drawer — a port of the live
 * `ContactDetails.svelte` (compact mode). Client-fetched from the
 * session-gated `/api/admin/contacts` endpoint, so contact PII only reaches
 * an authenticated browser that asks for it. Renders nothing without a DG
 * contact row (including when unauthenticated, which the endpoint 403s).
 */
import { useEffect, useState } from 'react';
import { PhoneIcon } from '@phosphor-icons/react';
import { getContacts } from '../lib/api';

type Contact = Record<string, string | null>;

const FIELDS: Array<[string, string]> = [
  ['mobile_no', 'Mobile'],
  ['email_id', 'Email'],
  ['dob', 'Date of birth'],
  ['date_of_registration', 'Registered on'],
  ['home_address', 'Home address'],
  ['home_state', 'Home state'],
  ['work_study_address', 'Work/study address'],
  ['work_study_state', 'Work/study state'],
];

export default function ContactDetails({ reg }: { reg: string }) {
  const [contact, setContact] = useState<Contact | null>(null);

  useEffect(() => {
    let cancelled = false;
    setContact(null);
    if (!reg) return;
    getContacts(reg).then((result) => {
      if (cancelled) return;
      if (!result || result === 'unauthorized' || result === 'invalid') {
        setContact(null);
        return;
      }
      const c = result.contact;
      setContact(c && Object.values(c).some((v) => v !== null && v !== '') ? c : null);
    });
    return () => {
      cancelled = true;
    };
  }, [reg]);

  if (!contact) return null;

  const shown = FIELDS.filter(([key]) => contact[key]);
  if (shown.length === 0) return null;

  return (
    <div className="space-y-2 border-t border-[var(--t-surface)] pt-2">
      <h3 className="flex items-center gap-2 text-xs font-semibold text-[var(--t-ink)]">
        <PhoneIcon size={16} className="text-[#00cc66]" aria-hidden="true" /> Contact Details
      </h3>
      <dl className="grid grid-cols-1 gap-2 text-xs">
        {shown.map(([key, label]) => (
          <div key={key}>
            <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--t-muted)]">{label}</dt>
            <dd className="mt-0.5 break-all text-[var(--t-ink-soft)]">{contact[key]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
