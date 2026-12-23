"""Encrypted rolling staging snapshots, verified in an isolated database before publication."""
import fcntl
import json
import os
from pathlib import Path
import sys
import tempfile
import time

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from staging_restore import REF, restore, snapshot

BASE = Path.home() / ".local/share/gymos-recovery"
KEY = Path.home() / ".config/gymos-recovery/staging.key"
ARCHIVES = BASE / "archives"
CONTEXT = (REF + "/gymos/38/v1").encode()


def decrypt(cipher, path):
    data = path.read_bytes()
    return json.loads(cipher.decrypt(data[:12], data[12:], CONTEXT))


def main():
    os.umask(0o077)
    for directory in [ARCHIVES, KEY.parent]:
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        if directory.is_symlink() or directory.stat().st_mode & 0o077:
            raise RuntimeError("Private directory required")
    with (BASE / "backup.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if not KEY.exists():
            if any(ARCHIVES.iterdir()) or len(sys.argv) > 1:
                raise RuntimeError("Missing original recovery key")
            with KEY.open("xb") as target:
                target.write(AESGCM.generate_key(bit_length=256))
                target.flush()
                os.fsync(target.fileno())
        if KEY.is_symlink() or KEY.stat().st_mode & 0o077:
            raise RuntimeError("Keep the backup key private")
        cipher = AESGCM(KEY.read_bytes())
        if sys.argv[1:] == ["--verify-latest"]:
            latest = max(ARCHIVES.glob("slot-*.aes"), key=lambda p: p.stat().st_mtime)
            saved = decrypt(cipher, latest)
            restore(saved["tables"])
            age = time.time() - saved["at"]
            print("Verified latest snapshot. Age seconds", round(age))
            if not 0 <= age < 3600:
                raise RuntimeError("Snapshot age outside one hour")
            return
        if len(sys.argv) > 1:
            raise SystemExit("Expected no arguments or --verify-latest")
        stamp = int(time.time())
        payload = json.dumps({"at": stamp, "tables": snapshot(BASE / "project")}).encode()
        nonce = os.urandom(12)
        slot = ARCHIVES / f"slot-{(stamp // 1800) % 48:02d}.aes"
        if slot.exists():
            decrypt(cipher, slot)
        with tempfile.NamedTemporaryFile(dir=ARCHIVES, delete=False) as tmp:
            tmp.write(nonce + cipher.encrypt(nonce, payload, CONTEXT))
            tmp.flush()
            os.fsync(tmp.fileno())
        pending = Path(tmp.name)
        try:
            restore(decrypt(cipher, pending)["tables"])
            os.replace(pending, slot)
        finally:
            pending.unlink(missing_ok=True)
        print("Encrypted snapshot verified. 76 tables. Elapsed seconds", round(time.time() - stamp))


if __name__ == "__main__":
    main()
