BEGIN;

GRANT CONNECT ON DATABASE :"DBNAME"
TO stadiumhub_app;

GRANT USAGE ON SCHEMA ticketing_core_v2
TO stadiumhub_app;

GRANT SELECT ON ticketing_core_v2.stadium
TO stadiumhub_app;

GRANT SELECT ON ticketing_core_v2.match
TO stadiumhub_app;

GRANT INSERT (
    stadium_id,
    home_team,
    away_team,
    start_time
)
ON ticketing_core_v2.match
TO stadiumhub_app;

GRANT UPDATE (
    stadium_id,
    home_team,
    away_team,
    start_time,
    status
)
ON ticketing_core_v2.match
TO stadiumhub_app;

GRANT DELETE ON ticketing_core_v2.match
TO stadiumhub_app;

COMMIT;