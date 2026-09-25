import './kanban-board.css';

function classes(...values) {
  return values.filter(Boolean).join(' ');
}

export function KanbanBoard({ label, className = '', children }) {
  return (
    <div className={classes('kanban-board', className)} role="list" aria-label={label}>
      {children}
    </div>
  );
}

export function KanbanLane({
  id,
  title,
  count,
  className = '',
  isDropTarget = false,
  empty = null,
  itemLabel = ['elemento', 'elementos'],
  children,
  ...props
}) {
  const headingId = `kanban-lane-${id}`;
  const isEmpty = count === 0;
  const [singular, plural] = itemLabel;
  const pluralTitle = plural.charAt(0).toLocaleUpperCase('es') + plural.slice(1);

  return (
    <section
      className={classes('kanban-lane', className)}
      role="listitem"
      aria-labelledby={headingId}
      data-drop-target={isDropTarget ? '' : undefined}
      data-empty={isEmpty ? '' : undefined}
      {...props}
    >
      <header className="kanban-lane-header">
        <h3 id={headingId} title={title}>{title}</h3>
        <span className="kanban-lane-count tnum" aria-label={`${count} ${count === 1 ? singular : plural}`}>{count}</span>
      </header>
      <div
        className="kanban-lane-body"
        role={isEmpty ? undefined : 'list'}
        aria-label={isEmpty ? undefined : `${pluralTitle} en ${title}`}
      >
        {children}
        {isEmpty && empty}
      </div>
    </section>
  );
}

export function KanbanCard({ className = '', ariaLabel, children, ...props }) {
  return (
    <article
      className={classes('kanban-card', className)}
      role="listitem"
      aria-label={ariaLabel}
      {...props}
    >
      {children}
    </article>
  );
}
