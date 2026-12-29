"""Disposable member invite tests against the restricted loopback role."""
from secrets import token_hex
from local_auth import sql
from uuid import uuid4
from desk_fixture import actor, admin, branch, cleanup, gym, host, rejected, runtime, second, setup

profile = str(uuid4())
recipient = token_hex(6) + "@example.invalid"
digest, replacement, final = [token_hex(32) for _ in range(3)]

def invite(key, location=branch):
    return f"invite_member('{location}','{recipient}','1','{key}')"

def as_member(query):
    return runtime(f"set local gymos.actor='{profile}';set local gymos.aal='aal1';{query};")

def denied(query):
    as_member(f"""do $$ begin perform {query}; raise exception 'unexpected success';
       exception when insufficient_privilege or no_data_found then null; end $$""")

try:
    setup()
    admin(f"insert into auth.users(id,email,email_confirmed_at) values('{profile}','{recipient}',now());")
    rejected(invite(digest), "42501")
    admin(f"""update saas_subscriptions set plan_id=(select id from saas_plans where code='professional' and available)
       where tenant_id='{gym}';""")
    rejected(invite(digest,second), "42501")
    runtime("select "+invite(digest)+";")
    runtime("select "+invite(replacement)+";")
    denied(f"accept_invite('{digest}')")
    admin(f"update members set revision=revision+1 where tenant_id='{gym}' and member_no='1';")
    denied(f"accept_invite('{replacement}')")
    denied("member_portal()")
    runtime("select "+invite(final)+";")
    as_member(f"select accept_invite('{final}')")
    assert as_member("select member_portal()->>'number'")=="1"
    assert as_member("set local gymos.host='unverified.localhost';select portal_branch()")==""
    # Rehearse a verified subject's correction with the existing owner operation.
    assert runtime(f"""select directory_change('{branch}', 'edit',
        jsonb_build_array(jsonb_build_object('id',id,'revision',revision,
          'name','Corrected Fixture','phone','+919000000009')),false)->>'saved'
        from members where tenant_id='{gym}' and branch_id='{branch}' and profile_id='{profile}';""") == "1"
    assert as_member("select member_portal()->>'name'") == "Corrected Fixture"
    assert as_member("select member_portal()::text like '%Private Name%'") == "f"
    assert sql(f"""select count(*) from gymos.audit_logs l join gymos.members m
        on m.id=l.target and m.tenant_id=l.tenant_id where l.tenant_id='{gym}'
        and l.action='members.edit' and l.actor='{actor}' and m.profile_id='{profile}'""") == "1"
    assert sql(f"select count(*) from gymos.members where tenant_id='{gym}' and name='Fixture Name'") == "98"
    print("Scoped correction, subject readback, other members unchanged and one owner audit entry passed")
    rejected(invite(token_hex(32)), "P0002")
    admin(f"update members set status='archived' where profile_id='{profile}';")
    denied("member_portal()")
    admin(f"""update members set status='active' where profile_id='{profile}';
      update tenant_users set active=false where profile_id='{profile}';""")
    denied("member_portal()")
    admin(f"""update tenant_users set active=true where profile_id='{profile}';
      update saas_subscriptions set status='expired' where tenant_id='{gym}';""")
    denied("member_portal()")
    print("Starter, wrong branch, replacement, stale record, profile link, archive, revocation and expiry passed")
finally:
    admin(f"delete from invitations where tenant_id='{gym}';")
    cleanup()
    admin(f"delete from profiles where id='{profile}';delete from auth.users where id='{profile}';")
