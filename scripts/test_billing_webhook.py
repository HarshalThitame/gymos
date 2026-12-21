"""Only synthetic signatures and a disposable local Next process."""
import hashlib
import hmac
import json
import os
import secrets
import subprocess
import time

import requests
from local_auth import sql

account = secrets.token_hex(8)
secret = secrets.token_hex(24)
event = secrets.token_hex(10)
url = "http://127.0.0.1:3432/api/webhooks/razorpay/saas"
body = json.dumps({"account_id":account, "event":"subscription.charged",
                   "payload":{"subscription":{"entity":{"id":"sub_fixture"}}}}).encode()

def send(data, signed):
    return requests.post(url, data=data, headers={
        "Host":"admin.localhost:3432", "X-Razorpay-Event-Id":event,
        "X-Razorpay-Signature":hmac.new(secret.encode(),signed,hashlib.sha256).hexdigest()
    }, timeout=5).status_code

with subprocess.Popen(["node_modules/.bin/next","start","-H","127.0.0.1","-p","3432"],
        env={**os.environ, "RAZORPAY_TEST_ACCOUNT":account, "RAZORPAY_WEBHOOK_SECRET":secret}) as proc:
    try:
        for _ in range(40):
            time.sleep(.25)
            if proc.poll() is not None:
                raise RuntimeError("Local server failed")
            try:
                requests.get(url, timeout=3)
                break
            except requests.ConnectionError:
                pass
        assert send(body+b" ",body)==400
        assert send(body,body)==204
        assert send(body,body)==204
        assert send(body+b" ",body+b" ")==409
        assert sql(f"select count(*) from gymos.webhook_events where account='{account}' and state='pending'")=="1"
        print("Raw signature, duplicate delivery and digest conflict passed")
    finally:
        proc.terminate()
        sql(f"delete from gymos.webhook_events where account='{account}'")
