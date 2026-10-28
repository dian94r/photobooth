-- Business writes are exclusively audited RPCs on the authenticated connection.
ALTER FUNCTION public.auth_tenant_id() SET search_path=public,pg_temp;
ALTER TABLE tenants ADD COLUMN business_reporting_started_at timestamptz NOT NULL DEFAULT now();
CREATE FUNCTION public.business_role() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT role FROM profiles WHERE user_id=auth.uid() AND tenant_id=auth_tenant_id() LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.business_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.business_role() TO authenticated;

REVOKE INSERT,DELETE,UPDATE ON profiles FROM authenticated;
GRANT UPDATE(full_name,avatar_url) ON profiles TO authenticated;
DROP POLICY tenant_isolation_profiles ON profiles;
CREATE POLICY business_profile_read ON profiles FOR SELECT TO authenticated USING(user_id=auth.uid() OR (tenant_id=auth_tenant_id() AND business_role() IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR')));
CREATE POLICY business_profile_update ON profiles FOR UPDATE TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());

CREATE TABLE public.packages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES tenants(id),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 150),description text CHECK(length(description)<=2000),
 price_minor bigint NOT NULL CHECK(price_minor BETWEEN 0 AND 9007199254740991),currency text NOT NULL DEFAULT 'IDR' CHECK(currency ~ '^[A-Z]{3}$'),
 session_limit int NOT NULL DEFAULT 1 CHECK(session_limit BETWEEN 1 AND 10000),photos_per_session int NOT NULL DEFAULT 3 CHECK(photos_per_session BETWEEN 1 AND 10),
 print_copies int NOT NULL DEFAULT 1 CHECK(print_copies BETWEEN 0 AND 10),retention_days int NOT NULL DEFAULT 7 CHECK(retention_days BETWEEN 1 AND 365),is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(tenant_id,id)
);
CREATE TABLE public.customers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES tenants(id),name text NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 150),
 email text CHECK(email IS NULL OR (length(email)<=255 AND email ~ '^[^ @]+@[^ @]+\.[^ @]+$')),phone text CHECK(length(phone)<=50),notes text CHECK(length(notes)<=2000),is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(tenant_id,id)
);
CREATE TABLE public.orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES tenants(id),customer_id uuid NOT NULL,package_id uuid NOT NULL,event_id uuid REFERENCES events(id),
 quantity int NOT NULL CHECK(quantity BETWEEN 1 AND 10000),status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','CONFIRMED','COMPLETED','CANCELLED')),
 payment_status text NOT NULL DEFAULT 'UNPAID' CHECK(payment_status IN ('UNPAID','PAID','REFUNDED')),
 package_snapshot jsonb NOT NULL,unit_price_minor bigint NOT NULL CHECK(unit_price_minor BETWEEN 0 AND 9007199254740991),
 total_minor bigint GENERATED ALWAYS AS (unit_price_minor * quantity) STORED CHECK(total_minor BETWEEN 0 AND 9007199254740991),currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),paid_at timestamptz,
 notes text CHECK(length(notes)<=2000),idempotency_key text NOT NULL CHECK(length(idempotency_key) BETWEEN 10 AND 128),revision int NOT NULL DEFAULT 1,
 request_payload jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id),UNIQUE(tenant_id,idempotency_key),FOREIGN KEY(tenant_id,customer_id) REFERENCES customers(tenant_id,id),FOREIGN KEY(tenant_id,package_id) REFERENCES packages(tenant_id,id)
);
ALTER TABLE sessions ADD COLUMN customer_id uuid,ADD COLUMN order_id uuid;
ALTER TABLE sessions ADD CONSTRAINT session_customer_tenant FOREIGN KEY(tenant_id,customer_id) REFERENCES customers(tenant_id,id),ADD CONSTRAINT session_order_tenant FOREIGN KEY(tenant_id,order_id) REFERENCES orders(tenant_id,id);
CREATE TABLE public.notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES tenants(id),recipient_user_id uuid NOT NULL,
 title text NOT NULL,body text NOT NULL,entity_type text NOT NULL,entity_id uuid,read_at timestamptz,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_recipient ON notifications(tenant_id,recipient_user_id,created_at DESC);
