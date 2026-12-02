import { ChevronDown } from "lucide-react";
import { useId, type CSSProperties, type InputHTMLAttributes, type ReactNode } from "react";

export function InputField({ label, multiline, hint, errorId, ...props }: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  multiline?: boolean;
  hint?: string;
  errorId?: string;
  onValueChange: (value: string) => void;
}) {
  const id = useId();
  const { onValueChange, value, maxLength, placeholder, ...inputProps } = props;
  const privateInput = { autoComplete: "off", autoCorrect: "off", spellCheck: false };
  const describedBy = [hint && `${id}-hint`, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea {...privateInput} id={id} value={value} maxLength={maxLength} placeholder={placeholder} aria-describedby={describedBy}
          aria-invalid={errorId ? true : undefined}
          onChange={(event) => onValueChange(event.target.value)} rows={3} />
      ) : (
        <input {...privateInput} {...inputProps} id={id} value={value} maxLength={maxLength} placeholder={placeholder}
          aria-describedby={describedBy} aria-invalid={errorId ? true : undefined} onChange={(event) => onValueChange(event.target.value)} />
      )}
      {hint && <span className="field-hint" id={`${id}-hint`}>{hint}</span>}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="select-wrap">
        <select id={id} value={value} onChange={(event) => onChange(event.target.value as T)}>
          {options.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
        <ChevronDown size={15} aria-hidden="true" />
      </span>
    </div>
  );
}

export function RangeField({ label, value, min, max, unit, step = 1, disabled, onChange }: {
  label: string; value: number; min: number; max: number; unit: string; step?: number;
  disabled?: boolean; onChange: (value: number) => void;
}) {
  const id = useId();
  const progress = (value - min) / (max - min);
  const style = { "--range-progress": progress } as CSSProperties;
  return (
    <div className="field range-field">
      <label className="range-label" htmlFor={id}>{label}<span aria-hidden="true">{value}{unit}</span></label>
      <input id={id} type="range" value={value} min={min} max={max} step={step} disabled={disabled} style={style}
        aria-valuetext={`${value}${unit}`} onChange={(event) => onChange(event.target.valueAsNumber)} />
    </div>
  );
}

export function PanelTitle({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="panel-header">
      <div className="panel-title"><span className="section-icon">{icon}</span><h2>{title}</h2></div>
      {children}
    </div>
  );
}
