-- Default private capture buckets required by the real booth upload flow.
-- Deployments overriding bucket environment names must provision equivalent
-- private buckets and tenant/session path policies for those names.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('photobooth-originals','photobooth-originals',false,10485760,ARRAY['image/jpeg']),
       ('photobooth-final','photobooth-final',false,10485760,ARRAY['image/jpeg'])
ON CONFLICT(id) DO UPDATE SET public=false;

CREATE POLICY operational_photos_read ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id IN ('photobooth-originals','photobooth-final')
  AND split_part(name,'/',1)=public.auth_tenant_id()::text
  AND EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND role IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR'))
);

CREATE POLICY operational_photos_upload ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id IN ('photobooth-originals','photobooth-final')
  AND split_part(name,'/',1)=public.auth_tenant_id()::text
  AND EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND role IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR'))
  AND EXISTS(
    SELECT 1 FROM public.sessions s WHERE s.id::text=split_part(name,'/',2)
      AND s.tenant_id=public.auth_tenant_id()
      AND s.status=CASE WHEN bucket_id='photobooth-originals' THEN 'SHOOTING' ELSE 'PREVIEW' END
  )
);

-- Cleanup may remove rejected or duplicate uploads, never a registered asset.
CREATE POLICY operational_photos_cleanup ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id IN ('photobooth-originals','photobooth-final')
  AND split_part(name,'/',1)=public.auth_tenant_id()::text
  AND EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND role IN ('PLATFORM_OWNER','TENANT_ADMIN','OPERATOR'))
  AND NOT EXISTS(SELECT 1 FROM public.photos WHERE tenant_id=public.auth_tenant_id() AND storage_path=name)
);

-- Public clients must present a capability token to the server API, not
-- enumerate every valid token or every tenant's publicly shared FINAL rows.
DROP POLICY public_access_valid_tokens ON public.public_tokens;
DROP POLICY public_access_photos_via_token ON public.photos;

CREATE FUNCTION public.public_gallery_access(p_token text,p_photo_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE
  link public_tokens%ROWTYPE;
  photo photos%ROWTYPE;
BEGIN
  SELECT * INTO link FROM public_tokens WHERE token=p_token AND NOT is_revoked AND expires_at>now() FOR UPDATE;
  IF link.id IS NULL OR NOT EXISTS(SELECT 1 FROM sessions WHERE id=link.session_id AND tenant_id=link.tenant_id) THEN
    RAISE EXCEPTION 'Gallery not found or link expired' USING ERRCODE='P0002';
  END IF;
  IF p_photo_id IS NULL THEN
    UPDATE public_tokens SET access_count=access_count+1,last_accessed_at=now() WHERE id=link.id;
  ELSE
    SELECT * INTO photo FROM photos WHERE id=p_photo_id AND tenant_id=link.tenant_id AND session_id=link.session_id AND asset_type='FINAL' AND is_confirmed;
    IF photo.id IS NULL THEN RAISE EXCEPTION 'Photo not found' USING ERRCODE='P0002'; END IF;
    INSERT INTO audit_logs(tenant_id,action,entity_type,entity_id,payload)
      VALUES(link.tenant_id,'GALLERY_DOWNLOAD','PHOTO',photo.id::text,
        jsonb_build_object('session_id',link.session_id,'token_id',link.id,'file_name',photo.file_name));
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.public_gallery_access(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_gallery_access(text,uuid) TO service_role;
