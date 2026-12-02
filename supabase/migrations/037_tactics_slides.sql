-- NextPass update 037: room for slideshows in a saved tactic
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- A tactic can now hold up to 20 slides (each a picture of the board with a title and a note),
-- stored in the board column. The old size limit (24,000 bytes) only fit one board.

alter table public.team_tactics drop constraint if exists team_tactics_board_check;
alter table public.team_tactics add constraint team_tactics_board_check
  check (jsonb_typeof(board) = 'object' and pg_column_size(board) <= 400000);

-- Done. You should see "Success. No rows returned".
