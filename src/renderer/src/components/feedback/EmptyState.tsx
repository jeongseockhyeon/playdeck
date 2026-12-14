export interface EmptyStateProps {
  title: string;
  description: string;
  hint?: string;
}

export function EmptyState({ title, description, hint }: EmptyStateProps): React.JSX.Element {
  return (
    <section className="empty-state" aria-label={title}>
      <h2 className="empty-state__title">{title}</h2>
      <p className="empty-state__description">{description}</p>
      {hint ? <p className="empty-state__hint">{hint}</p> : null}
    </section>
  );
}
