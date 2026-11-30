
import type { Metadata } from "next";
import { Suspense } from "react";
import MatchForm from "@/components/MatchForm";

export const metadata: Metadata = {
  title: "Edycja meczu",
};

type EditMatchPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function EditMatchContent({
  params,
}: EditMatchPageProps) {
  const { id } = await params;

  return <MatchForm key={id} matchId={id} />;
}

export default function EditMatchPage({
  params,
}: EditMatchPageProps) {
  return (
    <>
      <h1 className="page-title">
        Edycja meczu
      </h1>

      <p className="page-description">
        Zmień dane istniejącego wydarzenia sportowego.
      </p>

      <Suspense
        fallback={
          <div className="card shadow-sm">
            <div className="card-body p-5 text-center" role="status">
              <div className="spinner-border text-primary" />

              <p className="mt-3 mb-0">
                Ładowanie formularza...
              </p>
            </div>
          </div>
        }
      >
        <EditMatchContent params={params} />
      </Suspense>
    </>
  );
}
