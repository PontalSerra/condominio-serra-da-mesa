alter table public.community_items add column lot_map_layout jsonb;
alter table public.community_items add constraint private_lot_map check (lot_map_layout is null or published is false);