CREATE INDEX orders_tenant_date ON orders(tenant_id,created_at DESC);
CREATE INDEX customers_tenant_name ON customers(tenant_id,name);
CREATE INDEX packages_tenant_name ON packages(tenant_id,name);
ALTER TABLE packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY packages_read ON packages FOR SELECT TO authenticated USING(tenant_id=auth_tenant_id() AND business_role() IN ('PLATFORM_OWNER','TENANT_ADMIN'));
CREATE POLICY customers_read ON customers FOR SELECT TO authenticated USING(tenant_id=auth_tenant_id() AND business_role() IN ('PLATFORM_OWNER','TENANT_ADMIN'));
CREATE POLICY orders_read ON orders FOR SELECT TO authenticated USING(tenant_id=auth_tenant_id() AND business_role() IN ('PLATFORM_OWNER','TENANT_ADMIN'));
CREATE POLICY notifications_read ON notifications FOR SELECT TO authenticated USING(tenant_id=auth_tenant_id() AND recipient_user_id=auth.uid() AND business_role() IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR'));
REVOKE ALL ON packages,customers,orders,notifications FROM PUBLIC,authenticated,anon;
GRANT SELECT ON packages,customers,orders,notifications TO authenticated;
DROP POLICY tenant_isolation_public_tokens ON public_tokens;
CREATE POLICY managed_tokens_read ON public_tokens FOR SELECT TO authenticated USING(tenant_id=auth_tenant_id() AND business_role() IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR'));
REVOKE INSERT,UPDATE,DELETE ON public_tokens FROM authenticated;
DROP POLICY tenant_isolation_audit_logs ON audit_logs;
CREATE POLICY business_audit_read ON audit_logs FOR SELECT TO authenticated USING(tenant_id=auth_tenant_id() AND business_role() IN ('PLATFORM_OWNER','TENANT_ADMIN'));
-- Invoker operational RPC idempotency verifies only its own print-job evidence.
CREATE POLICY operational_audit_evidence ON audit_logs FOR SELECT TO authenticated USING(tenant_id=auth_tenant_id() AND business_role()='OPERATOR' AND entity_type='PRINT_JOB' AND action IN ('REPRINT','PRINT_JOB_CREATE'));
CREATE POLICY operational_audit_insert ON audit_logs FOR INSERT TO authenticated WITH CHECK(tenant_id=auth_tenant_id() AND actor_id=auth.uid() AND business_role() IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR'));
REVOKE UPDATE,DELETE ON audit_logs FROM authenticated;

CREATE FUNCTION public.business_mutation(p_entity text,p_operation text,p_id uuid DEFAULT NULL,p_payload jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE actor profiles%ROWTYPE; pkg packages%ROWTYPE; cust customers%ROWTYPE; ord orders%ROWTYPE; sess sessions%ROWTYPE; link public_tokens%ROWTYPE; result jsonb; allowed text[]; days int; target uuid:=p_id; action text:=upper(p_entity||'_'||p_operation);
BEGIN
  PERFORM set_config('app.guarded_mutation', '1', true);
  SELECT * INTO actor FROM profiles WHERE user_id=auth.uid() AND tenant_id=auth_tenant_id();
 IF actor.id IS NULL OR actor.role NOT IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR') THEN RAISE EXCEPTION 'Staff access required' USING ERRCODE='42501'; END IF;
 IF p_entity IN ('packages','customers','orders','sessions') AND actor.role NOT IN ('PLATFORM_OWNER','TENANT_ADMIN') THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid payload'; END IF;
 allowed:=CASE p_entity WHEN 'packages' THEN ARRAY['name','description','price_minor','currency','session_limit','photos_per_session','print_copies','retention_days','is_active'] WHEN 'customers' THEN ARRAY['name','email','phone','notes','is_active'] WHEN 'orders' THEN CASE WHEN p_operation='create' THEN ARRAY['customer_id','package_id','event_id','quantity','notes','idempotency_key'] ELSE ARRAY['status','payment_status','notes','expected_revision','reason'] END WHEN 'sessions' THEN ARRAY['customer_id','order_id'] WHEN 'galleries' THEN ARRAY['session_id','retention_days','expires_at'] WHEN 'notifications' THEN ARRAY[]::text[] END;
 IF allowed IS NULL OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_payload) k WHERE NOT k=ANY(allowed)) THEN RAISE EXCEPTION 'Unsupported fields'; END IF;
 IF p_entity='packages' THEN
  IF p_operation='create' THEN pkg:=jsonb_populate_record(NULL::packages,p_payload); INSERT INTO packages(tenant_id,name,description,price_minor,currency,session_limit,photos_per_session,print_copies,retention_days,is_active) VALUES(actor.tenant_id,pkg.name,pkg.description,pkg.price_minor,coalesce(pkg.currency,'IDR'),coalesce(pkg.session_limit,1),coalesce(pkg.photos_per_session,3),coalesce(pkg.print_copies,1),coalesce(pkg.retention_days,7),coalesce(pkg.is_active,true)) RETURNING * INTO pkg;
  ELSIF p_operation='update' THEN SELECT * INTO pkg FROM packages WHERE id=p_id AND tenant_id=actor.tenant_id FOR UPDATE; IF pkg.id IS NULL THEN RAISE EXCEPTION 'Package not found' USING ERRCODE='P0002'; END IF; pkg:=jsonb_populate_record(pkg,p_payload); UPDATE packages SET name=pkg.name,description=pkg.description,price_minor=pkg.price_minor,currency=pkg.currency,session_limit=pkg.session_limit,photos_per_session=pkg.photos_per_session,print_copies=pkg.print_copies,retention_days=pkg.retention_days,is_active=pkg.is_active,updated_at=now() WHERE id=p_id RETURNING * INTO pkg;
  ELSE RAISE EXCEPTION 'Unsupported operation'; END IF; result:=to_jsonb(pkg); target:=pkg.id;
 ELSIF p_entity='customers' THEN
  IF p_operation='create' THEN cust:=jsonb_populate_record(NULL::customers,p_payload); INSERT INTO customers(tenant_id,name,email,phone,notes,is_active) VALUES(actor.tenant_id,cust.name,cust.email,cust.phone,cust.notes,coalesce(cust.is_active,true)) RETURNING * INTO cust;
  ELSIF p_operation='update' THEN SELECT * INTO cust FROM customers WHERE id=p_id AND tenant_id=actor.tenant_id FOR UPDATE; IF cust.id IS NULL THEN RAISE EXCEPTION 'Customer not found' USING ERRCODE='P0002'; END IF; cust:=jsonb_populate_record(cust,p_payload); UPDATE customers SET name=cust.name,email=cust.email,phone=cust.phone,notes=cust.notes,is_active=cust.is_active,updated_at=now() WHERE id=p_id RETURNING * INTO cust;
  ELSE RAISE EXCEPTION 'Unsupported operation'; END IF; result:=to_jsonb(cust); target:=cust.id;
 ELSIF p_entity='orders' THEN
  IF p_operation='create' THEN
   IF length(coalesce(p_payload->>'idempotency_key','')) NOT BETWEEN 10 AND 128 THEN RAISE EXCEPTION 'Idempotency key required'; END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended(actor.tenant_id::text||(p_payload->>'idempotency_key'),0));
   SELECT * INTO ord FROM orders WHERE tenant_id=actor.tenant_id AND idempotency_key=p_payload->>'idempotency_key';
   IF ord.id IS NOT NULL THEN IF ord.request_payload<>p_payload THEN RAISE EXCEPTION 'Idempotency key used for different request'; END IF; RETURN to_jsonb(ord)-'request_payload'; END IF;
   SELECT * INTO pkg FROM packages WHERE id=(p_payload->>'package_id')::uuid AND tenant_id=actor.tenant_id AND is_active FOR SHARE;
   PERFORM 1 FROM customers WHERE id=(p_payload->>'customer_id')::uuid AND tenant_id=actor.tenant_id AND is_active FOR SHARE;
   IF pkg.id IS NULL OR NOT FOUND THEN RAISE EXCEPTION 'Active package or customer not found' USING ERRCODE='P0002'; END IF;
   IF p_payload->>'event_id' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM events WHERE id=(p_payload->>'event_id')::uuid AND tenant_id=actor.tenant_id) THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
   INSERT INTO orders(tenant_id,customer_id,package_id,event_id,quantity,package_snapshot,unit_price_minor,currency,notes,idempotency_key,request_payload) VALUES(actor.tenant_id,(p_payload->>'customer_id')::uuid,pkg.id,(p_payload->>'event_id')::uuid,coalesce((p_payload->>'quantity')::int,1),to_jsonb(pkg),pkg.price_minor,pkg.currency,p_payload->>'notes',p_payload->>'idempotency_key',p_payload) RETURNING * INTO ord;
  ELSIF p_operation='update' THEN
   SELECT * INTO ord FROM orders WHERE id=p_id AND tenant_id=actor.tenant_id FOR UPDATE; IF ord.id IS NULL THEN RAISE EXCEPTION 'Order not found' USING ERRCODE='P0002'; END IF;
   IF (p_payload->>'expected_revision')::int IS DISTINCT FROM ord.revision THEN RAISE EXCEPTION 'Order changed; reload before updating'; END IF;
   IF (p_payload ? 'status' OR p_payload ? 'payment_status') AND length(trim(coalesce(p_payload->>'reason',''))) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Reason required for status or manual payment changes'; END IF;
   IF p_payload ? 'status' AND p_payload->>'status'<>ord.status AND NOT ((ord.status='PENDING' AND p_payload->>'status' IN ('CONFIRMED','CANCELLED')) OR (ord.status='CONFIRMED' AND p_payload->>'status' IN ('COMPLETED','CANCELLED'))) THEN RAISE EXCEPTION 'Invalid order transition'; END IF;
   IF p_payload ? 'payment_status' AND p_payload->>'payment_status'<>ord.payment_status AND NOT ((ord.payment_status='UNPAID' AND p_payload->>'payment_status'='PAID') OR (ord.payment_status='PAID' AND p_payload->>'payment_status'='REFUNDED')) THEN RAISE EXCEPTION 'Invalid payment transition'; END IF;
   IF p_payload->>'payment_status'='PAID' AND ord.status='CANCELLED' THEN RAISE EXCEPTION 'Cannot pay cancelled order'; END IF;
   UPDATE orders SET status=coalesce(p_payload->>'status',status),payment_status=coalesce(p_payload->>'payment_status',payment_status),notes=CASE WHEN p_payload ? 'notes' THEN p_payload->>'notes' ELSE notes END,paid_at=CASE WHEN p_payload->>'payment_status'='PAID' THEN now() ELSE paid_at END,revision=revision+1,updated_at=now() WHERE id=p_id RETURNING * INTO ord;
  ELSE RAISE EXCEPTION 'Unsupported operation'; END IF; result:=to_jsonb(ord)-'request_payload'; target:=ord.id;
 ELSIF p_entity='sessions' THEN
  IF p_operation<>'link' THEN RAISE EXCEPTION 'Unsupported operation'; END IF;
  SELECT * INTO sess FROM sessions WHERE id=p_id AND tenant_id=actor.tenant_id FOR UPDATE; IF sess.id IS NULL THEN RAISE EXCEPTION 'Session not found' USING ERRCODE='P0002'; END IF;
  IF p_payload->>'order_id' IS NOT NULL THEN SELECT * INTO ord FROM orders WHERE id=(p_payload->>'order_id')::uuid AND tenant_id=actor.tenant_id FOR UPDATE; IF ord.id IS NULL OR ord.status NOT IN ('CONFIRMED','COMPLETED') OR (ord.event_id IS NOT NULL AND ord.event_id<>sess.event_id) THEN RAISE EXCEPTION 'Order unavailable for session'; END IF;
   IF p_payload->>'customer_id' IS NOT NULL AND (p_payload->>'customer_id')::uuid<>ord.customer_id THEN RAISE EXCEPTION 'Order customer mismatch'; END IF;
   IF (SELECT count(*) FROM sessions WHERE order_id=ord.id AND id<>p_id)>=(ord.package_snapshot->>'session_limit')::int*ord.quantity THEN RAISE EXCEPTION 'Order session limit reached'; END IF;
   p_payload:=p_payload||jsonb_build_object('customer_id',ord.customer_id);
  END IF;
  IF sess.order_id IS NOT NULL AND NOT p_payload ? 'order_id' AND p_payload ? 'customer_id' AND
    (p_payload->>'customer_id')::uuid IS DISTINCT FROM sess.customer_id THEN RAISE EXCEPTION 'Unlink the order before changing its customer'; END IF;
  IF p_payload->>'customer_id' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM customers WHERE id=(p_payload->>'customer_id')::uuid AND tenant_id=actor.tenant_id) THEN RAISE EXCEPTION 'Customer not found' USING ERRCODE='P0002'; END IF;
  UPDATE sessions SET customer_id=CASE WHEN p_payload ? 'customer_id' THEN (p_payload->>'customer_id')::uuid ELSE customer_id END,order_id=CASE WHEN p_payload ? 'order_id' THEN (p_payload->>'order_id')::uuid ELSE order_id END WHERE id=p_id RETURNING * INTO sess; result:=to_jsonb(sess);
 ELSIF p_entity='galleries' THEN
  target:=coalesce(p_id,(p_payload->>'session_id')::uuid);
  SELECT * INTO sess FROM sessions WHERE id=target AND tenant_id=actor.tenant_id FOR UPDATE; IF sess.id IS NULL THEN RAISE EXCEPTION 'Session not found' USING ERRCODE='P0002'; END IF;
  SELECT least(365,greatest(1,least(e.retention_days,t.retention_days,coalesce((o.package_snapshot->>'retention_days')::int,365)))) INTO days FROM events e JOIN tenants t ON t.id=e.tenant_id LEFT JOIN orders o ON o.id=sess.order_id WHERE e.id=sess.event_id;
  IF p_payload ? 'retention_days' THEN IF (p_payload->>'retention_days')::int NOT BETWEEN 1 AND days THEN RAISE EXCEPTION 'TTL exceeds configured retention'; END IF; days:=(p_payload->>'retention_days')::int; END IF;
  IF p_operation IN ('issue','regenerate') THEN
   IF NOT EXISTS(SELECT 1 FROM photos WHERE session_id=target AND tenant_id=actor.tenant_id AND asset_type='FINAL' AND is_confirmed) THEN RAISE EXCEPTION 'Confirmed FINAL photo required'; END IF;
   IF p_operation='issue' THEN SELECT * INTO link FROM public_tokens WHERE session_id=target AND tenant_id=actor.tenant_id AND NOT is_revoked AND expires_at>now() ORDER BY created_at DESC LIMIT 1; IF link.id IS NOT NULL THEN RETURN to_jsonb(link)||jsonb_build_object('url','/gallery/'||link.token); END IF; END IF;
   UPDATE public_tokens SET is_revoked=true WHERE session_id=target AND tenant_id=actor.tenant_id AND NOT is_revoked;
   INSERT INTO public_tokens(tenant_id,session_id,token,expires_at) VALUES(actor.tenant_id,target,replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''),now()+make_interval(days=>days)) RETURNING * INTO link;
  ELSIF p_operation='revoke' THEN UPDATE public_tokens SET is_revoked=true WHERE session_id=target AND tenant_id=actor.tenant_id; result:=jsonb_build_object('success',true);
  ELSIF p_operation='update' THEN
   IF (p_payload->>'expires_at')::timestamptz IS NULL OR (p_payload->>'expires_at')::timestamptz<=now() OR (p_payload->>'expires_at')::timestamptz>now()+make_interval(days=>days) THEN RAISE EXCEPTION 'Expiry outside configured retention'; END IF;
   SELECT * INTO link FROM public_tokens WHERE session_id=target AND tenant_id=actor.tenant_id AND NOT is_revoked AND expires_at>now() ORDER BY created_at DESC LIMIT 1 FOR UPDATE; IF link.id IS NULL THEN RAISE EXCEPTION 'Active gallery not found' USING ERRCODE='P0002'; END IF;
   UPDATE public_tokens SET expires_at=(p_payload->>'expires_at')::timestamptz WHERE id=link.id RETURNING * INTO link;
  ELSE RAISE EXCEPTION 'Unsupported operation'; END IF;
  IF result IS NULL THEN result:=to_jsonb(link)||jsonb_build_object('url','/gallery/'||link.token); END IF;
 ELSIF p_entity='notifications' THEN
  IF p_operation='read' THEN UPDATE notifications SET read_at=coalesce(read_at,now()) WHERE id=p_id AND tenant_id=actor.tenant_id AND recipient_user_id=auth.uid() RETURNING to_jsonb(notifications.*) INTO result; IF result IS NULL THEN RAISE EXCEPTION 'Notification not found' USING ERRCODE='P0002'; END IF;
  ELSIF p_operation='read-all' THEN UPDATE notifications SET read_at=now() WHERE tenant_id=actor.tenant_id AND recipient_user_id=auth.uid() AND read_at IS NULL; result:=jsonb_build_object('success',true);
  ELSE RAISE EXCEPTION 'Unsupported operation'; END IF;
 END IF;
 INSERT INTO audit_logs(tenant_id,actor_id,actor_email,action,entity_type,entity_id,payload) VALUES(actor.tenant_id,auth.uid(),actor.email,action,upper(p_entity),coalesce(target::text,'all'),CASE WHEN p_entity='galleries' THEN jsonb_build_object('operation',p_operation) ELSE jsonb_build_object('after',result,'reason',p_payload->>'reason') END);
 IF p_entity<>'notifications' THEN INSERT INTO notifications(tenant_id,recipient_user_id,title,body,entity_type,entity_id) SELECT actor.tenant_id,user_id,replace(action,'_',' '),'A business record was updated.',p_entity,target FROM profiles WHERE tenant_id=actor.tenant_id AND (role IN ('PLATFORM_OWNER','TENANT_ADMIN') OR (p_entity='galleries' AND role='OPERATOR')); END IF;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.business_mutation(text,text,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.business_mutation(text,text,uuid,jsonb) TO authenticated;

CREATE FUNCTION public.guard_session_business_links() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 IF current_user IN ('authenticated','anon') AND
  ((TG_OP='INSERT' AND (NEW.customer_id IS NOT NULL OR NEW.order_id IS NOT NULL)) OR
   (TG_OP='UPDATE' AND (NEW.customer_id IS DISTINCT FROM OLD.customer_id OR NEW.order_id IS DISTINCT FROM OLD.order_id))) THEN
  RAISE EXCEPTION 'Use the audited business session action' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_session_business_links() FROM PUBLIC;
CREATE TRIGGER guard_session_business_links BEFORE INSERT OR UPDATE ON sessions FOR EACH ROW EXECUTE FUNCTION public.guard_session_business_links();

CREATE VIEW public.business_galleries WITH (security_invoker=true) AS
 SELECT s.id,s.tenant_id,s.event_id,s.station_id,s.session_code,s.status AS session_status,s.created_at,
 (SELECT count(*)::int FROM photos p WHERE p.session_id=s.id AND p.tenant_id=s.tenant_id AND p.asset_type='FINAL' AND p.is_confirmed) AS photo_count,
 to_jsonb(t) AS token,
 CASE WHEN t.id IS NULL THEN 'UNISSUED' WHEN t.is_revoked THEN 'REVOKED' WHEN t.expires_at<=now() THEN 'EXPIRED' ELSE 'ACTIVE' END AS status
 FROM sessions s LEFT JOIN LATERAL (SELECT * FROM public_tokens t WHERE t.session_id=s.id AND t.tenant_id=s.tenant_id ORDER BY t.is_revoked ASC,t.created_at DESC,t.id DESC LIMIT 1) t ON true
 WHERE s.tenant_id=auth_tenant_id() AND business_role() IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR');
GRANT SELECT ON business_galleries TO authenticated;

CREATE VIEW public.business_customers WITH (security_invoker=true) AS
 SELECT c.*,concat_ws(' ',c.name,c.email,c.phone) AS search_text FROM customers c;
CREATE VIEW public.business_orders WITH (security_invoker=true) AS
 SELECT o.*,jsonb_build_object('name',c.name) AS customers,jsonb_build_object('name',o.package_snapshot->>'name') AS packages,
 concat_ws(' ',o.id::text,c.name,c.email,o.package_snapshot->>'name') AS search_text
 FROM orders o JOIN customers c ON c.id=o.customer_id AND c.tenant_id=o.tenant_id;
GRANT SELECT ON business_customers,business_orders TO authenticated;

CREATE FUNCTION public.business_analytics(p_from timestamptz,p_to timestamptz,p_event_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE actor profiles%ROWTYPE; metrics jsonb; series jsonb; revenue jsonb; financial boolean;
BEGIN
 SELECT * INTO actor FROM profiles WHERE user_id=auth.uid() AND tenant_id=auth_tenant_id();
 IF actor.id IS NULL OR actor.role NOT IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR') THEN RAISE EXCEPTION 'Staff access required' USING ERRCODE='42501'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<=p_from OR p_to-p_from>interval '366 days' THEN RAISE EXCEPTION 'Invalid analytics range'; END IF;
 financial:=actor.role IN ('PLATFORM_OWNER','TENANT_ADMIN');
 WITH days AS (SELECT generate_series(date_trunc('day',p_from),date_trunc('day',p_to-interval '1 microsecond'),interval '1 day') AS day),
 s AS (SELECT * FROM sessions WHERE tenant_id=actor.tenant_id AND created_at>=p_from AND created_at<p_to AND (p_event_id IS NULL OR event_id=p_event_id)),
 o AS (SELECT * FROM orders WHERE financial AND tenant_id=actor.tenant_id AND created_at>=p_from AND created_at<p_to AND (p_event_id IS NULL OR event_id=p_event_id)),
 j AS (SELECT j.* FROM print_jobs j JOIN sessions s ON s.id=j.session_id AND s.tenant_id=j.tenant_id WHERE j.tenant_id=actor.tenant_id AND j.created_at>=p_from AND j.created_at<p_to AND j.status='PRINTED' AND (p_event_id IS NULL OR s.event_id=p_event_id)),
 a AS (SELECT a.* FROM audit_logs a WHERE a.tenant_id=actor.tenant_id AND a.created_at>=p_from AND a.created_at<p_to AND a.action IN ('REPRINT','GALLERY_DOWNLOAD','GALLERY_VIEW') AND (p_event_id IS NULL OR EXISTS(SELECT 1 FROM sessions s WHERE s.tenant_id=actor.tenant_id AND s.event_id=p_event_id AND (s.id::text=a.payload->>'session_id' OR EXISTS(SELECT 1 FROM print_jobs j WHERE j.session_id=s.id AND j.id::text=a.entity_id))))),
 daily AS (SELECT to_char(day,'YYYY-MM-DD') AS date,
 (SELECT count(*) FROM s WHERE date_trunc('day',created_at)=day) AS sessions,
 (SELECT count(*) FROM o WHERE date_trunc('day',created_at)=day) AS orders,
 (SELECT coalesce(sum(copies),0) FROM j WHERE date_trunc('day',created_at)=day) AS prints,
 (SELECT count(*) FROM a WHERE action='REPRINT' AND date_trunc('day',created_at)=day) AS reprints,
 (SELECT count(*) FROM a WHERE action='GALLERY_VIEW' AND date_trunc('day',created_at)=day) AS gallery_views,
 (SELECT count(*) FROM a WHERE action='GALLERY_DOWNLOAD' AND date_trunc('day',created_at)=day) AS gallery_downloads FROM days)
 SELECT coalesce(jsonb_agg(to_jsonb(daily) ORDER BY date),'[]') INTO series FROM daily;
 SELECT jsonb_build_object('sessions',sum((v->>'sessions')::bigint),'orders',sum((v->>'orders')::bigint),'prints',sum((v->>'prints')::bigint),'reprints',sum((v->>'reprints')::bigint),'gallery_views',sum((v->>'gallery_views')::bigint),'gallery_downloads',sum((v->>'gallery_downloads')::bigint)) INTO metrics FROM jsonb_array_elements(series) v;
 SELECT coalesce(jsonb_agg(jsonb_build_object('currency',currency,'total_minor',total_minor::text)),'[]') INTO revenue FROM
 (SELECT currency,sum(total_minor) AS total_minor FROM orders WHERE financial AND tenant_id=actor.tenant_id AND payment_status='PAID' AND paid_at>=p_from AND paid_at<p_to AND (p_event_id IS NULL OR event_id=p_event_id) GROUP BY currency) r;
 RETURN jsonb_build_object('from',p_from,'to',p_to,'metrics',metrics,'counts',metrics,'timeseries',series,'revenue_by_currency',revenue,'financial_access',financial,'gallery_views_available',true,'gallery_views_since',(SELECT business_reporting_started_at FROM tenants WHERE id=actor.tenant_id),'definitions',jsonb_build_object('prints','Copies in PRINTED jobs; not independently verified hardware output','reprints','Audited reprint requests','revenue','Currently PAID orders by paid_at; not payment-provider settlement','gallery_views','Recorded successful gallery accesses since reporting migration; historical lifetime counters are not backfilled'));
END;
$$;
REVOKE ALL ON FUNCTION public.business_analytics(timestamptz,timestamptz,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.business_analytics(timestamptz,timestamptz,uuid) TO authenticated;

-- Preserve the private gallery capability RPC while recording dated real views.
-- Neither audit payloads nor notification bodies include a public capability.
CREATE OR REPLACE FUNCTION public.public_gallery_access(p_token text,p_photo_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE link public_tokens%ROWTYPE; photo photos%ROWTYPE;
BEGIN
 SELECT * INTO link FROM public_tokens WHERE token=p_token AND NOT is_revoked AND expires_at>now() FOR UPDATE;
 IF link.id IS NULL OR NOT EXISTS(SELECT 1 FROM sessions WHERE id=link.session_id AND tenant_id=link.tenant_id) THEN RAISE EXCEPTION 'Gallery not found or link expired' USING ERRCODE='P0002'; END IF;
 IF p_photo_id IS NULL THEN
  UPDATE public_tokens SET access_count=access_count+1,last_accessed_at=now() WHERE id=link.id;
  INSERT INTO audit_logs(tenant_id,action,entity_type,entity_id,payload) VALUES(link.tenant_id,'GALLERY_VIEW','SESSION',link.session_id::text,jsonb_build_object('session_id',link.session_id));
 ELSE
  SELECT * INTO photo FROM photos WHERE id=p_photo_id AND tenant_id=link.tenant_id AND session_id=link.session_id AND asset_type='FINAL' AND is_confirmed;
  IF photo.id IS NULL THEN RAISE EXCEPTION 'Photo not found' USING ERRCODE='P0002'; END IF;
  INSERT INTO audit_logs(tenant_id,action,entity_type,entity_id,payload) VALUES(link.tenant_id,'GALLERY_DOWNLOAD','PHOTO',photo.id::text,jsonb_build_object('session_id',link.session_id,'file_name',photo.file_name));
 END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.public_gallery_access(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_gallery_access(text,uuid) TO service_role;
