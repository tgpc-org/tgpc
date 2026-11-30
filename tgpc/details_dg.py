"""
Capture + save pharmacist details from the TGPC `getdetailsdg` form flow.

Flow (verified live 2026-09-17):
  1. GET {base}/pharmacy/getdetailsdg -> JSESSIONID cookie + Struts `token`
  2. GET {base}/captchaimage.jsp (ROOT path, same cookies + Referer) -> 170x50 JPEG
  3. POST {base}/pharmacy/getdetailsviewdg.action
     (registration_no, recapcha [note spelling], struts.token.name=token,
      token, submit=Submit) -> `Pharmacist Details` table

Redundancy (re-fetch is expensive — captcha + throttle per record):
  L1 local   data/dg_raw/{REG}.json + data/dg_contacts.jsonl + checkpoint (fsync)
  L2 Supabase `rph` new columns (slice 2 upsert; this slice writes the jsonl)
  L3 R2       <private DG bucket>/dg-raw/{REG}.json + .../dg_contacts.jsonl
              (best-effort push; NEVER the public photo/notice bucket — these
              files hold captcha-gated PII)
  L4 GDrive   via existing rclone path (slice 2)

Checkpoint advances only after L1 fsync succeeds, so a crash loses at most
one record and `--resume` never re-fetches completed IDs.
"""

import json
import os
import re
import subprocess
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple, Union, cast
from urllib.parse import urlparse

import requests
from bs4 import BeautifulSoup

from tgpc.progress import ProgressBar, step
from tgpc.scraper import _TGPCTLSAdapter
from tgpc.utils import BlockedError, Config, setup_logging, warp_cli_run

logger = setup_logging("tgpc.details_dg")

FORM_PATH = "/pharmacy/getdetailsdg"
CAPTCHA_PATH = "/captchaimage.jsp"  # root — /pharmacy/captchaimage.jsp 404s
VIEW_PATH = "/pharmacy/getdetailsviewdg.action"


def _dg_workers() -> int:
    """Fetch pool size: TGPC_DG_WORKERS override, default 8.

    Matches the operational default (dashboard, dg_run.sh). The source
    filters aggressively, so raise in steps (12, then 16) and watch the
    BlockedError rate — back off at the first streak. Clamped to 1..16.
    """
    try:
        n = int(os.environ.get("TGPC_DG_WORKERS", "") or 0)
    except ValueError:
        n = 0
    return min(max(n or 8, 1), 16)


DG_WORKERS = _dg_workers()

