# Phase I · Hosted follow-through · 23 December 2026

Scope is the staging candidate and UI planning. Production stays NO-GO. No provider transaction, paid upgrade or UI redesign.

## Authenticated staging evidence

[Protected ingress](evidence/phase-i/hosted-ingress.md) identifies the 02cb112 deployment. A disposable Supabase Auth member was attached to a synthetic gym on the verified deployment-specific host, without consuming a preview slot. Password login, Secure HttpOnly SameSite Strict host cookie, session resume and member number passed. Owner view, sibling branch and cross-host session reuse returned 403. Two workers performed 20 successful member dashboard reads, p95 584 ms, checking branch, zero dues, zero remaining dates, null pass, scan entitlement and empty history. Logout invalidated the old session. Only the generated tenant, its two synthetic gym.access entries and generated identity were cleaned up. The temporary Vercel automation credential was revoked.

These observations cover member traffic on that deployment. They do not establish peak throughput, hosted owner MFA or sign-off across all role combinations. Local MFA and five-role coverage remain separate.

## Free plan controls

The staging app checks new signup passwords against the [Pwned Passwords range service](https://haveibeenpwned.com/API/v3#PwnedPasswords). It sends just the first five SHA-1 hex characters over HTTPS, requests padded responses, checks the suffix locally, blocks positive counts and fails closed on service or parsing failure. Existing logins do not call this service. A synthetic known example was blocked in a live server-side probe. Automated tests cover matches, padding, oversized data, failures and invalid data. This covers requests through the GYMOS staging signup handler only. Direct Auth calls and provider-managed password changes still need [provider protection](https://supabase.com/docs/guides/auth/password-security). Keep the advisor warning open.

## Recovery drill

A consistent read-only staging query captured all 76 RLS application tables other than session_hosts. The first in-memory restore took 11.6 seconds. A network-isolated scratch cluster replayed 38 migrations with placeholder Auth IDs, checked all restored table counts and content digests, foreign keys, runtime grants and RLS. Session bindings remain empty. No outbound worker ran. An encrypted local backup and second restore succeeded. The user service then completed a fresh backup in 8 seconds and reverified it at 9 seconds of age.

The [timer](../jobs/systemd/gymos-staging-backup.timer) runs at minutes 07 and 37 on the user machine. The [service](../jobs/systemd/gymos-staging-backup.service) runs a private copy of [backup](../scripts/assurance/staging_backup.py) and [restore](../scripts/assurance/staging_restore.py) with the pinned staging link. AES-GCM archives occupy 48 rotating half-hour slots under ~/.local/share/gymos-recovery/archives. The key lives at ~/.config/gymos-recovery/staging.key with mode 0600. Keep both outside Git. The key and archive currently share one machine. Do not delete the key. Refresh the private drill copy after migration or role changes.

Check systemctl --user status gymos-staging-backup.timer and journalctl --user -u gymos-staging-backup.service. Run python3 scripts/assurance/staging_backup.py --verify-latest to reject a backup older than one hour. Requires the linked CLI, Docker, local database image and Python cryptography. Stop scheduling with systemctl --user disable --now gymos-staging-backup.timer.

This is a small staging application data recovery drill. It excludes Auth credentials, live sessions, object bytes, sequence continuation and full service cutover. An offline machine, expired CLI session or unavailable Docker can miss the one-hour objective. Independent off-device storage and key custody, hosted Auth recovery and a timed end-to-end cutover remain release gates. No PITR claim.
