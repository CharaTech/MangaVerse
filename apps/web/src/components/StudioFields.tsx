import type { ReactElement } from 'react';

/** Select option. */
interface SelectOption {
  /** Option value. */
  value: string;
  /** Option label. */
  label: string;
}

/** Select field props. */
interface SelectFieldProps {
  /** Label. */
  label: string;
  /** Current value. */
  value: string;
  /** Options. */
  options: SelectOption[];
  /**
   * Change handler.
   * @param value
   */
  onChange: (value: string) => void;
}

/**
 * Reusable select field.
 *
 * @param props - Field props.
 * @returns Select field element.
 */
export function SelectField(props: SelectFieldProps): ReactElement {
  const { label, value, options, onChange } = props;
  return (
    <label className="block text-xs text-gray-400">
      {label}
      <select
        value={value}
        onChange={(event) => {
          // Handle select change
          onChange(event.target.value);
        }}
        className="mt-1 w-full px-2 py-2 rounded-lg bg-black/20 border border-white/10 text-sm text-gray-200"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Range field props. */
interface RangeFieldProps {
  /** Label. */
  label: string;
  /** Current value. */
  value: number;
  /** Minimum value. */
  min: number;
  /** Maximum value. */
  max: number;
  /**
   * Change handler.
   * @param value
   */
  onChange: (value: number) => void;
}

/**
 * Reusable range field.
 *
 * @param props - Field props.
 * @returns Range field element.
 */
export function RangeField(props: RangeFieldProps): ReactElement {
  const { label, value, min, max, onChange } = props;
  return (
    <label className="block text-xs text-gray-400">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          // Handle range change
          onChange(Number(event.target.value));
        }}
        className="w-full"
      />
    </label>
  );
}
