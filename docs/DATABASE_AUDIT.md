# PostgreSQL audit · 78111f4

Fresh PostgreSQL 17.6 with scripts/assurance/bootstrap.sql Auth stubs. Only gymos objects are counted. No hosted drift check. Source IDs below use the last five digits of the migration timestamp and 1-based source line. The catalog after all migrations is authoritative for signatures and grants, including later ALTERs.

61 tables, 63 functions (51 SECURITY DEFINER), 221 indexes including constraint indexes, 105 foreign keys, nine non-internal triggers, four SELECT policies, one view and three sequences. All 61 tables enable RLS, none FORCE it. See SECURITY_AUDIT.md for the privilege model. Catalog capture used pg_class, pg_attribute, pg_proc, pg_indexes, pg_constraint, pg_trigger, pg_roles and pg_policies.

## Migration order

- 20261221000100_identity.sql · 210 lines
- 20261221000200_sessions.sql · 22 lines
- 20261221000300_onboarding.sql · 156 lines
- 20261221000400_trial_gates.sql · 27 lines
- 20261221000500_members.sql · 108 lines
- 20261221000600_member_previews.sql · 26 lines
- 20261221000700_memberships.sql · 216 lines
- 20261221000800_finance.sql · 301 lines
- 20261221000900_attendance.sql · 133 lines
- 20261221001000_reports.sql · 73 lines
- 20261221001100_website.sql · 119 lines
- 20261221001200_member_portal.sql · 88 lines
- 20261221001300_engagement.sql · 263 lines
- 20261221001400_saas.sql · 228 lines
- 20261221001500_preview_hosts.sql · 44 lines
- 20261221001600_operations.sql · 139 lines
- 20261221001700_marketing.sql · 27 lines
- 20261221001800_session_guards.sql · 41 lines
- 20261221001900_desk.sql · 63 lines
- 20261221002000_tax_snapshot.sql · 47 lines
- 20261221002100_function_paths.sql · 6 lines

## Table dictionary

Nullable columns end in ?. ACL letters use PostgreSQL notation. Column-specific access is additionally checked by tests/db/grants.sql.

### attendance_devices · 00900:8

id uuid, tenant_id uuid, branch_id uuid, proof text, revoked_at timestamp with time zone?, revision bigint, created_at timestamp with time zone, updated_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- Index `CREATE UNIQUE INDEX attendance_devices_pkey ON gymos.attendance_devices USING btree (id)`
- Index `CREATE UNIQUE INDEX attendance_devices_tenant_id_branch_id_id_key ON gymos.attendance_devices USING btree (tenant_id, branch_id, id)`
- Index `CREATE UNIQUE INDEX attendance_devices_tenant_id_id_key ON gymos.attendance_devices USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX single_display ON gymos.attendance_devices USING btree (tenant_id, branch_id) WHERE (revoked_at IS NULL)`

### attendance_logs · 00900:26

id uuid, tenant_id uuid, branch_id uuid, member_id uuid, contract uuid, token_id uuid?, request_key uuid?, entered_by uuid, in_at timestamp with time zone, out_at timestamp with time zone?, override_reason text?, created_at timestamp with time zone, updated_at timestamp with time zone, revision integer

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (entered_by) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id, member_id, contract) REFERENCES memberships(tenant_id, branch_id, member_id, id)`
- FK `FOREIGN KEY (tenant_id, branch_id, token_id) REFERENCES checkin_tokens(tenant_id, branch_id, id)`
- Index `CREATE INDEX attendance_logs_tenant_id_branch_id_in_at_idx ON gymos.attendance_logs USING btree (tenant_id, branch_id, in_at DESC)`
- Index `CREATE INDEX attendance_logs_tenant_id_branch_id_member_id_contract_idx ON gymos.attendance_logs USING btree (tenant_id, branch_id, member_id, contract)`
- Index `CREATE INDEX attendance_logs_tenant_id_branch_id_member_id_in_at_idx ON gymos.attendance_logs USING btree (tenant_id, branch_id, member_id, in_at DESC)`
- Index `CREATE INDEX attendance_logs_tenant_id_branch_id_token_id_idx ON gymos.attendance_logs USING btree (tenant_id, branch_id, token_id)`
- Index `CREATE UNIQUE INDEX attendance_logs_pkey ON gymos.attendance_logs USING btree (id)`
- Index `CREATE UNIQUE INDEX attendance_logs_tenant_id_entered_by_request_key_key ON gymos.attendance_logs USING btree (tenant_id, entered_by, request_key)`
- Index `CREATE UNIQUE INDEX attendance_logs_tenant_id_id_key ON gymos.attendance_logs USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX attendance_logs_tenant_id_member_id_token_id_key ON gymos.attendance_logs USING btree (tenant_id, member_id, token_id)`
- Index `CREATE UNIQUE INDEX one_open_visit ON gymos.attendance_logs USING btree (tenant_id, branch_id, member_id) WHERE (out_at IS NULL)`

### audit_logs · 00100:91

id uuid, tenant_id uuid, actor uuid, action text, target uuid?, created_at timestamp with time zone

ACL `owner default`

- FK `FOREIGN KEY (actor) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- Index `CREATE INDEX audit_logs_actor_idx ON gymos.audit_logs USING btree (actor)`
- Index `CREATE INDEX audit_logs_tenant_id_created_at_idx ON gymos.audit_logs USING btree (tenant_id, created_at)`
- Index `CREATE UNIQUE INDEX audit_logs_pkey ON gymos.audit_logs USING btree (id)`
- Index `CREATE UNIQUE INDEX audit_logs_tenant_id_id_key ON gymos.audit_logs USING btree (tenant_id, id)`

### billing_intents · 01400:26

