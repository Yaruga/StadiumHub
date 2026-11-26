
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import {
  isValidId,
  MATCH_STATUSES,
  validateMatchInput,
} from "@/validators/match";

// GET - pobieranie, wyszukiwanie, filtrowanie,
// sortowanie i stronicowanie meczow

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const q = (searchParams.get("q") ?? "").trim();
  const status = searchParams.get("status");
  const stadiumId = searchParams.get("stadium_id");
  const sort = searchParams.get("sort") ?? "asc";
  const pageRaw = searchParams.get("page") ?? "1";
  const limitRaw = searchParams.get("limit") ?? "20";

  if (q.length > 100) {
    return NextResponse.json(
      { error: "Wyszukiwana fraza jest za długa." },
      { status: 400 }
    );
  }

  if (status !== null && !MATCH_STATUSES.includes(status)) {
    return NextResponse.json(
      { error: "Nieprawidłowy status meczu." },
      { status: 400 }
    );
  }

  if (stadiumId !== null && !isValidId(stadiumId)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator stadionu." },
      { status: 400 }
    );
  }

  if (sort !== "asc" && sort !== "desc") {
    return NextResponse.json(
      { error: "Nieprawidłowy kierunek sortowania." },
      { status: 400 }
    );
  }

  if (
    !/^[1-9]\d{0,6}$/.test(pageRaw) ||
    !/^[1-9]\d{0,2}$/.test(limitRaw)
  ) {
    return NextResponse.json(
      { error: "Nieprawidłowe parametry stronicowania." },
      { status: 400 }
    );
  }

  const page = Number(pageRaw);
  const limit = Number(limitRaw);

  if (page > 1000000 || limit > 100) {
    return NextResponse.json(
      { error: "Przekroczono dopuszczalny zakres stronicowania." },
      { status: 400 }
    );
  }

  const offset = (page - 1) * limit;

  const values: (string | number)[] = [];
  const conditions: string[] = [];

  if (q) {
    values.push(q);
    const p = `$${values.length}`;

    conditions.push(`
      (
        strpos(lower(m.home_team), lower(${p})) > 0
        OR strpos(lower(m.away_team), lower(${p})) > 0
        OR strpos(lower(s.name), lower(${p})) > 0
        OR strpos(lower(s.city), lower(${p})) > 0
      )
    `);
  }

  if (status !== null) {
    values.push(status);
    conditions.push(`m.status = $${values.length}`);
  }

  if (stadiumId !== null) {
    values.push(stadiumId);
    conditions.push(`m.stadium_id = $${values.length}`);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const direction = sort === "desc" ? "DESC" : "ASC";

  values.push(limit + 1);
  const limitParam = `$${values.length}`;

  values.push(offset);
  const offsetParam = `$${values.length}`;

  try {
    const result = await pool.query(`
      SELECT
        m.match_id,
        m.stadium_id,
        m.home_team,
        m.away_team,
        m.start_time,
        m.status,
        s.name AS stadium_name,
        s.city
      FROM ticketing_core_v2.match m
      JOIN ticketing_core_v2.stadium s
        ON m.stadium_id = s.stadium_id
      ${whereClause}
      ORDER BY
        m.start_time ${direction},
        m.match_id ${direction}
      LIMIT ${limitParam}
      OFFSET ${offsetParam}
    `, values);

    const hasNextPage = result.rows.length > limit;

    return NextResponse.json(
      result.rows.slice(0, limit),
      {
        status: 200,
        headers: {
          "X-Page": String(page),
          "X-Limit": String(limit),
          "X-Has-Next-Page": String(hasNextPage),
        },
      }
    );

  } catch (error) {
    console.error("Matches GET error:", error);

    return NextResponse.json(
      { error: "Nie udało się pobrać listy meczów." },
      { status: 500 }
    );
  }
}

// POST - dodawanie nowego meczu

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Nieprawidłowy format JSON." },
      { status: 400 }
    );
  }

  const validation = validateMatchInput(body);

  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error },
      { status: 400 }
    );
  }

  const {
    stadium_id,
    home_team,
    away_team,
    start_time,
  } = validation.data;

  try {
    const result = await pool.query(`
      INSERT INTO ticketing_core_v2.match
        (stadium_id, home_team, away_team, start_time)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `, [
      stadium_id,
      home_team,
      away_team,
      start_time
    ]);

    return NextResponse.json(result.rows[0], {
      status: 201
    });

  } catch (error) {
    const dbError = error as { code?: string };

    if (dbError.code === "23503") {
      return NextResponse.json(
        { error: "Wybrany stadion nie istnieje." },
        { status: 400 }
      );
    }

    if (dbError.code === "23505") {
      return NextResponse.json(
        { error: "Stadion jest już zajęty w tym terminie." },
        { status: 409 }
      );
    }

    if (dbError.code === "23514") {
      return NextResponse.json(
        { error: "Dane naruszają reguły systemu." },
        { status: 400 }
      );
    }

    console.error("Match POST error:", error);

    return NextResponse.json(
      { error: "Nie udało się dodać meczu." },
      { status: 500 }
    );
  }
}
