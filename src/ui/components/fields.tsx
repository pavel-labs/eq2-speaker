import { useId, type ReactNode } from 'react';

interface FieldProps<T> {
  label: string;
  value: T;
  onChange: (value: T) => void;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

export function Checkbox({ label, value, onChange }: FieldProps<boolean>) {
  return (
    <label className="check">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

interface SliderProps extends FieldProps<number> {
  min: number;
  max: number;
  step: number;
  format?: (value: number) => string;
}

export function Slider({ label, value, onChange, format = String, ...range }: SliderProps) {
  const id = useId();
  return (
    <div className="row">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        {...range}
      />
      <output>{format(value)}</output>
    </div>
  );
}

interface SelectProps<T extends string> extends FieldProps<T> {
  options: { value: T; label: string }[];
  disabled?: boolean;
}

export function Select<T extends string>({
  label,
  value,
  onChange,
  options,
  disabled,
}: SelectProps<T>) {
  const id = useId();
  return (
    <div className="row">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function TextField({ label, value, onChange }: FieldProps<string>) {
  const id = useId();

  function save(input: string) {
    const text = input.trim();
    if (text && text !== value) onChange(text);
  }

  return (
    <div className="row">
      <label htmlFor={id}>{label}</label>
      <input
        key={value}
        id={id}
        type="text"
        defaultValue={value}
        onBlur={(e) => save(e.target.value)}
      />
    </div>
  );
}
