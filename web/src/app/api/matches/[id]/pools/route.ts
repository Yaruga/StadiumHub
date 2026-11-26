import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { isValidId } from "@/validators/match";
import { validatePoolInput } from "@/validators/pool";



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
    const match = await pool.query(`
      SELECT match_id
      FROM ticketing_core_v2.match
      WHERE match_id = $1
    `, [id]);

    if (match.rows.length === 0) {
      return NextResponse.json(
        { error: "Nie znaleziono meczu." },
        { status: 404 }
      );
    }

    const result = await pool.query(`
      SELECT
        p.pool_id,
        p.match_id,
        p.stadium_id,
        p.sector_id,
        s.name AS sector_name,
        p.price_grosze,
        p.capacity_limit
      FROM ticketing_core_v2.ticket_pool p
      JOIN ticketing_core_v2.sector s
        ON p.sector_id = s.sector_id
        AND p.stadium_id = s.stadium_id
      WHERE p.match_id = $1
      ORDER BY s.name ASC, p.pool_id ASC
    `, [id]);

    return NextResponse.json(result.rows);

  } catch (error) {
    console.error("Ticket pools GET error:", error);

    return NextResponse.json(
      { error: "Nie udało się pobrać pul biletów." },
      { status: 500 }
    );
  }
}

export async function POST(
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

  const validation = validatePoolInput(body);

  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error },
      { status: 400 }
    );
  }

  const {
    sector_id,
    price_grosze,
    capacity_limit,
  } = validation.data;

  try {
    const result = await pool.query(`
      INSERT INTO ticketing_core_v2.ticket_pool (
        match_id,
        stadium_id,
        sector_id,
        price_grosze,
        capacity_limit
      )
      SELECT
        m.match_id,
        m.stadium_id,
        $2,
        $3,
        $4
      FROM ticketing_core_v2.match m
      WHERE m.match_id = $1
      RETURNING
        pool_id,
        match_id,
        stadium_id,
        sector_id,
        price_grosze,
        capacity_limit
    `, [
      id,
      sector_id,
      price_grosze,
      capacity_limit
    ]);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Nie znaleziono meczu." },
        { status: 404 }
      );
    }

    return NextResponse.json(result.rows[0], {
      status: 201
    });

  } catch (error) {
    const dbError = error as { code?: string };

    if (dbError.code === "23503") {
      return NextResponse.json(
        { error: "Sektor nie istnieje lub należy do innego stadionu." },
        { status: 400 }
      );
    }

    if (dbError.code === "23505") {
      return NextResponse.json(
        { error: "Pula dla tego meczu i sektora już istnieje." },
        { status: 409 }
      );
    }

    if (dbError.code === "23514") {
      return NextResponse.json(
        { error: "Limit puli przekracza pojemność sektora lub narusza reguły systemu." },
        { status: 409 }
      );
    }

    console.error("Ticket pool POST error:", error);

    return NextResponse.json(
      { error: "Nie udało się utworzyć puli biletów." },
      { status: 500 }
    );
  }
}