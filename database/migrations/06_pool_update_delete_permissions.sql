BEGIN;

GRANT UPDATE (
    price_grosze,
    capacity_limit
)
ON ticketing_core_v2.ticket_pool
TO stadiumhub_app;

GRANT DELETE ON ticketing_core_v2.ticket_pool
TO stadiumhub_app;

COMMIT;