id uuid, tenant_id uuid, owner_id uuid, plan_id uuid, cycle text, amount bigint, state text, account text, provider_plan text, provider_ref text?, checkout text?, cancel_reason text?, cancel_sent boolean, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (owner_id) REFERENCES profiles(id)`
- FK `FOREIGN KEY (plan_id) REFERENCES saas_plans(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES saas_subscriptions(tenant_id)`
- Index `CREATE UNIQUE INDEX billing_intents_pkey ON gymos.billing_intents USING btree (id)`
- Index `CREATE UNIQUE INDEX billing_intents_provider_ref_key ON gymos.billing_intents USING btree (provider_ref)`
- Index `CREATE UNIQUE INDEX billing_intents_tenant_id_id_key ON gymos.billing_intents USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX one_mandate ON gymos.billing_intents USING btree (tenant_id) WHERE (state <> 'ended'::text)`

### billing_outbox · 01400:60

id bigint, tenant_id uuid, intent uuid, action text, reference text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, intent) REFERENCES billing_intents(tenant_id, id)`
- Index `CREATE UNIQUE INDEX billing_outbox_intent_action_reference_key ON gymos.billing_outbox USING btree (intent, action, reference)`
- Index `CREATE UNIQUE INDEX billing_outbox_pkey ON gymos.billing_outbox USING btree (id)`

### branch_grants · 00100:69

id uuid, tenant_id uuid, grant_id uuid, branch_id uuid, created_at timestamp with time zone

ACL `owner default`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- FK `FOREIGN KEY (tenant_id, grant_id) REFERENCES tenant_users(tenant_id, id)`
- Index `CREATE INDEX branch_grants_tenant_id_branch_id_idx ON gymos.branch_grants USING btree (tenant_id, branch_id)`
- Index `CREATE UNIQUE INDEX branch_grants_pkey ON gymos.branch_grants USING btree (id)`
- Index `CREATE UNIQUE INDEX branch_grants_tenant_id_grant_id_branch_id_key ON gymos.branch_grants USING btree (tenant_id, grant_id, branch_id)`
- Index `CREATE UNIQUE INDEX branch_grants_tenant_id_id_key ON gymos.branch_grants USING btree (tenant_id, id)`

### branches · 00100:19

id uuid, tenant_id uuid, code text, timezone text, active boolean, created_at timestamp with time zone, address text?, settings_revision integer

ACL `{postgres=arwdDxtm/postgres,gymos_runtime=r/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- Index `CREATE UNIQUE INDEX branches_pkey ON gymos.branches USING btree (id)`
- Index `CREATE UNIQUE INDEX branches_tenant_id_code_key ON gymos.branches USING btree (tenant_id, code)`
- Index `CREATE UNIQUE INDEX branches_tenant_id_id_key ON gymos.branches USING btree (tenant_id, id)`
- Policy `own_branch|{gymos_runtime}|SELECT|((tenant_id = scope()) AND (id IN ( SELECT grants_for_actor.branch    FROM grants_for_actor() grants_for_actor(branch, role_code, capability)))) CHECK`
- Trigger `CREATE TRIGGER branch_capacity BEFORE INSERT OR UPDATE OF active, tenant_id ON gymos.branches FOR EACH ROW EXECUTE FUNCTION gate_branch_capacity()`

### checkin_tokens · 00900:18

id uuid, tenant_id uuid, branch_id uuid, device uuid, revision bigint, nonce_digest text, created_at timestamp with time zone, expires_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id, device) REFERENCES attendance_devices(tenant_id, branch_id, id)`
- Index `CREATE UNIQUE INDEX checkin_tokens_nonce_digest_key ON gymos.checkin_tokens USING btree (nonce_digest)`
- Index `CREATE UNIQUE INDEX checkin_tokens_pkey ON gymos.checkin_tokens USING btree (id)`
- Index `CREATE UNIQUE INDEX checkin_tokens_tenant_id_branch_id_device_revision_key ON gymos.checkin_tokens USING btree (tenant_id, branch_id, device, revision)`
- Index `CREATE UNIQUE INDEX checkin_tokens_tenant_id_branch_id_id_key ON gymos.checkin_tokens USING btree (tenant_id, branch_id, id)`
- Index `CREATE UNIQUE INDEX checkin_tokens_tenant_id_id_key ON gymos.checkin_tokens USING btree (tenant_id, id)`

### communication_consents · 01300:100

id uuid, tenant_id uuid, member_id uuid, actor uuid, decision boolean, notice integer, purpose text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (actor) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id, member_id) REFERENCES members(tenant_id, id) ON DELETE CASCADE`
- Index `CREATE INDEX communication_consents_actor_idx ON gymos.communication_consents USING btree (actor)`
- Index `CREATE INDEX communication_consents_tenant_id_member_id_created_at_idx ON gymos.communication_consents USING btree (tenant_id, member_id, created_at)`
- Index `CREATE UNIQUE INDEX communication_consents_pkey ON gymos.communication_consents USING btree (id)`

### expense_categories · 00800:70

id uuid, tenant_id uuid, name text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- Index `CREATE UNIQUE INDEX expense_categories_pkey ON gymos.expense_categories USING btree (id)`
- Index `CREATE UNIQUE INDEX expense_categories_tenant_id_id_key ON gymos.expense_categories USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX expense_categories_tenant_id_name_key ON gymos.expense_categories USING btree (tenant_id, name)`

### expenses · 00800:75

id uuid, tenant_id uuid, branch_id uuid, category uuid, amount bigint, incurred_on date, evidence text, reason text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- FK `FOREIGN KEY (tenant_id, category) REFERENCES expense_categories(tenant_id, id)`
- Index `CREATE INDEX expenses_tenant_id_branch_id_incurred_on_idx ON gymos.expenses USING btree (tenant_id, branch_id, incurred_on)`
- Index `CREATE INDEX expenses_tenant_id_category_idx ON gymos.expenses USING btree (tenant_id, category)`
- Index `CREATE UNIQUE INDEX expenses_pkey ON gymos.expenses USING btree (id)`
- Index `CREATE UNIQUE INDEX expenses_tenant_id_id_key ON gymos.expenses USING btree (tenant_id, id)`

### finance_commands · 00800:86

id uuid, tenant_id uuid, branch_id uuid, actor_id uuid, operation text, request_key uuid, digest bytea, outcome jsonb, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (actor_id) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- Index `CREATE INDEX finance_commands_tenant_id_branch_id_created_at_idx ON gymos.finance_commands USING btree (tenant_id, branch_id, created_at)`
- Index `CREATE UNIQUE INDEX finance_commands_pkey ON gymos.finance_commands USING btree (id)`
- Index `CREATE UNIQUE INDEX finance_commands_tenant_id_actor_id_operation_request_key_key ON gymos.finance_commands USING btree (tenant_id, actor_id, operation, request_key)`
- Index `CREATE UNIQUE INDEX finance_commands_tenant_id_id_key ON gymos.finance_commands USING btree (tenant_id, id)`

### financial_adjustments · 00800:56

id uuid, tenant_id uuid, invoice uuid, signed_delta bigint, reason text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, invoice) REFERENCES invoices(tenant_id, id)`
- Index `CREATE INDEX financial_adjustments_tenant_id_invoice_idx ON gymos.financial_adjustments USING btree (tenant_id, invoice)`
- Index `CREATE UNIQUE INDEX financial_adjustments_pkey ON gymos.financial_adjustments USING btree (id)`
- Index `CREATE UNIQUE INDEX financial_adjustments_tenant_id_id_key ON gymos.financial_adjustments USING btree (tenant_id, id)`

### gym_websites · 01100:7

