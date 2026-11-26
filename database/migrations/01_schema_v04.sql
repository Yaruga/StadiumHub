-- StadiumHub v0.4 | PostgreSQL 14+
-- Nowa, pusta przestrzen nazw. NIE jest to migracja danych z ticketing_core.
-- Uruchomic jednokrotnie w bazie deweloperskiej po zatwierdzeniu tematu.
BEGIN;
CREATE SCHEMA ticketing_core_v2;
SET LOCAL search_path TO ticketing_core_v2, pg_catalog;

CREATE TABLE stadium (
    stadium_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL CHECK (btrim(name) <> ''),
    city text NOT NULL CHECK (btrim(city) <> '')
);
CREATE TABLE sector (
    sector_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    stadium_id bigint NOT NULL REFERENCES stadium ON DELETE RESTRICT,
    name text NOT NULL CHECK (btrim(name) <> ''),
    inventory_revision bigint NOT NULL DEFAULT 0,
    UNIQUE (stadium_id, name),
    UNIQUE (sector_id, stadium_id)
);
CREATE TABLE seat (
    seat_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sector_id bigint NOT NULL,
    stadium_id bigint NOT NULL,
    row_no integer NOT NULL CHECK (row_no > 0),
    seat_no integer NOT NULL CHECK (seat_no > 0),
    FOREIGN KEY (sector_id, stadium_id) REFERENCES sector (sector_id, stadium_id) ON DELETE RESTRICT,
    UNIQUE (sector_id, row_no, seat_no),
    UNIQUE (seat_id, sector_id, stadium_id)
);
CREATE TABLE match (
    match_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    stadium_id bigint NOT NULL REFERENCES stadium ON DELETE RESTRICT,
    start_time timestamptz NOT NULL,
    home_team text NOT NULL CHECK (btrim(home_team) <> ''),
    away_team text NOT NULL CHECK (btrim(away_team) <> ''),
    status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','SCHEDULED','CANCELLED','COMPLETED')),
    CHECK (lower(btrim(home_team)) <> lower(btrim(away_team))),
    UNIQUE (match_id, stadium_id)
);
-- Anulowany mecz nie blokuje ponownego planowania tego samego terminu.
-- Nie jest to jeszcze kontrola nakladania sie przedzialow czasu.
CREATE UNIQUE INDEX uq_match_stadium_start_active ON match (stadium_id, start_time)
    WHERE status <> 'CANCELLED';

CREATE TABLE ticket_pool (
    pool_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    match_id bigint NOT NULL,
    sector_id bigint NOT NULL,
    stadium_id bigint NOT NULL,
    price_grosze integer NOT NULL CHECK (price_grosze >= 0),
    capacity_limit integer NOT NULL CHECK (capacity_limit > 0),
    ticket_revision bigint NOT NULL DEFAULT 0,
    FOREIGN KEY (match_id, stadium_id) REFERENCES match (match_id, stadium_id) ON DELETE RESTRICT,
    FOREIGN KEY (sector_id, stadium_id) REFERENCES sector (sector_id, stadium_id) ON DELETE RESTRICT,
    UNIQUE (match_id, sector_id),
    UNIQUE (pool_id, match_id, sector_id, stadium_id)
);

CREATE TABLE ticket (
    ticket_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pool_id bigint NOT NULL,
    match_id bigint NOT NULL,
    sector_id bigint NOT NULL,
    stadium_id bigint NOT NULL,
    seat_id bigint NOT NULL,
    qr_token text UNIQUE CHECK (qr_token IS NULL OR btrim(qr_token) <> ''),
    status text NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE','SOLD','USED','CANCELLED')),
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (pool_id, match_id, sector_id, stadium_id)
        REFERENCES ticket_pool (pool_id, match_id, sector_id, stadium_id) ON DELETE RESTRICT,
    FOREIGN KEY (seat_id, sector_id, stadium_id)
        REFERENCES seat (seat_id, sector_id, stadium_id) ON DELETE RESTRICT,
    CHECK (status NOT IN ('SOLD','USED') OR qr_token IS NOT NULL),
    UNIQUE (ticket_id, match_id, stadium_id)
);
-- Historia anulowanych biletow pozostaje. Miejsce sprzedane lub wykorzystane nie moze byc powielone.
CREATE UNIQUE INDEX uq_ticket_match_seat_active ON ticket (match_id, seat_id)
    WHERE status <> 'CANCELLED';
CREATE INDEX idx_ticket_match_status ON ticket (match_id, status);
CREATE INDEX idx_ticket_pool ON ticket (pool_id);

