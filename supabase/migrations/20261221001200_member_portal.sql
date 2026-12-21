set local search_path=gymos,pg_catalog,pg_temp;
insert into saas_features(key) values('pwa');
insert into saas_plan_features(plan_id,feature_id,quota)
 select p.id,f.id,1 from saas_plans p cross join saas_features f
 where f.key='pwa' and p.code in ('growth','professional');

alter table invitations add column member_id uuid, add column member_revision int,
 add foreign key(tenant_id,branch_id,member_id) references members(tenant_id,branch_id,id);
create index on invitations(tenant_id,branch_id,member_id);
create index on payments(tenant_id,branch_id,member_id,created_at desc);
create index on attendance_logs(tenant_id,branch_id,member_id,in_at desc);

create function invite_member(b uuid,recipient text,num text,digest text) returns void
 language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare m members;
begin
 if allowed(b,'staff.invite') is not true or trial_limit(scope(),'pwa')=0 then
  raise insufficient_privilege;
 end if;
 select * into strict m from members where tenant_id=scope() and branch_id=b
 and member_no=num and status='active' and profile_id is null for update;
 update invitations set expires_at=clock_timestamp() where tenant_id=m.tenant_id
 and branch_id=b and member_id=m.id and consumed_at is null and expires_at>clock_timestamp();
 perform issue_invite(b,recipient,'member',digest);
 update invitations set member_id=m.id,member_revision=m.revision
 where tenant_id=m.tenant_id and token_digest=digest;
end $$;

-- The existing acceptance function verifies email, origin, issuer and expiry
-- and creates the branch grant in this transaction before consuming the code.
create function bind_invited_member() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if exists(select from roles where id=new.role_id and code='member') then
  if new.tenant_id is distinct from scope() or trial_limit(scope(),'pwa')=0
    or allowed(new.branch_id,'self.read') is not true then raise insufficient_privilege; end if;
  update members set profile_id=actor(),revision=revision+1,updated_at=now()
   where tenant_id=new.tenant_id and branch_id=new.branch_id and id=new.member_id
   and revision=new.member_revision and status='active' and profile_id is null;
  if not found then raise insufficient_privilege; end if;
  insert into audit_logs(tenant_id,actor,action,target)
   values(new.tenant_id,actor(),'member.linked',new.member_id);
 end if;
 return new;
end $$;
create trigger bind_invited_member before update of consumed_at on invitations
 for each row when (old.consumed_at is null and new.consumed_at is not null)
 execute function bind_invited_member();

create function portal_branch() returns uuid language sql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select branch_id from members where tenant_id=scope() and profile_id=actor()
 and status='active' and allowed(branch_id,'self.read') and trial_limit(scope(),'pwa')>0
$$;
create function member_portal() returns jsonb language plpgsql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare b uuid:=portal_branch(); g uuid:=scope(); m members; pass jsonb; visits jsonb;
 receipts jsonb; dues numeric;
begin
 if b is null then raise insufficient_privilege; end if;
 select * into strict m from members where tenant_id=g and branch_id=b and profile_id=actor() and status='active';
 select jsonb_build_object('plan',x.terms_snapshot->>'code','status',contract_status(x,statement_timestamp()),
   'start',x.start_date,'last',x.end_exclusive-1) into pass
 from memberships x where tenant_id=g and branch_id=b and member_id=m.id
 order by case contract_status(x,statement_timestamp()) when 'active' then 0 when 'frozen' then 1
  when 'scheduled' then 2 when 'pending' then 3 else 4 end,
  case when start_date>current_date then start_date end,start_date desc,created_at desc limit 1;
 select jsonb_agg(v order by in_at desc) into visits from
 (select in_at,out_at from attendance_logs where tenant_id=g and branch_id=b and member_id=m.id
 order by in_at desc limit 50) v;
 select coalesce(sum(s.due),0) into dues from invoices i cross join lateral invoice_balance(i) s
 where i.tenant_id=g and i.branch_id=b and i.member_id=m.id;
 select jsonb_agg(p order by created_at desc,receipt_no desc) into receipts from
 (select receipt_no::text,method,created_at,amount,
  (select coalesce(sum(r.amount),0) from payment_allocations a join refunds r
   on r.tenant_id=a.tenant_id and r.invoice=a.invoice and r.allocation=a.id
   where a.tenant_id=g and a.payment=t.id) as refunded
  from payments t where tenant_id=g and branch_id=b and member_id=m.id
  order by created_at desc,receipt_no desc limit 50) p;
 return jsonb_build_object('number',m.member_no,'name',m.name,'branch',b,
 'gym',coalesce((select display_name from tenant_settings where tenant_id=g),(select slug from tenants where id=g)),
 'location',(select code from branches where id=b and tenant_id=g),
 'pass',pass,'dues',dues,'visits',coalesce(visits,'[]'),'receipts',coalesce(receipts,'[]'),
 'scan',allowed(b,'self.scan') and trial_limit(g,'qr')>0);
end $$;
revoke all on function invite_member(uuid,text,text,text),bind_invited_member(),portal_branch(),member_portal()
 from public,anon,authenticated,gymos_runtime;
grant execute on function invite_member(uuid,text,text,text),portal_branch(),member_portal() to gymos_runtime;
