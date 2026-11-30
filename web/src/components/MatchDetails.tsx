"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Match } from "./MatchTable";
import TicketPools from "./TicketPools";

type MatchDetailsProps = {
  id: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Warsaw",
  }).format(new Date(value));
}

export default function MatchDetails({
  id,
}: MatchDetailsProps) {
  const [match, setMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadMatch() {
      try {
        const response = await fetch(
          `/api/matches/${encodeURIComponent(id)}`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (response.status === 404) {
          throw new Error("Nie znaleziono meczu.");
        }

        if (response.status === 400) {
          throw new Error(
            "Nieprawidłowy identyfikator meczu."
          );
        }

        if (!response.ok) {
          throw new Error(
            `Błąd pobierania danych (HTTP ${response.status}).`
          );
        }

        const data = (await response.json()) as Match;

        if (!controller.signal.aborted) {
          setMatch(data);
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

    void loadMatch();

    return () => controller.abort();
  }, [id, retry]);

  function retryLoading() {
    setLoading(true);
    setError("");
    setMatch(null);
    setRetry((previous) => previous + 1);
  }

  return (
    <>
      <div className="mb-4">
        <Link
          href="/matches"
          className="btn btn-outline-secondary"
        >
          &larr; Wróć do listy meczów
        </Link>
      </div>

      {loading && (
        <div className="card shadow-sm">
          <div
            className="card-body text-center p-5"
            role="status"
          >
            <div className="spinner-border text-primary" />

            <p className="mt-3 mb-0">
              Pobieranie szczegółów meczu...
            </p>
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="alert alert-danger" role="alert">
          <h2 className="h5">Nie udało się pobrać meczu</h2>

          <p>{error}</p>

          <button
            type="button"
            className="btn btn-outline-danger"
            onClick={retryLoading}
          >
            Spróbuj ponownie
          </button>
        </div>
      )}

      {!loading && !error && match && (
        <div className="card shadow-sm">
          <div className="card-body p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
              <div>
                <span className="text-secondary small">
                  Mecz #{match.match_id}
                </span>

                <h2 className="h4 fw-bold mt-2 mb-0">
                  {match.home_team} – {match.away_team}
                </h2>
              </div>

              <span className="badge text-bg-secondary">
                {match.status}
              </span>
            </div>

            <hr />

            <dl className="row g-4 mb-0">
              <div className="col-12 col-md-6">
                <dt className="text-secondary small">
                  Gospodarz
                </dt>
                <dd className="fw-semibold">
                  {match.home_team}
                </dd>
              </div>

              <div className="col-12 col-md-6">
                <dt className="text-secondary small">
                  Gość
                </dt>
                <dd className="fw-semibold">
                  {match.away_team}
                </dd>
              </div>

              <div className="col-12 col-md-6">
                <dt className="text-secondary small">
                  Data i godzina
                </dt>
                <dd className="fw-semibold">
                  {formatDate(match.start_time)}
                </dd>
              </div>

              <div className="col-12 col-md-6">
                <dt className="text-secondary small">
                  Stadion
                </dt>
                <dd className="fw-semibold">
                  {match.stadium_name}
                </dd>
              </div>

              <div className="col-12 col-md-6">
                <dt className="text-secondary small">
                  Miasto
                </dt>
                <dd className="fw-semibold">
                  {match.city}
                </dd>
              </div>

              <div className="col-12 col-md-6">
                <dt className="text-secondary small">
                  Status wydarzenia
                </dt>
                <dd className="fw-semibold">
                  {match.status}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {!loading && !error && match && (
        <TicketPools
          key={match.match_id}
          matchId={match.match_id}
          stadiumId={match.stadium_id}
        />
      )}
    </>
  );
}
