
import {
  test,
  expect,
  type APIRequestContext,
} from "@playwright/test";

import { randomUUID, randomInt } from "node:crypto";

const STADIUM_ID = "1";
const SECTOR_ID = "1";

async function withTestMatch(
  request: APIRequestContext,
  run: (matchId: string) => Promise<void>
) {
  const suffix = randomUUID().slice(0, 8);

  const startTime = new Date(
    Date.UTC(2031, 0, 1) +
      randomInt(0, 365 * 86400) * 1000
  ).toISOString();

  const response = await request.post("/api/matches", {
    data: {
      stadium_id: STADIUM_ID,
      home_team: `Pool Test A ${suffix}`,
      away_team: `Pool Test B ${suffix}`,
      start_time: startTime,
      status: "DRAFT",
    },
  });

  expect(response.status()).toBe(201);

  const match = await response.json();
  const matchId = String(match.match_id);

  expect(matchId).toMatch(/^[1-9]\d*$/);

  try {
    await run(matchId);
  } finally {
    const poolsResponse = await request.get(
      `/api/matches/${matchId}/pools`
    );

    expect(poolsResponse.status()).toBe(200);

    const pools = (await poolsResponse.json()) as {
      pool_id: string;
    }[];

    for (const pool of pools) {
      const deleted = await request.delete(
        `/api/pools/${pool.pool_id}`
      );

      expect(deleted.status()).toBe(204);
    }

    const deletedMatch = await request.delete(
      `/api/matches/${matchId}`
    );

    expect(deletedMatch.status()).toBe(204);
  }
}

// Kontrola srodowiska testowego

test.beforeEach(async ({ request, baseURL }) => {
  expect(baseURL).toBe("http://127.0.0.1:3010");

  const stadiumsResponse = await request.get(
    "/api/stadiums"
  );

  expect(stadiumsResponse.status()).toBe(200);

  expect(await stadiumsResponse.json()).toEqual([
    expect.objectContaining({
      stadium_id: STADIUM_ID,
      name: "StadiumHub Arena",
    }),
  ]);

  const sectorsResponse = await request.get(
    `/api/stadiums/${STADIUM_ID}/sectors`
  );

  expect(sectorsResponse.status()).toBe(200);

  expect(await sectorsResponse.json()).toContainEqual(
    expect.objectContaining({
      sector_id: SECTOR_ID,
      name: "A",
      capacity: 10,
    })
  );
});

// T07 - Dodawanie puli biletowej

test("T07 - Dodawanie puli biletowej", async ({
  request,
}) => {
  await withTestMatch(request, async (matchId) => {
    const response = await request.post(
      `/api/matches/${matchId}/pools`,
      {
        data: {
          sector_id: SECTOR_ID,
          price_grosze: 5000,
          capacity_limit: 8,
        },
      }
    );

    expect(response.status()).toBe(201);

    const pool = await response.json();

    const check = await request.get(
      `/api/pools/${pool.pool_id}`
    );

    expect(check.status()).toBe(200);

    expect(await check.json()).toMatchObject({
      match_id: matchId,
      sector_id: SECTOR_ID,
      price_grosze: 5000,
      capacity_limit: 8,
    });
  });
});

// T08 - Negatywny test pojemnosci sektora

test("T08 - Odrzucenie zbyt duzego limitu miejsc", async ({
  request,
}) => {
  await withTestMatch(request, async (matchId) => {
    const response = await request.post(
      `/api/matches/${matchId}/pools`,
      {
        data: {
          sector_id: SECTOR_ID,
          price_grosze: 5000,
          capacity_limit: 15,
        },
      }
    );

    expect(response.status()).toBe(409);

    const result = await response.json();

    expect(result.error).toEqual(expect.any(String));

    const check = await request.get(
      `/api/matches/${matchId}/pools`
    );

    expect(check.status()).toBe(200);
    expect(await check.json()).toEqual([]);
  });
});
