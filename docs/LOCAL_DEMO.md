# Local GYMOS demo

With the migrated local Supabase stack and the app running on loopback port 3000, run from the repository root in a private terminal.

```sh
python3 scripts/local_demo.py login
```

Open the printed /login URL for the selected account. Enter its email and password and use the current code when prompted. Repeat the command for fresh 30-second codes. Use separate browser profiles for the Forge owner and member because they share a hostname. Select Open member pass for the member.

| Host on port 3000 | Plan or role | Members |
| --- | --- | ---: |
| demo-forge.localhost | Starter | 40 |
| demo-pulse.localhost | Growth | 50 |
| demo-peak.localhost | Pro | 60 |
| admin.localhost | Platform admin | — |

On a fresh local stack, run these once before login.

```sh
python3 scripts/local_demo.py seed
python3 scripts/local_demo.py audit
```

Seed preserves an existing demo. Audit signs in, enrolls demo MFA on first use and writes screenshots and results to playwright-report/demo-review. Keep the ignored .env.gymos-demo.local private. It stores both passwords and MFA secrets for disposable test accounts. Never contact sample numbers or initiate real billing. Records persist locally and age with the calendar. The December 21 run uses 14-day trials ending January 4, 2027.

Review the owner dashboard links, member pass, reports across all three tenants and platform tabs. See [recorded results](evidence/local-demo/audit.json) for the exact routes. Automated Chromium checks at 320 and 1280 pixels cover overflow, page errors and axe findings. Physical device usability and live pilot feedback remain open.
