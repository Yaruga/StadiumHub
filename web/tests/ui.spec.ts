
import { test, expect } from "@playwright/test";

// T10 - Nawigacja i szczegoly meczu

test("T10 - Nawigacja i szczegoly meczu", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "Panel główny",
      exact: true,
    })
  ).toBeVisible();

  await page.getByRole("link", {
    name: "Mecze",
    exact: true,
  }).click();

  await expect(page).toHaveURL(/\/matches$/);

  await expect(
    page.getByRole("heading", {
      name: "Zarządzanie meczami",
    })
  ).toBeVisible();

  const matchRow = page
    .getByRole("row")
    .filter({ hasText: "Klub B" });

  await expect(matchRow).toBeVisible();

  await matchRow.getByRole("link", {
    name: "Szczegóły",
  }).click();

  await expect(page).toHaveURL(/\/matches\/1$/);

  await expect(
    page.getByRole("heading", {
      name: "Szczegóły meczu",
    })
  ).toBeVisible();

  await expect(
    page.getByText(/Klub A\s*[–-]\s*Klub B/)
  ).toBeVisible();
});

// T11 - Wyszukiwanie meczow

test("T11 - Wyszukiwanie meczow przez interfejs", async ({
  page,
}) => {
  await page.goto("/matches");

  const rowB = page
    .getByRole("row")
    .filter({ hasText: "Klub B" });

  const rowC = page
    .getByRole("row")
    .filter({ hasText: "Klub C" });

  await expect(rowB).toBeVisible();
  await expect(rowC).toBeVisible();

  await page.getByPlaceholder(
    "Drużyna, stadion lub miasto..."
  ).fill("Klub B");

  await page.getByRole("button", {
    name: "Zastosuj filtry",
  }).click();

  await expect(rowB).toBeVisible();
  await expect(rowC).toHaveCount(0);

  await page.getByRole("button", {
    name: "Wyczyść filtry",
  }).click();

  await expect(rowB).toBeVisible();
  await expect(rowC).toBeVisible();
});

// T12 - Walidacja pustego formularza

test("T12 - Walidacja pustego formularza", async ({
  page,
}) => {
  await page.goto("/matches/new");

  const form = page.locator("form");

  await expect(form).toBeVisible();

  const submitButton = form.locator(
    'button[type="submit"]'
  );

  await expect(submitButton).toBeEnabled();

  const isValid = await form.evaluate(
    (element) =>
      (element as HTMLFormElement).checkValidity()
  );

  expect(isValid).toBe(false);

  await submitButton.click();

  await expect(page).toHaveURL(
    /\/matches\/new$/
  );

  await expect(
    form.locator(
      "input:invalid, select:invalid, textarea:invalid"
    ).first()
  ).toBeVisible();
});
