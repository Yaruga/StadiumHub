-- PostgreSQL: po 01_schema_v04.sql. Testy na danych fikcyjnych, wycofywane przez ROLLBACK.
-- W psql: psql -v ON_ERROR_STOP=1 -d NAZWA_BAZY -f 02_testy_integralnosci.sql
BEGIN;
SET LOCAL search_path TO ticketing_core_v2, pg_catalog;
DO $$
DECLARE a bigint; b bigint; sa bigint; sb bigint; s1 bigint; s2 bigint; s3 bigint; m bigint; mb bigint;
        p bigint; pb bigint; g bigint; gb bigint; t bigint; t2 bigint; rejected boolean;
BEGIN
    INSERT INTO stadium(name,city) VALUES ('Test A','Miasto A') RETURNING stadium_id INTO a;
    INSERT INTO stadium(name,city) VALUES ('Test B','Miasto B') RETURNING stadium_id INTO b;
    INSERT INTO sector(stadium_id,name) VALUES (a,'A') RETURNING sector_id INTO sa;
    INSERT INTO sector(stadium_id,name) VALUES (b,'B') RETURNING sector_id INTO sb;
    INSERT INTO seat(sector_id,stadium_id,row_no,seat_no) VALUES (sa,a,1,1) RETURNING seat_id INTO s1;
    INSERT INTO seat(sector_id,stadium_id,row_no,seat_no) VALUES (sa,a,1,2) RETURNING seat_id INTO s3;
    INSERT INTO seat(sector_id,stadium_id,row_no,seat_no) VALUES (sb,b,1,1) RETURNING seat_id INTO s2;
    INSERT INTO match(stadium_id,start_time,home_team,away_team) VALUES (a,'2030-01-01 15:00+01','Test A','Test B') RETURNING match_id INTO m;
    INSERT INTO match(stadium_id,start_time,home_team,away_team) VALUES (b,'2030-01-01 15:00+01','Test B','Test C') RETURNING match_id INTO mb;
    INSERT INTO gate(stadium_id,name) VALUES(a,'Test 1') RETURNING gate_id INTO g;
    INSERT INTO gate(stadium_id,name) VALUES(b,'Test 2') RETURNING gate_id INTO gb;
    INSERT INTO ticket_pool(match_id,sector_id,stadium_id,price_grosze,capacity_limit) VALUES(m,sa,a,5000,2) RETURNING pool_id INTO p;
    INSERT INTO ticket_pool(match_id,sector_id,stadium_id,price_grosze,capacity_limit) VALUES(mb,sb,b,5000,1) RETURNING pool_id INTO pb;
    -- T01: obcy sektor
    rejected := false;
    BEGIN INSERT INTO ticket_pool(match_id,sector_id,stadium_id,price_grosze,capacity_limit) VALUES(m,sb,b,5000,1);
    EXCEPTION WHEN foreign_key_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T01 FAIL'; END IF;
    -- T02: limit wiekszy od liczby miejsc
    rejected := false;
    BEGIN UPDATE ticket_pool SET capacity_limit=3 WHERE pool_id=p;
    EXCEPTION WHEN check_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T02 FAIL'; END IF;
    -- T03: usuwanie miejsca z aktywnym katalogiem
    rejected := false;
    BEGIN DELETE FROM seat WHERE seat_id=s1;
    EXCEPTION WHEN check_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T03 FAIL'; END IF;
    -- T04: miejsce z obcego stadionu
    rejected := false;
    BEGIN INSERT INTO ticket(pool_id,match_id,sector_id,stadium_id,seat_id) VALUES(p,m,sa,a,s2);
    EXCEPTION WHEN foreign_key_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T04 FAIL'; END IF;
    -- T05: drugi aktywny bilet na to samo miejsce
    INSERT INTO ticket(pool_id,match_id,sector_id,stadium_id,seat_id) VALUES(p,m,sa,a,s1) RETURNING ticket_id INTO t;
    rejected := false;
    BEGIN INSERT INTO ticket(pool_id,match_id,sector_id,stadium_id,seat_id) VALUES(p,m,sa,a,s1);
    EXCEPTION WHEN unique_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T05 FAIL'; END IF;
    -- T06: ponowne wykorzystanie miejsca po anulowaniu z zachowaniem historii
    UPDATE ticket SET status='CANCELLED' WHERE ticket_id=t;
    INSERT INTO ticket(pool_id,match_id,sector_id,stadium_id,seat_id) VALUES(p,m,sa,a,s1) RETURNING ticket_id INTO t2;
    IF t=t2 OR NOT EXISTS (SELECT 1 FROM ticket WHERE ticket_id=t AND status='CANCELLED') THEN RAISE EXCEPTION 'T06 FAIL'; END IF;
    -- T07: niedozwolone przywrocenie anulowanego biletu
    rejected := false;
    BEGIN UPDATE ticket SET status='AVAILABLE' WHERE ticket_id=t;
    EXCEPTION WHEN check_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T07 FAIL'; END IF;
    UPDATE ticket SET status='SOLD', qr_token='TEST-ONLY-' || t2 WHERE ticket_id=t2;
    UPDATE ticket SET status='USED' WHERE ticket_id=t2;
    -- T08: bramka obcego stadionu
    rejected := false;
    BEGIN INSERT INTO scan_event(match_id,stadium_id,gate_id,ticket_id,result) VALUES(m,a,gb,t2,'ACCEPTED');
    EXCEPTION WHEN foreign_key_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T08 FAIL'; END IF;
    -- T09: akceptacja biletu na inny mecz
    rejected := false;
    BEGIN INSERT INTO scan_event(match_id,stadium_id,gate_id,ticket_id,result) VALUES(mb,b,gb,t2,'ACCEPTED');
    EXCEPTION WHEN foreign_key_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T09 FAIL'; END IF;
    -- T10: drugi zaakceptowany skan
    INSERT INTO scan_event(match_id,stadium_id,gate_id,ticket_id,result) VALUES(m,a,g,t2,'ACCEPTED');
    rejected := false;
    BEGIN INSERT INTO scan_event(match_id,stadium_id,gate_id,ticket_id,result) VALUES(m,a,g,t2,'ACCEPTED');
    EXCEPTION WHEN unique_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T10 FAIL'; END IF;
    -- T11: odrzucenie nieznanego biletu oraz biletu na inny mecz
    INSERT INTO scan_event(match_id,stadium_id,gate_id,result,rejection_reason) VALUES(m,a,g,'REJECTED','UNKNOWN_TICKET');
    INSERT INTO scan_event(match_id,stadium_id,gate_id,ticket_id,result,rejection_reason) VALUES(mb,b,gb,t2,'REJECTED','WRONG_MATCH');
    -- T12: nie mozna usunac meczu z pula
    rejected := false;
    BEGIN DELETE FROM match WHERE match_id=m;
    EXCEPTION WHEN foreign_key_violation OR restrict_violation THEN
    rejected := true;
    END;
    IF NOT rejected THEN RAISE EXCEPTION 'T12 FAIL'; END IF;
    -- T13: identyczne druzyny po normalizacji
    rejected := false;
    BEGIN INSERT INTO match(stadium_id,start_time,home_team,away_team) VALUES(a,'2030-02-01 12:00+01',' Test A ','test a');
    EXCEPTION WHEN check_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T13 FAIL'; END IF;
    -- T14: poprawny CRUD meczu roboczego
    INSERT INTO match(stadium_id,start_time,home_team,away_team) VALUES(a,'2030-03-01 12:00+01','Test A','Test C') RETURNING match_id INTO m;
    UPDATE match SET away_team='Test D' WHERE match_id=m;
    IF NOT EXISTS (SELECT 1 FROM match WHERE match_id=m AND away_team='Test D') THEN RAISE EXCEPTION 'T14 FAIL'; END IF;
    DELETE FROM match WHERE match_id=m;
    IF EXISTS (SELECT 1 FROM match WHERE match_id=m) THEN RAISE EXCEPTION 'T14 FAIL'; END IF;
    -- T15: limit wydawanych rekordow nie moze byc przekroczony
    UPDATE ticket_pool SET capacity_limit=1 WHERE pool_id=p;
    rejected := false;
    BEGIN
        INSERT INTO ticket(pool_id,match_id,sector_id,stadium_id,seat_id)
        SELECT p, match_id, sa, a, s3 FROM ticket_pool WHERE pool_id=p;
    EXCEPTION WHEN check_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T15 FAIL'; END IF;
    -- T16: ochrona historii anulowanego biletu
    rejected := false;
    BEGIN DELETE FROM ticket WHERE ticket_id=t;
    EXCEPTION WHEN check_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T16 FAIL'; END IF;
    -- T17: zakaz usuwania zaplanowanego meczu nawet bez puli
    INSERT INTO match(stadium_id,start_time,home_team,away_team) VALUES(a,'2030-04-01 12:00+01','Test A','Test C') RETURNING match_id INTO m;
    UPDATE match SET status='SCHEDULED' WHERE match_id=m;
    rejected := false;
    BEGIN DELETE FROM match WHERE match_id=m;
    EXCEPTION WHEN check_violation THEN rejected := true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'T17 FAIL'; END IF;
    RAISE NOTICE 'T01-T17: wszystkie asercje zakonczone powodzeniem';
END; $$;
ROLLBACK;