CREATE TABLE gate (
    gate_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    stadium_id bigint NOT NULL REFERENCES stadium ON DELETE RESTRICT,
    name text NOT NULL CHECK (btrim(name) <> ''),
    UNIQUE (stadium_id, name),
    UNIQUE (gate_id, stadium_id)
);
CREATE TABLE scan_event (
    scan_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    match_id bigint NOT NULL,
    stadium_id bigint NOT NULL,
    gate_id bigint NOT NULL,
    ticket_id bigint REFERENCES ticket ON DELETE RESTRICT,
    scanned_at timestamptz NOT NULL DEFAULT now(),
    result text NOT NULL CHECK (result IN ('ACCEPTED','REJECTED')),
    rejection_reason text,
    -- Zlozony FK dotyczy tylko zaakceptowanych skanow. Odrzucony skan
    -- moze dotyczyc nieznanego biletu albo biletu na inny mecz.
    accepted_ticket_id bigint GENERATED ALWAYS AS
        (CASE WHEN result = 'ACCEPTED' THEN ticket_id ELSE NULL END) STORED,
    FOREIGN KEY (match_id, stadium_id) REFERENCES match (match_id, stadium_id) ON DELETE RESTRICT,
    FOREIGN KEY (gate_id, stadium_id) REFERENCES gate (gate_id, stadium_id) ON DELETE RESTRICT,
    FOREIGN KEY (accepted_ticket_id, match_id, stadium_id)
        REFERENCES ticket (ticket_id, match_id, stadium_id) ON DELETE RESTRICT,
    CHECK ((result = 'ACCEPTED' AND ticket_id IS NOT NULL AND rejection_reason IS NULL)
        OR (result = 'REJECTED' AND rejection_reason IS NOT NULL AND btrim(rejection_reason) <> ''))
);
CREATE UNIQUE INDEX uq_scan_one_accepted ON scan_event (ticket_id) WHERE result = 'ACCEPTED';
CREATE INDEX idx_scan_match_time ON scan_event (match_id, scanned_at DESC);
CREATE INDEX idx_scan_ticket ON scan_event (ticket_id);

-- Katalog miejsc jest staly od momentu istnienia jakiejkolwiek puli w sektorze.
-- Wspolny zapis do inventory_revision serializuje zmiany katalogu i pul.
-- Przy wyzszej izolacji konflikt zapisu moze wymagac ponowienia transakcji.
CREATE FUNCTION guard_seat_catalog() RETURNS trigger
LANGUAGE plpgsql SET search_path = ticketing_core_v2, pg_catalog AS $$
DECLARE sid bigint; stid bigint;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF (NEW.sector_id, NEW.stadium_id) IS DISTINCT FROM (OLD.sector_id, OLD.stadium_id) THEN
            RAISE EXCEPTION 'Nie mozna przenosic istniejacego miejsca do innego sektora' USING ERRCODE = '23514';
        END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN sid := OLD.sector_id; stid := OLD.stadium_id;
    ELSE sid := NEW.sector_id; stid := NEW.stadium_id; END IF;
    UPDATE sector SET inventory_revision = inventory_revision + 1
      WHERE sector_id = sid AND stadium_id = stid;
    IF NOT FOUND THEN RAISE EXCEPTION 'Nieprawidlowy sektor lub stadion' USING ERRCODE = '23503'; END IF;
    IF EXISTS (SELECT 1 FROM ticket_pool WHERE sector_id = sid) THEN
        RAISE EXCEPTION 'Katalog miejsc z istniejaca pula jest zablokowany' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END; $$;
CREATE TRIGGER trg_seat_catalog BEFORE INSERT OR UPDATE OR DELETE ON seat
    FOR EACH ROW EXECUTE FUNCTION guard_seat_catalog();

CREATE FUNCTION guard_pool_capacity() RETURNS trigger
LANGUAGE plpgsql SET search_path = ticketing_core_v2, pg_catalog AS $$
DECLARE places bigint;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF (NEW.match_id, NEW.sector_id, NEW.stadium_id) IS DISTINCT FROM
            (OLD.match_id, OLD.sector_id, OLD.stadium_id) THEN
            RAISE EXCEPTION 'Nie mozna przenosic puli; utworz nowa pule' USING ERRCODE = '23514';
        END IF;
    END IF;
    UPDATE sector SET inventory_revision = inventory_revision + 1
      WHERE sector_id = NEW.sector_id AND stadium_id = NEW.stadium_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Nieprawidlowy sektor lub stadion' USING ERRCODE = '23503'; END IF;
    SELECT count(*) INTO places FROM seat WHERE sector_id = NEW.sector_id;
    IF NEW.capacity_limit > places THEN
        RAISE EXCEPTION 'Limit puli przekracza liczbe miejsc w sektorze' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF NEW.capacity_limit < (SELECT count(*) FROM ticket WHERE pool_id = OLD.pool_id AND status <> 'CANCELLED') THEN
            RAISE EXCEPTION 'Limit nizszy niz liczba aktywnych rekordow biletowych' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END; $$;
CREATE TRIGGER trg_pool_capacity BEFORE INSERT OR UPDATE OF match_id, sector_id, stadium_id, capacity_limit ON ticket_pool
    FOR EACH ROW EXECUTE FUNCTION guard_pool_capacity();

