import './app-date-field.css';

export default function AppDateField({ label, value = '', onChange, min, max, isDisabled = false, className = '' }) {
  return (
    <label className={`app-date-field ${className}`.trim()}>
      <span>{label}</span>
      <input
        type="date"
        className="input tnum"
        value={value ?? ''}
        min={min}
        max={max}
        disabled={isDisabled}
        onChange={(event) => onChange?.(event.target.value || null)}
      />
    </label>
  );
}
