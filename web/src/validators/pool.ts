import { isValidId } from "./match";

export function validatePoolUpdate(body: unknown) {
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
  const { price_grosze, capacity_limit } = input;

  if (
    typeof price_grosze !== "number" ||
    !Number.isInteger(price_grosze) ||
    price_grosze < 0 ||
    price_grosze > 2147483647
  ) {
    return {
      ok: false as const,
      error: "Nieprawidłowa cena biletu.",
    };
  }

  if (
    typeof capacity_limit !== "number" ||
    !Number.isInteger(capacity_limit) ||
    capacity_limit <= 0 ||
    capacity_limit > 2147483647
  ) {
    return {
      ok: false as const,
      error: "Nieprawidłowy limit puli.",
    };
  }

  return {
    ok: true as const,
    data: {
      price_grosze,
      capacity_limit,
    },
  };
}

export function validatePoolInput(body: unknown) {
  const validation = validatePoolUpdate(body);

  if (!validation.ok) {
    return validation;
  }

  const input = body as Record<string, unknown>;

  const sector_id =
    typeof input.sector_id === "number" &&
    Number.isSafeInteger(input.sector_id)
      ? String(input.sector_id)
      : input.sector_id;

  if (!isValidId(sector_id)) {
    return {
      ok: false as const,
      error: "Nieprawidłowy identyfikator sektora.",
    };
  }

  return {
    ok: true as const,
    data: {
      sector_id,
      ...validation.data,
    },
  };
}