tenant_id uuid, branch_id uuid, revision integer, draft jsonb, published integer?

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id) ON DELETE CASCADE`
- FK `FOREIGN KEY (tenant_id, published) REFERENCES website_versions(tenant_id, revision)`
- Index `CREATE UNIQUE INDEX gym_websites_pkey ON gymos.gym_websites USING btree (tenant_id)`

### invitations · 00100:81

id uuid, tenant_id uuid, branch_id uuid, role_id uuid, issuer uuid, email text, token_digest text, created_at timestamp with time zone, expires_at timestamp with time zone, consumed_at timestamp with time zone?, member_id uuid?, member_revision integer?

ACL `owner default`

- FK `FOREIGN KEY (issuer) REFERENCES profiles(id)`
- FK `FOREIGN KEY (role_id) REFERENCES roles(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- FK `FOREIGN KEY (tenant_id, branch_id, member_id) REFERENCES members(tenant_id, branch_id, id)`
- Index `CREATE INDEX invitations_issuer_idx ON gymos.invitations USING btree (issuer)`
- Index `CREATE INDEX invitations_role_id_idx ON gymos.invitations USING btree (role_id)`
- Index `CREATE INDEX invitations_tenant_id_branch_id_expires_at_idx ON gymos.invitations USING btree (tenant_id, branch_id, expires_at)`
- Index `CREATE INDEX invitations_tenant_id_branch_id_member_id_idx ON gymos.invitations USING btree (tenant_id, branch_id, member_id)`
- Index `CREATE UNIQUE INDEX invitations_pkey ON gymos.invitations USING btree (id)`
- Index `CREATE UNIQUE INDEX invitations_tenant_id_id_key ON gymos.invitations USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX invitations_token_digest_key ON gymos.invitations USING btree (token_digest)`
- Trigger `CREATE TRIGGER bind_invited_member BEFORE UPDATE OF consumed_at ON gymos.invitations FOR EACH ROW WHEN (((old.consumed_at IS NULL) AND (new.consumed_at IS NOT NULL))) EXECUTE FUNCTION bind_invited_member()`
- Trigger `CREATE TRIGGER trial_invite BEFORE INSERT OR UPDATE OF consumed_at ON gymos.invitations FOR EACH ROW EXECUTE FUNCTION gate_trial_invite()`

### invoice_credit · 00800:64

id uuid, tenant_id uuid, invoice uuid, due_date date, reason text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, invoice) REFERENCES invoices(tenant_id, id)`
- Index `CREATE UNIQUE INDEX invoice_credit_pkey ON gymos.invoice_credit USING btree (id)`
- Index `CREATE UNIQUE INDEX invoice_credit_tenant_id_id_key ON gymos.invoice_credit USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX invoice_credit_tenant_id_invoice_key ON gymos.invoice_credit USING btree (tenant_id, invoice)`

### invoice_items · 00800:17

id uuid, tenant_id uuid, invoice uuid, line_no integer, description text, quantity integer, unit_price bigint, tax bigint, terms jsonb, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, invoice) REFERENCES invoices(tenant_id, id)`
- Index `CREATE UNIQUE INDEX invoice_items_pkey ON gymos.invoice_items USING btree (id)`
- Index `CREATE UNIQUE INDEX invoice_items_tenant_id_id_key ON gymos.invoice_items USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX invoice_items_tenant_id_invoice_line_no_key ON gymos.invoice_items USING btree (tenant_id, invoice, line_no)`
- Trigger `CREATE TRIGGER apply_invoice_tax BEFORE INSERT ON gymos.invoice_items FOR EACH ROW EXECUTE FUNCTION apply_invoice_tax()`

### invoices · 00800:5

id uuid, tenant_id uuid, branch_id uuid, member_id uuid, contract uuid, number bigint, total bigint, currency text, due_date date, member_snapshot jsonb, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id, member_id, contract) REFERENCES memberships(tenant_id, branch_id, member_id, id)`
- Index `CREATE INDEX invoices_tenant_id_branch_id_created_at_idx ON gymos.invoices USING btree (tenant_id, branch_id, created_at)`
- Index `CREATE INDEX invoices_tenant_id_branch_id_member_id_number_idx ON gymos.invoices USING btree (tenant_id, branch_id, member_id, number DESC)`
- Index `CREATE INDEX invoices_tenant_id_due_date_idx ON gymos.invoices USING btree (tenant_id, due_date)`
- Index `CREATE UNIQUE INDEX invoices_pkey ON gymos.invoices USING btree (id)`
- Index `CREATE UNIQUE INDEX invoices_tenant_id_branch_id_member_id_id_key ON gymos.invoices USING btree (tenant_id, branch_id, member_id, id)`
- Index `CREATE UNIQUE INDEX invoices_tenant_id_contract_key ON gymos.invoices USING btree (tenant_id, contract)`
- Index `CREATE UNIQUE INDEX invoices_tenant_id_id_key ON gymos.invoices USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX invoices_tenant_id_number_key ON gymos.invoices USING btree (tenant_id, number)`

### lead_activities · 01300:17

id uuid, tenant_id uuid, lead uuid, actor uuid, stage text, note text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (actor) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id, lead) REFERENCES leads(tenant_id, id) ON DELETE CASCADE`
- Index `CREATE INDEX lead_activities_actor_idx ON gymos.lead_activities USING btree (actor)`
- Index `CREATE INDEX lead_activities_tenant_id_lead_created_at_idx ON gymos.lead_activities USING btree (tenant_id, lead, created_at DESC)`
- Index `CREATE UNIQUE INDEX lead_activities_pkey ON gymos.lead_activities USING btree (id)`

### lead_followups · 01300:25

id uuid, tenant_id uuid, lead uuid, assignee uuid, due_at timestamp with time zone, created_at timestamp with time zone, closed_at timestamp with time zone?

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, assignee) REFERENCES tenant_users(tenant_id, id)`
- FK `FOREIGN KEY (tenant_id, lead) REFERENCES leads(tenant_id, id) ON DELETE CASCADE`
- Index `CREATE INDEX lead_followups_tenant_id_assignee_due_at_idx ON gymos.lead_followups USING btree (tenant_id, assignee, due_at)`
- Index `CREATE INDEX lead_followups_tenant_id_lead_idx1 ON gymos.lead_followups USING btree (tenant_id, lead)`
- Index `CREATE UNIQUE INDEX lead_followups_pkey ON gymos.lead_followups USING btree (id)`
- Index `CREATE UNIQUE INDEX lead_followups_tenant_id_lead_idx ON gymos.lead_followups USING btree (tenant_id, lead) WHERE (closed_at IS NULL)`

### leads · 01300:8

id uuid, tenant_id uuid, branch_id uuid, enquiry uuid, stage text, revision integer, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- FK `FOREIGN KEY (tenant_id, enquiry) REFERENCES website_enquiries(tenant_id, id) ON DELETE CASCADE`
- Index `CREATE INDEX leads_tenant_id_branch_id_stage_created_at_idx ON gymos.leads USING btree (tenant_id, branch_id, stage, created_at DESC)`
- Index `CREATE UNIQUE INDEX leads_pkey ON gymos.leads USING btree (id)`
- Index `CREATE UNIQUE INDEX leads_tenant_id_enquiry_key ON gymos.leads USING btree (tenant_id, enquiry)`
- Index `CREATE UNIQUE INDEX leads_tenant_id_id_key ON gymos.leads USING btree (tenant_id, id)`

### limits · 00100:103

bucket text, hits integer, until_at timestamp with time zone

ACL `owner default`

- Index `CREATE INDEX limits_until_at_idx ON gymos.limits USING btree (until_at)`
- Index `CREATE UNIQUE INDEX limits_pkey ON gymos.limits USING btree (bucket)`

### member_previews · 00600:2

id uuid, tenant_id uuid, branch_id uuid, actor_id uuid, digest text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (actor_id) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- Index `CREATE UNIQUE INDEX member_previews_pkey ON gymos.member_previews USING btree (id)`
- Index `CREATE UNIQUE INDEX member_previews_tenant_id_branch_id_actor_id_key ON gymos.member_previews USING btree (tenant_id, branch_id, actor_id)`
- Index `CREATE UNIQUE INDEX member_previews_tenant_id_id_key ON gymos.member_previews USING btree (tenant_id, id)`

### members · 00500:2

id uuid, tenant_id uuid, branch_id uuid, profile_id uuid?, member_no text, name text, normalized_phone text, status text, revision integer, created_at timestamp with time zone, updated_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres,gymos_runtime=r/postgres}`

