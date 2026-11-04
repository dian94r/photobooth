-- Mock SaaS payments only. No money moves. Global opt-in is for isolated test projects.
-- replace_from_payment replaces the period from DB now(); no proration/carry-forward.
DO $$
BEGIN
  IF to_regclass('public.subscriptions') IS NULL
     OR to_regprocedure('public.effective_entitlement_context(uuid)') IS NULL
     OR to_regprocedure('public.assert_active_entitlement_write()') IS NULL THEN
    RAISE EXCEPTION 'Migration 022 requires migrations 019, 020, 021 and their prerequisites'
      USING ERRCODE = '55000';
  END IF;
END $$;

CREATE TABLE public.mock_payment_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  enabled boolean NOT NULL DEFAULT false,
  environment text NOT NULL DEFAULT 'production',
  period_days integer CHECK (period_days > 0 AND period_days <= 366),
  checkout_ttl_minutes integer CHECK (checkout_ttl_minutes > 0 AND checkout_ttl_minutes <= 1440),
  activation_mode text CHECK (activation_mode = 'replace_from_payment'),
  business_amount_minor bigint CHECK (business_amount_minor > 0 AND business_amount_minor <= 9007199254740991)
);
INSERT INTO public.mock_payment_settings DEFAULT VALUES;
ALTER TABLE public.mock_payment_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mock_payment_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mock_payment_settings TO service_role;

CREATE FUNCTION public.mock_payments_enabled() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT enabled AND environment IN ('development','test','staging')
    AND period_days IS NOT NULL AND checkout_ttl_minutes IS NOT NULL
    AND activation_mode = 'replace_from_payment' FROM mock_payment_settings WHERE singleton), false)
$$;
REVOKE ALL ON FUNCTION public.mock_payments_enabled() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mock_payments_enabled() TO authenticated, service_role;

CREATE TABLE public.mock_payment_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  user_id uuid NOT NULL,
  plan_key text NOT NULL REFERENCES public.plan_catalog(plan_key),
  plan_name text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0 AND amount_minor <= 9007199254740991),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  period_days integer NOT NULL CHECK (period_days > 0),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID','FAILED','CANCELLED','EXPIRED')),
  expires_at timestamptz NOT NULL,
  paid_at timestamptz,
  subscription_id uuid REFERENCES public.subscriptions(id),
  idempotency_key uuid NOT NULL,
  initial_subscription_snapshot jsonb,
  initial_subscription_version text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, tenant_id, idempotency_key),
  CHECK ((status = 'PAID') = (paid_at IS NOT NULL)),
  CHECK (status <> 'PAID' OR subscription_id IS NOT NULL)
);
CREATE UNIQUE INDEX mock_payment_one_pending ON public.mock_payment_transactions(tenant_id) WHERE status = 'PENDING';
ALTER TABLE public.mock_payment_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mock_payment_transactions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.mock_payment_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mock_payment_transactions TO service_role;

