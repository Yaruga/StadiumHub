
import type { Metadata } from "next";
import { Suspense } from "react";
import MatchDetails from "@/components/MatchDetails";

export const metadata: Metadata = {
  title: "Szczegóły meczu",
};

type MatchPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function MatchContent({
  params,
}: MatchPageProps) {
  const { id } = await params;

  return <MatchDetails key={id} id={id} />;
}

export default function MatchPage({
  params,
}: MatchPageProps) {
  return (
    <>
      <h1 className="page-title">
        Szczegóły meczu
      </h1>

      <p className="page-description">
        Informacje dotyczące wydarzenia sportowego.
      </p>

      <Suspense
        fallback={
          <div className="card shadow-sm">
            <div className="card-body p-5 text-center" role="status">
              <div className="spinner-border text-primary" />

              <p className="mt-3 mb-0">
                Ładowanie strony...
              </p>
            </div>
          </div>
        }
      >
        <MatchContent params={params} />
      </Suspense>
    </>
  );
}
