import { Fragment, type ReactNode } from 'react';
import { monthGrid, parseDay } from '../domain/days';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

interface MonthCalendarProps {
  month: Date;
  className?: string;
  renderDay: (day: string, dayOfMonth: number) => ReactNode;
}

export function MonthCalendar({ month, className = '', renderDay }: MonthCalendarProps) {
  const { days, leadingBlanks } = monthGrid(month.getFullYear(), month.getMonth());
  return (
    <div className={`calendar ${className}`}>
      {WEEKDAYS.map((name) => (
        <span key={name}>{name}</span>
      ))}
      {Array.from({ length: leadingBlanks }, (_, index) => (
        <i key={index} />
      ))}
      {days.map((day) => (
        <Fragment key={day}>{renderDay(day, parseDay(day).getDate())}</Fragment>
      ))}
    </div>
  );
}
