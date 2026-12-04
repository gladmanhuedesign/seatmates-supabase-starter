ALTER TABLE public.stadium_photos ADD COLUMN history jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE FUNCTION public.archive_stadium_photo() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
 IF OLD.storage_path IS NOT NULL AND NEW.storage_path IS DISTINCT FROM OLD.storage_path THEN
 NEW.history := coalesce(OLD.history,'[]'::jsonb) || jsonb_build_array(jsonb_build_object('storage_path',OLD.storage_path,'venue',OLD.venue,'credit',OLD.credit,'license',OLD.license,'source',OLD.source,'license_url',OLD.license_url,'original_url',OLD.original_url,'quality_score',OLD.quality_score));
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER archive_stadium_photo BEFORE UPDATE ON public.stadium_photos FOR EACH ROW EXECUTE FUNCTION public.archive_stadium_photo();