CREATE POLICY trade_reservations_server_only ON public.trade_reservations FOR ALL TO authenticated USING(false) WITH CHECK(false);
CREATE INDEX trade_reservations_trade_idx ON public.trade_reservations(trade_id);
CREATE INDEX trade_reservations_holder_idx ON public.trade_reservations(holder_id);
CREATE INDEX trade_reservations_game_idx ON public.trade_reservations(team_game_id);