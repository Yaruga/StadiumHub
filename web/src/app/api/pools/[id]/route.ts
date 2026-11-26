
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { isValidId } from "@/validators/match";
import { validatePoolUpdate } from "@/validators/pool";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET - pobieranie szczegolow puli

export async function GET(
  request: Request,
  { params }: RouteContext
) {
  const { id } = await params;

  if (!isValidId(id)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator puli." },
      { status: 400 }
    );
  }

  try {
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
      WHERE p.pool_id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Nie znaleziono puli biletów." },
        { status: 404 }
      );
    }

    return NextResponse.json(result.rows[0]);

  } catch (error) {
    console.error("Pool GET error:", error);

    return NextResponse.json(
      { error: "Nie udało się pobrać puli." },
      { status: 500 }
    );
  }
}

// PUT - edycja ceny i limitu

export async function PUT(
  request: Request,
  { params }: RouteContext
) {
  const { id } = await params;

  if (!isValidId(id)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator puli." },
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

  const validation = validatePoolUpdate(body);

  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error },
      { status: 400 }
    );
  }

  const { price_grosze, capacity_limit } =
    validation.data;

  try {
    const result = await pool.query(`
      UPDATE ticketing_core_v2.ticket_pool
      SET
        price_grosze = $1,
        capacity_limit = $2
      WHERE pool_id = $3
      RETURNING
        pool_id,
        match_id,
        stadium_id,
        sector_id,
        price_grosze,
        capacity_limit
    `, [
      price_grosze,
      capacity_limit,
      id
    ]);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Nie znaleziono puli biletów." },
        { status: 404 }
      );
    }

    return NextResponse.json(result.rows[0]);

  } catch (error) {
    const dbError = error as { code?: string };

    if (dbError.code === "23514") {
      return NextResponse.json(
        {
          error: "Nowy limit puli narusza reguły pojemności."
        },
        { status: 409 }
      );
    }

    console.error("Pool PUT error:", error);

    return NextResponse.json(
      { error: "Nie udało się edytować puli." },
      { status: 500 }
    );
  }
}

// DELETE - usuwanie puli

export async function DELETE(
  request: Request,
  { params }: RouteContext
) {
  const { id } = await params;

  if (!isValidId(id)) {
    return NextResponse.json(
      { error: "Nieprawidłowy identyfikator puli." },
      { status: 400 }
    );
  }

  try {
    const result = await pool.query(`
      DELETE FROM ticketing_core_v2.ticket_pool
      WHERE pool_id = $1
    `, [id]);

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Nie znaleziono puli biletów." },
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
          error: "Nie można usunąć puli posiadającej powiązane dane."
        },
        { status: 409 }
      );
    }

    console.error("Pool DELETE error:", error);

    return NextResponse.json(
      { error: "Nie udało się usunąć puli." },
      { status: 500 }
    );
  }
}