- FK `FOREIGN KEY (profile_id) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- Index `CREATE INDEX members_profile_id_idx ON gymos.members USING btree (profile_id)`
- Index `CREATE INDEX members_tenant_id_branch_id_lower_idx ON gymos.members USING btree (tenant_id, branch_id, lower(name))`
- Index `CREATE INDEX members_tenant_id_branch_id_member_no_idx ON gymos.members USING btree (tenant_id, branch_id, member_no)`
- Index `CREATE INDEX members_tenant_id_branch_id_status_normalized_phone_idx ON gymos.members USING btree (tenant_id, branch_id, status, normalized_phone)`
- Index `CREATE UNIQUE INDEX members_pkey ON gymos.members USING btree (id)`
- Index `CREATE UNIQUE INDEX members_tenant_id_branch_id_id_key ON gymos.members USING btree (tenant_id, branch_id, id)`
- Index `CREATE UNIQUE INDEX members_tenant_id_id_key ON gymos.members USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX members_tenant_id_member_no_key ON gymos.members USING btree (tenant_id, member_no)`
- Index `CREATE UNIQUE INDEX members_tenant_id_profile_id_key ON gymos.members USING btree (tenant_id, profile_id)`
- Policy `branch_directory|{gymos_runtime}|SELECT|((tenant_id = scope()) AND directory_access(branch_id)) CHECK`
- Trigger `CREATE TRIGGER archive_balance BEFORE UPDATE OF status ON gymos.members FOR EACH ROW EXECUTE FUNCTION prevent_debt_archive()`
- Trigger `CREATE TRIGGER archive_contract BEFORE UPDATE OF status ON gymos.members FOR EACH ROW EXECUTE FUNCTION protect_archive()`

### membership_freezes · 00700:33

id uuid, tenant_id uuid, contract uuid, from_date date, until_exclusive date, reason text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, contract) REFERENCES memberships(tenant_id, id)`
- Index `CREATE INDEX membership_freezes_tenant_id_contract_daterange_excl ON gymos.membership_freezes USING gist (tenant_id, contract, daterange(from_date, until_exclusive))`
- Index `CREATE UNIQUE INDEX membership_freezes_pkey ON gymos.membership_freezes USING btree (id)`
- Index `CREATE UNIQUE INDEX membership_freezes_tenant_id_id_key ON gymos.membership_freezes USING btree (tenant_id, id)`

### membership_history · 00700:42

id uuid, tenant_id uuid, contract uuid, sequence integer, event text, actor_id uuid, snapshot jsonb, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (actor_id) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, contract) REFERENCES memberships(tenant_id, id)`
- Index `CREATE INDEX membership_history_actor_id_idx ON gymos.membership_history USING btree (actor_id)`
- Index `CREATE UNIQUE INDEX membership_history_pkey ON gymos.membership_history USING btree (id)`
- Index `CREATE UNIQUE INDEX membership_history_tenant_id_contract_sequence_key ON gymos.membership_history USING btree (tenant_id, contract, sequence)`
- Index `CREATE UNIQUE INDEX membership_history_tenant_id_id_key ON gymos.membership_history USING btree (tenant_id, id)`

### membership_plans · 00700:5

id uuid, tenant_id uuid, branch_id uuid, code text, revision integer, unit text, duration integer, price bigint, currency text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- Index `CREATE UNIQUE INDEX membership_plans_pkey ON gymos.membership_plans USING btree (id)`
- Index `CREATE UNIQUE INDEX membership_plans_tenant_id_branch_id_code_revision_key ON gymos.membership_plans USING btree (tenant_id, branch_id, code, revision)`
- Index `CREATE UNIQUE INDEX membership_plans_tenant_id_branch_id_id_key ON gymos.membership_plans USING btree (tenant_id, branch_id, id)`
- Index `CREATE UNIQUE INDEX membership_plans_tenant_id_id_key ON gymos.membership_plans USING btree (tenant_id, id)`

### memberships · 00700:15

id uuid, tenant_id uuid, branch_id uuid, member_id uuid, plan_id uuid, terms_snapshot jsonb, zone text, anchor integer, start_date date, end_exclusive date, state text, cancelled_on date?, revision integer, created_at timestamp with time zone, updated_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id, member_id) REFERENCES members(tenant_id, branch_id, id)`
- FK `FOREIGN KEY (tenant_id, branch_id, plan_id) REFERENCES membership_plans(tenant_id, branch_id, id)`
- Index `CREATE INDEX memberships_tenant_id_branch_id_member_id_end_exclusive_idx ON gymos.memberships USING btree (tenant_id, branch_id, member_id, end_exclusive)`
- Index `CREATE INDEX memberships_tenant_id_branch_id_plan_id_idx ON gymos.memberships USING btree (tenant_id, branch_id, plan_id)`
- Index `CREATE INDEX memberships_tenant_id_branch_id_start_date_member_id_idx ON gymos.memberships USING btree (tenant_id, branch_id, start_date, member_id) WHERE (state = ANY (ARRAY['paid'::text, 'credit'::text]))`
- Index `CREATE INDEX memberships_tenant_id_member_id_daterange_excl ON gymos.memberships USING gist (tenant_id, member_id, daterange(start_date, end_exclusive)) WHERE (state <> 'cancelled'::text)`
- Index `CREATE INDEX memberships_tenant_id_state_end_exclusive_idx ON gymos.memberships USING btree (tenant_id, state, end_exclusive)`
- Index `CREATE UNIQUE INDEX memberships_pkey ON gymos.memberships USING btree (id)`
- Index `CREATE UNIQUE INDEX memberships_tenant_id_branch_id_member_id_id_key ON gymos.memberships USING btree (tenant_id, branch_id, member_id, id)`
- Index `CREATE UNIQUE INDEX memberships_tenant_id_id_key ON gymos.memberships USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX one_pending ON gymos.memberships USING btree (tenant_id, member_id) WHERE (state = 'pending'::text)`
- Trigger `CREATE TRIGGER freeze_membership_tax BEFORE INSERT ON gymos.memberships FOR EACH ROW EXECUTE FUNCTION freeze_membership_tax()`

### notification_jobs · 01300:108

