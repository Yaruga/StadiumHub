
import type { Metadata } from "next";
import MatchForm from "@/components/MatchForm";

export const metadata: Metadata = {
  title: "Dodaj mecz",
};

export default function NewMatchPage() {
  return (
    <>
      <h1 className="page-title">
        Dodaj mecz
      </h1>

      <p className="page-description">
        Utwórz nowe wydarzenie sportowe.
      </p>

      <MatchForm />
    </>
  );
}
