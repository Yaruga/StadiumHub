import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { isValidId } from "@/validators/match";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!isValidId(id)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator stadionu." },
      { status: 400 }
    );
  }

  try {
    const stadium = await pool.query(`
      SELECT stadium_id
      FROM ticketing_core_v2.stadium
      WHERE stadium_id = $1
    `, [id]);

    if (stadium.rows.length === 0) {
      return NextResponse.json(
        { error: "Nie znaleziono stadionu." },
        { status: 404 }
      );
    }

    const result = await pool.query(`
      SELECT
        s.sector_id,
        s.stadium_id,
        s.name,
        COUNT(se.seat_id)::integer AS capacity
      FROM ticketing_core_v2.sector s
      LEFT JOIN ticketing_core_v2.seat se
        ON se.sector_id = s.sector_id
        AND se.stadium_id = s.stadium_id
      WHERE s.stadium_id = $1
      GROUP BY
        s.sector_id,
        s.stadium_id,
        s.name
      ORDER BY s.name ASC
    `, [id]);

    return NextResponse.json(result.rows);

  } catch (error) {
    console.error("Sectors GET error:", error);

    return NextResponse.json(
      { error: "Nie udało się pobrać sektorów." },
      { status: 500 }
    );
  }
}