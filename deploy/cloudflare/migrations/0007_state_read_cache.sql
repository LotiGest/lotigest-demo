-- Apply after both Pages projects sharing this D1 binding serve the new reader.
-- Existing app_records, app_history and pending client mutations keep their format.
CREATE TABLE IF NOT EXISTS app_read_cache (id INTEGER PRIMARY KEY, payload TEXT NOT NULL);
INSERT OR IGNORE INTO app_read_cache(id,payload) VALUES(-2,'0');
CREATE TRIGGER IF NOT EXISTS app_read_cache_insert AFTER INSERT ON app_records
BEGIN DELETE FROM app_read_cache WHERE id=0; END;
CREATE TRIGGER IF NOT EXISTS app_read_cache_update AFTER UPDATE ON app_records
BEGIN DELETE FROM app_read_cache WHERE id=0; END;
CREATE TRIGGER IF NOT EXISTS app_read_cache_delete AFTER DELETE ON app_records
BEGIN DELETE FROM app_read_cache WHERE id=0; END;
CREATE TRIGGER IF NOT EXISTS app_inbox_insert AFTER INSERT ON public_lot_requests
BEGIN UPDATE app_read_cache SET payload=CAST(payload AS INTEGER)+1 WHERE id=-2; END;
CREATE TRIGGER IF NOT EXISTS app_inbox_update AFTER UPDATE ON public_lot_requests
BEGIN UPDATE app_read_cache SET payload=CAST(payload AS INTEGER)+1 WHERE id=-2; END;
CREATE TRIGGER IF NOT EXISTS app_inbox_delete AFTER DELETE ON public_lot_requests
BEGIN UPDATE app_read_cache SET payload=CAST(payload AS INTEGER)+1 WHERE id=-2; END;
CREATE TRIGGER IF NOT EXISTS app_inbox_map_insert AFTER INSERT ON public_lot_maps
BEGIN UPDATE app_read_cache SET payload=CAST(payload AS INTEGER)+1 WHERE id=-2; END;
CREATE TRIGGER IF NOT EXISTS app_inbox_map_update AFTER UPDATE ON public_lot_maps
BEGIN UPDATE app_read_cache SET payload=CAST(payload AS INTEGER)+1 WHERE id=-2; END;
CREATE TRIGGER IF NOT EXISTS app_inbox_map_delete AFTER DELETE ON public_lot_maps
BEGIN UPDATE app_read_cache SET payload=CAST(payload AS INTEGER)+1 WHERE id=-2; END;
-- After the first order map, roll back transactions from an old backend that
-- used the client mutation id as its guard. Cached browsers can use the new API.
CREATE TRIGGER IF NOT EXISTS app_mark_order AFTER INSERT ON app_records
WHEN substr(NEW.key,1,9)='["$order:'
BEGIN INSERT OR IGNORE INTO app_read_cache(id,payload) VALUES(-3,'1'); END;
CREATE TRIGGER IF NOT EXISTS app_require_order_reader BEFORE INSERT ON app_mutations
WHEN EXISTS(SELECT 1 FROM app_read_cache WHERE id=-3)
 AND EXISTS(SELECT 1 FROM app_meta WHERE id=1 AND mutation=NEW.id)
BEGIN SELECT RAISE(ABORT,'Use the current Lotigest API to save this revision'); END;
INSERT OR IGNORE INTO app_read_cache(id,payload) VALUES(-1,'1');
