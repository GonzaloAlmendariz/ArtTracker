export function activityFieldLabel(field, activity) {
  const source = activity.row ? `fila ${activity.row}` : `registro ${activity.key}`;
  return `${field} de la actividad, ${source}`;
}

export function activityFieldValidity(activity) {
  const invertedRange = Boolean(activity.start && activity.end && activity.end < activity.start);
  return {
    name: Boolean(activity.name?.trim()),
    phase: Boolean(activity.phase),
    start: Boolean(activity.start) && !invertedRange,
    end: Boolean(activity.end) && !invertedRange,
  };
}
