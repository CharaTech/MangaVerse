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
    <div ref={rootRef} className="block text-xs text-gray-600 dark:text-gray-400 relative">
      <span className="block mb-1">{label}</span>
      <button
        type="button"
        onClick={() => {
          // Toggle dropdown
          setOpen((prev) => !prev);
        }}
        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#16162a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-gray-100 flex items-center justify-between gap-2 hover:border-primary/40 shadow-sm"
      >
        <span className="truncate">{selected?.label ?? 'Select'}</span>
        <span className="text-gray-400 dark:text-gray-500">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#16162a] shadow-xl overflow-hidden">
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
                className={`w-full text-left px-3 py-2 text-sm ${active ? 'bg-primary/10 text-primary dark:bg-primary/15' : 'text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5'}`}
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
        className="w-full accent-primary"
      />
    </label>
  );
}
