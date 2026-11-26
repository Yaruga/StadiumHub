BEGIN;

GRANT SELECT ON ticketing_core_v2.sector
TO stadiumhub_app;

GRANT SELECT ON ticketing_core_v2.seat
TO stadiumhub_app;

COMMIT;