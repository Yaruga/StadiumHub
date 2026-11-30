
import { test, expect } from "@playwright/test";

test("T01 - Polaczenie aplikacji z baza testowa", async ({
  request,
}) => {
  const response = await request.get("/api/health");

  expect(response.status()).toBe(200);

  const data = await response.json();

  expect(data.status).toBe("ok");
  expect(data.database).toBe("connected");

  const stadiumsResponse = await request.get("/api/stadiums");

  expect(stadiumsResponse.status()).toBe(200);

  const stadiums = await stadiumsResponse.json();

  expect(stadiums).toContainEqual(
    expect.objectContaining({
      stadium_id: "1",
      name: "StadiumHub Arena",
    })
  );
});
