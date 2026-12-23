"""Local restricted-role publication and isolation checks."""
import json
from desk_fixture import setup, cleanup, admin, runtime, rejected, host, gym, branch, second, other

def command(op, **args):
    payload = json.dumps(dict(op=op, **args))
    return f"website_command('{branch}','{payload}')"

def run(op, **args):
    return json.loads(runtime("select "+command(op, **args)+";"))

def live():
    return runtime(f"select published_site('{host}')")

def role(name):
    admin(f"update tenant_users set role_id=(select id from roles where code='{name}') where tenant_id='{gym}';")

try:
    setup()
    alternate = "other-" + host
    admin(f"insert into tenant_domains(tenant_id,normalized_host,verified) values('{other}','{alternate}',true);")
    rejected("(select count(*) from website_versions)", "42501")
    rejected(command("read"), "42501")
    admin(f"update saas_subscriptions set plan_id=(select id from saas_plans where code='growth') where tenant_id='{gym}';")
    assert run("read")["revision"] == 1 and not live()
    rejected("website_command('"+second+"','{\"op\":\"read\"}')", "42501")
    rejected(command("publish",revision=1),"P0422")
    role("manager")
    fields=dict(plans="Standard",description="Gym",phone="9000000001",address="Street",hours="Daily")
    assert not run("save",revision=1,fields=fields)["owner"]
    rejected(command("publish",revision=2),"42501")
    role("owner")
    run("publish",revision=2)
    rejected(command("save",revision=2,fields=fields))
    assert not runtime("select published_site('unknown.localhost')")
    run("save",revision=3,fields=dict(plans="Private"))
    assert "Private" not in live()
    assert not runtime(f"select published_site('{alternate}');")
    rejected(f"website_enquire('{alternate}',3,'+919000000001','Test')")
    admin(f"update tenant_domains set verified=false where tenant_id='{gym}';")
    assert not live()
    admin(f"update tenant_domains set verified=true where tenant_id='{gym}';")
    run("publish",revision=4)
    rejected(f"website_enquire('{host}',3,'+919000000001','Test')")
    runtime(f"select website_enquire('{host}',5,'+919000000001','Test');")
    assert len(run("read")["enquiries"])==1
    role("manager")
    assert run("read")["enquiries"] is None
    role("owner")
    assert run("restore",revision=5,version=3)["draft"]["plans"]=="Standard"
    assert "Private" in live()
    run("publish",revision=6)
    assert "Standard" in live()
    run("unpublish",revision=7)
    assert not live()
    run("publish",revision=8)
    run("media",revision=9,slot="cover",image="private-draft-media")
    assert "private-draft-media" not in live()
    for tier in ("starter","growth"):
        admin(f"""update saas_subscriptions set plan_id=(select id from saas_plans
            where code='{tier}' and available) where tenant_id='{gym}';""")
        assert not live()
        if tier=="starter":
            rejected(command("read"),"42501")
    state=run("read")
    assert state["draft"]["cover"]=="private-draft-media" and state["published"] is None
    rejected(command("publish",revision=10))
    run("restore",revision=state["revision"],version=3)
    assert not live()
    run("publish",revision=state["revision"]+1)
    assert "Standard" in live() and "private-draft-media" not in live()
    admin(f"update saas_subscriptions set status='expired' where tenant_id='{gym}';")
    assert not live()
    rejected(command("read"),"42501")
    print("Website isolation, grants, stale writes, enquiries, rollback and expiry passed")
finally:
    admin(f"delete from tenant_domains where tenant_id='{other}';")
    cleanup()
