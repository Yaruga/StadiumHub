import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        stadium_id,
        name,
        city
      FROM ticketing_core_v2.stadium
      ORDER BY name ASC, stadium_id ASC
    `);

    return NextResponse.json(result.rows);

  } catch (error) {
    console.error("Stadiums GET error:", error);

    return NextResponse.json(
      { error: "Nie udało się pobrać stadionów." },
      { status: 500 }
    );
  }
}