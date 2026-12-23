"""Check Git-visible files and optional browser assets. Report paths only."""
from pathlib import Path
import re
import subprocess
import sys

patterns = {
    "private key": rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
    "database password": rb"postgres(?:ql)?://[^/\s:]+:[^/@\s]{12,}@",
    "service key": rb"\b(?:sb_secret_|ghp_|github_pat_|sk_live_|rzp_live_|AKIA)[A-Za-z0-9_-]{16,}",
    "JWT": rb"eyJ[\w-]{16,}\.eyJ[\w-]{16,}\.[\w-]{20,}",
    "server credential": rb"(?im)^(?:RAZORPAY_(?:KEY_SECRET|WEBHOOK_SECRET|PREVIOUS_SECRET)|RESEND_API_KEY|GYMOS_SCHEDULER_SECRET|GYMOS_RESEND_WEBHOOK_SECRET|GYMOS_STAGING_RESEND_KEY|SUPABASE_SERVICE_ROLE_KEY)=[\w-]{16,}",
}
files = {Path(p) for p in subprocess.check_output(
    ["git", "ls-files", "-co", "--exclude-standard", "-z"]
).decode().split("\0") if p}
for arg in sys.argv[1:]:
    root = Path(arg)
    if not root.is_dir():
        raise SystemExit("Missing output directory")
    files.update(p for p in root.rglob("*") if p.is_file())
failed = False
for path in sorted(files):
    if not path.is_file() or path.is_symlink():
        continue
    data = path.read_bytes()
    for label, pattern in patterns.items():
        if re.search(pattern, data):
            print(path, label)
            failed = True
print("Files considered", len(files))
sys.exit(int(failed))