CREATE FUNCTION guard_ticket_status() RETURNS trigger
LANGUAGE plpgsql SET search_path = ticketing_core_v2, pg_catalog AS $$
BEGIN
    IF (NEW.pool_id, NEW.match_id, NEW.sector_id, NEW.stadium_id, NEW.seat_id) IS DISTINCT FROM
       (OLD.pool_id, OLD.match_id, OLD.sector_id, OLD.stadium_id, OLD.seat_id) THEN
        RAISE EXCEPTION 'Nie mozna przenosic biletu' USING ERRCODE = '23514';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
        (OLD.status = 'AVAILABLE' AND NEW.status IN ('SOLD','CANCELLED')) OR
        (OLD.status = 'SOLD' AND NEW.status IN ('USED','CANCELLED'))
    ) THEN RAISE EXCEPTION 'Niedozwolona zmiana statusu biletu' USING ERRCODE = '23514'; END IF;
    IF OLD.status IN ('SOLD','USED','CANCELLED') AND NEW.qr_token IS DISTINCT FROM OLD.qr_token THEN
        RAISE EXCEPTION 'Nie mozna zmienic kodu wydanego lub anulowanego biletu' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END; $$;
CREATE TRIGGER trg_ticket_status BEFORE UPDATE ON ticket
    FOR EACH ROW EXECUTE FUNCTION guard_ticket_status();
-- Serializacja przydzialu biletow oraz zmiany limitu puli przez zapis do tej samej puli.
-- Przy READ COMMITTED kolejna instrukcja widzi zatwierdzone zmiany;
-- przy wyzszej izolacji konflikt zapisu wymaga ponowienia transakcji.
CREATE FUNCTION guard_ticket_capacity() RETURNS trigger
LANGUAGE plpgsql SET search_path = ticketing_core_v2, pg_catalog AS $$
DECLARE lim integer; occupied bigint;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.pool_id IS DISTINCT FROM OLD.pool_id THEN
            RAISE EXCEPTION 'Nie mozna przenosic biletu' USING ERRCODE = '23514';
        END IF;
        IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN
        IF OLD.status <> 'AVAILABLE' OR OLD.qr_token IS NOT NULL THEN
            RAISE EXCEPTION 'Nie mozna usunac historii biletu' USING ERRCODE = '23514';
        END IF;
        UPDATE ticket_pool SET ticket_revision = ticket_revision + 1 WHERE pool_id = OLD.pool_id;
        RETURN OLD;
    END IF;
    UPDATE ticket_pool SET ticket_revision = ticket_revision + 1
      WHERE pool_id = NEW.pool_id RETURNING capacity_limit INTO lim;
    IF NOT FOUND THEN RAISE EXCEPTION 'Nieprawidlowa pula' USING ERRCODE = '23503'; END IF;
    IF TG_OP = 'INSERT' AND NEW.status <> 'CANCELLED' THEN
        SELECT count(*) INTO occupied FROM ticket WHERE pool_id = NEW.pool_id AND status <> 'CANCELLED';
        IF occupied >= lim THEN
            RAISE EXCEPTION 'Wyczerpany limit puli' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END; $$;
CREATE TRIGGER trg_ticket_capacity BEFORE INSERT OR UPDATE OR DELETE ON ticket
    FOR EACH ROW EXECUTE FUNCTION guard_ticket_capacity();

CREATE FUNCTION guard_match_lifecycle() RETURNS trigger
LANGUAGE plpgsql SET search_path = ticketing_core_v2, pg_catalog AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status <> 'DRAFT' THEN RAISE EXCEPTION 'Usunac mozna tylko mecz roboczy' USING ERRCODE = '23514'; END IF;
        RETURN OLD;
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
        (OLD.status = 'DRAFT' AND NEW.status IN ('SCHEDULED','CANCELLED')) OR
        (OLD.status = 'SCHEDULED' AND NEW.status IN ('COMPLETED','CANCELLED'))
    ) THEN RAISE EXCEPTION 'Niedozwolona zmiana statusu meczu' USING ERRCODE = '23514'; END IF;
    IF OLD.status IN ('COMPLETED','CANCELLED') AND
        (NEW.stadium_id, NEW.start_time, NEW.home_team, NEW.away_team) IS DISTINCT FROM
        (OLD.stadium_id, OLD.start_time, OLD.home_team, OLD.away_team) THEN
        RAISE EXCEPTION 'Nie mozna zmieniac zakonczonego lub anulowanego meczu' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END; $$;
CREATE TRIGGER trg_match_lifecycle BEFORE UPDATE OR DELETE ON match
    FOR EACH ROW EXECUTE FUNCTION guard_match_lifecycle();
-- Brak jeszcze procedur sprzedazy i skanowania. Wymagaja transakcji,
-- kontroli uprawnien oraz testow wspolbieznosci.
COMMIT;
