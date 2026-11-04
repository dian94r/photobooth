-- SaaS orders, not customer orders. Payment success is never approval.
-- Legacy auto-grants are retained for review but fail closed in the source helper.
DO $$
DECLARE c record;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='public.mock_payment_transactions'::regclass
    AND contype='c' AND pg_get_constraintdef(oid) LIKE '%subscription_id IS NOT NULL%'
    AND pg_get_constraintdef(oid) LIKE '%PAID%'
  LOOP EXECUTE format('ALTER TABLE public.mock_payment_transactions DROP CONSTRAINT %I',c.conname); END LOOP;
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='public.mock_payment_settings'::regclass
    AND contype='c' AND pg_get_constraintdef(oid) LIKE '%activation_mode%'
  LOOP EXECUTE format('ALTER TABLE public.mock_payment_settings DROP CONSTRAINT %I',c.conname); END LOOP;
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='public.subscriptions'::regclass
    AND contype='c' AND pg_get_constraintdef(oid) LIKE '%status%'
  LOOP EXECUTE format('ALTER TABLE public.subscriptions DROP CONSTRAINT %I',c.conname); END LOOP;
END $$;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_status_check CHECK
  (status IN ('TRIALING','ACTIVE','PAST_DUE','CANCELED','EXPIRED','SUSPENDED','PENDING_ACTIVATION'));
UPDATE public.mock_payment_settings SET activation_mode='replace_from_activation' WHERE activation_mode='replace_from_payment';
ALTER TABLE public.mock_payment_settings ADD CONSTRAINT mock_payment_activation_mode_check CHECK (activation_mode='replace_from_activation');
ALTER TABLE public.mock_payment_transactions
  ADD COLUMN activation_status text NOT NULL DEFAULT 'NOT_PAID',
  ADD COLUMN activated_by uuid,
  ADD COLUMN activated_at timestamptz,
  ADD COLUMN activation_subscription_snapshot jsonb,
  ADD COLUMN activation_subscription_version text;
UPDATE public.mock_payment_transactions SET activation_status='LEGACY_REVIEW' WHERE status='PAID';
ALTER TABLE public.mock_payment_transactions
  ADD CONSTRAINT mock_payment_activation_status_check CHECK (activation_status IN ('NOT_PAID','PENDING_ACTIVATION','ACTIVE','LEGACY_REVIEW')),
  ADD CONSTRAINT mock_payment_payment_approval_check CHECK ((status='PAID') = (activation_status<>'NOT_PAID')),
  ADD CONSTRAINT mock_payment_approval_evidence_check CHECK (
    (activation_status='ACTIVE' AND activated_by IS NOT NULL AND activated_at IS NOT NULL AND subscription_id IS NOT NULL)
    OR (activation_status<>'ACTIVE' AND activated_by IS NULL AND activated_at IS NULL));
INSERT INTO public.audit_logs(tenant_id,action,entity_type,entity_id,payload)
  SELECT tenant_id,'mock_payment.legacy_review','mock_payment_transactions',id::text,
    jsonb_build_object('transaction',to_jsonb(t),'reason','022 auto-grant retained; no manual approval evidence; mock entitlement denied')
  FROM public.mock_payment_transactions t WHERE activation_status='LEGACY_REVIEW';

CREATE OR REPLACE FUNCTION public.mock_payments_enabled() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT coalesce((SELECT enabled AND environment IN ('development','test','staging')
    AND period_days IS NOT NULL AND checkout_ttl_minutes IS NOT NULL
    AND activation_mode='replace_from_activation' FROM mock_payment_settings WHERE singleton),false)
$$;

