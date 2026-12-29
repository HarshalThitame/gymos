"""Authenticated Phase C checks on the disposable Auth harness tenant."""
from uuid import uuid4


def verify_registration(call, owner, reception, branch):
    plan = call(owner, "contracts", branch=branch, command=dict(
        op="plan", code="CORE", revision=0, price=10000, unit="days", duration=30))["id"]

    def register(client, number):
        saved = call(client, "members", branch=branch, command=dict(
            op="create", name="Test User", member_no=number, phone="9000000011",
            adult=True, reviewed=True))
        assert saved["saved"] == 1
        member = call(client, "contracts", branch=branch, command=dict(op="list", number=number))["member"]
        contract = call(client, "contracts", branch=branch, command=dict(
            op="start", member=member, revision=1, plan=plan))["id"]
        invoice = call(client, "finance", branch=branch, extra_headers={"Idempotency-Key": str(uuid4())},
                       command=dict(op="issue", member=member, contract=contract, revision=1))
        assert invoice["total"] == 10000

    register(owner, "C-OWNER")
    register(reception, "C-DESK")
    call(reception, "finance", 403, branch=branch, command=dict(op="period", month="2026-01-01"))
    call(reception, "deskAdmin", 403, branch=branch, command=dict(op="hours"))
    return register


def verify_exports(client, sql, tenant, branch, host, port):
    import csv
    import io
    import zipfile

    sql(f"""insert into gymos.members(tenant_id,branch_id,member_no,name,normalized_phone,status)
      select '{tenant}','{branch}','EXPORT-'||i,'Export Fixture','+919000000001','archived'
      from generate_series(1,1001) i;""")
    authority = f"{host}:{port}"

    def export(fmt):
        return client.post(f"http://127.0.0.1:{port}/api/access",
            headers={"Host": authority, "Origin": "http://"+authority},
            json=dict(action="members", branch=branch, command=dict(
                op="export", format=fmt, status="archived", query="EXPORT-")), timeout=15)

    oversized = export("csv")
    assert oversized.status_code == 422, f"Expected export limit 422, received {oversized.status_code}"
    sql(f"delete from gymos.members where tenant_id='{tenant}' and member_no='EXPORT-1001';")
    rows = list(csv.DictReader(io.StringIO(export("csv").content.decode("utf-8-sig"))))
    assert {row["member_no"] for row in rows} == {f"'EXPORT-{i}" for i in range(1, 1001)}
    with zipfile.ZipFile(io.BytesIO(export("xlsx").content)) as workbook:
        assert workbook.testzip() is None
        assert workbook.read("xl/worksheets/sheet1.xml").count(b"<row") == 1001
    print("CSV and XLSX export at 1000 rows and refusal at 1001 passed", flush=True)