id uuid, tenant_id uuid, branch_id uuid, member_id uuid, contract uuid, expiry date, days_before integer, address_hash bytea, attempt integer, run_at timestamp with time zone, state text, lease_until timestamp with time zone?, provider_id uuid?, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, branch_id, member_id, contract) REFERENCES memberships(tenant_id, branch_id, member_id, id) ON DELETE CASCADE`
- Index `CREATE INDEX notification_jobs_address_hash_idx ON gymos.notification_jobs USING btree (address_hash) WHERE (state = 'bounced'::text)`
- Index `CREATE INDEX notification_jobs_state_run_at_idx ON gymos.notification_jobs USING btree (state, run_at)`
- Index `CREATE INDEX notification_jobs_tenant_id_branch_id_member_id_contract_idx ON gymos.notification_jobs USING btree (tenant_id, branch_id, member_id, contract)`
- Index `CREATE UNIQUE INDEX notification_jobs_pkey ON gymos.notification_jobs USING btree (id)`
- Index `CREATE UNIQUE INDEX notification_jobs_provider_id_key ON gymos.notification_jobs USING btree (provider_id)`
- Index `CREATE UNIQUE INDEX notification_jobs_tenant_id_contract_expiry_days_before_key ON gymos.notification_jobs USING btree (tenant_id, contract, expiry, days_before)`
- Index `CREATE UNIQUE INDEX notification_jobs_tenant_id_id_key ON gymos.notification_jobs USING btree (tenant_id, id)`

### notification_logs · 01300:120

tenant_id uuid, job uuid, attempt integer, state text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, job) REFERENCES notification_jobs(tenant_id, id) ON DELETE CASCADE`
- Index `CREATE UNIQUE INDEX notification_logs_pkey ON gymos.notification_logs USING btree (tenant_id, job, attempt)`

### notification_preferences · 01300:95

tenant_id uuid, member_id uuid, enabled boolean, address_hash bytea, updated_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, member_id) REFERENCES members(tenant_id, id) ON DELETE CASCADE`
- Index `CREATE UNIQUE INDEX notification_preferences_pkey ON gymos.notification_preferences USING btree (tenant_id, member_id)`

### owner_signups · 00300:41

id uuid, profile_id uuid, name text, branch text, address text, slug text, tenant_id uuid?, branch_id uuid?, revision integer, created_at timestamp with time zone, updated_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (profile_id) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)`
- Index `CREATE UNIQUE INDEX owner_signups_pkey ON gymos.owner_signups USING btree (id)`
- Index `CREATE UNIQUE INDEX owner_signups_profile_id_key ON gymos.owner_signups USING btree (profile_id)`
- Index `CREATE UNIQUE INDEX owner_signups_tenant_id_key ON gymos.owner_signups USING btree (tenant_id)`

### payment_allocations · 00800:38

id uuid, tenant_id uuid, branch_id uuid, member_id uuid, payment uuid, invoice uuid, amount bigint, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id, member_id, invoice) REFERENCES invoices(tenant_id, branch_id, member_id, id)`
- FK `FOREIGN KEY (tenant_id, branch_id, member_id, payment) REFERENCES payments(tenant_id, branch_id, member_id, id)`
- Index `CREATE UNIQUE INDEX payment_allocations_pkey ON gymos.payment_allocations USING btree (id)`
- Index `CREATE UNIQUE INDEX payment_allocations_tenant_id_id_key ON gymos.payment_allocations USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX payment_allocations_tenant_id_invoice_id_key ON gymos.payment_allocations USING btree (tenant_id, invoice, id)`
- Index `CREATE UNIQUE INDEX payment_allocations_tenant_id_payment_invoice_key ON gymos.payment_allocations USING btree (tenant_id, payment, invoice)`

### payments · 00800:26

id uuid, tenant_id uuid, branch_id uuid, member_id uuid, receipt_no bigint, method text, reference text, amount bigint, currency text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, branch_id, member_id) REFERENCES members(tenant_id, branch_id, id)`
- Index `CREATE INDEX payments_tenant_id_branch_id_created_at_idx ON gymos.payments USING btree (tenant_id, branch_id, created_at)`
- Index `CREATE INDEX payments_tenant_id_branch_id_member_id_created_at_idx ON gymos.payments USING btree (tenant_id, branch_id, member_id, created_at DESC)`
- Index `CREATE UNIQUE INDEX payment_reference ON gymos.payments USING btree (tenant_id, method, lower(btrim(reference)))`
- Index `CREATE UNIQUE INDEX payments_pkey ON gymos.payments USING btree (id)`
- Index `CREATE UNIQUE INDEX payments_tenant_id_branch_id_member_id_id_key ON gymos.payments USING btree (tenant_id, branch_id, member_id, id)`
- Index `CREATE UNIQUE INDEX payments_tenant_id_id_key ON gymos.payments USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX payments_tenant_id_receipt_no_key ON gymos.payments USING btree (tenant_id, receipt_no)`

### permissions · 00100:39

id uuid, action text, created_at timestamp with time zone

ACL `owner default`

- Index `CREATE UNIQUE INDEX permissions_action_key ON gymos.permissions USING btree (action)`
- Index `CREATE UNIQUE INDEX permissions_pkey ON gymos.permissions USING btree (id)`

### platform_admins · 00100:77

id uuid, profile_id uuid, created_at timestamp with time zone

ACL `owner default`

- FK `FOREIGN KEY (profile_id) REFERENCES profiles(id)`
- Index `CREATE UNIQUE INDEX platform_admins_pkey ON gymos.platform_admins USING btree (id)`
- Index `CREATE UNIQUE INDEX platform_admins_profile_id_key ON gymos.platform_admins USING btree (profile_id)`

### platform_audit · 00100:98

id uuid, actor uuid, action text, created_at timestamp with time zone, target uuid?, reason text?

ACL `owner default`

- FK `FOREIGN KEY (actor) REFERENCES profiles(id)`
- Index `CREATE INDEX platform_audit_actor_created_at_idx ON gymos.platform_audit USING btree (actor, created_at)`
- Index `CREATE INDEX platform_audit_created_at_id_idx ON gymos.platform_audit USING btree (created_at DESC, id DESC)`
- Index `CREATE UNIQUE INDEX platform_audit_pkey ON gymos.platform_audit USING btree (id)`

### preview_hosts · 01500:4

hostname text, tenant_id uuid?, assigned_at timestamp with time zone?

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- Index `CREATE UNIQUE INDEX preview_hosts_pkey ON gymos.preview_hosts USING btree (hostname)`
- Index `CREATE UNIQUE INDEX preview_hosts_tenant_id_key ON gymos.preview_hosts USING btree (tenant_id)`

### profiles · 00100:11

