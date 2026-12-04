DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND cmd IN ('INSERT','UPDATE','ALL') AND (qual IS NULL OR qual='true') AND (with_check IS NULL OR with_check='true')) THEN RAISE EXCEPTION 'Broad storage write policy needs review before enabling admin photo uploads'; END IF;
END $$;