
type StatCardProps = {
  title: string;
  value: number | string;
  description: string;
};

export default function StatCard({
  title,
  value,
  description,
}: StatCardProps) {
  return (
    <div className="card shadow-sm h-100 dashboard-stat">
      <div className="card-body p-4">
        <h2 className="stat-title">{title}</h2>

        <div className="stat-value">{value}</div>

        <p className="stat-description mb-0">
          {description}
        </p>
      </div>
    </div>
  );
}
