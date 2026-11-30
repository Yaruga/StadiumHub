
import Link from "next/link";
import { EmptyState } from "./Feedback";

export type Match = {
  match_id: string;
  stadium_id: string;
  home_team: string;
  away_team: string;
  start_time: string;
  status: string;
  stadium_name: string;
  city: string;
};

type MatchTableProps = {
  matches: Match[];
  onDelete: (match: Match) => void;
  deletingId: string | null;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Warsaw",
  }).format(new Date(value));
}

export default function MatchTable({
  matches,
  onDelete,
  deletingId,
}: MatchTableProps) {
  if (matches.length === 0) {
    return (
      <EmptyState
        message="Nie znaleziono meczów spełniających podane kryteria."
      />
    );
  }

  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead className="table-light">
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Gospodarz</th>
            <th scope="col">Gość</th>
            <th scope="col">Termin</th>
            <th scope="col">Stadion</th>
            <th scope="col">Status</th>
            <th scope="col">Akcje</th>
          </tr>
        </thead>

        <tbody>
          {matches.map((match) => (
            <tr key={match.match_id}>
              <td>{match.match_id}</td>

              <td className="fw-semibold">
                {match.home_team}
              </td>

              <td className="fw-semibold">
                {match.away_team}
              </td>

              <td>{formatDate(match.start_time)}</td>

              <td>
                <div>{match.stadium_name}</div>

                <small className="text-secondary">
                  {match.city}
                </small>
              </td>

              <td>
                <span className="badge text-bg-secondary">
                  {match.status}
                </span>
              </td>

              <td>
                <div className="d-flex flex-wrap gap-2">
                  <Link
                    href={`/matches/${match.match_id}`}
                    className="btn btn-outline-primary btn-sm"
                  >
                    Szczegóły
                  </Link>

                  <Link
                    href={`/matches/${match.match_id}/edit`}
                    className="btn btn-outline-secondary btn-sm"
                  >
                    Edytuj
                  </Link>

                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    disabled={deletingId !== null}
                    onClick={() => onDelete(match)}
                  >
                    {deletingId === match.match_id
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
  );
}
