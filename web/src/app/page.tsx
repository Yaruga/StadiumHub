export default function Home() {
  return (
    <main className="container py-5">
      <div className="card shadow-sm">
        <div className="card-body p-4">
          <h1 className="text-primary fw-bold">
            StadiumHub
          </h1>

          <h2 className="h5 mb-4">
            System sprzedaży i zarządzania biletami
            na mecze piłki nożnej
          </h2>

          <div className="alert alert-success">
            Aplikacja działa prawidłowo.
          </div>

          <p>
            Panel zarządzania wydarzeniami sportowymi
            i pulami biletów.
          </p>

          <button className="btn btn-primary" disabled>
            Zarządzaj meczami
          </button>
        </div>
      </div>
    </main>
  );
}