CREATE FUNCTION public.mock_payment_buyer_tenant(p_actor_id uuid) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE tenant uuid; n integer;
BEGIN
  SELECT count(*) INTO n FROM profiles WHERE user_id=p_actor_id AND account_status='ACTIVE';
  SELECT p.tenant_id INTO tenant FROM profiles p JOIN tenants t ON t.id=p.tenant_id AND t.is_active
    WHERE p.user_id=p_actor_id AND p.account_status='ACTIVE' AND p.role IN ('USER','TENANT_ADMIN','PLATFORM_OWNER');
  IF n<>1 OR tenant IS NULL THEN RAISE EXCEPTION 'Exactly one active buyer tenant required' USING ERRCODE='42501'; END IF;
  RETURN tenant;
END $$;
REVOKE ALL ON FUNCTION public.mock_payment_buyer_tenant(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.mock_payment_buyer_tenant(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.mock_payment_read_tenant() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN RETURN mock_payment_buyer_tenant(auth.uid());
EXCEPTION WHEN insufficient_privilege THEN RETURN NULL;
END $$;
CREATE FUNCTION public.mock_payment_admin_read_tenant() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN RETURN mock_payment_admin_tenant(auth.uid());
EXCEPTION WHEN insufficient_privilege THEN RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.mock_payment_admin_read_tenant() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mock_payment_admin_read_tenant() TO authenticated,service_role;
DROP POLICY mock_payment_owner_read ON public.mock_payment_transactions;
CREATE POLICY mock_payment_owner_read ON public.mock_payment_transactions FOR SELECT TO authenticated USING
  ((tenant_id=mock_payment_read_tenant() AND user_id=auth.uid()) OR tenant_id=mock_payment_admin_read_tenant());
-- Only subscription reads broaden to buyers; auth_tenant_id remains unchanged.
DROP POLICY subscriptions_read ON public.subscriptions;
CREATE POLICY subscriptions_read ON public.subscriptions FOR SELECT TO authenticated USING
  (tenant_id=auth_tenant_id() OR tenant_id=mock_payment_read_tenant());

CREATE OR REPLACE FUNCTION public.mock_payment_checkout(p_actor_id uuid,p_plan_key text,p_idempotency_key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE tenant uuid; tx mock_payment_transactions%ROWTYPE; plan plan_catalog%ROWTYPE;
  cfg mock_payment_settings%ROWTYPE; snapshot jsonb; version text; amount bigint;
BEGIN
  IF NOT mock_payments_enabled() THEN RAISE EXCEPTION 'Mock payments disabled' USING ERRCODE='42501'; END IF;
  IF p_idempotency_key IS NULL THEN RAISE EXCEPTION 'Idempotency key required' USING ERRCODE='22023'; END IF;
  tenant:=mock_payment_buyer_tenant(p_actor_id);
  PERFORM 1 FROM tenants WHERE id=tenant FOR UPDATE;
  PERFORM 1 FROM profiles WHERE user_id=p_actor_id FOR UPDATE;
  IF tenant IS DISTINCT FROM mock_payment_buyer_tenant(p_actor_id) THEN RAISE EXCEPTION 'Buyer context changed' USING ERRCODE='42501'; END IF;
  SELECT * INTO tx FROM mock_payment_transactions WHERE tenant_id=tenant AND user_id=p_actor_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF tx.plan_key<>p_plan_key THEN RAISE EXCEPTION 'Idempotency plan conflict' USING ERRCODE='23505'; END IF;
    IF tx.status='PENDING' AND tx.expires_at<=now() THEN UPDATE mock_payment_transactions SET status='EXPIRED' WHERE id=tx.id RETURNING * INTO tx; END IF;
    RETURN to_jsonb(tx);
  END IF;
  UPDATE mock_payment_transactions SET status='EXPIRED' WHERE tenant_id=tenant AND status='PENDING' AND expires_at<=now();
  SELECT * INTO tx FROM mock_payment_transactions WHERE tenant_id=tenant AND status='PENDING';
  IF FOUND THEN
    IF tx.user_id=p_actor_id AND tx.plan_key=p_plan_key THEN RETURN to_jsonb(tx); END IF;
    RAISE EXCEPTION 'Pending checkout conflict' USING ERRCODE='23505';
  END IF;
  SELECT * INTO plan FROM plan_catalog WHERE plan_key=p_plan_key AND is_active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active plan required' USING ERRCODE='22023'; END IF;
  SELECT * INTO cfg FROM mock_payment_settings WHERE singleton FOR SHARE;
  amount:=CASE WHEN plan.plan_key='business' THEN cfg.business_amount_minor ELSE plan.price_minor END;
  IF amount IS NULL OR amount<=0 OR amount>9007199254740991 THEN RAISE EXCEPTION 'Explicit positive quote required within safe-integer limit' USING ERRCODE='22023'; END IF;
  SELECT to_jsonb(s),s.xmin::text INTO snapshot,version FROM subscriptions s WHERE tenant_id=tenant FOR UPDATE;
  INSERT INTO mock_payment_transactions(tenant_id,user_id,plan_key,plan_name,amount_minor,currency,period_days,expires_at,idempotency_key,initial_subscription_snapshot,initial_subscription_version)
    VALUES(tenant,p_actor_id,plan.plan_key,plan.display_name,amount,plan.currency,cfg.period_days,now()+make_interval(mins=>cfg.checkout_ttl_minutes),p_idempotency_key,snapshot,version)
    RETURNING * INTO tx;
  RETURN to_jsonb(tx);
END $$;

CREATE OR REPLACE FUNCTION public.mock_payment_settle(p_actor_id uuid,p_transaction_id uuid,p_status text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE tenant uuid; tx mock_payment_transactions%ROWTYPE; sub subscriptions%ROWTYPE; snapshot jsonb; version text;
BEGIN
  IF NOT mock_payments_enabled() THEN RAISE EXCEPTION 'Mock payments disabled' USING ERRCODE='42501'; END IF;
  tenant:=mock_payment_buyer_tenant(p_actor_id);
  PERFORM 1 FROM tenants WHERE id=tenant FOR UPDATE;
  PERFORM 1 FROM profiles WHERE user_id=p_actor_id FOR UPDATE;
  IF tenant IS DISTINCT FROM mock_payment_buyer_tenant(p_actor_id) THEN RAISE EXCEPTION 'Buyer context changed' USING ERRCODE='42501'; END IF;
  SELECT * INTO tx FROM mock_payment_transactions WHERE id=p_transaction_id AND tenant_id=tenant AND user_id=p_actor_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transaction not found' USING ERRCODE='42501'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('PENDING','PAID','FAILED','CANCELLED','EXPIRED') THEN RAISE EXCEPTION 'Invalid terminal status' USING ERRCODE='22023'; END IF;
  IF tx.status<>'PENDING' THEN
    IF tx.status=p_status THEN RETURN to_jsonb(tx); END IF;
    RAISE EXCEPTION 'Terminal transaction conflict' USING ERRCODE='23505';
  END IF;
  IF tx.expires_at<=now() THEN p_status:='EXPIRED'; END IF;
  IF p_status='PENDING' THEN RETURN to_jsonb(tx); END IF;
  IF p_status='PAID' THEN
    SELECT * INTO sub FROM subscriptions WHERE tenant_id=tenant FOR UPDATE;
    snapshot:=tx.initial_subscription_snapshot; version:=tx.initial_subscription_version;
    IF NOT FOUND AND tx.initial_subscription_snapshot IS NULL THEN
      INSERT INTO subscriptions(tenant_id,plan_key,status,payment_verified,payment_source,provider_reference)
        VALUES(tenant,tx.plan_key,'PENDING_ACTIVATION',false,'mock_payment','mock-pending:'||tx.id) RETURNING * INTO sub;
      SELECT to_jsonb(s),s.xmin::text INTO snapshot,version FROM subscriptions s WHERE id=sub.id;
    END IF;
  END IF;
  UPDATE mock_payment_transactions SET status=p_status,
    expires_at=CASE WHEN p_status='EXPIRED' THEN least(expires_at,now()) ELSE expires_at END,
    paid_at=CASE WHEN p_status='PAID' THEN now() END,
    subscription_id=CASE WHEN p_status='PAID' THEN sub.id END,
    activation_status=CASE WHEN p_status='PAID' THEN 'PENDING_ACTIVATION' ELSE 'NOT_PAID' END,
    activation_subscription_snapshot=snapshot,activation_subscription_version=version
    WHERE id=tx.id RETURNING * INTO tx;
  RETURN to_jsonb(tx);
END $$;

CREATE FUNCTION public.mock_payment_activate(p_actor_id uuid,p_transaction_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE tenant uuid; tx mock_payment_transactions%ROWTYPE; sub subscriptions%ROWTYPE; snapshot jsonb; version text;
BEGIN
  IF NOT mock_payments_enabled() THEN RAISE EXCEPTION 'Mock payments disabled' USING ERRCODE='42501'; END IF;
  tenant:=mock_payment_admin_tenant(p_actor_id);
  PERFORM 1 FROM tenants WHERE id=tenant FOR UPDATE;
  PERFORM 1 FROM profiles WHERE user_id=p_actor_id FOR UPDATE;
  IF tenant IS DISTINCT FROM mock_payment_admin_tenant(p_actor_id) THEN RAISE EXCEPTION 'Admin context changed' USING ERRCODE='42501'; END IF;
  SELECT * INTO tx FROM mock_payment_transactions WHERE id=p_transaction_id AND tenant_id=tenant FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transaction not found' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM profiles WHERE user_id=tx.user_id FOR UPDATE;
  IF tenant IS DISTINCT FROM mock_payment_buyer_tenant(tx.user_id) THEN RAISE EXCEPTION 'Buyer context changed' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM plan_catalog WHERE plan_key=tx.plan_key AND is_active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active plan required' USING ERRCODE='42501'; END IF;
  IF tx.status='PAID' AND tx.activation_status='ACTIVE' THEN RETURN to_jsonb(tx); END IF;
  IF tx.status<>'PAID' OR tx.activation_status<>'PENDING_ACTIVATION' THEN RAISE EXCEPTION 'Paid pending activation required' USING ERRCODE='23505'; END IF;
  SELECT to_jsonb(s),s.xmin::text INTO snapshot,version FROM subscriptions s WHERE tenant_id=tenant FOR UPDATE;
  IF snapshot IS DISTINCT FROM tx.activation_subscription_snapshot OR version IS DISTINCT FROM tx.activation_subscription_version THEN
    RAISE EXCEPTION 'Subscription changed since checkout or settlement' USING ERRCODE='23505';
  END IF;
  INSERT INTO subscriptions(tenant_id,plan_key,status,current_period_start,current_period_end,expires_at,payment_verified,payment_source,provider_reference)
    VALUES(tenant,tx.plan_key,'ACTIVE',now(),now()+make_interval(days=>tx.period_days),now()+make_interval(days=>tx.period_days),false,'mock_payment','mock:'||tx.id)
    ON CONFLICT(tenant_id) DO UPDATE SET plan_key=EXCLUDED.plan_key,status=EXCLUDED.status,
      current_period_start=EXCLUDED.current_period_start,current_period_end=EXCLUDED.current_period_end,expires_at=EXCLUDED.expires_at,
      payment_verified=false,payment_source=EXCLUDED.payment_source,provider_reference=EXCLUDED.provider_reference,
      trial_starts_at=NULL,trial_ends_at=NULL,canceled_at=NULL RETURNING * INTO sub;
  UPDATE mock_payment_transactions SET subscription_id=sub.id,activation_status='ACTIVE',activated_by=p_actor_id,activated_at=now()
    WHERE id=tx.id RETURNING * INTO tx;
  INSERT INTO audit_logs(tenant_id,actor_id,action,entity_type,entity_id,payload)
    VALUES(tenant,p_actor_id,'mock_payment.activation','subscriptions',sub.id::text,
      jsonb_build_object('before',snapshot,'after',to_jsonb(sub),'transaction_id',tx.id,'real_money',false));
  RETURN to_jsonb(tx);
END $$;

CREATE FUNCTION public.mock_payment_approval_queue(p_actor_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE tenant uuid;
BEGIN
  IF NOT mock_payments_enabled() THEN RAISE EXCEPTION 'Mock payments disabled' USING ERRCODE='42501'; END IF;
  tenant:=mock_payment_admin_tenant(p_actor_id);
  RETURN (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.created_at,t.id),'[]'::jsonb)
    FROM mock_payment_transactions t WHERE tenant_id=tenant AND status='PAID' AND activation_status IN ('PENDING_ACTIVATION','LEGACY_REVIEW'));
END $$;

CREATE OR REPLACE FUNCTION public.mock_payment_overview(p_actor_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE tenant uuid; can_activate boolean:=false;
BEGIN
  tenant:=mock_payment_buyer_tenant(p_actor_id);
  BEGIN can_activate:=mock_payment_admin_tenant(p_actor_id)=tenant;
  EXCEPTION WHEN insufficient_privilege THEN can_activate:=false; END;
  RETURN jsonb_build_object('config',coalesce((SELECT to_jsonb(c)||jsonb_build_object('checkout_enabled',mock_payments_enabled()) FROM mock_payment_settings c WHERE singleton),
    jsonb_build_object('singleton',true,'enabled',false,'environment','production','period_days',NULL,'checkout_ttl_minutes',NULL,'activation_mode',NULL,'business_amount_minor',NULL,'checkout_enabled',false)),
    'plans',(SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.plan_key),'[]'::jsonb) FROM (
      SELECT p.*,CASE WHEN p.plan_key='business' THEN c.business_amount_minor ELSE p.price_minor END AS quote_amount_minor,
        mock_payments_enabled() AND coalesce(CASE WHEN p.plan_key='business' THEN c.business_amount_minor ELSE p.price_minor END>0,false) AS checkout_eligible
      FROM plan_catalog p LEFT JOIN mock_payment_settings c ON c.singleton WHERE p.is_active) q),
    'subscription',(SELECT to_jsonb(s) FROM subscriptions s WHERE tenant_id=tenant),
    'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h.created_at DESC,h.id),'[]'::jsonb) FROM (
      SELECT * FROM mock_payment_transactions WHERE tenant_id=tenant AND user_id=p_actor_id ORDER BY created_at DESC,id LIMIT 50) h),
    'can_activate',can_activate);
END $$;

CREATE OR REPLACE FUNCTION public.mock_payment_subscription_valid(p_subscription_id uuid,p_tenant_id uuid,p_plan_key text,p_reference text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT mock_payments_enabled() AND EXISTS(SELECT 1 FROM mock_payment_transactions
    WHERE subscription_id=p_subscription_id AND tenant_id=p_tenant_id AND plan_key=p_plan_key
      AND status='PAID' AND activation_status='ACTIVE' AND activated_by IS NOT NULL AND activated_at IS NOT NULL AND p_reference='mock:'||id)
$$;
REVOKE ALL ON FUNCTION public.mock_payment_activate(uuid,uuid),public.mock_payment_approval_queue(uuid),
  public.mock_payment_checkout(uuid,text,uuid),public.mock_payment_settle(uuid,uuid,text),public.mock_payment_overview(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.mock_payment_activate(uuid,uuid),public.mock_payment_approval_queue(uuid),
  public.mock_payment_checkout(uuid,text,uuid),public.mock_payment_settle(uuid,uuid,text),public.mock_payment_overview(uuid) TO service_role;
