
import { test, expect } from "@playwright/test";

test("T09 - Wyszukiwanie i filtrowanie meczow", async ({
  request,
}) => {
  const response = await request.get("/api/matches", {
    params: {
      q: "Klub B",
      status: "DRAFT",
      stadium_id: "1",
      sort: "asc",
      page: "1",
      limit: "10",
    },
  });

  expect(response.status()).toBe(200);

  const matches = await response.json();

  expect(matches).toHaveLength(1);

  expect(matches[0]).toMatchObject({
    match_id: "1",
    stadium_id: "1",
    home_team: "Klub A",
    away_team: "Klub B",
    status: "DRAFT",
  });

  expect(response.headers()["x-page"]).toBe("1");
  expect(response.headers()["x-limit"]).toBe("10");
  expect(response.headers()["x-has-next-page"]).toBe(
    "false"
  );

  // Wyszukiwanie bez wynikow

  const emptyResponse = await request.get(
    "/api/matches",
    {
      params: {
        q: "XYZ123",
      },
    }
  );

  expect(emptyResponse.status()).toBe(200);
  expect(await emptyResponse.json()).toEqual([]);
});