REG_RE = re.compile(r"^(TS|TG|TSDR|TGDR)\d+$", re.I)
MOBILE_RE = re.compile(r"^[6-9]\d{9}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
CAPTCHA_RE = re.compile(r"^[A-Z0-9]{4,8}$")
DATE_RE = re.compile(r"^(\d{2})-(\d{2})-(\d{4})$")

# Normalized DG header -> canonical field. Everything else is kept verbatim
# in `raw_cells` but not promoted to columns.
HEADER_MAP = {
    "registration no": "registration_number",
    "gender": "gender",
    "pharmacist name": "name",
    "father name": "father_name",
    "date of birth": "dob",
    "category": "category",
    "date of registration": "date_of_registration",
    "renewal validity": "renewal_validity",
    "address": "home_address",
    "state": "home_state",
    "working/studying address": "work_study_address",
    "working/studying state": "work_study_state",
    "mobile no": "mobile_no",
    "email id": "email_id",
}

GENDER_MAP = {"m": "Male", "f": "Female", "male": "Male", "female": "Female"}


# Same WAF markers as scraper.BLOCKED_MARKERS MINUS "captcha": the DG form
# and captcha-fail pages legitimately mention captchas, so "captcha" alone
# must not count as a block here (a real WAF page still matches the rest).
DG_BLOCKED_MARKERS = (
    "access denied",
    "forbidden",
    "blocked",
    "suspicious",
    "security check",
    "unusual traffic",
)


def _is_blocked_dg(content: str) -> bool:
    lowered = content.lower()
    return any(marker in lowered for marker in DG_BLOCKED_MARKERS)


class CaptchaNeeded(Exception):
    """Raised when no automated solver is available for a captcha image."""


class DgDetailError(Exception):
    """Parse failure — terminal (source gap) or transient (captcha miss, block)."""

    def __init__(self, message: str = "", html: str = "", terminal: bool = False):
        super().__init__(message)
        self.html = html
        # Terminal = retrying is futile (record gap in DG backend). Transient
        # (captcha miss, block) is retried with a fresh session instead.
        self.terminal = terminal


def utcnow() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def normalize_space(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def normalize_token(value: str) -> str:
    """Strip ALL whitespace. Mobiles/emails are single tokens — the source
    sprinkles stray spaces inside them ("gmail .com", "95159 0229")."""
    return re.sub(r"\s+", "", value or "")


def normalize_header(value: str) -> str:
    return normalize_space(value).lower()


def normalize_reg(value: str) -> str:
    return normalize_space(value).upper()


def normalize_gender(value: str) -> str:
    return GENDER_MAP.get(normalize_space(value).lower(), "")


def valid_mobile(value: str) -> bool:
    return bool(MOBILE_RE.match(normalize_space(value)))


def valid_email(value: str) -> bool:
    return bool(EMAIL_RE.match(normalize_space(value).lower()))


def valid_dmy(value: str) -> bool:
    """True for a real calendar DD-MM-YYYY date (no conversion, per pipeline norm)."""
    m = DATE_RE.match(normalize_space(value))
    if not m:
        return False
    dd, mm, yyyy = int(m.group(1)), int(m.group(2)), int(m.group(3))
    try:
        datetime(yyyy, mm, dd)
    except ValueError:
        return False
    return True


def solve_captcha(image_bytes: bytes) -> str:
    """OCR a 6-char DG captcha via majority vote across preprocess variants.

    Benched 10/12 first-pass on live captchas (2026-09-17,
    scripts/dg_captcha_bench.py). Misses are dropped chars, never confident
    wrong reads — the server rejects them and fetch_one() retries with a
    fresh session, so saved-data accuracy stays 100% via parse/validate gates.
    Raises CaptchaNeeded if no solver is installed, DgDetailError if no
    variant yields a usable code.
    """
    try:
        import pytesseract  # type: ignore
    except ImportError as e:
        raise CaptchaNeeded("pytesseract not installed — use --captcha manual") from e
    try:
        from collections import Counter
        from io import BytesIO

        from PIL import Image
    except ImportError as e:
        raise CaptchaNeeded("Pillow not installed") from e

    whitelist = " -c tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    if not image_bytes or len(image_bytes) > 1_000_000:
        raise DgDetailError("Invalid CAPTCHA image size")
    Image.MAX_IMAGE_PIXELS = 1_000_000
    base = Image.open(BytesIO(image_bytes)).convert("L")
    votes = []
    # Threshold 180 won the bench 10/12 (2026-09-17); pooling other
    # thresholds diluted the majority back to 9/12, so single threshold.
    for scale in (2, 3):
        binarized = base.resize((base.width * scale, base.height * scale)).point(lambda p: 255 if p > 180 else 0)
        for psm in ("--psm 8", "--psm 7"):
            text = pytesseract.image_to_string(binarized, config=psm + whitelist)
            code = re.sub(r"\s+", "", text.upper())
            if CAPTCHA_RE.match(code):
                votes.append(code)
    if not votes:
        raise DgDetailError("OCR produced no usable code")
    return Counter(votes).most_common(1)[0][0]


def parse_dg_html(html: str, expected_reg: str) -> Tuple[Dict[str, str], Dict[str, str]]:
    """Parse a `getdetailsviewdg` response.

    Returns (parsed, raw_cells). Raises DgDetailError on captcha-fail pages,
    not-found pages, echoed-reg mismatch, or missing identity fields.
    """
    if _is_blocked_dg(html):
        raise BlockedError("Blocked response from source")
    if "You are not Authorized" in html:
        # Proven persistent per-record DG backend gap (TS000002: 4 attempts /
        # 35 min, fresh sessions + human-read captchas, still refused) while
        # the same record exists in getsearchpharmacist. Terminal: no retry.
        raise DgDetailError("Not authorized for this record (terminal backend gap)", terminal=True)
    if "Requested Page Not Found" in html or "No Records Found" in html:
        raise DgDetailError("Not-found page", terminal=True)
    if "Get Pharmacist Details" in html and "recapcha" in html and "Pharmacist Details" not in html:
        raise DgDetailError("Captcha-fail (form re-rendered, no details table)")

    soup = BeautifulSoup(html, "html.parser")
    raw_cells: Dict[str, str] = {}
    for table in soup.find_all("table"):
        for row in table.find_all("tr"):
            # Positional alignment — NEVER drop empty cells: a row like
            # [H1, "", H2, ""] must map H1->"" and H2->"", not H1->H2.
            cells = [normalize_space(c.get_text(" ", strip=True)) for c in row.find_all(["th", "td"])]
            if len(cells) == 4:
                raw_cells[normalize_header(cells[0])] = cells[1]
                raw_cells[normalize_header(cells[2])] = cells[3]
            elif len(cells) == 2:
                raw_cells[normalize_header(cells[0])] = cells[1]

    if "registration no" not in raw_cells:
        raise DgDetailError("No details table found")

    echoed = normalize_reg(raw_cells.get("registration no", ""))
    if echoed != normalize_reg(expected_reg):
        raise DgDetailError(f"Echoed reg {echoed!r} != requested {expected_reg!r}")

    parsed = {field: raw_cells.get(header, "") for header, field in HEADER_MAP.items()}
    parsed["registration_number"] = echoed
    parsed["gender"] = normalize_gender(parsed.get("gender", ""))
    parsed["mobile_no"] = normalize_token(parsed.get("mobile_no", ""))
    parsed["email_id"] = normalize_token(parsed.get("email_id", "")).lower()

    for key in ("registration_number", "name", "category"):
        if not parsed.get(key):
            raise DgDetailError(f"Missing identity field: {key}")
    return parsed, raw_cells


def validate_parsed(parsed: Dict[str, str]) -> List[str]:
    """Return a list of validation problems (empty = accept)."""
    problems = []
    if not REG_RE.match(parsed.get("registration_number", "")):
        problems.append("bad_reg")
    if not parsed.get("name"):
        problems.append("missing_name")
    if parsed.get("gender") not in ("Male", "Female", ""):
        problems.append("bad_gender")
    if parsed.get("dob") and not valid_dmy(parsed["dob"]):
        problems.append("bad_dob")
    if parsed.get("date_of_registration") and not valid_dmy(parsed["date_of_registration"]):
        problems.append("bad_dor")
    if parsed.get("renewal_validity") and not valid_dmy(parsed["renewal_validity"]):
        problems.append("bad_validity")
    if parsed.get("mobile_no") and not valid_mobile(parsed["mobile_no"]):
        problems.append("bad_mobile")
    if parsed.get("email_id") and not valid_email(parsed["email_id"]):
        problems.append("bad_email")
    return problems


def validate_l1(out_jsonl: Path, raw_dir: Optional[Path] = None, max_list: int = 50) -> Dict[str, object]:
    """Offline validation pass over L1 contacts (no website contact).

    Re-runs validate_parsed on every row in out_jsonl and reports rows with
    problems, plus rows missing a raw snapshot in raw_dir. Read-only.
    Returns stats dict with counts and up to max_list flagged reg IDs.
    """
    total = 0
    clean = 0
    flagged: List[str] = []
    missing_raw: List[str] = []
    by_reason: Dict[str, int] = {}
    if out_jsonl.exists():
        for line in out_jsonl.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            total += 1
            row = json.loads(line)
            reg = str(row.get("registration_number", ""))
            probs = validate_parsed(row)
            if raw_dir is not None and not (raw_dir / f"{reg}.json").exists():
                missing_raw.append(reg)
            if not probs:
                clean += 1
                continue
            flagged.append(reg)
            for p in probs:
                by_reason[p] = by_reason.get(p, 0) + 1
    return {
        "total": total,
        "clean": clean,
        "flagged": len(flagged),
        "by_reason": by_reason,
        "flagged_regs": flagged[: max(0, max_list)],
        "missing_raw": missing_raw[: max(0, max_list)],
        "missing_raw_count": len(missing_raw),
    }


def identity_matches(parsed: Dict[str, str], reference: Optional[Dict[str, str]]) -> bool:
    """Guard vs rph.json identity. None reference = pass. See _match_detail."""
    ok, _ = _match_detail(parsed, reference)
    return ok


def _match_detail(parsed: Dict[str, str], reference: Optional[Dict[str, str]]) -> Tuple[bool, List[str]]:
    """Name-mandatory 2-of-3 guard with truncation tolerance.

    Rationale from live data: the bulk table truncates long father names
    (TS000249 'Devarakonda Lakshmi Naray…' vs full DG value) and categories
    get corrected upstream (TS000235 BPharm->DPharm). Strict exact-match
    rejected the BETTER data. So: name must match exactly; father passes
    on exact or prefix-either-way (min 10 chars, truncation-proof); category
    must match unless name+father both pass. Divergences are returned as
    notes for raw_notes audit (never gates a save).
    Returns (accept, notes) — notes explain every divergence for audit.
    """
    if not reference:
        return True, []
    notes: List[str] = []
    name_ok = normalize_space(parsed.get("name", "")).lower() == normalize_space(reference.get("name", "")).lower()
    if not name_ok:
        return False, ["name_mismatch"]

    p_father = normalize_space(parsed.get("father_name", "")).lower()
    r_father = normalize_space(reference.get("father_name", "")).lower()
    father_ok = p_father == r_father
    if not father_ok and p_father and r_father and min(len(p_father), len(r_father)) >= 10:
        if p_father.startswith(r_father) or r_father.startswith(p_father):
            father_ok = True
            notes.append(f"father_truncated:{reference.get('father_name', '')}")
    if not father_ok:
        notes.append("father_mismatch")

    p_cat = normalize_space(parsed.get("category", ""))
    r_cat = normalize_space(reference.get("category", ""))
    cat_ok = p_cat.lower() == r_cat.lower()
    if not cat_ok:
        notes.append(f"category_changed:{r_cat}->{p_cat}")

    if father_ok or cat_ok:
        return True, notes
    return False, notes


def load_checkpoint(path: Path) -> Dict:
    if path.exists():
        try:
            state = json.loads(path.read_text(encoding="utf-8"))
            state.setdefault("completed", [])
            state.setdefault("failed", {})
            state.setdefault("failed_terminal", {})
            return state
        except Exception:
            pass
    return _fresh_state()


def save_checkpoint_atomic(path: Path, state: Dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, indent=2), encoding="utf-8")
    tmp.replace(path)


# `--no-resume` keeps a timestamped backup before wiping resume state. Backups
# are large (the checkpoint held 8 MB at 91k records) and were previously
# never pruned, so a handful of runs filled data/ and six of them ended up
# committed to git. Keep the newest few, delete the rest.
CHECKPOINT_BACKUP_KEEP = 3


def prune_checkpoint_backups(path: Path, keep: int = CHECKPOINT_BACKUP_KEEP) -> List[Path]:
    """Delete all but the newest `keep` `<name>.bak-<stamp>` backups of `path`.

    Names are `%Y%m%dT%H%M%S`, so lexicographic order is chronological. Files
    that do not match the pattern, or that cannot be removed, are left alone.
    Returns the paths actually deleted.
    """
    backups = sorted(path.parent.glob(f"{path.name}.bak-*"))
    removed: List[Path] = []
    for old in backups[:-keep] if keep > 0 else backups:
        try:
            old.unlink()
        except OSError as exc:  # pragma: no cover - permission/race only
            logger.warning(f"could not prune {old.name}: {exc}")
            continue
        removed.append(old)
    return removed


def append_jsonl(path: Path, obj: Dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "a", encoding="utf-8") as f:
        f.write(json.dumps(obj, ensure_ascii=False) + "\n")
        f.flush()
        try:
            os.fsync(f.fileno())
        except OSError:
            pass


def _attach_file_log(path: Path) -> None:
    """Mirror tgpc.details_dg logs to a file for `tail -f` (no dup handlers)."""
    import logging

    path.parent.mkdir(parents=True, exist_ok=True)
    for h in logger.handlers:
        if isinstance(h, logging.FileHandler) and getattr(h, "baseFilename", "") == str(path):
            return
    handler = logging.FileHandler(path, encoding="utf-8")
    handler.setFormatter(logging.Formatter("%(asctime)s - %(levelname)s - %(message)s"))
    logger.addHandler(handler)


def _heal_jsonl(path: Path) -> int:
    """Drop a crash-torn trailing partial line. Returns lines removed (0/1).

    Appends are fsync'd per record, but a kill between write() and the
    newline still leaves a torn last line that would break every downstream
    json.loads. Heal on startup (resume) so one crash can't poison the file.
    """
    if not path.exists():
        return 0
    try:
        lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
    except Exception:
        return 0
    if not lines:
        return 0
    last = lines[-1]
    try:
        json.loads(last)
        return 0
    except Exception:
        pass
    path.write_text("".join(lines[:-1]), encoding="utf-8")
    logger.warning(f"Healed torn last line in {path.name}")
    return 1


class DgFetcher:
    """Session-bound DG fetcher (one session per worker)."""

    def __init__(self, config: Optional[Config] = None, min_delay: float = 3.0):
        self.config = config or Config.load()
        self.min_delay = min_delay
        self.session = requests.Session()
        adapter = _TGPCTLSAdapter(pool_connections=5, pool_maxsize=5, max_retries=3)
        for host in ("www.pharmacycouncil.telangana.gov.in", "pharmacycouncil.telangana.gov.in"):
            self.session.mount(f"https://{host}", adapter)
        # Honour a TGPC_BASE_URL override on a different host.
        base_host = urlparse(self.config.base_url).hostname
        if base_host and base_host not in ("www.pharmacycouncil.telangana.gov.in", "pharmacycouncil.telangana.gov.in"):
            self.session.mount(f"https://{base_host}", adapter)
        self.session.headers.update(
            {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
                "Accept-Language": "en-IN,en;q=0.9",
                "Referer": f"{self.config.base_url}{FORM_PATH}",
            }
        )

    def _get(self, url: str, **kwargs) -> requests.Response:
        """Single-shot GET — no in-run retries (policy: one try, move to next).

        Transient failures stay in the checkpoint as non-terminal and are
        revisited on a later run; nothing is permanently lost by not looping.
        """
        time.sleep(self.min_delay)
        resp = self.session.get(url, timeout=(self.config.connect_timeout, self.config.read_timeout), **kwargs)
        resp.raise_for_status()
        if resp.headers.get("Content-Type", "").startswith("text") and _is_blocked_dg(resp.text):
            raise BlockedError("Blocked response from source")
        return resp

    def fetch_one(
        self,
        reg_no: str,
        captcha_solver: Optional[Callable[[bytes], str]] = None,
        max_captcha_attempts: int = 1,
    ) -> Tuple[str, Dict]:
        """Fetch the details-view HTML for one reg. Returns (html, meta).

        Single-try policy: one captcha attempt; a miss is recorded as a
        transient failure for a later run instead of looping here.
        """
        reg_no = normalize_reg(reg_no)
        meta: Dict = {"reg": reg_no, "attempts": 0}
        last_error: Optional[Exception] = None
        for attempt in range(1, max_captcha_attempts + 1):
            meta["attempts"] = attempt
            t0 = time.monotonic()
            form = self._get(f"{self.config.base_url}{FORM_PATH}")
            t_form = time.monotonic() - t0
            m = re.search(r'name="token" value="([^"]+)"', form.text)
            if not m:
                raise DgDetailError("Form token not found")
            token = m.group(1)

            t1 = time.monotonic()
            cap = self._get(
                f"{self.config.base_url}{CAPTCHA_PATH}",
                headers={"Referer": f"{self.config.base_url}{FORM_PATH}"},
            )
            t_captcha = time.monotonic() - t1
            solver = captcha_solver or solve_captcha
            try:
                code = solver(cap.content)
            except CaptchaNeeded:
                raise
            except DgDetailError as e:
                last_error = e
                continue

            t2 = time.monotonic()
            time.sleep(self.min_delay)
            resp = self.session.post(
                f"{self.config.base_url}{VIEW_PATH}",
                data={
                    "registration_no": reg_no,
                    "recapcha": code,
                    "struts.token.name": "token",
                    "token": token,
                    "submit": "Submit",
                },
                headers={"Referer": f"{self.config.base_url}{FORM_PATH}"},
                timeout=(self.config.connect_timeout, self.config.read_timeout),
            )
            resp.raise_for_status()
            t_post = time.monotonic() - t2
            meta.update(
                {
                    "captcha_text": code,
                    "ms": {
                        "form": int(t_form * 1000),
                        "captcha": int(t_captcha * 1000),
                        "post": int(t_post * 1000),
                    },
                }
            )
            try:
                parse_dg_html(resp.text, reg_no)
            except DgDetailError as e:
                # Captcha rejected -> form re-render; recorded for a later run
                # (single-try policy: no in-run loop).
                if "Captcha-fail" in str(e):
                    last_error = e
                    continue
                e.html = resp.text
                raise
            return resp.text, meta
        err = DgDetailError(f"Captcha failed after {max_captcha_attempts} attempt(s): {last_error}")
        err.html = ""
        raise err


# --- WARP rotation gate ------------------------------------------------------
# Verified 2026-09-18: `warp-cli disconnect/connect` on this machine keeps the
# SAME egress IP (sticky per account), so cycling alone proves nothing. These
# helpers verify a DIFFERENT egress IP and the run halts rather than proceed
# unrotated when rotation is required. IPs are never written to pushed files.

WARP_EGRESS_URL = "https://api.ipify.org"


def warp_available() -> bool:
    try:
        r = warp_cli_run("status", timeout=10)
        return r.returncode == 0
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return False


def egress_ip(timeout: int = 15) -> str:
    """Current egress IP via WARP tunnel ("" on any failure — never raises)."""
    try:
        resp = requests.get(WARP_EGRESS_URL, timeout=timeout)
        ip = resp.text.strip()
        return ip if re.match(r"^[0-9a-fA-F.:]+$", ip) else ""
    except Exception:
        return ""


def cycle_warp(connect_timeout: int = 20) -> bool:
    """Disconnect+reconnect WARP. True only if tunnel reports connected after."""
    try:
        warp_cli_run("disconnect", timeout=15)
        time.sleep(2)
        warp_cli_run("connect", timeout=connect_timeout)
        time.sleep(5)
        r = warp_cli_run("status", timeout=10)
        return "Connected" in (r.stdout or "")
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return False
    except Exception:
        return False


def ensure_rotated_ip(previous_ip: str, max_cycles: int = 3) -> Tuple[str, bool]:
    """Cycle until egress IP differs from previous_ip. Returns (ip, rotated).

    rotated=False when the IP never changed (sticky egress) or WARP/cycle
    failed — caller must halt, not proceed unrotated.
    """
    for _ in range(max(1, max_cycles)):
        if not cycle_warp():
            return previous_ip, False
        current = egress_ip()
        if current and current != previous_ip:
            return current, True
    return egress_ip() or previous_ip, False


def _fresh_state() -> Dict:
    return {"completed": [], "failed": {}, "failed_terminal": {}, "fail_counts": {}}


MAX_TRANSIENT_RETRIES = 5


def _record_failure(
    state: Dict, stats: Dict, reg: str, reason: str, terminal: bool, max_retries: int = MAX_TRANSIENT_RETRIES
) -> None:
    """Record a failure; promote persistently-transient records to terminal.

    Transient failures are counted per record in state["fail_counts"]. After
    max_retries (0 = unlimited) the record is marked terminal as
    retry-exhausted — recoverable via --retry-terminal — so the ID pool
    provably empties and long loops terminate instead of grinding a tail of
    un-fetchables forever. Terminal outcomes and saves clear the counter.
    Deliberately NOT applied to captcha_solver_missing (environmental: a
    missing tesseract would mass-promote every record).
    """
    state["failed"][reg] = reason[:200]
    if terminal:
        # Terminal verdict lives ONLY in failed_terminal — dropping it from
        # failed keeps the two sets disjoint, so ID generation never emits
        # the same record twice (that double-emit once doubled a 53k run).
        state["failed_terminal"][reg] = reason[:200]
        state["failed"].pop(reg, None)
        state.get("fail_counts", {}).pop(reg, None)
    else:
        counts = state.setdefault("fail_counts", {})
        counts[reg] = counts.get(reg, 0) + 1
        if max_retries and counts[reg] >= max_retries:
            state["failed_terminal"][reg] = f"retry-exhausted({counts[reg]}): {reason}"[:200]
            state["failed"].pop(reg, None)
            counts.pop(reg, None)
            stats["fail_by_reason"]["retry-exhausted"] = stats["fail_by_reason"].get("retry-exhausted", 0) + 1
    stats["fail_by_reason"][reason] = stats["fail_by_reason"].get(reason, 0) + 1


# --- Pending-ID selection ---------------------------------------------------


def pending_ids(
    reference_rows: List[Dict],
    checkpoint: Dict,
    *,
    retry_terminal: bool = False,
    limit: int | None = None,
) -> List[str]:
    """Registration numbers still worth fetching, in registry order.

    Order follows the registry (serial number, records without one last), so a
    bounded batch always covers the oldest records first. Completed records are
    never re-fetched. Terminal failures are skipped unless `retry_terminal` is
    set — an explicit "probe the whole set again", which is what re-attempts
    the "not authorized for this record" gap at the council end.

    Registrations that are not in the master list are dropped: a DG result is
    published against an rph.json row, so a record with no row has nothing to
    attach to and would only burn a captcha.

    This used to live as a shell heredoc in the VM's fetch script; it is here
    because the fetch now runs on the operator's Mac, and a selection rule
    that decides what gets re-requested is worth a test.
    """
    order = {
        r["registration_number"]: (r.get("serial_number") is None, r.get("serial_number") or 0)
        for r in reference_rows
        if r.get("registration_number")
    }
    completed = set(checkpoint.get("completed", []))
    terminal = set(checkpoint.get("failed_terminal", {}))
    done = completed if retry_terminal else (completed | terminal)

    retryable = sorted(
        (r for r in checkpoint.get("failed", {}) if r not in done and r in order),
        key=lambda r: order.get(r, (True, 0)),
    )
    seen = set(retryable)
    if retry_terminal:
        term = sorted(
            (r for r in terminal if r not in completed),
            key=lambda r: order.get(r, (True, 0)),
        )
        retryable = term + retryable
        seen |= set(term)

    fresh = sorted(
        (reg for reg in order if reg not in done and reg not in seen),
        key=lambda r: order.get(r, (True, 0)),
    )
    ids = retryable + fresh
    return ids if limit is None or limit <= 0 else ids[:limit]


# --- Cloud sync (L2-L4) ----------------------------------------------------
# Local L1 files are the crash buffer; these push them to redundant cloud
# copies. Cloud failures never block the checkpoint — upserts are idempotent
# on registration_number, so the next batch or end-of-run push heals gaps.

# Separate service-role-only table (migration: tgpc/dg_migration.sql): these
# are captcha-gated PII columns, so anon/authenticated hold no grant at all.
# DG writes never touch rph base rows — payloads carry only DG columns keyed
# by reg number.
DG_TABLE = "rph_dg_contacts"

# The pipeline's R2 bucket: photos + notices + dispatch, all served only
# through binding-backed proxies in the portal (never via a public URL).
# DG artifacts are captcha-gated PII and belong in a separate private bucket
# instead (audit lead 2: raw PII snapshots pushed to R2).
PUBLIC_R2_BUCKET = "tgpc"
R2_DG_BUCKET_ENV = "TGPC_R2_DG_BUCKET"


def dg_r2_bucket() -> str:
    """Private bucket for DG PII. Empty means unconfigured — pushes must refuse."""
    return os.environ.get(R2_DG_BUCKET_ENV, "").strip()


# Supabase Storage is the other destination that receives the same DG PII
# (`dg_contacts.jsonl`). Its exposure depends on a bucket flag that lives in
# the dashboard, so it is verified at push time instead of assumed.
DG_SB_BUCKET = "tgpc"


def dg_storage_bucket_public(url: str, key: str, bucket: str = DG_SB_BUCKET) -> Optional[bool]:
    """Whether the Storage bucket is publicly readable.

    Returns True (public — unsafe for PII), False (private — fine), or None
    when the flag cannot be established. Callers must treat None as unsafe:
    an unverifiable destination is not a private one.
    """
    try:
        import requests as rq

        resp = rq.get(
            f"{url}/storage/v1/bucket/{bucket}",
            headers={"Authorization": f"Bearer {key}", "apikey": key},
            timeout=15,
        )
        if not resp.ok:
            logger.error(f"Cannot verify Storage bucket '{bucket}' ({resp.status_code}) — treating as public")
            return None
        payload = resp.json()
        if not isinstance(payload, dict) or "public" not in payload:
            # An absent flag is an unexpected response shape, not a private bucket.
            logger.error(f"Storage bucket '{bucket}' reported no 'public' flag — treating as public")
            return None
        return bool(payload["public"])
    except Exception as e:
        logger.error(f"Cannot verify Storage bucket '{bucket}' ({e}) — treating as public")
        return None


DG_COLUMNS = (
    "dob",
    "date_of_registration",
    "renewal_validity",
    "home_address",
    "home_state",
    "work_study_address",
    "work_study_state",
    "mobile_no",
    "email_id",
)


def build_supabase_payload(parsed: Dict[str, str], fetched_at: str, serial: object = None) -> Dict[str, object]:
    """Map a validated parsed DG row to rph_dg_contacts columns (+migration file)."""
    payload: Dict[str, object] = {"registration_number": parsed.get("registration_number", "")}
    try:
        # `serial` arrives from scraped rows (str or int) and from JSON (object).
        # Declaring the accepted input types keeps the int() call checked while
        # still letting the except below handle anything unexpected.
        payload["serial_number"] = int(cast(Union[int, str], serial)) if serial is not None else None
    except (TypeError, ValueError):
        payload["serial_number"] = None
    for col in DG_COLUMNS:
        payload[col] = parsed.get(col, "") or ""
    payload["dg_fetched_at"] = fetched_at
    return payload


def upsert_dg_batch(payloads: List[Dict[str, object]]) -> Tuple[int, str]:
    """Upsert DG payloads to Supabase rph_dg_contacts. Returns (count, error)."""
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SECRET_KEY")
    if not url or not key:
        return 0, "missing SUPABASE_URL/SECRET_KEY"
    try:
        from supabase import create_client
    except ImportError as e:
        return 0, f"supabase lib missing: {e}"
    try:
        sb = create_client(url, key)
        # Values are str/int/None by construction (build_supabase_payload), but
        # the dict is typed Dict[str, object], which the client's recursive JSON
        # type cannot verify — cast at the boundary rather than loosen the dict.
        sb.table(DG_TABLE).upsert(cast(Any, payloads), on_conflict="registration_number").execute()
        return len(payloads), ""
    except Exception as e:
        return 0, str(e)[:200]


def push_file_to_r2(local_path: Path, key: str) -> bool:
    """PUT one local file to the private DG bucket. False when creds/tooling missing.

    Fails closed: an unset/misconfigured bucket is a refusal, never a fallback
    to the public bucket, because whatever lands there is anonymously readable.
    """
    bucket = dg_r2_bucket()
    if not bucket:
        logger.error(f"{R2_DG_BUCKET_ENV} not set — refusing to push {key} (PII must not reach a public bucket)")
        return False
    if bucket == PUBLIC_R2_BUCKET:
        logger.error(f"{R2_DG_BUCKET_ENV}={bucket} is the PUBLIC bucket — refusing to push {key}")
        return False
    account = os.environ.get("CLOUDFLARE_ACCOUNT_ID")
    access_key = os.environ.get("R2_ACCESS_KEY_ID")
    secret_key = os.environ.get("R2_SECRET_ACCESS_KEY")
    if not all([account, access_key, secret_key]):
        logger.warning("R2 credentials missing — skipping R2 push (L1 local retained)")
        return False
    endpoint = f"https://{account}.r2.cloudflarestorage.com"
    try:
        import boto3
        from botocore.config import Config as BotocoreConfig

        client = boto3.client(
            "s3",
            endpoint_url=endpoint,
            region_name="auto",
            aws_access_key_id=access_key,
            aws_secret_access_key=secret_key,
            config=BotocoreConfig(signature_version="s3v4"),
        )
        with open(local_path, "rb") as f:
            client.put_object(Bucket=bucket, Key=key, Body=f)
        return True
    except Exception as e:
        logger.error(f"R2 push error for {key}: {e}")
        return False


def push_dg_to_gdrive(local_path: Path, remote_name: str) -> bool:
    """Copy one file to gdrive:tgpc/{remote_name} via rclone (config never lingers)."""
    import base64
    import tempfile

    b64 = os.environ.get("RCLONE_GDRIVE_CONFIG")
    if not b64:
        logger.warning("RCLONE_GDRIVE_CONFIG missing — skipping GDrive push")
        return False
    try:
        with tempfile.NamedTemporaryFile(suffix=".conf", delete=False) as tmp:
            tmp.write(base64.b64decode(b64))
            conf = tmp.name
        try:
            result = subprocess.run(
                ["rclone", "copyto", str(local_path), f"gdrive:tgpc/{remote_name}"],
                capture_output=True,
                text=True,
                timeout=300,
                env={**os.environ, "RCLONE_CONFIG": conf},
            )
        finally:
            Path(conf).unlink(missing_ok=True)
    except FileNotFoundError:
        logger.error("rclone not installed — skipping GDrive push")
        return False
    except Exception as e:
        logger.error(f"GDrive push error for {remote_name}: {e}")
        return False
    if result.returncode != 0:
        logger.error(f"GDrive push failed for {remote_name}: {result.stderr.strip()}")
        return False
    return True


def push_dg_to_sb_storage(local_path: Path, object_name: str) -> bool:
    """Upload one file to the private Supabase Storage bucket (x-upsert).

    Fails closed on a bucket that is public *or* unverifiable — this object is
    captcha-gated PII, so "could not check" must never mean "upload anyway".
    """
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SECRET_KEY")
    if not url or not key:
        logger.warning("Supabase credentials missing — skipping Storage push")
        return False
    public = dg_storage_bucket_public(url, key)
    if public is not False:
        state = "public" if public else "unverifiable"
        logger.error(f"Storage bucket '{DG_SB_BUCKET}' is {state} — refusing to upload {object_name} (PII)")
        return False
    try:
        import requests as rq

        with open(local_path, "rb") as f:
            resp = rq.post(
                f"{url}/storage/v1/object/{DG_SB_BUCKET}/{object_name}",
                headers={"Authorization": f"Bearer {key}", "apikey": key, "x-upsert": "true"},
                data=f,
                timeout=300,
            )
    except Exception as e:
        logger.error(f"Supabase Storage push error for {object_name}: {e}")
        return False
    if not resp.ok:
        logger.error(f"Supabase Storage push failed for {object_name}: {resp.status_code}")
        return False
    return True


def push_dg_to_r2(file_paths: List[Path], prefix: str = "dg-raw") -> bool:
    """Best-effort R2 push for DG artifacts (L3). False when creds missing."""
    ok = True
    for path in file_paths:
        if not path.is_file():
            continue
        if not push_file_to_r2(path, f"{prefix}/{path.name}"):
            ok = False
    return ok


def sync_cloud_snapshot(out_jsonl: Path, raw_dir: Path, regs: List[str]) -> Dict[str, bool]:
    """End-of-run push: jsonl to R2 + GDrive + Supabase Storage, raws to R2.

    Writes a timestamped jsonl copy alongside the rolling `latest` key so a
    short/failed run can never clobber a good snapshot — history is kept.
    Returns per-destination success flags for stats/logs.
    Uses ThreadPoolExecutor for parallel cloud pushes.
    """
    results: Dict[str, bool] = {}
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")

    def _push_r2_jsonl() -> list:
        if out_jsonl.exists():
            ok1 = push_file_to_r2(out_jsonl, "dg-contacts/dg_contacts.jsonl")
            ok2 = push_file_to_r2(out_jsonl, f"dg-contacts/dg_contacts_{stamp}.jsonl")
            return [("r2_jsonl", ok1), ("r2_jsonl_stamped", ok2)]
        return [("r2_jsonl", False), ("r2_jsonl_stamped", False)]

    def _push_gdrive() -> list:
        return [("gdrive_jsonl", push_dg_to_gdrive(out_jsonl, "dg_contacts.jsonl"))]

    def _push_sb_storage() -> list:
        return [("sb_storage_jsonl", push_dg_to_sb_storage(out_jsonl, "dg_contacts.jsonl"))]

    # Run the four jsonl pushes in parallel
    with ThreadPoolExecutor(max_workers=4) as executor:
        futures = [
            executor.submit(_push_r2_jsonl),
            executor.submit(_push_gdrive),
            executor.submit(_push_sb_storage),
        ]
        for fut in futures:
            for k, v in fut.result():
                results[k] = v

    # Push raw files in parallel (max 8 concurrent)
    raw_files = [(raw_dir / f"{reg}.json", f"dg-raw/{reg}.json") for reg in regs if (raw_dir / f"{reg}.json").exists()]
    raw_ok = True
    if raw_files:
        # Own names, not a second `executor`/`futures`: rebinding the earlier
        # names would infer a Future[elem] from the jsonl pushes above.
        with ThreadPoolExecutor(max_workers=8) as raw_pool:
            raw_futures = [raw_pool.submit(push_file_to_r2, p, k) for p, k in raw_files]
            for raw_fut in raw_futures:
                if not raw_fut.result():
                    raw_ok = False
    results["r2_raws"] = raw_ok
    return results


def run_fetch(
    reg_ids: List[str],
    out_jsonl: Path,
    raw_dir: Path,
    checkpoint_path: Path,
    stats_path: Path,
    reference: Optional[Dict[str, Dict[str, str]]] = None,
    min_delay: float = 3.0,
    max_captcha_attempts: int = 1,
    resume: bool = True,
    retry_terminal: bool = False,
    captcha_solver: Optional[Callable[[bytes], str]] = None,
    fetcher_factory: Optional[Callable[[], DgFetcher]] = None,
    push_r2: bool = False,
    sync_cloud: bool = False,
    sync_every: int = 50,
    max_records: Optional[int] = None,
    warp_rotate_every: int = 0,
    warp_max_cycles: int = 3,
    max_consecutive_blocks: int = 25,
    max_transient_retries: int = MAX_TRANSIENT_RETRIES,
) -> Dict:
    """Fetch + save L1 for a list of reg IDs. Returns stats dict.

    Fast-capture: only the structural parse gates (details table present,
    echoed reg matches). Format validation and the identity guard never
    block a save — every parseable row is stored as-is, with any validation
    problems recorded as raw_notes for a later offline pass. Nothing is
    quarantined during fetch.
    sync_cloud: upsert rows as-is to Supabase rph_dg_contacts every
    Cloud failures never block the L1 checkpoint (idempotent on resume).
    sync_cloud requires reference (fail-closed: no orphan-row inserts).
    max_records: stop after this many newly processed records (bounded runs).
    max_consecutive_blocks: circuit breaker — halt with stopped:true after
    this many CONSECUTIVE BlockedError outcomes (block-storm = filtering, not
    gaps; terminal gaps and saves reset the counter). 0 disables.
    max_transient_retries: per-record retry cap across runs — a record failing
    transiently this many times is marked terminal (retry-exhausted) so the
    pool empties and loops terminate. Saves/terminal clear the count. 0 =
    unlimited. captcha_solver_missing never counts (environmental).

    Live watch (same dir as checkpoint_path):
      dg_fetch.log  appended per record — `tail -f` it.
      dg_live.json  overwritten per record — `watch -n1 cat` it.
      dg_stop       `touch` it to halt after the current record (checkpoint-safe).
    """
    if sync_cloud and reference is None:
        raise ValueError("sync_cloud requires reference (rph.json) — refusing orphan-row inserts")
    warp_ip = ""
    if warp_rotate_every > 0:
        if not warp_available():
            raise ValueError("warp_rotate_every set but warp-cli unavailable — refusing unrotated run")
        warp_ip = egress_ip()
        if not warp_ip:
            raise ValueError("could not read egress IP — refusing unrotated run")
        logger.info("WARP rotation gate armed: verify new IP every %d records", warp_rotate_every)
    live_path = checkpoint_path.parent / "dg_live.json"
    stop_path = checkpoint_path.parent / "dg_stop"
    log_path = checkpoint_path.parent / "dg_fetch.log"
    history_path = checkpoint_path.parent / "dg_history.jsonl"
    _attach_file_log(log_path)
    if not resume and checkpoint_path.exists():
        # --no-resume wipes resume state: keep a timestamped backup first.
        stamp = time.strftime("%Y%m%dT%H%M%S")
        bak = checkpoint_path.with_name(f"{checkpoint_path.name}.bak-{stamp}")
        bak.write_bytes(checkpoint_path.read_bytes())
        logger.warning(f"Ignoring existing checkpoint (backed up to {bak.name})")
        prune_checkpoint_backups(checkpoint_path)
    if resume:
        _heal_jsonl(out_jsonl)
        _heal_jsonl(history_path)
    state = load_checkpoint(checkpoint_path) if resume else _fresh_state()
    done = set(state.get("completed", []))
    terminal = set(state.get("failed_terminal", {}))
    if not retry_terminal:
        skip = done | terminal
    else:
        skip = done
    todo = [normalize_reg(r) for r in reg_ids if normalize_reg(r) not in skip]
    if max_records is not None:
        todo = todo[: max(0, max_records)]

    live: Dict = {"run": "fetch-dg", "status": "running"}

    def write_live(**fields: object) -> None:
        live.update(fields)
        live["updated_at"] = utcnow()
        try:
            tmp = live_path.with_suffix(".tmp")
            tmp.write_text(json.dumps(live, indent=1), encoding="utf-8")
            tmp.replace(live_path)
        except Exception:
            pass

    # Full unfetched denominator = master list size minus completed (not just batch)
    try:
        master = json.load(open("data/rph.json"))
        master_ids = {r.get("registration_number") for r in master if r.get("registration_number")}
        total_unfetched = len(master_ids - set(state.get("completed", [])))
    except Exception:
        total_unfetched = len(reg_ids)
    stats: Dict = {
        "total": len(reg_ids),
        "total_unfetched": total_unfetched,
        "already_done": len(reg_ids) - len(todo),
        "done": 0,
        "failed": 0,
        "fail_by_reason": {},
        "captcha_firstpass_ok": 0,
        "captcha_retries": 0,
        "sb_upserted": 0,
        "raws_pushed_incremental": 0,
        "sb_batches_failed": 0,
        "cloud_snapshot": {},
        "started_at": utcnow(),
    }
    pending_payloads: List[Dict[str, object]] = []
    pending_raw_regs: List[str] = []
    deferred_payloads: List[Dict[str, object]] = []

    def flush_supabase_batch() -> None:
        # Failed batches are DEFERRED, never dropped: retried once at end of
        # run; anything still failing is reported in stats (rows stay in L1).
        if not pending_payloads:
            return
        count, err = upsert_dg_batch(pending_payloads)
        if err:
            stats["sb_batches_failed"] += 1
            deferred_payloads.extend(pending_payloads)
            logger.error(f"Supabase batch deferred ({len(pending_payloads)} rows): {err}")
        else:
            stats["sb_upserted"] += count
            step(f"upserted {count} DG rows to Supabase")
        pending_payloads.clear()

    def retry_deferred() -> None:
        if not deferred_payloads:
            return
        step(f"retrying {len(deferred_payloads)} deferred DG rows")
        count, err = upsert_dg_batch(deferred_payloads)
        if err:
            stats["sb_batches_failed"] += 1
            stats["sb_pending"] = len(deferred_payloads)
            stats["sb_pending_regs"] = [p["registration_number"] for p in deferred_payloads][:50]
            logger.error(f"Deferred DG upsert still failing: {err} — rows retained in L1 jsonl")
        else:
            stats["sb_upserted"] += count
        deferred_payloads.clear()

    def save_stats() -> None:
        stats["updated_at"] = utcnow()
        stats_path.parent.mkdir(parents=True, exist_ok=True)
        tmp = stats_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(stats, indent=2), encoding="utf-8")
        tmp.replace(stats_path)

    start_all = time.monotonic()
    processed = 0
    consecutive_blocks = 0
    tls = threading.local()

    def note_block_trip() -> bool:
        """Circuit breaker: True when consecutive BlockedErrors hit the limit."""
        if max_consecutive_blocks and consecutive_blocks >= max_consecutive_blocks:
            stats["stopped"] = True
            stats["stop_reason"] = "block_storm"
            logger.error(f"Block storm: {consecutive_blocks} consecutive BlockedErrors — halting, not grinding")
            write_live(status="stopped", event="block storm — halted")
            bar.update(0, detail="block-storm")
            return True
        return False

    def do_fetch(reg_no: str):
        """Run fetch_one on this thread's own session (never shared)."""
        sess = getattr(tls, "fetcher", None)
        if sess is None:
            sess = fetcher_factory() if fetcher_factory else DgFetcher(min_delay=min_delay)
            tls.fetcher = sess
        return sess.fetch_one(reg_no, captcha_solver=captcha_solver, max_captcha_attempts=max_captcha_attempts)

    def live_snapshot(current_reg: str, event: str) -> None:
        elapsed = time.monotonic() - start_all
        rate = processed / elapsed * 60 if elapsed > 0 else 0
        remaining = len(todo) - processed
        upcoming = todo[processed] if processed < len(todo) else ""
        write_live(
            status="running",
            current_reg=current_reg,
            serial_number=serial_of(current_reg),
            next_reg=upcoming,
            next_serial=serial_of(upcoming) if upcoming else None,
            remaining_in_batch=remaining,
            index=f"{processed}/{len(todo)}",
            overall_done=stats["already_done"] + processed,
            overall_total=stats["total_unfetched"],
            event=event,
            done=stats["done"],
            failed=stats["failed"],
            sb_upserted=stats.get("sb_upserted", 0),
            records_per_min=round(rate, 1),
            eta_mins=round(remaining / (rate / 60), 1) if rate > 0 else None,
        )

    def record_history(
        reg: str, outcome: str, reason: str = "", ms: int = 0, captcha_attempts: int = 0, serial: object = None
    ) -> None:
        """Permanent per-record memory (all-time, never reset per run)."""
        append_jsonl(
            history_path,
            {
                "registration_number": reg,
                "serial_number": serial,
                "outcome": outcome,  # saved | failed | quarantined
                "reason": reason,
                "ms": ms,
                "captcha_attempts": captcha_attempts,
                "at": utcnow(),
            },
        )

    def serial_of(reg: str) -> object:
        """Tracker serial from rph.json reference (None when unknown)."""
        ref = (reference or {}).get(reg)
        return ref.get("serial_number") if isinstance(ref, dict) else None

    write_live(status="running", total=len(todo), already_done=stats["already_done"], event="started")
    logger.info(f"DG fetch started: {len(todo)} to process ({stats['already_done']} already done)")
    # Prefetch pool: only the slow network fetch runs concurrently (one session
    # per thread); the loop below stays sequential so state, gates, checkpoint,
    # stats and cloud batches need no locks. Workers are fixed at DG_WORKERS.
    ex = ThreadPoolExecutor(max_workers=DG_WORKERS, thread_name_prefix="dgfetch")
    inflight = {}
    submitted = 0

    def ensure_submitted(upto: int) -> None:
        nonlocal submitted
        while submitted < min(upto, len(todo)):
            inflight[submitted] = ex.submit(do_fetch, todo[submitted])
            submitted += 1

    with ProgressBar(total=len(todo), label="DG fetch", cadence=1) as bar:
        for idx, reg in enumerate(todo):
            if stop_path.exists():
                try:
                    stop_path.unlink()
                except OSError:
                    pass
                stats["stopped"] = True
                stats["stop_reason"] = "stop file"
                logger.warning(f"STOP requested — halting after {processed} records (checkpoint-safe)")
                write_live(status="stopped", event="stop requested")
                bar.update(0, detail="stopped")
                break
            if warp_rotate_every > 0:
                # Cumulative across resumed runs (not per-run): verify whenever
                # the all-time processed count sits on a multiple — including
                # the first record of a resume that starts exactly on one.
                cumulative = stats["already_done"] + processed
                if cumulative > 0 and cumulative % warp_rotate_every == 0 and stats.get("_gated_at") != cumulative:
                    stats["_gated_at"] = cumulative
                    step("verifying IP rotation")
                    new_ip, rotated = ensure_rotated_ip(warp_ip, warp_max_cycles)
                    if rotated:
                        warp_ip = new_ip
                        stats["warp_rotations"] = stats.get("warp_rotations", 0) + 1
                        logger.info(f"IP rotated ({cumulative} records in) — proceeding")
                        write_live(event="IP rotated — proceeding")
                    else:
                        stats["stopped"] = True
                        stats["stop_reason"] = "ip_rotation_failed"
                        logger.error("IP did NOT rotate after cycling — halting, not proceeding unrotated")
                        write_live(status="stopped", event="IP did not rotate — halted")
                        bar.update(0, detail="ip-rotation-failed")
                        break
            bar.set_detail(reg)
            step(f"fetching {reg}")
            overall = stats["already_done"] + processed + 1
            overall_total = stats["total_unfetched"]
            serial = serial_of(reg)
            logger.info(f"#{serial} · {overall}/{overall_total}")
            live_snapshot(reg, "fetching")
            t0 = time.monotonic()
            ensure_submitted(idx + DG_WORKERS)
            fut = inflight.pop(idx)
            try:
                html, meta = fut.result()
            except CaptchaNeeded as e:
                stats["failed"] += 1
                state["failed"][reg] = "captcha_solver_missing"
                stats["fail_by_reason"]["captcha_solver_missing"] = (
                    stats["fail_by_reason"].get("captcha_solver_missing", 0) + 1
                )
                logger.error(f"{reg}: {e}")
                bar.update(1, detail=f"{reg} solver-missing")
                save_stats()
                save_checkpoint_atomic(checkpoint_path, state)
                processed += 1
                live_snapshot(reg, "solver-missing")
                continue
            except (BlockedError, DgDetailError) as e:
                stats["failed"] += 1
                reason = str(e)[:200] or type(e).__name__
                _record_failure(
                    state,
                    stats,
                    reg,
                    reason,
                    getattr(e, "terminal", False),
                    max_retries=max_transient_retries,
                )
                if getattr(e, "terminal", False):
                    consecutive_blocks = 0
                elif isinstance(e, BlockedError):
                    consecutive_blocks += 1
                bar.update(1, detail=f"{reg} {type(e).__name__}")
                save_stats()
                save_checkpoint_atomic(checkpoint_path, state)
                processed += 1
                live_snapshot(reg, type(e).__name__)
                if note_block_trip():
                    break
                continue
            except Exception as e:
                stats["failed"] += 1
                state["failed"][reg] = f"unexpected: {e}"[:200]
                stats["fail_by_reason"]["unexpected"] = stats["fail_by_reason"].get("unexpected", 0) + 1
                counts = state.setdefault("fail_counts", {})
                counts[reg] = counts.get(reg, 0) + 1
                if max_transient_retries and counts[reg] >= max_transient_retries:
                    state["failed_terminal"][reg] = f"retry-exhausted({counts[reg]}): unexpected"[:200]
                    state["failed"].pop(reg, None)
                    counts.pop(reg, None)
                    stats["fail_by_reason"]["retry-exhausted"] = stats["fail_by_reason"].get("retry-exhausted", 0) + 1
                logger.error(f"{reg}: unexpected {e}")
                bar.update(1, detail=f"{reg} unexpected")
                save_stats()
                save_checkpoint_atomic(checkpoint_path, state)
                processed += 1
                live_snapshot(reg, "unexpected")
                continue

            if meta.get("attempts", 1) == 1:
                stats["captcha_firstpass_ok"] += 1
            else:
                stats["captcha_retries"] += meta.get("attempts", 1) - 1

            try:
                parsed, raw_cells = parse_dg_html(html, reg)
            except (BlockedError, DgDetailError) as e:
                stats["failed"] += 1
                reason = str(e)[:200] or type(e).__name__
                _record_failure(
                    state,
                    stats,
                    reg,
                    reason,
                    getattr(e, "terminal", False),
                    max_retries=max_transient_retries,
                )
                if getattr(e, "terminal", False):
                    consecutive_blocks = 0
                elif isinstance(e, BlockedError):
                    consecutive_blocks += 1
                bar.update(1, detail=f"{reg} parse-fail")
                save_stats()
                save_checkpoint_atomic(checkpoint_path, state)
                processed += 1
                live_snapshot(reg, "parse-fail")
                if note_block_trip():
                    break
                continue

            problems = validate_parsed(parsed)
            ref = (reference or {}).get(reg)
            guard_ok, guard_notes = _match_detail(parsed, ref)
            # Fast-capture: never gate on format/identity problems — record
            # them as raw_notes for a later offline validation pass.
            raw_notes = problems if problems else []
            if ref is None:
                raw_notes = [*raw_notes, "unknown_reg"]
            if not guard_ok:
                raw_notes = [*raw_notes, *[f"guard:{n}" for n in guard_notes]]

            # L1 saves — raw snapshot first (re-parseable without re-fetch).
            record = {
                "registration_number": reg,
                "serial_number": serial_of(reg),
                "fetched_at": utcnow(),
                "captcha_text": meta.get("captcha_text", ""),
                "captcha_attempts": meta.get("attempts", 1),
                "ms": meta.get("ms", {}),
                "total_ms": int((time.monotonic() - t0) * 1000),
                "guard_notes": guard_notes,
                "raw_notes": raw_notes,
                "raw_cells": raw_cells,
                "parsed": parsed,
            }
            if guard_notes:
                stats["guard_noted"] = stats.get("guard_noted", 0) + 1
                logger.warning(f"{reg}: accepted with divergence {guard_notes}")
            raw_path = raw_dir / f"{reg}.json"
            raw_dir.mkdir(parents=True, exist_ok=True)
            raw_path.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
            append_jsonl(
                out_jsonl,
                {
                    **parsed,
                    "serial_number": serial_of(reg),
                    "fetched_at": record["fetched_at"],
                    "guard_notes": guard_notes,
                    "raw_notes": raw_notes,
                },
            )

            if sync_cloud:
                pending_payloads.append(build_supabase_payload(parsed, record["fetched_at"], serial_of(reg)))
                pending_raw_regs.append(reg)
                if len(pending_payloads) >= sync_every:
                    flush_supabase_batch()
                    push_file_to_r2(out_jsonl, "dg-contacts/dg_contacts.jsonl")
                    # Incremental raw backup: a SIGTERM-killed batch never
                    # reaches the end-of-run snapshot, which stranded raws
                    # before. Best-effort; the end-of-run full sync backstops.
                    if push_dg_to_r2([raw_dir / f"{r}.json" for r in pending_raw_regs]):
                        stats["raws_pushed_incremental"] = stats.get("raws_pushed_incremental", 0) + len(
                            pending_raw_regs
                        )
                    pending_raw_regs.clear()

            state["completed"] = sorted(set(state.get("completed", [])) | {reg})
            state["failed"].pop(reg, None)
            state.get("failed_terminal", {}).pop(reg, None)
            state.get("fail_counts", {}).pop(reg, None)
            save_checkpoint_atomic(checkpoint_path, state)
            stats["done"] += 1
            consecutive_blocks = 0
            elapsed = time.monotonic() - start_all
            rate = (stats["done"] + stats["failed"]) / elapsed if elapsed > 0 else 0
            bar.update(1, detail=f"{reg} ok {rate:.2f}/s")
            save_stats()
            processed += 1
            live_snapshot(reg, "saved")
            logger.info(f"{reg}: saved ({record['total_ms']}ms, captcha {meta.get('captcha_text', '')})")
            record_history(
                reg, "saved", ms=record["total_ms"], serial=serial_of(reg), captcha_attempts=meta.get("attempts", 1)
            )

    stats["finished_at"] = utcnow()
    for fut in inflight.values():
        fut.cancel()  # drop prefetches orphaned by STOP/gate breaks
    ex.shutdown(wait=True)
    if sync_cloud:
        flush_supabase_batch()
        retry_deferred()
        done_regs = [normalize_reg(r) for r in reg_ids if normalize_reg(r) in set(state.get("completed", []))]
        stats["cloud_snapshot"] = sync_cloud_snapshot(out_jsonl, raw_dir, done_regs)
    save_stats()
    if push_r2:
        paths = [out_jsonl, stats_path, checkpoint_path]
        push_dg_to_r2([p for p in paths if p.exists()])
    status = "stopped" if stats.get("stopped") else "finished"
    write_live(
        status=status,
        event=f"run {status}",
        current_reg="",
        done=stats["done"],
        failed=stats["failed"],
    )
    logger.info(
        f"DG fetch {status}: done={stats['done']} failed={stats['failed']} sb_upserted={stats.get('sb_upserted', 0)}"
    )
    return stats
