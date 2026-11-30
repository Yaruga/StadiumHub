
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import StatCard from "@/components/StatCard";

type Match = {
  match_id: string;
  stadium_id: string;
  home_team: string;
  away_team: string;
  start_time: string;
  status: string;
  stadium_name: string;
  city: string;
};

type Stadium = {
  stadium_id: string;
  name: string;
  city: string;
};

type TicketPool = {
  pool_id: string;
  capacity_limit: number;
  price_grosze: number;
};

type DashboardData = {
  matches: Match[];
  stadiums: Stadium[];
  pools: TicketPool[];
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Warsaw",
  }).format(new Date(value));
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
    throw new Error(
      `Nie udało się pobrać danych (HTTP ${response.status}).`
    );
  }

  return (await response.json()) as T;
}

export default function Home() {
  const [data, setData] =
    useState<DashboardData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        const [matches, stadiums] = await Promise.all([
          fetchData<Match[]>(
            "/api/matches?sort=asc&page=1&limit=5",
            controller.signal
          ),
          fetchData<Stadium[]>(
            "/api/stadiums",
            controller.signal
          ),
        ]);

        const poolLists = await Promise.all(
          matches.map((match) =>
            fetchData<TicketPool[]>(
              `/api/matches/${match.match_id}/pools`,
              controller.signal
            )
          )
        );

        if (!controller.signal.aborted) {
          setData({
            matches,
            stadiums,
            pools: poolLists.flat(),
          });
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

    void loadDashboard();

    return () => controller.abort();
  }, []);

  const totalCapacity =
    data?.pools.reduce(
      (sum, pool) => sum + pool.capacity_limit,
      0
    ) ?? 0;

  return (
    <>
      <h1 className="page-title">Panel główny</h1>

      <p className="page-description">
        Przegląd wydarzeń sportowych i pul biletowych.
      </p>

      {loading && (
        <div
          className="card shadow-sm"
          role="status"
        >
          <div className="card-body text-center p-5">
            <div className="spinner-border text-primary" />

            <p className="mt-3 mb-0">
              Pobieranie danych...
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">
          <h2 className="h5">Błąd pobierania danych</h2>

          <p>{error}</p>

          <button
            type="button"
            className="btn btn-outline-danger"
            onClick={() => window.location.reload()}
          >
            Spróbuj ponownie
          </button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          <div className="row g-3 mb-4">
            <div className="col-12 col-sm-6 col-xl-3">
              <StatCard
                title="Mecze w podglądzie"
                value={data.matches.length}
                description="Do 5 meczów z terminarza"
              />
            </div>

            <div className="col-12 col-sm-6 col-xl-3">
              <StatCard
                title="Stadiony"
                value={data.stadiums.length}
                description="Stadiony w systemie"
              />
            </div>

            <div className="col-12 col-sm-6 col-xl-3">
              <StatCard
                title="Pule biletowe"
                value={data.pools.length}
                description="Dla meczów w podglądzie"
              />
            </div>

            <div className="col-12 col-sm-6 col-xl-3">
              <StatCard
                title="Limit biletów"
                value={totalCapacity}
                description="Łączny limit widocznych pul"
              />
            </div>
          </div>

          <div className="card shadow-sm">
            <div className="card-body p-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
                <h2 className="h5 fw-bold mb-0">
                  Terminarz meczów
                </h2>

                <Link
                  href="/matches"
                  className="btn btn-outline-primary btn-sm"
                >
                  Zobacz wszystkie
                </Link>
              </div>

              {data.matches.length === 0 && (
                <div className="alert alert-info mb-0">
                  Brak meczów w systemie.
                </div>
              )}

              {data.matches.map((match) => (
                <div
                  key={match.match_id}
                  className="dashboard-match"
                >
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div>
                      <div className="match-team-name">
                        {match.home_team} – {match.away_team}
                      </div>

                      <div className="match-information mt-1">
                        {formatDate(match.start_time)}
                      </div>

                      <div className="match-information">
                        {match.stadium_name}, {match.city}
                      </div>
                    </div>

                    <span className="badge text-bg-secondary">
                      {match.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
