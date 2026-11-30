
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { Match } from "./MatchTable";

type Stadium = {
  stadium_id: string;
  name: string;
  city: string;
};

type MatchFormProps = {
  matchId?: string;
};

const MATCH_STATUSES = [
  { value: "DRAFT", label: "Wersja robocza" },
  { value: "SCHEDULED", label: "Zaplanowany" },
  { value: "COMPLETED", label: "Zakończony" },
  { value: "CANCELLED", label: "Odwołany" },
];

function toLocalDateTime(value: string) {
  const date = new Date(value);

  return new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 16);
}

async function fetchData<T>(
  url: string,
  signal: AbortSignal
): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    const result = await response.json().catch(() => null);

    throw new Error(
      result?.error ||
        `Błąd pobierania danych (HTTP ${response.status}).`
    );
  }

  return (await response.json()) as T;
}

export default function MatchForm({
  matchId,
}: MatchFormProps) {
  const router = useRouter();
  const isEdit = Boolean(matchId);

  const [stadiums, setStadiums] = useState<Stadium[]>([]);
  const [match, setMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const cancelHref = matchId
    ? `/matches/${encodeURIComponent(matchId)}`
    : "/matches";

  useEffect(() => {
    const controller = new AbortController();

    async function loadForm() {
      try {
        const [stadiumData, matchData] = await Promise.all([
          fetchData<Stadium[]>(
            "/api/stadiums",
            controller.signal
          ),

          matchId
            ? fetchData<Match>(
                `/api/matches/${encodeURIComponent(matchId)}`,
                controller.signal
              )
            : Promise.resolve(null),
        ]);

        if (!controller.signal.aborted) {
          setStadiums(stadiumData);
          setMatch(matchData);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setLoadingError(
            err instanceof Error
              ? err.message
              : "Nie udało się pobrać danych."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadForm();

    return () => controller.abort();
  }, [matchId]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving) return;

    setError("");

    const formData = new FormData(event.currentTarget);

    const stadiumId = String(
      formData.get("stadium_id") ?? ""
    );

    const homeTeam = String(
      formData.get("home_team") ?? ""
    ).trim();

    const awayTeam = String(
      formData.get("away_team") ?? ""
    ).trim();

    const startTime = String(
      formData.get("start_time") ?? ""
    );

    const status = String(
      formData.get("status") ?? "DRAFT"
    );

    if (!stadiumId || !homeTeam || !awayTeam || !startTime) {
      setError("Uzupełnij wszystkie wymagane pola.");
      return;
    }

    if (homeTeam.toLowerCase() === awayTeam.toLowerCase()) {
      setError(
        "Gospodarz i gość nie mogą być tą samą drużyną."
      );
      return;
    }

    const date = new Date(startTime);

    if (Number.isNaN(date.getTime())) {
      setError("Podaj prawidłową datę i godzinę.");
      return;
    }

    if (toLocalDateTime(date.toISOString()) !== startTime) {
      setError("Podana data lub godzina jest nieprawidłowa.");
      return;
    }

    if (
      isEdit &&
      !MATCH_STATUSES.some((item) => item.value === status)
    ) {
      setError("Wybierz prawidłowy status meczu.");
      return;
    }

    const startTimeUtc =
      match && toLocalDateTime(match.start_time) === startTime
        ? match.start_time
        : date.toISOString();

    setSaving(true);

    try {
      const url = matchId
        ? `/api/matches/${encodeURIComponent(matchId)}`
        : "/api/matches";

      const response = await fetch(url, {
        method: isEdit ? "PUT" : "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          stadium_id: stadiumId,
          home_team: homeTeam,
          away_team: awayTeam,
          start_time: startTimeUtc,
          ...(isEdit ? { status } : {}),
        }),
      });

      const result = (await response.json().catch(() => null)) as {
        match_id?: string | number;
        error?: string;
      } | null;

      if (!response.ok) {
        throw new Error(
          result?.error ||
            `Nie udało się zapisać meczu (HTTP ${response.status}).`
        );
      }

      const savedId = matchId ?? result?.match_id;

      if (!savedId) {
        throw new Error(
          "Brak identyfikatora meczu. Sprawdź listę przed ponowieniem operacji."
        );
      }

      router.push(
        `/matches/${encodeURIComponent(String(savedId))}`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Wystąpił nieoczekiwany błąd."
      );

      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="card shadow-sm">
        <div className="card-body text-center p-5" role="status">
          <div className="spinner-border text-primary" />

          <p className="mt-3 mb-0">
            Pobieranie danych formularza...
          </p>
        </div>
      </div>
    );
  }

  if (loadingError) {
    return (
      <div className="alert alert-danger" role="alert">
        <p>{loadingError}</p>

        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline-danger"
            onClick={() => window.location.reload()}
          >
            Spróbuj ponownie
          </button>

          <Link
            href="/matches"
            className="btn btn-outline-secondary"
          >
            Wróć do listy meczów
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="card shadow-sm">
      <div className="card-body p-4">
        <h2 className="h5 fw-bold mb-4">
          {isEdit ? `Edycja meczu #${matchId}` : "Dane meczu"}
        </h2>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        {stadiums.length === 0 && (
          <div className="alert alert-warning">
            Brak stadionów w systemie.
          </div>
        )}

        <form onSubmit={handleSubmit} aria-busy={saving}>
          <fieldset disabled={saving || stadiums.length === 0}>
            <div className="mb-4">
              <label htmlFor="stadium_id" className="form-label">
                Stadion
              </label>

              <select
                id="stadium_id"
                name="stadium_id"
                className="form-select"
                defaultValue={match?.stadium_id ?? ""}
                required
              >
                <option value="" disabled>
                  Wybierz stadion
                </option>

                {stadiums.map((stadium) => (
                  <option
                    key={stadium.stadium_id}
                    value={stadium.stadium_id}
                  >
                    {stadium.name} – {stadium.city}
                  </option>
                ))}
              </select>
            </div>

            <div className="row g-3 mb-4">
              <div className="col-12 col-md-6">
                <label htmlFor="home_team" className="form-label">
                  Gospodarz
                </label>

                <input
                  id="home_team"
                  name="home_team"
                  type="text"
                  className="form-control"
                  defaultValue={match?.home_team ?? ""}
                  placeholder="Nazwa drużyny gospodarzy"
                  required
                />
              </div>

              <div className="col-12 col-md-6">
                <label htmlFor="away_team" className="form-label">
                  Gość
                </label>

                <input
                  id="away_team"
                  name="away_team"
                  type="text"
                  className="form-control"
                  defaultValue={match?.away_team ?? ""}
                  placeholder="Nazwa drużyny gości"
                  required
                />
              </div>
            </div>

            <div className="mb-4">
              <label htmlFor="start_time" className="form-label">
                Data i godzina meczu
              </label>

              <input
                id="start_time"
                name="start_time"
                type="datetime-local"
                className="form-control"
                defaultValue={
                  match ? toLocalDateTime(match.start_time) : ""
                }
                required
              />

              <div className="form-text">
                Godzina według strefy czasowej urządzenia.
              </div>
            </div>

            {isEdit ? (
              <div className="mb-4">
                <label htmlFor="status" className="form-label">
                  Status meczu
                </label>

                <select
                  id="status"
                  name="status"
                  className="form-select"
                  defaultValue={match?.status ?? ""}
                  required
                >
                  <option value="" disabled>
                    Wybierz status
                  </option>

                  {MATCH_STATUSES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label} ({item.value})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="text-secondary small">
                Nowy mecz otrzyma domyślny status DRAFT.
              </p>
            )}

            <hr />

            <button type="submit" className="btn btn-primary">
              {saving
                ? "Zapisywanie..."
                : isEdit
                  ? "Zapisz zmiany"
                  : "Dodaj mecz"}
            </button>
          </fieldset>

          <div className="mt-3">
            <button
              type="button"
              className="btn btn-outline-secondary"
              disabled={saving}
              onClick={() => router.push(cancelHref)}
            >
              Anuluj
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
