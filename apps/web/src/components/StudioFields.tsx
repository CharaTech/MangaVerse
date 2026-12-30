import { useEffect, useRef, useState } from 'react';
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
 * Reusable styled select field.
 *
 * @param props - Field props.
 * @returns Select field element.
 */
export function SelectField(props: SelectFieldProps): ReactElement {
  const { label, value, options, onChange } = props;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    /**
     * Handles outside clicks.
     *
     * @param event - Mouse event.
     */
    const handleOutside = (event: MouseEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) {
        // Close dropdown
        setOpen(false);
      }
    };
    // Listen for outside clicks
    document.addEventListener('mousedown', handleOutside);
    return () => {
      // Remove outside click listener
      document.removeEventListener('mousedown', handleOutside);
    };
  }, []);

  return (
    <div ref={rootRef} className="block text-xs relative" style={{ color: 'var(--text-muted)' }}>
      <span className="block mb-1">{label}</span>
      <button
        type="button"
        onClick={() => {
          // Toggle dropdown
          setOpen((prev) => !prev);
        }}
        className="w-full px-3 py-2 rounded-lg border text-sm flex items-center justify-between gap-2 hover:border-primary/40 shadow-sm"
        style={{
          background: 'var(--input-bg)',
          borderColor: 'var(--input-border)',
          color: 'var(--text-base)',
        }}
      >
        <span className="truncate">{selected?.label ?? 'Select'}</span>
        <span style={{ color: 'var(--text-faint)' }}>{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div
          className="absolute z-50 mt-1 w-full rounded-lg border shadow-xl overflow-hidden"
          style={{ background: 'var(--bg-page-2)', borderColor: 'var(--input-border)' }}
        >
          {options.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  // Select option
                  onChange(option.value);
                  // Close dropdown
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-sm hover:bg-primary/10"
                style={{
                  color: active ? 'var(--color-primary)' : 'var(--text-base)',
                  background: active ? 'rgba(108,92,231,0.12)' : 'transparent',
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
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
    <label className="block text-xs" style={{ color: 'var(--text-muted)' }}>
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
        className="w-full accent-primary"
      />
    </label>
  );
}
