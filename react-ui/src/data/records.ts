/**
 * MOCK DATA ONLY — no live registry connection.
 * Shaped exactly like the real `PharmacistRecord` (ui/src/lib/types.ts) so the
 * backend swap in Phase 2 is a drop-in. Names are fictional.
 *
 * The row count is deliberately above MAX_SEARCH_RESULTS (200) so the
 * truncated-result path can be inspected without a backend. Rows past the
 * hand-written seeds are generated deterministically from name pools — same
 * shape, no randomness, so renders and screenshots stay stable.
 */
export type Category = 'BPharm' | 'DPharm' | 'MPharm' | 'PharmD' | 'QC' | 'QP';

export interface PharmacistRecord {
  registration_number: string;
  name: string;
  father_name: string | null;
  category: Category;
  serial_number: number;
  gender: 'Male' | 'Female';
  /** Public schema vocabulary: 'Active' | 'Inactive' (ARCHITECTURE.md). */
  status: 'Active' | 'Inactive';
  validity_date: string | null;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  BPharm: 'B.Pharm',
  DPharm: 'D.Pharm',
  MPharm: 'M.Pharm',
  PharmD: 'Pharm.D',
  QC: 'QC',
  QP: 'QP',
};

export const CATEGORIES: Category[] = ['BPharm', 'DPharm', 'MPharm', 'PharmD', 'QC', 'QP'];

export const TOTAL_REGISTRATIONS = 92166;
export const TOTAL_CONTACTS = 36418;
/** Hours since the last pipeline run. Phase 2 reads this from `metadata.last_sync`. */
export const LAST_SYNC_HOURS = 24;

const SEED: PharmacistRecord[] = [
  { registration_number: 'TS000001', name: 'Aarav Venkata Rao', father_name: 'Srinivas Rao', category: 'BPharm', serial_number: 1, gender: 'Male', status: 'Active', validity_date: '2027-03-14' },
  { registration_number: 'TS000687', name: 'Meghana Reddy', father_name: 'Krishna Reddy', category: 'DPharm', serial_number: 697, gender: 'Female', status: 'Active', validity_date: '2027-01-09' },
  { registration_number: 'TSDR000001', name: 'Nikhil Chandra Varma', father_name: 'Raghava Varma', category: 'PharmD', serial_number: 169, gender: 'Male', status: 'Active', validity_date: '2028-06-30' },
  { registration_number: 'TS002410', name: 'Sahithi Prabhavathi', father_name: 'Ramachandra Prabhavathi', category: 'QC', serial_number: 2500, gender: 'Female', status: 'Active', validity_date: '2027-11-02' },
  { registration_number: 'TS002540', name: 'Vamsi Mohan Karthikeya', father_name: 'Suri Karthikeya', category: 'QP', serial_number: 2618, gender: 'Male', status: 'Inactive', validity_date: '2025-12-31' },
  { registration_number: 'TS003112', name: 'Anjali Srujana', father_name: 'Devender Srujana', category: 'MPharm', serial_number: 3180, gender: 'Female', status: 'Active', validity_date: '2027-08-21' },
  { registration_number: 'TS003498', name: 'Rohit Bhaskar Chary', father_name: 'Anand Chary', category: 'BPharm', serial_number: 3561, gender: 'Male', status: 'Active', validity_date: '2027-05-17' },
  { registration_number: 'TSDR000214', name: 'Keerthi Vandana', father_name: 'Mallesh Vandana', category: 'PharmD', serial_number: 382, gender: 'Female', status: 'Active', validity_date: '2028-02-11' },
  { registration_number: 'TS004007', name: 'Sai Teja Ramakrishna', father_name: 'Gopal Ramakrishna', category: 'DPharm', serial_number: 4096, gender: 'Male', status: 'Inactive', validity_date: '2025-09-30' },
  { registration_number: 'TS004662', name: 'Lavanya Padmavathi', father_name: 'Suresh Padmavathi', category: 'MPharm', serial_number: 4741, gender: 'Female', status: 'Active', validity_date: '2027-04-08' },
  { registration_number: 'TS005219', name: 'Imran Qureshi', father_name: 'Abdul Qureshi', category: 'BPharm', serial_number: 5308, gender: 'Male', status: 'Active', validity_date: '2027-10-26' },
  { registration_number: 'TS005884', name: 'Divya Sree Nandini', father_name: 'Balaiah Nandini', category: 'QC', serial_number: 5992, gender: 'Female', status: 'Active', validity_date: '2026-12-19' },
  { registration_number: 'TS006351', name: 'Pranav Deshmukh', father_name: 'Vijay Deshmukh', category: 'DPharm', serial_number: 6447, gender: 'Male', status: 'Active', validity_date: '2027-07-03' },
  { registration_number: 'TS006930', name: 'Hima Bindu Sarojini', father_name: 'Narasimha Sarojini', category: 'BPharm', serial_number: 7042, gender: 'Female', status: 'Inactive', validity_date: '2025-11-15' },
  { registration_number: 'TS007411', name: 'Yashwanth Goud', father_name: 'Ramesh Goud', category: 'QP', serial_number: 7530, gender: 'Male', status: 'Active', validity_date: '2027-02-27' },
  { registration_number: 'TS008052', name: 'Swathi Kiranmayi', father_name: 'Prasad Kiranmayi', category: 'MPharm', serial_number: 8174, gender: 'Female', status: 'Active', validity_date: '2028-01-05' },
  { registration_number: 'TS008719', name: 'Aditya Srikar', father_name: 'Mohan Srikar', category: 'BPharm', serial_number: 8842, gender: 'Male', status: 'Active', validity_date: '2027-09-12' },
  { registration_number: 'TSDR000331', name: 'Fatima Nasreen', father_name: 'Yousuf Nasreen', category: 'PharmD', serial_number: 596, gender: 'Female', status: 'Active', validity_date: '2028-04-23' },
];

