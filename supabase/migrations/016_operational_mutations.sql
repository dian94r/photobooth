-- Operations remain on the caller's RLS-aware connection. Each mutation and
-- its audit commit together; locks serialize transitions and idempotent jobs.
ALTER TABLE public.print_jobs ADD COLUMN photo_id uuid REFERENCES public.photos(id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.operational_mutation(
  p_operation text, p_entity text, p_id uuid, p_payload jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  tenant uuid;
  actor profiles%ROWTYPE;
  ev events%ROWTYPE;
  st stations%ROWTYPE;
  sess sessions%ROWTYPE;
  job print_jobs%ROWTYPE;
  photo photos%ROWTYPE;
  result jsonb;
  before_row jsonb;
  allowed text[];
  target_id uuid := p_id;
  audit_action text := upper(p_entity || '_' || p_operation);
BEGIN
  PERFORM set_config('app.guarded_mutation', '1', true);
  SELECT * INTO actor FROM profiles WHERE user_id = auth.uid();
  IF actor.id IS NULL OR actor.role NOT IN ('PLATFORM_OWNER', 'TENANT_ADMIN', 'OPERATOR') THEN
    RAISE EXCEPTION 'Operational access required' USING ERRCODE = '42501';
  END IF;
  tenant := actor.tenant_id;
  IF p_entity IN ('events','stations') AND actor.role NOT IN ('PLATFORM_OWNER','TENANT_ADMIN') THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Invalid payload' USING ERRCODE = 'P0001';
  END IF;

  IF p_entity = 'events' THEN
    allowed := ARRAY['name','code','description','start_date','end_date','retention_days','is_active'];
  ELSIF p_entity = 'stations' THEN
    allowed := ARRAY['name','event_id','camera_id','printer_id'];
  ELSIF p_entity = 'sessions' THEN
    allowed := CASE WHEN p_operation = 'create' THEN
      ARRAY['event_id','station_id','template_id','customer_name','customer_email','session_code']
      ELSE ARRAY['customer_name','customer_email','status','expected_status'] END;
  ELSIF p_entity = 'print_jobs' THEN
    allowed := CASE WHEN p_operation IN ('retry','cancel') THEN ARRAY[]::text[] ELSE ARRAY['session_id','station_id','printer_id','photo_id','copies','reason','idempotency_key','image_url'] END;
  ELSIF p_entity = 'photos' THEN
    allowed := ARRAY['slot_index','asset_type','storage_path','file_name','file_size_bytes','mime_type','width','height'];
  ELSE
    RAISE EXCEPTION 'Unsupported entity' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(p_payload) k WHERE NOT k = ANY(allowed)) THEN
    RAISE EXCEPTION 'Unsupported fields' USING ERRCODE = 'P0001';
  END IF;

  IF p_entity = 'events' THEN
    IF p_operation <> 'create' THEN
      SELECT * INTO ev FROM events WHERE id = p_id AND tenant_id = tenant FOR UPDATE;
      IF ev.id IS NULL THEN RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002'; END IF;
      before_row := to_jsonb(ev);
    END IF;
    IF p_operation IN ('create','update') THEN
      ev := jsonb_populate_record(ev, p_payload);
      IF ev.end_date <= ev.start_date THEN RAISE EXCEPTION 'End date must follow start date' USING ERRCODE = 'P0001'; END IF;
      IF p_operation = 'create' THEN
        INSERT INTO events(tenant_id,name,code,description,start_date,end_date,retention_days,is_active)
          VALUES(tenant,ev.name,ev.code,ev.description,ev.start_date,ev.end_date,coalesce(ev.retention_days,7),coalesce(ev.is_active,true)) RETURNING * INTO ev;
      ELSE
        UPDATE events SET name=ev.name,code=ev.code,description=ev.description,start_date=ev.start_date,end_date=ev.end_date,retention_days=ev.retention_days,is_active=ev.is_active
          WHERE id=p_id AND tenant_id=tenant RETURNING * INTO ev;
      END IF;
      result := to_jsonb(ev); target_id := ev.id;
    ELSIF p_operation = 'delete' THEN
      IF EXISTS(SELECT 1 FROM stations WHERE event_id=p_id) OR EXISTS(SELECT 1 FROM sessions WHERE event_id=p_id) THEN
        RAISE EXCEPTION 'Event has operational history; deactivate it instead' USING ERRCODE = 'P0001';
      END IF;
      DELETE FROM events WHERE id=p_id AND tenant_id=tenant;
      result := jsonb_build_object('success',true);
    ELSE RAISE EXCEPTION 'Unsupported operation' USING ERRCODE = 'P0001'; END IF;

  ELSIF p_entity = 'stations' THEN
    IF p_operation <> 'create' THEN
      SELECT * INTO st FROM stations WHERE id=p_id AND tenant_id=tenant FOR UPDATE;
      IF st.id IS NULL THEN RAISE EXCEPTION 'Station not found' USING ERRCODE = 'P0002'; END IF;
      before_row := to_jsonb(st);
    END IF;
    IF p_operation IN ('create','update') THEN
      st := jsonb_populate_record(st,p_payload);
      PERFORM 1 FROM events WHERE id=st.event_id AND tenant_id=tenant FOR SHARE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002'; END IF;
      IF st.camera_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM devices WHERE id::text=st.camera_id AND tenant_id=tenant AND device_type='CAMERA') THEN
        RAISE EXCEPTION 'Camera not found in tenant' USING ERRCODE = 'P0001';
      END IF;
      IF st.printer_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM devices WHERE id::text=st.printer_id AND tenant_id=tenant AND device_type='PRINTER') THEN
        RAISE EXCEPTION 'Printer not found in tenant' USING ERRCODE = 'P0001';
      END IF;
      IF p_operation='create' THEN
        INSERT INTO stations(tenant_id,event_id,name,camera_id,printer_id,status) VALUES(tenant,st.event_id,st.name,st.camera_id,st.printer_id,'OFFLINE') RETURNING * INTO st;
      ELSE
        IF EXISTS(SELECT 1 FROM sessions WHERE station_id=p_id AND status NOT IN ('COMPLETED','FAILED')) AND
          (st.event_id IS DISTINCT FROM (before_row->>'event_id')::uuid OR st.camera_id IS DISTINCT FROM before_row->>'camera_id' OR
            (st.printer_id IS DISTINCT FROM before_row->>'printer_id' AND NOT
              (before_row->>'printer_id' IS NULL AND st.printer_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM print_jobs WHERE station_id=p_id)))) THEN
          RAISE EXCEPTION 'Station has active sessions; cannot reassign hardware or event' USING ERRCODE = 'P0001';
        END IF;
        IF st.event_id IS DISTINCT FROM (before_row->>'event_id')::uuid AND EXISTS(SELECT 1 FROM sessions WHERE station_id=p_id) THEN
          RAISE EXCEPTION 'Station has session history; create a new station for another event' USING ERRCODE = 'P0001';
        END IF;
        UPDATE stations SET event_id=st.event_id,name=st.name,camera_id=st.camera_id,printer_id=st.printer_id WHERE id=p_id AND tenant_id=tenant RETURNING * INTO st;
      END IF;
      result := to_jsonb(st); target_id := st.id;
    ELSIF p_operation='delete' THEN
      IF EXISTS(SELECT 1 FROM sessions WHERE station_id=p_id) OR EXISTS(SELECT 1 FROM print_jobs WHERE station_id=p_id) THEN
        RAISE EXCEPTION 'Station has operational history' USING ERRCODE = 'P0001';
      END IF;
      DELETE FROM stations WHERE id=p_id AND tenant_id=tenant; result := jsonb_build_object('success',true);
    ELSE RAISE EXCEPTION 'Unsupported operation' USING ERRCODE = 'P0001'; END IF;

  ELSIF p_entity = 'sessions' THEN
    IF p_operation='create' THEN
      sess := jsonb_populate_record(sess,p_payload);
      SELECT * INTO ev FROM events WHERE id=sess.event_id AND tenant_id=tenant FOR SHARE;
      SELECT * INTO st FROM stations WHERE id=sess.station_id AND tenant_id=tenant AND event_id=sess.event_id FOR SHARE;
      IF ev.id IS NULL OR st.id IS NULL THEN RAISE EXCEPTION 'Event or station not found' USING ERRCODE = 'P0002'; END IF;
      IF NOT ev.is_active THEN RAISE EXCEPTION 'Event is inactive' USING ERRCODE = 'P0001'; END IF;
      IF sess.template_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM templates WHERE id=sess.template_id AND tenant_id=tenant) THEN
        RAISE EXCEPTION 'Template not found' USING ERRCODE = 'P0002';
      END IF;
      INSERT INTO sessions(tenant_id,event_id,station_id,session_code,template_id,customer_name,customer_email,status)
        VALUES(tenant,sess.event_id,sess.station_id,sess.session_code,sess.template_id,sess.customer_name,sess.customer_email,'CREATED') RETURNING * INTO sess;
    ELSIF p_operation='update' THEN
      SELECT * INTO sess FROM sessions WHERE id=p_id AND tenant_id=tenant FOR UPDATE;
      IF sess.id IS NULL THEN RAISE EXCEPTION 'Session not found' USING ERRCODE = 'P0002'; END IF;
      before_row := to_jsonb(sess);
      IF p_payload ? 'status' THEN
        IF NOT p_payload ? 'expected_status' OR p_payload->>'expected_status' <> sess.status THEN
          RAISE EXCEPTION 'Session changed; reload before transitioning' USING ERRCODE = 'P0001';
        END IF;
        IF NOT ((sess.status='CREATED' AND p_payload->>'status'='READY') OR
          (sess.status='READY' AND p_payload->>'status'='SHOOTING') OR
          (sess.status='SHOOTING' AND p_payload->>'status'='PREVIEW') OR
          (sess.status='PREVIEW' AND p_payload->>'status'='CONFIRMED') OR
          (sess.status='FAILED' AND p_payload->>'status'='RETRY') OR
          (sess.status='RETRY' AND p_payload->>'status'='READY') OR
          (sess.status IN ('CREATED','READY','SHOOTING','PREVIEW','CONFIRMED') AND p_payload->>'status'='FAILED')) THEN
          RAISE EXCEPTION 'Transition requires processing or hardware evidence, or is invalid' USING ERRCODE = 'P0001';
        END IF;
        IF p_payload->>'status' IN ('PREVIEW','CONFIRMED') AND
          (SELECT count(DISTINCT slot_index) FROM photos WHERE session_id=p_id AND tenant_id=tenant AND asset_type='ORIGINAL' AND slot_index>=0 AND slot_index<sess.total_photos) <> sess.total_photos THEN
          RAISE EXCEPTION 'Persist all captured photo slots before preview or confirmation' USING ERRCODE = 'P0001';
        END IF;
        IF p_payload->>'status'='CONFIRMED' THEN
          IF NOT EXISTS(SELECT 1 FROM photos WHERE session_id=p_id AND tenant_id=tenant AND asset_type='FINAL') THEN
            RAISE EXCEPTION 'Persist the composed FINAL photo before confirmation' USING ERRCODE = 'P0001';
          END IF;
          UPDATE photos SET is_confirmed=true WHERE session_id=p_id AND tenant_id=tenant AND asset_type='FINAL';
        END IF;
      END IF;
      sess := jsonb_populate_record(sess,p_payload - 'expected_status');
      UPDATE sessions SET customer_name=sess.customer_name,customer_email=sess.customer_email,status=sess.status WHERE id=p_id AND tenant_id=tenant RETURNING * INTO sess;
    ELSE RAISE EXCEPTION 'Unsupported session operation' USING ERRCODE = 'P0001'; END IF;
    result := to_jsonb(sess); target_id := sess.id;

  ELSIF p_entity='photos' THEN
    IF p_operation <> 'create' THEN RAISE EXCEPTION 'Unsupported photo operation' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO sess FROM sessions WHERE id=p_id AND tenant_id=tenant FOR UPDATE;
    IF sess.id IS NULL THEN RAISE EXCEPTION 'Session not found' USING ERRCODE = 'P0002'; END IF;
    photo := jsonb_populate_record(photo,p_payload);
    IF photo.asset_type NOT IN ('ORIGINAL','FINAL') OR photo.slot_index IS NULL OR photo.slot_index<0 OR photo.slot_index>=sess.total_photos OR
      (photo.asset_type='FINAL' AND photo.slot_index<>0) OR photo.width IS NULL OR photo.height IS NULL OR photo.width NOT BETWEEN 1 AND 4096 OR photo.height NOT BETWEEN 1 AND 4096 OR
      photo.file_size_bytes IS NULL OR photo.file_size_bytes NOT BETWEEN 1 AND 10485760 OR photo.mime_type IS DISTINCT FROM 'image/jpeg' OR
      photo.storage_path IS NULL OR photo.storage_path !~ ('^' || tenant::text || '/' || sess.id::text || '/[0-9a-f-]{36}\.jpg$') THEN
      RAISE EXCEPTION 'Invalid captured photo metadata' USING ERRCODE = 'P0001';
    END IF;
    IF sess.status <> (CASE WHEN photo.asset_type='ORIGINAL' THEN 'SHOOTING' ELSE 'PREVIEW' END) THEN
      RAISE EXCEPTION 'Session is not accepting this photo type' USING ERRCODE = 'P0001';
    END IF;
    -- Locking the session serializes duplicate slot registrations and state
    -- transitions, including upload retries with different storage paths.
    SELECT * INTO photo FROM photos WHERE session_id=p_id AND tenant_id=tenant AND asset_type=p_payload->>'asset_type' AND slot_index=(p_payload->>'slot_index')::int ORDER BY created_at,id LIMIT 1;
    IF photo.id IS NOT NULL THEN
      IF photo.width <> (p_payload->>'width')::int OR photo.height <> (p_payload->>'height')::int OR photo.file_size_bytes <> (p_payload->>'file_size_bytes')::bigint THEN
        RAISE EXCEPTION 'Photo slot already contains a different capture' USING ERRCODE = 'P0001';
      END IF;
      RETURN to_jsonb(photo);
    END IF;
    photo := jsonb_populate_record(photo,p_payload);
    INSERT INTO photos(tenant_id,session_id,slot_index,asset_type,storage_path,file_name,file_size_bytes,mime_type,width,height,is_confirmed)
      VALUES(tenant,sess.id,photo.slot_index,photo.asset_type,photo.storage_path,photo.file_name,photo.file_size_bytes,photo.mime_type,photo.width,photo.height,false) RETURNING * INTO photo;
    IF photo.asset_type='ORIGINAL' THEN
      UPDATE sessions SET completed_photos=(SELECT count(DISTINCT slot_index) FROM photos WHERE session_id=p_id AND tenant_id=tenant AND asset_type='ORIGINAL') WHERE id=p_id AND tenant_id=tenant;
    END IF;
    result := to_jsonb(photo); target_id := sess.id; audit_action := 'PHOTO_CREATE';

  ELSIF p_entity='print_jobs' THEN
    IF p_operation IN ('create','reprint') THEN
      IF length(coalesce(p_payload->>'idempotency_key','')) NOT BETWEEN 10 AND 128 THEN RAISE EXCEPTION 'Client idempotency key required' USING ERRCODE = 'P0001'; END IF;
      PERFORM pg_advisory_xact_lock(hashtextextended(tenant::text || ':' || (p_payload->>'idempotency_key'),0));
      SELECT * INTO job FROM print_jobs WHERE tenant_id=tenant AND idempotency_key=p_payload->>'idempotency_key';
      IF job.id IS NOT NULL THEN
        IF job.photo_id IS DISTINCT FROM (p_payload->>'photo_id')::uuid OR job.session_id IS DISTINCT FROM (p_payload->>'session_id')::uuid OR job.station_id IS DISTINCT FROM (p_payload->>'station_id')::uuid OR
          job.printer_id IS DISTINCT FROM p_payload->>'printer_id' OR job.copies IS DISTINCT FROM (p_payload->>'copies')::int OR
          NOT EXISTS(SELECT 1 FROM audit_logs WHERE entity_id=job.id::text AND tenant_id=tenant AND payload->>'photo_id'=p_payload->>'photo_id' AND payload->>'reason' IS NOT DISTINCT FROM p_payload->>'reason' AND action=CASE WHEN p_operation='reprint' THEN 'REPRINT' ELSE 'PRINT_JOB_CREATE' END) THEN
          RAISE EXCEPTION 'Idempotency key already used for a different request' USING ERRCODE = 'P0001';
        END IF;
        RETURN to_jsonb(job);
      END IF;
      SELECT * INTO sess FROM sessions WHERE id=(p_payload->>'session_id')::uuid AND tenant_id=tenant FOR SHARE;
      SELECT * INTO st FROM stations WHERE id=(p_payload->>'station_id')::uuid AND tenant_id=tenant FOR SHARE;
      SELECT * INTO photo FROM photos WHERE id=(p_payload->>'photo_id')::uuid AND tenant_id=tenant AND session_id=sess.id AND asset_type='FINAL' AND is_confirmed FOR SHARE;
      IF sess.id IS NULL OR st.id IS NULL OR photo.id IS NULL THEN RAISE EXCEPTION 'Session, station or confirmed FINAL photo not found' USING ERRCODE = 'P0002'; END IF;
      IF st.event_id <> sess.event_id OR st.printer_id IS DISTINCT FROM p_payload->>'printer_id' OR
        NOT EXISTS(SELECT 1 FROM devices WHERE id::text=st.printer_id AND tenant_id=tenant AND device_type='PRINTER') THEN
        RAISE EXCEPTION 'Printer must be assigned to a station in the session event' USING ERRCODE = 'P0001';
      END IF;
      IF (p_payload->>'copies')::int NOT BETWEEN 1 AND 10 OR coalesce(p_payload->>'image_url','')='' THEN RAISE EXCEPTION 'Invalid print asset or copies' USING ERRCODE = 'P0001'; END IF;
      IF p_operation='reprint' AND (length(coalesce(p_payload->>'reason','')) NOT BETWEEN 3 AND 200 OR (p_payload->>'copies')::int > 5) THEN RAISE EXCEPTION 'Reprint reason and 1-5 copies required' USING ERRCODE = 'P0001'; END IF;
      INSERT INTO print_jobs(tenant_id,session_id,station_id,printer_id,photo_id,idempotency_key,copies,image_url,status)
        VALUES(tenant,sess.id,st.id,st.printer_id,photo.id,p_payload->>'idempotency_key',(p_payload->>'copies')::int,p_payload->>'image_url','QUEUED') RETURNING * INTO job;
      audit_action := CASE WHEN p_operation='reprint' THEN 'REPRINT' ELSE 'PRINT_JOB_CREATE' END;
    ELSIF p_operation IN ('retry','cancel') THEN
      SELECT * INTO job FROM print_jobs WHERE id=p_id AND tenant_id=tenant FOR UPDATE;
      IF job.id IS NULL THEN RAISE EXCEPTION 'Print job not found' USING ERRCODE = 'P0002'; END IF;
      before_row := to_jsonb(job);
      IF job.status <> 'FAILED' THEN
        RAISE EXCEPTION 'Only terminal FAILED jobs may be changed; local queue acknowledgement is unavailable' USING ERRCODE = 'P0001';
      END IF;
      IF p_operation='retry' THEN
        -- The Local Agent remembers idempotency keys and retries internally. A
        -- cloud reset would not re-enqueue it and could race a local retry.
        RAISE EXCEPTION 'Retry must be performed by the Local Agent; use an audited reprint after confirming no physical print occurred' USING ERRCODE = 'P0001';
      ELSE
        RAISE EXCEPTION 'Cancellation requires Local Agent acknowledgement; changing cloud status cannot stop a local print or retry' USING ERRCODE = 'P0001';
      END IF;
    ELSE RAISE EXCEPTION 'Unsupported print operation' USING ERRCODE = 'P0001'; END IF;
    result := to_jsonb(job); target_id := job.id;
  END IF;

  INSERT INTO audit_logs(tenant_id,actor_id,actor_email,action,entity_type,entity_id,payload)
    VALUES(tenant,auth.uid(),actor.email,audit_action,
      CASE p_entity WHEN 'events' THEN 'EVENT' WHEN 'stations' THEN 'STATION' WHEN 'sessions' THEN 'SESSION' WHEN 'photos' THEN 'SESSION' ELSE 'PRINT_JOB' END,
      target_id::text,jsonb_build_object('before',before_row,'after',result) || (p_payload - 'image_url'));
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.operational_mutation(text,text,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operational_mutation(text,text,uuid,jsonb) TO authenticated;
