
import { test, expect, type APIRequestContext } from "@playwright/test";
import { randomUUID, randomInt } from "node:crypto";

const STADIUM_ID = "1";

function newMatch() {
  const suffix = randomUUID().slice(0, 8);

  const startTime = new Date(
    Date.UTC(2030, 0, 1) +
      randomInt(0, 365 * 86400) * 1000
  ).toISOString();

  return {
    stadium_id: STADIUM_ID,
    home_team: `Test A ${suffix}`,
    away_team: `Test B ${suffix}`,
    start_time: startTime,
    status: "DRAFT",
  };
}

async function cleanupMatch(
  request: APIRequestContext,
  id: string
) {
  const response = await request.delete(
    `/api/matches/${id}`
  );

  expect([204, 404]).toContain(response.status());
}

async function withMatch(
  request: APIRequestContext,
  run: (
    id: string,
    data: ReturnType<typeof newMatch>
  ) => Promise<void>
) {
  const data = newMatch();

  const response = await request.post("/api/matches", {
    data,
  });

  expect(response.ok()).toBeTruthy();

  const created = await response.json();
  const id = String(created.match_id);

  expect(id).toMatch(/^[1-9]\d*$/);

  try {
    expect(response.status()).toBe(201);

    await run(id, data);
  } finally {
    await cleanupMatch(request, id);
  }
}

// Kontrola srodowiska przed kazdym testem

test.beforeEach(async ({ request, baseURL }) => {
  expect(baseURL).toBe("http://127.0.0.1:3010");

  const response = await request.get("/api/stadiums");

  expect(response.status()).toBe(200);

  const stadiums = await response.json();

  expect(stadiums).toEqual([
    expect.objectContaining({
      stadium_id: STADIUM_ID,
      name: "StadiumHub Arena",
    }),
  ]);
});

// T02 - Pobieranie listy meczow

test("T02 - Pobieranie listy meczow", async ({
  request,
}) => {
  const response = await request.get("/api/matches");

  expect(response.status()).toBe(200);

  const matches = await response.json();

  expect(Array.isArray(matches)).toBeTruthy();
  expect(matches.length).toBeGreaterThan(0);

  expect(matches).toContainEqual(
    expect.objectContaining({
      match_id: "1",
      stadium_id: STADIUM_ID,
      home_team: "Klub A",
      away_team: "Klub B",
    })
  );
});

// T03 - Dodawanie meczu

test("T03 - Dodawanie meczu", async ({ request }) => {
  await withMatch(request, async (id, data) => {
    const response = await request.get(
      `/api/matches/${id}`
    );

    expect(response.status()).toBe(200);

    const match = await response.json();

    expect(match).toMatchObject({
      match_id: id,
      stadium_id: STADIUM_ID,
      home_team: data.home_team,
      away_team: data.away_team,
      start_time: data.start_time,
      status: "DRAFT",
    });
  });
});

// T04 - Edytowanie meczu

test("T04 - Edytowanie meczu", async ({ request }) => {
  await withMatch(request, async (id, data) => {
    const updatedData = {
      ...data,
      away_team: `Test C ${randomUUID().slice(0, 8)}`,
    };

    const response = await request.put(
      `/api/matches/${id}`,
      {
        data: updatedData,
      }
    );

    expect(response.status()).toBe(200);

    const check = await request.get(
      `/api/matches/${id}`
    );

    expect(check.status()).toBe(200);

    const match = await check.json();

    expect(match.away_team).toBe(
      updatedData.away_team
    );
  });
});

// T05 - Usuwanie meczu

test("T05 - Usuwanie meczu", async ({ request }) => {
  await withMatch(request, async (id) => {
    const response = await request.delete(
      `/api/matches/${id}`
    );

    expect(response.status()).toBe(204);

    const check = await request.get(
      `/api/matches/${id}`
    );

    expect(check.status()).toBe(404);
  });
});

// T06 - Negatywny test walidacji

test("T06 - Odrzucenie identycznych druzyn", async ({
  request,
}) => {
  const data = newMatch();

  const response = await request.post("/api/matches", {
    data: {
      ...data,
      away_team: data.home_team,
    },
  });

  // Sprzatanie w razie nieoczekiwanego
  // zaakceptowania nieprawidlowych danych.

  if (response.ok()) {
    const created = await response.json();
    const id = String(created.match_id);

    if (/^[1-9]\d*$/.test(id)) {
      await cleanupMatch(request, id);
    }
  }

  expect(response.status()).toBe(400);

  const result = await response.json();

  expect(result.error).toEqual(expect.any(String));
});
