
"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  LoadingState,
  ErrorState,
  EmptyState,
  SuccessState,
} from "./Feedback";

type TicketPool = {
  pool_id: string;
  match_id: string;
  stadium_id: string;
  sector_id: string;
  sector_name: string;
  price_grosze: number;
  capacity_limit: number;
};

type Sector = {
  sector_id: string;
  stadium_id: string;
  name: string;
  capacity: number;
};

type TicketPoolsProps = {
  matchId: string;
  stadiumId: string;
};

function formatPrice(grosze: number) {
  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN",
  }).format(grosze / 100);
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

export default function TicketPools({
  matchId,
  stadiumId,
}: TicketPoolsProps) {
  const [pools, setPools] = useState<TicketPool[]>([]);
  const [sectors, setSectors] = useState<Sector[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [deletingId, setDeletingId] =
    useState<string | null>(null);

  const [sectorId, setSectorId] = useState("");
  const [price, setPrice] = useState("");
  const [capacity, setCapacity] = useState("");

  const isEditing = editingId !== null;
  const busy = saving || deletingId !== null || loading;

  useEffect(() => {
    const controller = new AbortController();

    async function loadPools() {
      try {
        const [poolData, sectorData] = await Promise.all([
          fetchData<TicketPool[]>(
            `/api/matches/${encodeURIComponent(matchId)}/pools`,
            controller.signal
          ),
          fetchData<Sector[]>(
            `/api/stadiums/${encodeURIComponent(stadiumId)}/sectors`,
            controller.signal
          ),
        ]);

        if (!controller.signal.aborted) {
          setPools(poolData);
          setSectors(sectorData);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setLoadingError(
            err instanceof Error
              ? err.message
              : "Nie udało się pobrać pul biletowych."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadPools();

    return () => controller.abort();
  }, [matchId, stadiumId, refresh]);

  const availableSectors = sectors.filter(
    (sector) =>
      !pools.some(
        (pool) => pool.sector_id === sector.sector_id
      )
  );

  const selectedSector = sectors.find(
    (sector) => sector.sector_id === sectorId
  );

  const totalCapacity = pools.reduce(
    (sum, pool) => sum + pool.capacity_limit,
    0
  );

  function reloadPools() {
    setLoading(true);
    setLoadingError("");
    setRefresh((previous) => previous + 1);
  }

  function resetForm() {
    setEditingId(null);
    setSectorId("");
    setPrice("");
    setCapacity("");
  }

  function startEditing(pool: TicketPool) {
    setEditingId(pool.pool_id);
    setSectorId(pool.sector_id);
    setPrice((pool.price_grosze / 100).toFixed(2));
    setCapacity(String(pool.capacity_limit));
    setError("");
    setSuccess("");
  }

  function cancelEditing() {
    resetForm();
    setError("");
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy) return;

    setError("");
    setSuccess("");

    const normalizedPrice = price.trim().replace(",", ".");
    const capacityLimit = Number(capacity);

    if (
      !selectedSector ||
      (!isEditing &&
        !availableSectors.some(
          (sector) => sector.sector_id === sectorId
        ))
    ) {
      setError("Wybierz prawidłowy sektor.");
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(normalizedPrice)) {
      setError("Podaj prawidłową cenę biletu.");
      return;
    }

    const priceGrosze = Math.round(
      Number(normalizedPrice) * 100
    );

    if (
      !Number.isSafeInteger(priceGrosze) ||
      priceGrosze < 0 ||
      priceGrosze > 2147483647
    ) {
      setError("Cena jest poza dozwolonym zakresem.");
      return;
    }

    if (
      !Number.isInteger(capacityLimit) ||
      capacityLimit < 1 ||
      capacityLimit > selectedSector.capacity
    ) {
      setError(
        `Limit musi wynosić od 1 do ${selectedSector.capacity}.`
      );
      return;
    }

    setSaving(true);

    try {
      const url = editingId
        ? `/api/pools/${encodeURIComponent(editingId)}`
        : `/api/matches/${encodeURIComponent(matchId)}/pools`;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          ...(!isEditing ? { sector_id: sectorId } : {}),
          price_grosze: priceGrosze,
          capacity_limit: capacityLimit,
        }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);

        throw new Error(
          result?.error ||
            `Nie udało się zapisać puli (HTTP ${response.status}).`
        );
      }

      setSuccess(
        isEditing
          ? "Pula biletowa została zaktualizowana."
          : "Pula biletowa została dodana."
      );

      resetForm();
      reloadPools();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Wystąpił błąd podczas zapisywania."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(pool: TicketPool) {
    if (busy) return;

    const confirmed = window.confirm(
      `Czy na pewno chcesz usunąć pulę biletową?\n\n` +
      `Sektor: ${pool.sector_name}\n` +
      `Cena: ${formatPrice(pool.price_grosze)}\n` +
      `Limit miejsc: ${pool.capacity_limit}\n\n` +
      `Tej operacji nie można cofnąć.`
    );

    if (!confirmed) return;

    setDeletingId(pool.pool_id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/pools/${encodeURIComponent(pool.pool_id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const result = await response.json().catch(() => null);

        throw new Error(
          result?.error ||
            `Nie udało się usunąć puli (HTTP ${response.status}).`
        );
      }

      setSuccess(
        `Pula biletowa sektora ${pool.sector_name} została usunięta.`
      );

      resetForm();
      reloadPools();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Wystąpił błąd podczas usuwania."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="card shadow-sm mt-4">
      <div className="card-body p-4">
        <h2 className="h5 fw-bold mb-4">
          Pule biletowe
        </h2>

        {success && (
          <SuccessState
            message={success}
            onDismiss={() => setSuccess("")}
          />
        )}

        {error && (
          <ErrorState message={error} />
        )}

        {loading ? (
          <LoadingState message="Pobieranie pul biletowych..." />
        ) : loadingError ? (
          <ErrorState
            title="Błąd pobierania pul biletowych"
            message={loadingError}
            onRetry={reloadPools}
          />
        ) : (
          <>
            <div className="row g-3 mb-4">
              <div className="col-6">
                <div className="border rounded p-3">
                  <div className="text-secondary small">
                    Liczba pul
                  </div>

                  <div className="fs-3 fw-bold">
                    {pools.length}
                  </div>
                </div>
              </div>

              <div className="col-6">
                <div className="border rounded p-3">
                  <div className="text-secondary small">
                    Łączny limit biletów
                  </div>

                  <div className="fs-3 fw-bold">
                    {totalCapacity}
                  </div>
                </div>
              </div>
            </div>

            {pools.length === 0 ? (
              <EmptyState
                message="Nie utworzono jeszcze żadnych pul biletowych."
              />
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th scope="col">ID</th>
                      <th scope="col">Sektor</th>
                      <th scope="col">Cena biletu</th>
                      <th scope="col">Limit miejsc</th>
                      <th scope="col">Akcje</th>
                    </tr>
                  </thead>

                  <tbody>
                    {pools.map((pool) => (
                      <tr
                        key={pool.pool_id}
                        className={
                          editingId === pool.pool_id
                            ? "table-primary"
                            : ""
                        }
                      >
                        <td>{pool.pool_id}</td>
                        <td>{pool.sector_name}</td>
                        <td>{formatPrice(pool.price_grosze)}</td>
                        <td>{pool.capacity_limit}</td>

                        <td>
                          <div className="d-flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm"
                              disabled={busy}
                              onClick={() => startEditing(pool)}
                            >
                              Edytuj
                            </button>

                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              disabled={busy}
                              onClick={() => handleDelete(pool)}
                            >
                              {deletingId === pool.pool_id
                                ? "Usuwanie..."
                                : "Usuń"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <hr className="my-4" />

            <h3 className="h6 fw-bold mb-3">
              {isEditing
                ? `Edycja puli #${editingId}`
                : "Dodaj pulę biletową"}
            </h3>

            {!isEditing && availableSectors.length === 0 ? (
              <div className="alert alert-info mb-0">
                Brak sektorów dostępnych do utworzenia
                kolejnej puli.
              </div>
            ) : (
              <form onSubmit={handleSubmit} aria-busy={busy}>
                <fieldset disabled={busy}>
                  <div className="row g-3 mb-3">
                    <div className="col-12 col-md-4">
                      <label
                        htmlFor="pool-sector"
                        className="form-label"
                      >
                        Sektor
                      </label>

                      <select
                        id="pool-sector"
                        className="form-select"
                        value={sectorId}
                        disabled={isEditing}
                        onChange={(event) =>
                          setSectorId(event.target.value)
                        }
                        required
                      >
                        <option value="">
                          Wybierz sektor
                        </option>

                        {(isEditing
                          ? sectors
                          : availableSectors
                        ).map((sector) => (
                          <option
                            key={sector.sector_id}
                            value={sector.sector_id}
                          >
                            {sector.name} – {sector.capacity} miejsc
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-12 col-md-4">
                      <label
                        htmlFor="pool-price"
                        className="form-label"
                      >
                        Cena biletu (PLN)
                      </label>

                      <input
                        id="pool-price"
                        type="text"
                        inputMode="decimal"
                        className="form-control"
                        value={price}
                        placeholder="50,00"
                        onChange={(event) =>
                          setPrice(event.target.value)
                        }
                        required
                      />
                    </div>

                    <div className="col-12 col-md-4">
                      <label
                        htmlFor="pool-capacity"
                        className="form-label"
                      >
                        Limit miejsc
                      </label>

                      <input
                        id="pool-capacity"
                        type="number"
                        min={1}
                        max={selectedSector?.capacity}
                        step={1}
                        className="form-control"
                        value={capacity}
                        onChange={(event) =>
                          setCapacity(event.target.value)
                        }
                        required
                      />

                      {selectedSector && (
                        <div className="form-text">
                          Maksymalnie {selectedSector.capacity} miejsc.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="btn btn-primary"
                    >
                      {saving
                        ? "Zapisywanie..."
                        : isEditing
                          ? "Zapisz zmiany"
                          : "+ Dodaj pulę"}
                    </button>

                    {isEditing && (
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={cancelEditing}
                      >
                        Anuluj
                      </button>
                    )}
                  </div>
                </fieldset>
              </form>
            )}
          </>
        )}
      </div>
    </section>
  );
}
