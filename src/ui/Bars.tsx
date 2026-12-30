import type { ReactNode } from 'react';

interface BarRowProps {
  label: string;
  /** Rechts neben der Beschriftung. */
  value: ReactNode;
  share: number;
  children?: ReactNode;
}

export const BarRow = ({ label, value, share, children }: BarRowProps) => (
  <li className="bar-row">
    <span>
      <b>{label}</b>
      <span>{value}</span>
    </span>
    <progress value={Math.min(1, share)} aria-label={label} />
    {children}
  </li>
);
