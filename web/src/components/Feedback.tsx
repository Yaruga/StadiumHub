
"use client";

type LoadingStateProps = {
  message?: string;
};

type ErrorStateProps = {
  title?: string;
  message: string;
  onRetry?: () => void;
};

type EmptyStateProps = {
  message: string;
};

type SuccessStateProps = {
  message: string;
  onDismiss?: () => void;
};

export function LoadingState({
  message = "Pobieranie danych...",
}: LoadingStateProps) {
  return (
    <div
      className="text-center py-5"
      role="status"
      aria-live="polite"
    >
      <div
        className="spinner-border text-primary"
        aria-hidden="true"
      />

      <p className="text-secondary mt-3 mb-0">
        {message}
      </p>
    </div>
  );
}

export function ErrorState({
  title = "Wystąpił błąd",
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="alert alert-danger" role="alert">
      <h3 className="h6 fw-bold">{title}</h3>

      <p className={onRetry ? "mb-3" : "mb-0"}>
        {message}
      </p>

      {onRetry && (
        <button
          type="button"
          className="btn btn-outline-danger"
          onClick={onRetry}
        >
          Spróbuj ponownie
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  message,
}: EmptyStateProps) {
  return (
    <div
      className="alert alert-info mb-0"
      role="status"
    >
      {message}
    </div>
  );
}

export function SuccessState({
  message,
  onDismiss,
}: SuccessStateProps) {
  return (
    <div
      className="alert alert-success d-flex justify-content-between align-items-center gap-3"
      role="status"
    >
      <span>{message}</span>

      {onDismiss && (
        <button
          type="button"
          className="btn-close"
          aria-label="Zamknij komunikat"
          onClick={onDismiss}
        />
      )}
    </div>
  );
}