id uuid, locale text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres,gymos_runtime=r/postgres}`

- FK `FOREIGN KEY (id) REFERENCES auth.users(id)`
- Index `CREATE UNIQUE INDEX profiles_pkey ON gymos.profiles USING btree (id)`
- Policy `own_profile|{gymos_runtime}|SELECT|((id = actor()) AND (EXISTS ( SELECT    FROM grants_for_actor() grants_for_actor(branch, role_code, capability)))) CHECK`

### refunds · 00800:46

id uuid, tenant_id uuid, invoice uuid, allocation uuid, amount bigint, external_ref text, reason text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, invoice, allocation) REFERENCES payment_allocations(tenant_id, invoice, id)`
- Index `CREATE INDEX refunds_tenant_id_created_at_invoice_idx ON gymos.refunds USING btree (tenant_id, created_at, invoice)`
- Index `CREATE INDEX refunds_tenant_id_invoice_allocation_idx ON gymos.refunds USING btree (tenant_id, invoice, allocation)`
- Index `CREATE UNIQUE INDEX refund_reference ON gymos.refunds USING btree (tenant_id, lower(btrim(external_ref)))`
- Index `CREATE UNIQUE INDEX refunds_pkey ON gymos.refunds USING btree (id)`
- Index `CREATE UNIQUE INDEX refunds_tenant_id_id_key ON gymos.refunds USING btree (tenant_id, id)`

### role_permissions · 00100:43

id uuid, role_id uuid, permission_id uuid, created_at timestamp with time zone

ACL `owner default`

- FK `FOREIGN KEY (permission_id) REFERENCES permissions(id)`
- FK `FOREIGN KEY (role_id) REFERENCES roles(id)`
- Index `CREATE INDEX role_permissions_permission_id_idx ON gymos.role_permissions USING btree (permission_id)`
- Index `CREATE UNIQUE INDEX role_permissions_pkey ON gymos.role_permissions USING btree (id)`
- Index `CREATE UNIQUE INDEX role_permissions_role_id_permission_id_key ON gymos.role_permissions USING btree (role_id, permission_id)`

### roles · 00100:35

id uuid, code text, created_at timestamp with time zone

ACL `owner default`

- Index `CREATE UNIQUE INDEX roles_code_key ON gymos.roles USING btree (code)`
- Index `CREATE UNIQUE INDEX roles_pkey ON gymos.roles USING btree (id)`

### saas_features · 00300:10

id uuid, key text, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- Index `CREATE UNIQUE INDEX saas_features_key_key ON gymos.saas_features USING btree (key)`
- Index `CREATE UNIQUE INDEX saas_features_pkey ON gymos.saas_features USING btree (id)`

### saas_invoices · 01400:45

id text, tenant_id uuid, intent uuid, starts timestamp with time zone, ends timestamp with time zone, amount bigint

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, intent) REFERENCES billing_intents(tenant_id, id)`
- Index `CREATE UNIQUE INDEX saas_invoices_pkey ON gymos.saas_invoices USING btree (id)`
- Index `CREATE UNIQUE INDEX saas_invoices_tenant_id_id_key ON gymos.saas_invoices USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX saas_invoices_tenant_id_starts_key ON gymos.saas_invoices USING btree (tenant_id, starts)`

### saas_payments · 01400:50

id text, tenant_id uuid, invoice text, amount bigint

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, invoice) REFERENCES saas_invoices(tenant_id, id)`
- Index `CREATE UNIQUE INDEX saas_payments_invoice_key ON gymos.saas_payments USING btree (invoice)`
- Index `CREATE UNIQUE INDEX saas_payments_pkey ON gymos.saas_payments USING btree (id)`
- Index `CREATE UNIQUE INDEX saas_payments_tenant_id_id_key ON gymos.saas_payments USING btree (tenant_id, id)`

### saas_plan_features · 00300:14

id uuid, plan_id uuid, feature_id uuid, quota integer, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (feature_id) REFERENCES saas_features(id)`
- FK `FOREIGN KEY (plan_id) REFERENCES saas_plans(id)`
- Index `CREATE INDEX saas_plan_features_feature_id_idx ON gymos.saas_plan_features USING btree (feature_id)`
- Index `CREATE UNIQUE INDEX saas_plan_features_pkey ON gymos.saas_plan_features USING btree (id)`
- Index `CREATE UNIQUE INDEX saas_plan_features_plan_id_feature_id_key ON gymos.saas_plan_features USING btree (plan_id, feature_id)`

### saas_plans · 00300:3

id uuid, code text, version integer, monthly_paise bigint, annual_paise bigint, available boolean, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- Index `CREATE UNIQUE INDEX one_available_version ON gymos.saas_plans USING btree (code) WHERE available`
- Index `CREATE UNIQUE INDEX saas_plans_code_version_key ON gymos.saas_plans USING btree (code, version)`
- Index `CREATE UNIQUE INDEX saas_plans_pkey ON gymos.saas_plans USING btree (id)`

### saas_reversals · 01400:54

id text, tenant_id uuid, payment text, kind text, amount bigint, created_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, payment) REFERENCES saas_payments(tenant_id, id)`
- Index `CREATE INDEX saas_reversals_tenant_id_payment_idx ON gymos.saas_reversals USING btree (tenant_id, payment)`
- Index `CREATE UNIQUE INDEX saas_reversals_pkey ON gymos.saas_reversals USING btree (id)`

### saas_subscriptions · 00300:28

