REVOKE EXECUTE ON FUNCTION public.accept_trade(uuid, uuid) FROM anon, authenticated;

CREATE INDEX message_reports_reporter_idx ON public.message_reports (reporter_id);
CREATE INDEX message_reports_reviewed_by_idx ON public.message_reports (reviewed_by);
CREATE INDEX trade_items_holder_idx ON public.trade_items (holder_id);
CREATE INDEX trade_posts_game_idx ON public.trade_posts (team_game_id);
CREATE INDEX trades_cash_from_idx ON public.trades (cash_from);
CREATE INDEX trades_counter_of_idx ON public.trades (counter_of);