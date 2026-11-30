
import type { Metadata } from "next";
import Link from "next/link";
import MatchesList from "@/components/MatchesList";

export const metadata: Metadata = {
  title: "Mecze",
};

export default function MatchesPage() {
  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
        <div>
          <h1 className="page-title">
            Zarządzanie meczami
          </h1>

          <p className="page-description">
            Lista wydarzeń sportowych w systemie.
          </p>
        </div>

        <Link
          href="/matches/new"
          className="btn btn-primary"
        >
          + Dodaj mecz
        </Link>
      </div>

      <MatchesList />
    </>
  );
}