id uuid, tenant_id uuid, plan_id uuid, status text, created_at timestamp with time zone, trial_end timestamp with time zone, paid_until timestamp with time zone?

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (plan_id) REFERENCES saas_plans(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- Index `CREATE INDEX saas_subscriptions_plan_id_idx ON gymos.saas_subscriptions USING btree (plan_id)`
- Index `CREATE INDEX saas_subscriptions_status_trial_end_idx ON gymos.saas_subscriptions USING btree (status, trial_end)`
- Index `CREATE UNIQUE INDEX saas_subscriptions_pkey ON gymos.saas_subscriptions USING btree (id)`
- Index `CREATE UNIQUE INDEX saas_subscriptions_tenant_id_id_key ON gymos.saas_subscriptions USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX saas_subscriptions_tenant_id_key ON gymos.saas_subscriptions USING btree (tenant_id)`
- Trigger `CREATE TRIGGER website_subscription AFTER INSERT OR DELETE OR UPDATE ON gymos.saas_subscriptions FOR EACH ROW EXECUTE FUNCTION sync_site()`

### sales_activities · 01600:33

id uuid, lead uuid, operator uuid, stage text, outcome text, occurred_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (lead) REFERENCES sales_leads(id)`
- FK `FOREIGN KEY (operator) REFERENCES profiles(id)`
- Index `CREATE INDEX sales_activities_lead_occurred_at_idx ON gymos.sales_activities USING btree (lead, occurred_at)`
- Index `CREATE INDEX sales_activities_operator_idx ON gymos.sales_activities USING btree (operator)`
- Index `CREATE UNIQUE INDEX sales_activities_pkey ON gymos.sales_activities USING btree (id)`

### sales_leads · 01600:25

id uuid, gym text, city text, source text, contact text, website text?, requirements text?, stage text, followup_at timestamp with time zone?, revision integer, created_at timestamp with time zone, callback_consent_at timestamp with time zone?

ACL `{postgres=arwdDxtm/postgres}`

- Index `CREATE INDEX sales_leads_followup_at_id_idx ON gymos.sales_leads USING btree (followup_at, id)`
- Index `CREATE INDEX sales_leads_stage_idx ON gymos.sales_leads USING btree (stage)`
- Index `CREATE INDEX sales_web_contact ON gymos.sales_leads USING btree (contact, created_at DESC) WHERE (callback_consent_at IS NOT NULL)`
- Index `CREATE UNIQUE INDEX sales_leads_pkey ON gymos.sales_leads USING btree (id)`

### session_hosts · 00200:3

id uuid, host text, created_at timestamp with time zone, cookie_digest text?

ACL `owner default`

- FK `FOREIGN KEY (id) REFERENCES auth.sessions(id) ON DELETE CASCADE`
- Index `CREATE UNIQUE INDEX session_cookie ON gymos.session_hosts USING btree (cookie_digest) WHERE (cookie_digest IS NOT NULL)`
- Index `CREATE UNIQUE INDEX session_hosts_pkey ON gymos.session_hosts USING btree (id)`

### support_messages · 01600:16

id uuid, tenant_id uuid, ticket uuid, sender uuid, staff boolean, body text, sent_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (sender) REFERENCES profiles(id)`
- FK `FOREIGN KEY (tenant_id, ticket) REFERENCES support_tickets(tenant_id, id)`
- Index `CREATE INDEX support_messages_sender_idx ON gymos.support_messages USING btree (sender)`
- Index `CREATE INDEX support_messages_tenant_id_ticket_sent_at_idx ON gymos.support_messages USING btree (tenant_id, ticket, sent_at)`
- Index `CREATE UNIQUE INDEX support_messages_pkey ON gymos.support_messages USING btree (id)`
- Index `CREATE UNIQUE INDEX support_messages_tenant_id_id_key ON gymos.support_messages USING btree (tenant_id, id)`

### support_tickets · 01600:6

id uuid, tenant_id uuid, opened_by uuid, subject text, closed boolean, revision integer, opened_at timestamp with time zone, updated timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- FK `FOREIGN KEY (tenant_id, opened_by) REFERENCES tenant_users(tenant_id, id)`
- Index `CREATE INDEX support_tickets_tenant_id_opened_by_idx ON gymos.support_tickets USING btree (tenant_id, opened_by)`
- Index `CREATE INDEX support_tickets_tenant_id_updated_id_idx ON gymos.support_tickets USING btree (tenant_id, updated DESC, id)`
- Index `CREATE INDEX support_tickets_updated_id_idx ON gymos.support_tickets USING btree (updated DESC, id)`
- Index `CREATE UNIQUE INDEX support_tickets_pkey ON gymos.support_tickets USING btree (id)`
- Index `CREATE UNIQUE INDEX support_tickets_tenant_id_id_key ON gymos.support_tickets USING btree (tenant_id, id)`

### tenant_domains · 00100:29

id uuid, tenant_id uuid, normalized_host text, verified boolean, created_at timestamp with time zone

ACL `owner default`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- Index `CREATE UNIQUE INDEX tenant_domains_normalized_host_key ON gymos.tenant_domains USING btree (normalized_host)`
- Index `CREATE UNIQUE INDEX tenant_domains_pkey ON gymos.tenant_domains USING btree (id)`
- Index `CREATE UNIQUE INDEX tenant_domains_tenant_id_id_key ON gymos.tenant_domains USING btree (tenant_id, id)`

### tenant_settings · 00100:24

id uuid, tenant_id uuid, currency text, timezone text, created_at timestamp with time zone, display_name text?, accent text?, logo_webp bytea?, inclusive_tax_bps integer?, tax_policy_ref text?

ACL `owner default`

- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- Index `CREATE UNIQUE INDEX tenant_settings_pkey ON gymos.tenant_settings USING btree (id)`
- Index `CREATE UNIQUE INDEX tenant_settings_tenant_id_id_key ON gymos.tenant_settings USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX tenant_settings_tenant_id_key ON gymos.tenant_settings USING btree (tenant_id)`

### tenant_users · 00100:61

id uuid, tenant_id uuid, profile_id uuid, role_id uuid, active boolean, created_at timestamp with time zone

ACL `owner default`

- FK `FOREIGN KEY (profile_id) REFERENCES profiles(id)`
- FK `FOREIGN KEY (role_id) REFERENCES roles(id)`
- FK `FOREIGN KEY (tenant_id) REFERENCES tenants(id)`
- Index `CREATE INDEX tenant_users_profile_id_active_idx ON gymos.tenant_users USING btree (profile_id, active)`
- Index `CREATE INDEX tenant_users_role_id_idx ON gymos.tenant_users USING btree (role_id)`
- Index `CREATE UNIQUE INDEX tenant_users_pkey ON gymos.tenant_users USING btree (id)`
- Index `CREATE UNIQUE INDEX tenant_users_tenant_id_id_key ON gymos.tenant_users USING btree (tenant_id, id)`
- Index `CREATE UNIQUE INDEX tenant_users_tenant_id_profile_id_role_id_key ON gymos.tenant_users USING btree (tenant_id, profile_id, role_id)`

### tenants · 00100:15

id uuid, slug text, active boolean, created_at timestamp with time zone, revision integer

ACL `{postgres=arwdDxtm/postgres,gymos_runtime=r/postgres}`

- Index `CREATE UNIQUE INDEX tenants_pkey ON gymos.tenants USING btree (id)`
- Index `CREATE UNIQUE INDEX tenants_slug_key ON gymos.tenants USING btree (slug)`
- Policy `own_tenant|{gymos_runtime}|SELECT|((id = scope()) AND (EXISTS ( SELECT    FROM grants_for_actor() grants_for_actor(branch, role_code, capability)))) CHECK`

### webhook_events · 01400:36

account text, event_id text, digest text, data jsonb, state text, created_at timestamp with time zone, attempts integer, retry_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- Index `CREATE INDEX billing_retry ON gymos.webhook_events USING btree (account, retry_at) WHERE (state = 'pending'::text)`
- Index `CREATE UNIQUE INDEX webhook_events_pkey ON gymos.webhook_events USING btree (account, event_id)`

### website_enquiries · 01100:19

id uuid, tenant_id uuid, revision integer, phone text, message text, submitted_at timestamp with time zone, consent_version integer

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id, revision) REFERENCES website_versions(tenant_id, revision) ON DELETE CASCADE`
- Index `CREATE INDEX website_enquiries_tenant_id_revision_idx ON gymos.website_enquiries USING btree (tenant_id, revision)`
- Index `CREATE INDEX website_enquiries_tenant_id_submitted_at_idx ON gymos.website_enquiries USING btree (tenant_id, submitted_at DESC)`
- Index `CREATE UNIQUE INDEX website_enquiries_pkey ON gymos.website_enquiries USING btree (id)`
- Index `CREATE UNIQUE INDEX website_enquiries_tenant_id_id_key ON gymos.website_enquiries USING btree (tenant_id, id)`
- Trigger `CREATE TRIGGER route_enquiry AFTER INSERT ON gymos.website_enquiries FOR EACH ROW EXECUTE FUNCTION route_enquiry()`

### website_versions · 01100:13

tenant_id uuid, revision integer, content jsonb, published_at timestamp with time zone

ACL `{postgres=arwdDxtm/postgres}`

- FK `FOREIGN KEY (tenant_id) REFERENCES gym_websites(tenant_id) ON DELETE CASCADE`
- Index `CREATE UNIQUE INDEX website_versions_pkey ON gymos.website_versions USING btree (tenant_id, revision)`

## Functions

Definition sites include superseded versions. ACL X means execute. D runs as definer and I as invoker.

- `accept_invite(digest text) → void` · 00100:187 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `access_info() → text` · 00100:156 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `actor() → uuid` · 00100:127 · I · `{"search_path=pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `allowed(b uuid, a text) → boolean` · 00100:146 · I · `{"search_path=pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `apply_invoice_tax() → trigger` · 02000:39 · I · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `attendance_command(b uuid, c jsonb, session_proof text, k uuid) → jsonb` · 00900:48 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `billing_post(a text, c jsonb) → boolean` · 01400:132 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_billing=X/postgres}`
- `billing_receive(a text, e text, d text, v jsonb) → boolean` · 01400:113 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `billing_work(a text) → jsonb` · 01400:123 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_billing=X/postgres}`
- `bind_invited_member() → trigger` · 01200:31 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `bind_session(sid uuid, fresh boolean) → boolean` · 00200:8, 01800:8 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `branch_report(b uuid, first_day date, last_day date) → jsonb` · 01000:9 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `claim_renewal() → uuid` · 01300:196 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_mail=X/postgres}`
- `contract_command(b uuid, c jsonb) → jsonb` · 00700:110 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `contract_status(m memberships, instant timestamp with time zone) → text` · 00700:61 · I · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `delivery_poll() → uuid` · 01300:234 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_mail=X/postgres}`
- `delivery_result(provider uuid, outcome text) → void` · 01300:243 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_mail=X/postgres}`
- `desk_admin(b uuid, c jsonb) → jsonb` · 01900:3 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `directory_access(b uuid) → boolean` · 00500:25 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `directory_change(b uuid, op text, items jsonb, reviewed boolean) → jsonb` · 00500:41 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `directory_info(b uuid) → jsonb` · 00500:33 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `elevated() → boolean` · 00100:133 · I · `{"search_path=pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `end_session(proof text) → void` · 01800:36 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `finance_command(b uuid, c jsonb, request_id uuid) → jsonb` · 00800:203 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `finance_view(b uuid, c jsonb) → jsonb` · 00800:147 · I · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `finish_renewal(target uuid, outcome text, provider uuid) → void` · 01300:223 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_mail=X/postgres}`
- `freeze_membership_tax() → trigger` · 02000:8 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `gate_branch_capacity() → trigger` · 00400:11 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `gate_trial_invite() → trigger` · 00300:147, 00400:4 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `grants_for_actor() → TABLE(branch uuid, role_code text, capability text)` · 00100:136 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `invite_member(b uuid, recipient text, num text, digest text) → void` · 01200:13 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `invoice_balance(i invoices) → TABLE(due bigint, net bigint, revision bigint)` · 00800:105 · I · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `issue_invite(b uuid, recipient text, role_name text, digest text) → void` · 00100:177 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `lead_access(b uuid) → boolean` · 01300:50 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `lead_command(b uuid, c jsonb) → jsonb` · 01300:54 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `member_portal() → jsonb` · 01200:55 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `member_preview(b uuid, fingerprint text, consume boolean) → void` · 00600:12 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `operations(c jsonb) → jsonb` · 01600:46 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `owner_setup(cmd text, payload jsonb, base_host text) → jsonb` · 00300:69 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `portal_branch() → uuid` · 01200:50 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `prepare_renewal(target uuid) → jsonb` · 01300:207 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_mail=X/postgres}`
- `prevent_debt_archive() → trigger` · 00800:115 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `preview_gym_host() → text` · 01500:13 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `protect_archive() → trigger` · 00700:70 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `published_site(h text) → jsonb` · 01100:101 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `qualify_contract(target uuid, allocated bigint, due date, reason text) → void` · 00700:89 · I · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `queue_renewals() → integer` · 01300:179 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_mail=X/postgres}`
- `reconcile_contract(i invoices) → void` · 00800:126 · I · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `record_contract(m memberships, kind text, detail jsonb) → void` · 00700:80 · I · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `reminder_preference(choice boolean) → jsonb` · 01300:133 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `request_demo(g text, city_name text, phone text, needs text, channel text) → void` · 01700:8 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `resolve_host(hostname text) → uuid` · 00100:113 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `route_enquiry() → trigger` · 01300:35 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `scope() → uuid` · 00100:130 · I · `{"search_path=pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `seed_site(g uuid) → void` · 01100:33 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `subscription_command(b uuid, c jsonb) → jsonb` · 01400:78 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `sync_site() → trigger` · 01100:45 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `term_end(d date, u text, n integer, a integer) → date` · 00700:56 · I · `{"search_path=pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `throttle(k text, cap integer) → boolean` · 00100:118 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `trial_limit(gym uuid, feature text) → integer` · 00300:60, 01400:6 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres}`
- `website_access(b uuid) → boolean` · 01100:62 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `website_command(b uuid, c jsonb) → jsonb` · 01100:68 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`
- `website_enquire(h text, r integer, p text, m text) → void` · 01100:108 · D · `{"search_path=gymos, pg_catalog, pg_temp"}` · `{postgres=X/postgres,gymos_runtime=X/postgres}`

## Other objects

- invoices_number_seq · sequence
- payments_receipt_no_seq · sequence
- renewal_candidates · view
- billing_outbox_id_seq · sequence

## Integrity and performance

- 00400 serializes branch capacity on the tenant. 00500 directory mutations and 00700 membership changes have race tests. 00800 finance_commands and allocation transactions were exercised for replay and rollback. See TEST_COVERAGE_MATRIX.md.
- 01000 branch_report uses a stable statement snapshot, a bounded 1–92 day series and current dues across all branch invoices. invoice_balance per invoice merits an EXPLAIN on a large single gym. scripts/test_reports.py observed index paths on payments, invoices, refunds, expenses, attendance_logs and memberships on small fixtures. It does not establish tail latency for full reports.
- server/members.ts reads 26 rows or up to 1,001 for export. 01300 uses LIMIT 26 with offset for CRM and 01600 reads 21 with offset for operations. Check deep pages, concurrent inserts, search and export ceilings before adding indexes. 01200 caps receipt history at 50. Measure request counts across dashboard tabs before combining data.
- Attached media and logo recovery only cover current DB data. No fitness records, assignment relations, trial-booking table or general private document registry found. Keep these as design gaps. No live Supabase Storage policy conclusion follows from this catalog.
