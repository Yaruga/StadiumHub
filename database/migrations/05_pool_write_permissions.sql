BEGIN;

ALTER FUNCTION ticketing_core_v2.guard_pool_capacity()
SECURITY DEFINER;

ALTER FUNCTION ticketing_core_v2.guard_pool_capacity()
SET search_path TO pg_catalog, ticketing_core_v2, pg_temp;

REVOKE EXECUTE ON FUNCTION
ticketing_core_v2.guard_pool_capacity()
FROM PUBLIC;

REVOKE CREATE ON SCHEMA ticketing_core_v2
FROM PUBLIC, stadiumhub_app;

GRANT INSERT (
    match_id,
    stadium_id,
    sector_id,
    price_grosze,
    capacity_limit
)
ON ticketing_core_v2.ticket_pool
TO stadiumhub_app;

COMMIT;