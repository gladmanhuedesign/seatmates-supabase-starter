CREATE POLICY "No client access to template requests"
ON public.guide_template_requests
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);