-- This context deliberately does not require an existing or active subscription.
CREATE FUNCTION public.mock_payment_admin_tenant(p_actor_id uuid) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE result uuid; n integer;
BEGIN
  SELECT count(*), min(p.tenant_id::text)::uuid INTO n, result
  FROM profiles p JOIN tenants t ON t.id = p.tenant_id AND t.is_active
  WHERE p.user_id = p_actor_id AND p.account_status = 'ACTIVE'
    AND p.role IN ('PLATFORM_OWNER','TENANT_ADMIN');
  IF n <> 1 THEN RAISE EXCEPTION 'Exactly one active admin tenant required' USING ERRCODE = '42501'; END IF;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.mock_payment_admin_tenant(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mock_payment_admin_tenant(uuid) TO service_role;

CREATE FUNCTION public.mock_payment_read_tenant() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  RETURN mock_payment_admin_tenant(auth.uid());
EXCEPTION WHEN insufficient_privilege THEN RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.mock_payment_read_tenant() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mock_payment_read_tenant() TO authenticated;
CREATE POLICY mock_payment_owner_read ON public.mock_payment_transactions FOR SELECT TO authenticated
  USING (tenant_id = mock_payment_read_tenant() AND user_id = auth.uid());
DROP POLICY subscriptions_read ON public.subscriptions;
CREATE POLICY subscriptions_read ON public.subscriptions FOR SELECT TO authenticated
  USING (tenant_id = auth_tenant_id() OR tenant_id = mock_payment_read_tenant());

CREATE FUNCTION public.mock_payment_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE tx mock_payment_transactions%ROWTYPE;
BEGIN
  IF TG_TABLE_NAME = 'mock_payment_settings' THEN
    INSERT INTO audit_logs(tenant_id,action,entity_type,entity_id,payload)
      SELECT id, 'mock_payment.config', TG_TABLE_NAME, 'singleton',
        jsonb_build_object('before',to_jsonb(OLD),'after',to_jsonb(NEW)) FROM tenants;
  ELSE
    tx := COALESCE(NEW,OLD);
    INSERT INTO audit_logs(tenant_id,actor_id,action,entity_type,entity_id,payload)
      VALUES(tx.tenant_id,tx.user_id,'mock_payment.' || CASE WHEN TG_OP='DELETE' THEN 'deleted' ELSE lower(tx.status) END,TG_TABLE_NAME,tx.id::text,
        jsonb_build_object('before',to_jsonb(OLD),'after',to_jsonb(NEW)));
  END IF;
  RETURN COALESCE(NEW,OLD);
END $$;
REVOKE ALL ON FUNCTION public.mock_payment_audit() FROM PUBLIC;
CREATE TRIGGER mock_payment_config_audit AFTER INSERT OR UPDATE OR DELETE ON public.mock_payment_settings
  FOR EACH ROW EXECUTE FUNCTION public.mock_payment_audit();
CREATE TRIGGER mock_payment_transaction_audit AFTER INSERT OR UPDATE OR DELETE ON public.mock_payment_transactions
  FOR EACH ROW EXECUTE FUNCTION public.mock_payment_audit();

CREATE FUNCTION public.mock_payment_checkout(p_actor_id uuid,p_plan_key text,p_idempotency_key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE tenant uuid; tx mock_payment_transactions%ROWTYPE; plan plan_catalog%ROWTYPE;
  cfg mock_payment_settings%ROWTYPE; snapshot jsonb; version text; amount bigint;
BEGIN
  IF NOT mock_payments_enabled() THEN RAISE EXCEPTION 'Mock payments disabled' USING ERRCODE = '42501'; END IF;
  IF p_idempotency_key IS NULL THEN RAISE EXCEPTION 'Idempotency key required' USING ERRCODE = '22023'; END IF;
  tenant := mock_payment_admin_tenant(p_actor_id);
  PERFORM 1 FROM tenants WHERE id = tenant FOR UPDATE;
  SELECT * INTO tx FROM mock_payment_transactions WHERE tenant_id = tenant AND user_id = p_actor_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF tx.plan_key <> p_plan_key THEN RAISE EXCEPTION 'Idempotency plan conflict' USING ERRCODE = '23505'; END IF;
    IF tx.status = 'PENDING' AND tx.expires_at <= now() THEN
      UPDATE mock_payment_transactions SET status = 'EXPIRED' WHERE id = tx.id RETURNING * INTO tx;
    END IF;
    RETURN to_jsonb(tx);
  END IF;
  UPDATE mock_payment_transactions SET status = 'EXPIRED' WHERE tenant_id = tenant AND status = 'PENDING' AND expires_at <= now();
  SELECT * INTO tx FROM mock_payment_transactions WHERE tenant_id = tenant AND status = 'PENDING';
  IF FOUND THEN
    IF tx.user_id = p_actor_id AND tx.plan_key = p_plan_key THEN RETURN to_jsonb(tx); END IF;
    RAISE EXCEPTION 'Pending checkout conflict' USING ERRCODE = '23505';
  END IF;
  SELECT * INTO plan FROM plan_catalog WHERE plan_key = p_plan_key AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active plan required' USING ERRCODE = '22023'; END IF;
  SELECT * INTO cfg FROM mock_payment_settings WHERE singleton;
  amount := CASE WHEN plan.plan_key = 'business' THEN cfg.business_amount_minor ELSE plan.price_minor END;
  IF amount IS NULL OR amount <= 0 OR amount > 9007199254740991 THEN RAISE EXCEPTION 'Explicit positive quote required within safe-integer limit' USING ERRCODE = '22023'; END IF;
  SELECT to_jsonb(s), s.xmin::text INTO snapshot, version FROM subscriptions s WHERE tenant_id = tenant FOR UPDATE;
  INSERT INTO mock_payment_transactions(tenant_id,user_id,plan_key,plan_name,amount_minor,currency,period_days,expires_at,idempotency_key,initial_subscription_snapshot,initial_subscription_version)
    VALUES(tenant,p_actor_id,plan.plan_key,plan.display_name,amount,plan.currency,cfg.period_days,
      now()+make_interval(mins => cfg.checkout_ttl_minutes),p_idempotency_key,snapshot,version) RETURNING * INTO tx;
  RETURN to_jsonb(tx);
END $$;

CREATE FUNCTION public.mock_payment_settle(p_actor_id uuid,p_transaction_id uuid,p_status text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE tenant uuid; tx mock_payment_transactions%ROWTYPE; snapshot jsonb; version text; sub subscriptions%ROWTYPE;
BEGIN
  IF NOT mock_payments_enabled() THEN RAISE EXCEPTION 'Mock payments disabled' USING ERRCODE = '42501'; END IF;
  tenant := mock_payment_admin_tenant(p_actor_id);
  PERFORM 1 FROM tenants WHERE id = tenant FOR UPDATE;
  SELECT * INTO tx FROM mock_payment_transactions WHERE id = p_transaction_id AND tenant_id = tenant AND user_id = p_actor_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transaction not found' USING ERRCODE = '42501'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('PAID','FAILED','PENDING','CANCELLED','EXPIRED') THEN
    RAISE EXCEPTION 'Invalid terminal status' USING ERRCODE = '22023';
  END IF;
  IF tx.status <> 'PENDING' THEN
    IF tx.status = p_status THEN RETURN to_jsonb(tx); END IF;
    RAISE EXCEPTION 'Terminal transaction conflict' USING ERRCODE = '23505';
  END IF;
  IF tx.expires_at <= now() THEN p_status := 'EXPIRED'; END IF;
  IF p_status = 'PENDING' THEN RETURN to_jsonb(tx); END IF;
  IF p_status = 'PAID' THEN
    SELECT to_jsonb(s),s.xmin::text INTO snapshot, version FROM subscriptions s WHERE tenant_id = tenant FOR UPDATE;
    IF snapshot IS DISTINCT FROM tx.initial_subscription_snapshot OR version IS DISTINCT FROM tx.initial_subscription_version THEN
      RAISE EXCEPTION 'Subscription changed since checkout' USING ERRCODE = '23505';
    END IF;
    INSERT INTO subscriptions(tenant_id,plan_key,status,current_period_start,current_period_end,expires_at,payment_verified,payment_source,provider_reference)
      VALUES(tenant,tx.plan_key,'ACTIVE',now(),now()+make_interval(days => tx.period_days),now()+make_interval(days => tx.period_days),false,'mock_payment','mock:'||tx.id)
      ON CONFLICT (tenant_id) DO UPDATE SET plan_key=EXCLUDED.plan_key,status=EXCLUDED.status,
        current_period_start=EXCLUDED.current_period_start,current_period_end=EXCLUDED.current_period_end,
        expires_at=EXCLUDED.expires_at,payment_verified=false,payment_source=EXCLUDED.payment_source,
        provider_reference=EXCLUDED.provider_reference,trial_starts_at=NULL,trial_ends_at=NULL,canceled_at=NULL
      RETURNING * INTO sub;
    INSERT INTO audit_logs(tenant_id,actor_id,action,entity_type,entity_id,payload)
      VALUES(tenant,p_actor_id,'mock_payment.activation','subscriptions',sub.id::text,
        jsonb_build_object('before',snapshot,'after',to_jsonb(sub),'transaction_id',tx.id,'real_money',false));
  END IF;
  UPDATE mock_payment_transactions SET status=p_status,
    expires_at=CASE WHEN p_status='EXPIRED' THEN least(expires_at,now()) ELSE expires_at END,
    paid_at=CASE WHEN p_status='PAID' THEN now() END,
    subscription_id=CASE WHEN p_status='PAID' THEN sub.id END WHERE id=tx.id RETURNING * INTO tx;
  RETURN to_jsonb(tx);
END $$;

CREATE FUNCTION public.mock_payment_overview(p_actor_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE tenant uuid; result jsonb;
BEGIN
  tenant := mock_payment_admin_tenant(p_actor_id);
  SELECT jsonb_build_object('config', coalesce((SELECT to_jsonb(c) || jsonb_build_object('checkout_enabled',mock_payments_enabled()) FROM mock_payment_settings c WHERE singleton),
    jsonb_build_object('singleton',true,'enabled',false,'environment','production','period_days',NULL,
      'checkout_ttl_minutes',NULL,'activation_mode',NULL,'business_amount_minor',NULL,'checkout_enabled',false)),
    'plans', (SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.plan_key),'[]'::jsonb) FROM (
      SELECT p.*, CASE WHEN p.plan_key='business' THEN c.business_amount_minor ELSE p.price_minor END AS quote_amount_minor,
        mock_payments_enabled() AND coalesce(CASE WHEN p.plan_key='business' THEN c.business_amount_minor ELSE p.price_minor END > 0,false) AS checkout_eligible
      FROM plan_catalog p LEFT JOIN mock_payment_settings c ON c.singleton WHERE p.is_active) q),
    'subscription',(SELECT to_jsonb(s) FROM subscriptions s WHERE s.tenant_id=tenant),
    'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h.created_at DESC,h.id),'[]'::jsonb) FROM (
      SELECT * FROM mock_payment_transactions WHERE tenant_id=tenant AND user_id=p_actor_id ORDER BY created_at DESC,id LIMIT 50) h)) INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.mock_payment_checkout(uuid,text,uuid), public.mock_payment_settle(uuid,uuid,text), public.mock_payment_overview(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.mock_payment_checkout(uuid,text,uuid), public.mock_payment_settle(uuid,uuid,text), public.mock_payment_overview(uuid) TO service_role;

-- Even a copied payment_verified=true mock row cannot grant production benefits.
CREATE FUNCTION public.mock_payment_subscription_valid(p_subscription_id uuid,p_tenant_id uuid,p_plan_key text,p_reference text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT mock_payments_enabled() AND EXISTS(SELECT 1 FROM mock_payment_transactions
    WHERE subscription_id=p_subscription_id AND tenant_id=p_tenant_id AND plan_key=p_plan_key
      AND status='PAID' AND p_reference='mock:'||id)
$$;
REVOKE ALL ON FUNCTION public.mock_payment_subscription_valid(uuid,uuid,text,text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.auth_tenant_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT p.tenant_id FROM profiles p JOIN tenants t ON t.id=p.tenant_id AND t.is_active
  JOIN subscriptions s ON s.tenant_id=p.tenant_id JOIN plan_catalog pc ON pc.plan_key=s.plan_key AND pc.is_active
  WHERE p.user_id=auth.uid() AND p.account_status='ACTIVE' AND p.role IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR')
    AND s.status IN ('TRIALING','ACTIVE')
    AND CASE WHEN s.payment_source='mock_payment' THEN mock_payment_subscription_valid(s.id,s.tenant_id,s.plan_key,s.provider_reference)
      ELSE s.status='TRIALING' OR s.payment_verified END
    AND (s.expires_at IS NULL OR s.expires_at>now()) AND (s.current_period_end IS NULL OR s.current_period_end>now())
  ORDER BY p.created_at,p.id LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.effective_entitlement_context(p_tenant_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH target AS (
    SELECT CASE WHEN p_tenant_id IS NULL OR session_user='service_role' OR current_setting('role',true)='service_role' OR p_tenant_id=auth_tenant_id()
      THEN coalesce(p_tenant_id,auth_tenant_id()) ELSE NULL::uuid END AS tenant_id
  ), current_subscription AS (
    SELECT s.id,s.status,p.* FROM subscriptions s JOIN plan_catalog p USING(plan_key)
    JOIN target t ON t.tenant_id=s.tenant_id
    WHERE s.status IN ('TRIALING','ACTIVE') AND p.is_active
      AND CASE WHEN s.payment_source='mock_payment' THEN mock_payment_subscription_valid(s.id,s.tenant_id,s.plan_key,s.provider_reference)
        ELSE s.status='TRIALING' OR s.payment_verified END
      AND (s.expires_at IS NULL OR s.expires_at>now()) AND (s.current_period_end IS NULL OR s.current_period_end>now())
  ) SELECT jsonb_build_object('tenant_id',(SELECT tenant_id FROM target),'active',cs.id IS NOT NULL,
    'subscription_id',cs.id,'plan_key',cs.plan_key,'status',cs.status,'max_stations',cs.max_stations,'max_events',cs.max_events,
    'features',jsonb_build_object('printer',coalesce(cs.feature_printer,false),'advanced_analytics',coalesce(cs.feature_advanced_analytics,false),
      'team',coalesce(cs.feature_team,false),'custom_domain',coalesce(cs.feature_custom_domain,false),
      'custom_integrations',coalesce(cs.feature_custom_integrations,false),'custom_branding',coalesce(cs.feature_custom_branding,false),
      'configurable_gallery_expiry',coalesce(cs.feature_configurable_gallery_expiry,false)))
  FROM current_subscription cs RIGHT JOIN (SELECT 1) fallback ON true
$$;
