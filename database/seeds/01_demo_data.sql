BEGIN;

SET LOCAL search_path TO ticketing_core_v2, pg_catalog;

DO $$
DECLARE
    sid bigint;
    sector_a bigint;
    sector_b bigint;
BEGIN
    IF EXISTS (
        SELECT 1 FROM stadium
        WHERE name = 'StadiumHub Arena'
    ) THEN
        RAISE EXCEPTION 'Dane demonstracyjne juz istnieja';
    END IF;

    INSERT INTO stadium (name, city)
    VALUES ('StadiumHub Arena', 'Warszawa')
    RETURNING stadium_id INTO sid;

    INSERT INTO sector (stadium_id, name)
    VALUES (sid, 'A')
    RETURNING sector_id INTO sector_a;

    INSERT INTO sector (stadium_id, name)
    VALUES (sid, 'B')
    RETURNING sector_id INTO sector_b;

    INSERT INTO seat (sector_id, stadium_id, row_no, seat_no)
    SELECT sector_a, sid, 1, n
    FROM generate_series(1, 10) AS n;

    INSERT INTO seat (sector_id, stadium_id, row_no, seat_no)
    SELECT sector_b, sid, 1, n
    FROM generate_series(1, 10) AS n;

    INSERT INTO match
        (stadium_id, start_time, home_team, away_team)
    VALUES
        (sid, '2027-03-06 18:00:00+01', 'Klub A', 'Klub B'),
        (sid, '2027-03-13 20:00:00+01', 'Klub A', 'Klub C');
END;
$$;

COMMIT;