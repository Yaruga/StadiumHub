
"use client";

import { useEffect, useState, type FormEvent } from "react";
import MatchTable, { type Match } from "./MatchTable";
import {
  LoadingState,
  ErrorState,
  SuccessState,
} from "./Feedback";

type Stadium = {
  stadium_id: string;
  name: string;
  city: string;
};

const DEFAULT_FILTERS = {
  q: "",
  status: "",
  stadiumId: "",
  sort: "asc",
  limit: "10",
};

const MATCH_STATUSES = [
  { value: "DRAFT", label: "Wersja robocza" },
  { value: "SCHEDULED", label: "Zaplanowany" },
  { value: "COMPLETED", label: "Zakończony" },
  { value: "CANCELLED", label: "Odwołany" },
];

export default function MatchesList() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [stadiums, setStadiums] = useState<Stadium[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [retry, setRetry] = useState(0);

  const [draft, setDraft] = useState(DEFAULT_FILTERS);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  const [deletingId, setDeletingId] =
    useState<string | null>(null);

  const [deleteError, setDeleteError] = useState("");
  const [success, setSuccess] = useState("");

  const busy = loading || deletingId !== null;

  useEffect(() => {
    const controller = new AbortController();

    async function loadMatches() {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: filters.limit,
          sort: filters.sort,
        });

        if (filters.q) {
          params.set("q", filters.q);
        }

        if (filters.status) {
          params.set("status", filters.status);
        }

        if (filters.stadiumId) {
          params.set("stadium_id", filters.stadiumId);
        }

        const [response, stadiumResponse] =
          await Promise.all([
            fetch(`/api/matches?${params.toString()}`, {
              cache: "no-store",
              signal: controller.signal,
            }),

            fetch("/api/stadiums", {
              cache: "no-store",
              signal: controller.signal,
            }),
          ]);

        if (!response.ok) {
          const result = await response.json().catch(() => null);

          throw new Error(
            result?.error ||
              `Nie udało się pobrać meczów (HTTP ${response.status}).`
          );
        }

        if (!stadiumResponse.ok) {
          throw new Error(
            "Nie udało się pobrać listy stadionów."
          );
        }

        const data = (await response.json()) as Match[];

        const stadiumData =
          (await stadiumResponse.json()) as Stadium[];

        if (!controller.signal.aborted) {
          setMatches(data);
          setStadiums(stadiumData);

          setHasNextPage(
            response.headers.get("X-Has-Next-Page") === "true"
          );
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Wystąpił nieoczekiwany błąd."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadMatches();

    return () => controller.abort();
  }, [page, filters, retry]);

  function prepareLoading() {
    setLoading(true);
    setError("");
    setDeleteError("");
    setSuccess("");
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    prepareLoading();
    setPage(1);

    setFilters({
      ...draft,
      q: draft.q.trim(),
    });
  }

  function clearFilters() {
    if (busy) return;

    prepareLoading();
    setPage(1);

    setDraft({ ...DEFAULT_FILTERS });
    setFilters({ ...DEFAULT_FILTERS });
  }

  function changePage(nextPage: number) {
    if (busy || nextPage < 1) return;

    prepareLoading();
    setPage(nextPage);
  }

  function retryLoading() {
    prepareLoading();
    setRetry((previous) => previous + 1);
  }

  async function handleDelete(match: Match) {
    if (busy) return;

    const confirmed = window.confirm(
      `Czy na pewno chcesz usunąć mecz?\n\n` +
      `${match.home_team} – ${match.away_team}\n` +
      `Identyfikator: ${match.match_id}\n\n` +
      `Tej operacji nie można cofnąć.`
    );

    if (!confirmed) return;

    setDeletingId(match.match_id);
    setDeleteError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/matches/${encodeURIComponent(match.match_id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const result = await response.json().catch(() => null);

        throw new Error(
          result?.error ||
            `Nie udało się usunąć meczu (HTTP ${response.status}).`
        );
      }

      setSuccess(
        `Mecz ${match.home_team} – ${match.away_team} został usunięty.`
      );

      setLoading(true);
      setError("");

      if (matches.length === 1 && page > 1) {
        setPage((previous) => previous - 1);
      } else {
        setRetry((previous) => previous + 1);
      }
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Wystąpił błąd podczas usuwania meczu."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <section className="card shadow-sm mb-4">
        <div className="card-body p-4">
          <h2 className="h5 fw-bold mb-4">
            Wyszukiwanie i filtrowanie
          </h2>

          <form onSubmit={applyFilters}>
            <fieldset disabled={busy}>
              <div className="mb-3">
                <label htmlFor="search" className="form-label">
                  Szukaj meczu
                </label>

                <input
                  id="search"
                  type="search"
                  className="form-control"
                  placeholder="Drużyna, stadion lub miasto..."
                  value={draft.q}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      q: event.target.value,
                    })
                  }
                />
              </div>

              <div className="row g-3 mb-4">
                <div className="col-12 col-md-6 col-xl-3">
                  <label
                    htmlFor="filter-status"
                    className="form-label"
                  >
                    Status
                  </label>

                  <select
                    id="filter-status"
                    className="form-select"
                    value={draft.status}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        status: event.target.value,
                      })
                    }
                  >
                    <option value="">
                      Wszystkie statusy
                    </option>

                    {MATCH_STATUSES.map((status) => (
                      <option
                        key={status.value}
                        value={status.value}
                      >
                        {status.label} ({status.value})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-12 col-md-6 col-xl-3">
                  <label
                    htmlFor="filter-stadium"
                    className="form-label"
                  >
                    Stadion
                  </label>

                  <select
                    id="filter-stadium"
                    className="form-select"
                    value={draft.stadiumId}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        stadiumId: event.target.value,
                      })
                    }
                  >
                    <option value="">
                      Wszystkie stadiony
                    </option>

                    {stadiums.map((stadium) => (
                      <option
                        key={stadium.stadium_id}
                        value={stadium.stadium_id}
                      >
                        {stadium.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-12 col-md-6 col-xl-3">
                  <label
                    htmlFor="filter-sort"
                    className="form-label"
                  >
                    Sortowanie
                  </label>

                  <select
                    id="filter-sort"
                    className="form-select"
                    value={draft.sort}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        sort: event.target.value,
                      })
                    }
                  >
                    <option value="asc">
                      Od najwcześniejszego
                    </option>

                    <option value="desc">
                      Od najpóźniejszego
                    </option>
                  </select>
                </div>

                <div className="col-12 col-md-6 col-xl-3">
                  <label
                    htmlFor="filter-limit"
                    className="form-label"
                  >
                    Rekordy na stronie
                  </label>

                  <select
                    id="filter-limit"
                    className="form-select"
                    value={draft.limit}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        limit: event.target.value,
                      })
                    }
                  >
                    <option value="1">1</option>
                    <option value="5">5</option>
                    <option value="10">10</option>
                    <option value="20">20</option>
                  </select>
                </div>
              </div>

              <div className="d-flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="btn btn-primary"
                >
                  Zastosuj filtry
                </button>

                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={clearFilters}
                >
                  Wyczyść filtry
                </button>
              </div>
            </fieldset>
          </form>
        </div>
      </section>

      <section className="card shadow-sm">
        <div className="card-body p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <h2 className="h5 fw-bold mb-0">
              Lista meczów
            </h2>

            {!loading && !error && (
              <span className="text-secondary small">
                Liczba rekordów na stronie: {matches.length}
              </span>
            )}
          </div>

          {success && (
            <SuccessState
              message={success}
              onDismiss={() => setSuccess("")}
            />
          )}

          {deleteError && (
            <ErrorState
              title="Nie udało się usunąć meczu"
              message={deleteError}
            />
          )}

          {loading && (
            <LoadingState message="Pobieranie meczów..." />
          )}

          {!loading && error && (
            <ErrorState
              title="Błąd pobierania danych"
              message={error}
              onRetry={retryLoading}
            />
          )}

          {!loading && !error && (
            <>
              <MatchTable
                matches={matches}
                onDelete={handleDelete}
                deletingId={deletingId}
              />

              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mt-4">
                <span className="text-secondary small">
                  Strona {page}
                </span>

                <div className="btn-group">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={page === 1 || busy}
                    onClick={() => changePage(page - 1)}
                  >
                    Poprzednia
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={!hasNextPage || busy}
                    onClick={() => changePage(page + 1)}
                  >
                    Następna
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
