import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { isValidId, validateMatchInput } from "@/validators/match";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

 if (!isValidId(id)) {
  return NextResponse.json(
    { error: "Nieprawidłowy identyfikator meczu." },
    { status: 400 }
  );
}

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
      WHERE m.match_id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Nie znaleziono meczu." },
        { status: 404 }
      );
    }

    return NextResponse.json(result.rows[0]);

  } catch (error) {
    console.error("Match GET error:", error);

    return NextResponse.json(
      { error: "Nie udało się pobrać meczu." },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!isValidId(id)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator meczu." },
      { status: 400 }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Nieprawidłowy format JSON." },
      { status: 400 }
    );
  }

  const validation = validateMatchInput(body, true);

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
    status,
  } = validation.data;

  try {
    const result = await pool.query(`
      UPDATE ticketing_core_v2.match
      SET
        stadium_id = $1,
        home_team = $2,
        away_team = $3,
        start_time = $4,
        status = $5
      WHERE match_id = $6
      RETURNING *
    `, [
      stadium_id,
      home_team,
      away_team,
      start_time,
      status,
      id
    ]);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Nie znaleziono meczu." },
        { status: 404 }
      );
    }

    return NextResponse.json(result.rows[0]);

  } catch (error) {
    const dbError = error as {
      code?: string;
      constraint?: string;
    };

    if (
      dbError.code === "23503" &&
      dbError.constraint === "match_stadium_id_fkey"
    ) {
      return NextResponse.json(
        { error: "Wybrany stadion nie istnieje." },
        { status: 400 }
      );
    }

    if (
      ["23505", "23514", "23503", "23001"].includes(
        dbError.code ?? ""
      )
    ) {
      return NextResponse.json(
        { error: "Zmiana narusza reguły systemu." },
        { status: 409 }
      );
    }

    console.error("Match PUT error:", error);

    return NextResponse.json(
      { error: "Nie udało się edytować meczu." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!isValidId(id)) {
  return NextResponse.json(
    { error: "Nieprawidłowy identyfikator meczu." },
    { status: 400 }
  );
}

  try {
    const result = await pool.query(`
      DELETE FROM ticketing_core_v2.match
      WHERE match_id = $1
    `, [id]);

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Nie znaleziono meczu." },
        { status: 404 }
      );
    }

    return new NextResponse(null, {
      status: 204
    });

  } catch (error) {
    const dbError = error as { code?: string };

    if (
      ["23503", "23001", "23514"].includes(
        dbError.code ?? ""
      )
    ) {
      return NextResponse.json(
        {
          error: "Nie można usunąć meczu ze względu na jego status lub powiązane dane."
        },
        { status: 409 }
      );
    }

    console.error("Match DELETE error:", error);

    return NextResponse.json(
      { error: "Nie udało się usunąć meczu." },
      { status: 500 }
    );
  }
}