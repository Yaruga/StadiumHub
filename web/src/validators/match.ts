export const MATCH_STATUSES = [
  "DRAFT",
  "SCHEDULED",
  "COMPLETED",
  "CANCELLED",
];

export function isValidId(id: unknown): id is string {
  return (
    typeof id === "string" &&
    /^[1-9]\d{0,18}$/.test(id) &&
    BigInt(id) <= BigInt("9223372036854775807")
  );
}

export function validateMatchInput(
  body: unknown,
  requireStatus = false
) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return {
      ok: false as const,
      error: "Brak poprawnych danych.",
    };
  }

  const input = body as Record<string, unknown>;

  const stadium_id =
    typeof input.stadium_id === "number" &&
    Number.isSafeInteger(input.stadium_id)
      ? String(input.stadium_id)
      : input.stadium_id;

  const { home_team, away_team, start_time } = input;

  if (
    !isValidId(stadium_id) ||
    typeof home_team !== "string" ||
    typeof away_team !== "string" ||
    !home_team.trim() ||
    !away_team.trim()
  ) {
    return {
      ok: false as const,
      error: "Uzupełnij poprawnie wymagane pola.",
    };
  }

  if (
    home_team.trim().toLowerCase() ===
    away_team.trim().toLowerCase()
  ) {
    return {
      ok: false as const,
      error: "Drużyny muszą być różne.",
    };
  }

  if (
    typeof start_time !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(start_time) ||
    Number.isNaN(Date.parse(start_time)) ||
    new Date(start_time).toISOString() !== start_time
  ) {
    return {
      ok: false as const,
      error: "Nieprawidłowy termin meczu. Użyj formatu ISO UTC.",
    };
  }

  const status = requireStatus ? input.status : "DRAFT";

  if (
    typeof status !== "string" ||
    !MATCH_STATUSES.includes(status)
  ) {
    return {
      ok: false as const,
      error: "Nieprawidłowy status meczu.",
    };
  }

  return {
    ok: true as const,
    data: {
      stadium_id,
      home_team: home_team.trim(),
      away_team: away_team.trim(),
      start_time,
      status,
    },
  };
}