const FIRST = ['Aditya', 'Bhavya', 'Chandana', 'Deepthi', 'Eshwar', 'Gayathri', 'Harish', 'Indira', 'Jagadish', 'Kavya', 'Lokesh', 'Madhavi', 'Naveen', 'Pallavi', 'Rakesh', 'Sindhu', 'Tarun', 'Usha', 'Vinay', 'Yashoda', 'Srikanth', 'Swetha', 'Pavan', 'Meena'];
const LAST = ['Reddy', 'Goud', 'Rao', 'Naidu', 'Chary', 'Varma', 'Sharma', 'Kumar', 'Prasad', 'Raju', 'Yadav', 'Murthy', 'Acharya', 'Babu', 'Prabhu', 'Sastry', 'Joshi', 'Pillai', 'Menon', 'Shetty'];
const FATHER = ['Ramesh', 'Suresh', 'Mahesh', 'Narasimha', 'Venkatesh', 'Prabhakar', 'Anjaneyulu', 'Bhaskar', 'Chandraiah', 'Damodar', 'Gopal', 'Hanumantha', 'Ishwar', 'Janardhan', 'Krishna', 'Lakshman', 'Mohan', 'Nagesh', 'Panduranga', 'Raghavulu', 'Satyanarayana', 'Vijay'];
const GEN_CATEGORIES: Category[] = ['BPharm', 'BPharm', 'DPharm', 'BPharm', 'DPharm', 'MPharm', 'PharmD', 'BPharm', 'QC', 'QP'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Deterministic filler rows, appended after the seeds. */
function generate(count: number): PharmacistRecord[] {
  const out: PharmacistRecord[] = [];
  const combos = FIRST.length * LAST.length;
  for (let i = 0; i < count; i++) {
    // 7 is coprime with `combos`, so names never repeat before the pool wraps.
    const idx = (i * 7 + 11) % combos;
    const first = FIRST[idx % FIRST.length];
    const last = LAST[Math.floor(idx / FIRST.length)];
    const fatherFirst = FATHER[(idx * 3) % FATHER.length];
    const category = GEN_CATEGORIES[i % GEN_CATEGORIES.length];
    const serial = 9000 + i * 137;
    const inactive = i % 11 === 0;
    const year = inactive ? 2025 : 2027 + (i % 3);
    const rpcPrefix = category === 'PharmD' ? 'TSDR' : 'TS';
    out.push({
      registration_number: `${rpcPrefix}${String(serial).padStart(6, '0')}`,
      name: `${first} ${last}`,
      father_name: `${fatherFirst} ${last}`,
      category,
      serial_number: serial,
      gender: idx % 2 === 0 ? 'Female' : 'Male',
      status: inactive ? 'Inactive' : 'Active',
      validity_date: `${year}-${pad2((i % 12) + 1)}-${pad2((i % 27) + 1)}`,
    });
  }
  return out;
}

/** Displayed in serial order — the Results header says so. */
export const RECORDS: PharmacistRecord[] = [...SEED, ...generate(192)].sort(
  (a, b) => a.serial_number - b.serial_number
);
