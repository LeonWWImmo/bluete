import type { ReactNode } from 'react';
import type { GuestId } from '../../../domain/guests';

const INK = '#33302e';
const Eye = ({ x, y, r = 1.5 }: { x: number; y: number; r?: number }) => (
  <>
    <circle cx={x} cy={y} r={r} fill={INK} />
    <circle cx={x + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill="#fff" />
  </>
);
const line = (width: number, stroke = INK) =>
  ({ fill: 'none', stroke, strokeWidth: width, strokeLinecap: 'round' }) as const;

/** Alle stehen mit den Füssen im Nullpunkt, Fliegendes hat dort seine Mitte. */
export const ANIMALS: Record<GuestId, ReactNode> = {
  schnecke: (
    <>
      <path
        d="M-17 0Q-19 -5 -11 -5H5Q9 -6 9 -12Q10 -17 14 -16.500Q18 -16 17.500 -10Q17 0 8 0Z"
        fill="#e3c69b"
      />
      <path d="M12 -16 10 -22M15.500 -16 17.500 -22" {...line(1.3, '#c9a877')} />
      <circle cx="10" cy="-22" r="1.300" fill={INK} />
      <circle cx="17.500" cy="-22" r="1.300" fill={INK} />
      <circle cx="-3" cy="-12" r="10" fill="#c98560" />
      <path
        d="M-3 -12a2.500 2.500 0 0 1 4 2a5 5 0 0 1 -9 -1a7 7 0 0 1 12 -5"
        {...line(1.8, '#8f5537')}
      />
      <path d="M12 -8.500Q14 -7 16 -8.500" {...line(1)} />
    </>
  ),
  marienkaefer: (
    <>
      <path d="M-5 0-6 2M0 0V2.500M5 0 6 2" {...line(1.4)} />
      <circle cx="9" cy="-5" r="4.200" fill={INK} />
      <path d="M11 -8.500 13.500 -11M8.500 -9 9 -12" {...line(1)} />
      <path d="M-10 0Q-10 -13 0 -13T10 0Z" fill="#dd5a4f" />
      <path d="M0 -13Q-1 -6 0 0" {...line(1.3)} />
      {[
        [-5, -4],
        [-3.5, -9],
        [5, -4],
        [3.8, -9],
      ].map(([x, y]) => (
        <circle key={`${x}`} cx={x} cy={y} r="1.700" fill={INK} />
      ))}
      <circle cx="10.800" cy="-6" r="1" fill="#fff" />
    </>
  ),
  biene: (
    <>
      <g className="wing">
        <ellipse
          cx="-2"
          cy="-9"
          rx="4.500"
          ry="7"
          fill="#fff"
          opacity="0.85"
          transform="rotate(-18 -2 -9)"
        />
        <ellipse
          cx="4"
          cy="-9"
          rx="4"
          ry="6.500"
          fill="#fff"
          opacity="0.7"
          transform="rotate(20 4 -9)"
        />
      </g>
      <path d="M-11 0-14 0" {...line(1.4)} />
      <ellipse rx="11" ry="7" fill="#f3c553" />
      <path
        d="M-5.500 -5.500Q-7 0 -5.500 5.500M0 -6.500Q-1.500 0 0 6.500"
        {...line(3, '#5a4233')}
      />
      <Eye x={6.5} y={-1} />
      <path d="M8 -6Q9 -10 12 -10M5 2.500Q6.500 4 8 2.500" {...line(1)} />
      <circle cx="4.500" cy="1.500" r="1.400" fill="#ee9a83" opacity="0.8" />
    </>
  ),
  frosch: (
    <>
      <ellipse cx="-10" cy="-3.500" rx="6.500" ry="4" fill="#639a55" />
      <ellipse cx="10" cy="-3.500" rx="6.500" ry="4" fill="#639a55" />
      <ellipse cy="-8.500" rx="12" ry="9" fill="#7fb96b" />
      <ellipse cy="-5" rx="7.500" ry="5" fill="#d8e8b8" />
      <circle cx="-5.500" cy="-17" r="4.600" fill="#7fb96b" />
      <circle cx="5.500" cy="-17" r="4.600" fill="#7fb96b" />
      <circle cx="-5.500" cy="-17.500" r="3" fill="#fff" />
      <circle cx="5.500" cy="-17.500" r="3" fill="#fff" />
      <Eye x={-5} y={-17.5} />
      <Eye x={6} y={-17.5} />
      <path d="M-6 -10.500Q0 -6.500 6 -10.500" {...line(1.3, '#3f6a38')} />
      <path d="M-5 0V-3M5 0V-3" {...line(2.4, '#639a55')} />
    </>
  ),
  spatz: (
    <>
      <path d="M-2 0V-5M3 0V-5" {...line(1.3, '#a9744f')} />
      <path d="M-10 -9-20 -13-18 -7Z" fill="#7d5a43" />
      <path d="M-13 -9C-11 -2 6 -1 9 -9C10 -12 9 -15 7 -16C2 -19 -3 -14 -13 -9Z" fill="#d8c2a6" />
      <circle cx="6" cy="-15.500" r="6" fill="#a8714b" />
      <path d="M1 -14Q6 -10 11.500 -13.500Q9 -9 5 -9.500Q2 -10.500 1 -14Z" fill="#f2e4d0" />
      <path d="M11.500 -16.500 16 -15 11.500 -13.500Z" fill="#4a4038" />
      <path d="M-11 -9.500C-7 -14 0 -14 2 -9C-2 -5 -7 -5 -11 -9.500Z" fill="#8f6547" />
      <path d="M-7 -9.500Q-3 -11.500 0 -9" {...line(1, '#5f4331')} />
      <Eye x={8} y={-16.5} r={1.3} />
    </>
  ),
  schmetterling: (
    <>
      <g className="wing">
        <path d="M0 0C-4 -14 -17 -14 -15 -5C-14 1 -5 2 0 0Z" fill="#f2a65e" />
        <path d="M0 0C4 -14 17 -14 15 -5C14 1 5 2 0 0Z" fill="#f2a65e" />
        <path
          d="M0 0C-10 0 -13 6 -9 9C-5 11 -1 5 0 0ZM0 0C10 0 13 6 9 9C5 11 1 5 0 0Z"
          fill="#f7cf8e"
        />
        <circle cx="-10" cy="-6" r="2.200" fill="#fff" opacity="0.85" />
        <circle cx="10" cy="-6" r="2.200" fill="#fff" opacity="0.85" />
      </g>
      <path d="M0 -5V6" {...line(2.4, '#5a4233')} />
      <path d="M0 -5Q-1 -10 -5 -11M0 -5Q1 -10 5 -11" {...line(1, '#5a4233')} />
    </>
  ),
  eichhoernchen: (
    <>
      <path
        d="M-6 -1C-20 2 -24 -14 -17 -24C-13 -30 -5 -29 -5 -23C-5 -19 -10 -20 -10 -16C-10 -11 -3 -10 -2 -4Z"
        fill="#b8633a"
      />
      <path d="M-15 -8Q-18 -17 -12 -24" {...line(2, '#d98a5c')} />
      <path d="M-7 0C-9 -12 -3 -17 3 -17C10 -16 9 -4 7 0Z" fill="#c8744a" />
      <path d="M1 0C0 -8 3 -13 6 -12C9 -9 8 -3 6.500 0Z" fill="#f6dfc4" />
      <circle cx="5" cy="-20" r="6.500" fill="#c8744a" />
      <path d="M0 -24 1 -31 5 -26ZM5 -26 8 -31.500 9 -25Z" fill="#b8633a" />
      <ellipse cx="9" cy="-18" rx="3.500" ry="2.800" fill="#f6dfc4" />
      <circle cx="12" cy="-18.800" r="1.100" fill={INK} />
      <Eye x={6.5} y={-21.5} r={1.4} />
      <circle cx="11" cy="-9.500" r="3.200" fill="#8a5a35" />
      <path d="M7.800 -10.500Q11 -14.500 14.200 -10.500Z" fill="#6b4427" />
      <path d="M4 -11 9 -9" {...line(2.6, '#b8633a')} />
    </>
  ),
  igel: (
    <>
      <path d="M-8 0V-2M0 0V-2M8 0V-2" {...line(3, '#b58e6c')} />
      <path d="M6 -14C13 -13 17 -7 21 -5C21 -2 15 -1 6 -1Z" fill="#e8cfae" />
      <path
        d="M9 -2 12 -6 9.500 -8 12.500 -12 8.500 -12.500 9 -17 4.500 -16 3.500 -20.500 -0.500 -18 -3.500 -21.500 -6 -17.500 -10.500 -19 -11 -14.500 -16 -14 -14.500 -10 -18.500 -7.500 -15.500 -4.500 -17 -1Q-4 0 9 -2Z"
        fill="#7a5a48"
      />
      <path
        d="M-9 -12-10.500 -15M-3 -13-3.500 -16.500M3 -12 4 -15M-11 -6-14 -7.500M-5 -7-6.500 -10M1 -7 1.500 -10"
        {...line(1.3, '#b89678')}
      />
      <circle cx="21" cy="-5" r="1.900" fill={INK} />
      <Eye x={14} y={-8} r={1.4} />
      <path d="M15 -3.500Q17 -2.500 18.500 -3.500" {...line(1)} />
    </>
  ),
  hase: (
    <>
      <circle cx="-13" cy="-7" r="4.500" fill="#fff" />
      <path d="M4 -25C0 -33 1 -43 4.500 -43C8 -43 8 -33 7 -25Z" fill="#b89a82" />
      <path d="M8 -25C8 -34 12 -42 15 -40.500C18 -38 14 -30 11 -24Z" fill="#c8ab92" />
      <path d="M5 -28C4 -33 4 -38 5 -40" {...line(1.8, '#efc6bb')} />
      <path d="M-12 0C-15 -12 -6 -18 2 -16C9 -14 9 -4 8 0Z" fill="#c8ab92" />
      <ellipse cx="-6" cy="-4.500" rx="6.500" ry="5" fill="#b89a82" />
      <circle cx="8" cy="-19.500" r="7.500" fill="#c8ab92" />
      <ellipse cx="13" cy="-17" rx="3.800" ry="3.200" fill="#f3e6da" />
      <circle cx="15.800" cy="-18.500" r="1.200" fill="#d98a86" />
      <Eye x={9} y={-21} r={1.5} />
      <path d="M-10 -0.500H-2M4 -0.500H10" {...line(3, '#f3e6da')} />
    </>
  ),
  libelle: (
    <>
      <g className="wing">
        <ellipse
          cx="1"
          cy="-9"
          rx="3.300"
          ry="10"
          fill="#fff"
          opacity="0.75"
          transform="rotate(24 1 -2)"
        />
        <ellipse
          cx="-2"
          cy="-9"
          rx="3.300"
          ry="10"
          fill="#dff1f7"
          opacity="0.75"
          transform="rotate(-10 -2 -2)"
        />
        <ellipse
          cx="1"
          cy="7"
          rx="2.800"
          ry="8"
          fill="#fff"
          opacity="0.6"
          transform="rotate(-30 1 0)"
        />
      </g>
      <path d="M-22 2 2 -0.500" {...line(3, '#4f9aa8')} />
      <path d="M-18 1.600V1.500M-12 1V0.900M-6 0.400V0.300" {...line(3, '#9cd0d6')} />
      <ellipse cx="4" cy="-1" rx="5" ry="3.600" fill="#3f8795" />
      <circle cx="10" cy="-1.500" r="3.600" fill="#5fb0bd" />
      <Eye x={11} y={-2.3} r={1.4} />
    </>
  ),
  eule: (
    <>
      <path d="M-10 -24-12 -32-4 -28ZM10 -24 12 -32 4 -28Z" fill="#8b6a50" />
      <path d="M0 -29C-14 -29 -13 -1 0 -0.500C13 -1 14 -29 0 -29Z" fill="#a07c5e" />
      <path d="M0 -15C-7 -15 -7 -2 0 -2C7 -2 7 -15 0 -15Z" fill="#ecd9bd" />
      <path
        d="M-3 -11Q-1.500 -9 0 -11T3 -11M-3 -6.500Q-1.500 -4.500 0 -6.500T3 -6.500"
        {...line(1, '#b8946f')}
      />
      <path
        d="M-10.500 -18Q-13 -8 -7 -3Q-7 -12 -10.500 -18ZM10.500 -18Q13 -8 7 -3Q7 -12 10.500 -18Z"
        fill="#7d5d45"
      />
      <circle cx="-4.700" cy="-21" r="5" fill="#fdf1ea" />
      <circle cx="4.700" cy="-21" r="5" fill="#fdf1ea" />
      <Eye x={-4.2} y={-21} r={2.5} />
      <Eye x={4.2} y={-21} r={2.5} />
      <path d="M-1.800 -18.500H1.800L0 -14.500Z" fill="#e8a94a" />
      <path d="M-4 0V-1.500M4 0V-1.500" {...line(2.4, '#e8a94a')} />
    </>
  ),
  reh: (
    <>
      <path d="M-11 0V-16M-6 0V-16M6 0V-16M10 0V-16" {...line(2.6, '#a86f45')} />
      <circle cx="-15" cy="-22" r="3" fill="#fff" />
      <ellipse cx="-1" cy="-20" rx="14" ry="7.500" fill="#c68a5b" />
      <path d="M6 -22C9 -28 10 -34 11 -37L18 -35C17 -28 15 -20 10 -16Z" fill="#c68a5b" />
      <ellipse cx="16" cy="-38" rx="7" ry="5" fill="#c68a5b" transform="rotate(12 16 -38)" />
      <ellipse cx="20" cy="-36" rx="3.600" ry="3" fill="#f0dcc2" />
      <circle cx="23" cy="-37" r="1.400" fill={INK} />
      <path
        d="M11 -41Q5 -47 4 -44Q6 -39 11 -39ZM14 -42Q14 -49 17 -48Q19 -44 16.500 -41Z"
        fill="#a86f45"
      />
      <Eye x={16} y={-39.5} r={1.5} />
      {[
        [-8, -23],
        [-2, -24],
        [3, -21],
        [-5, -18.5],
      ].map(([x, y]) => (
        <circle key={`${x}`} cx={x} cy={y} r="1.300" fill="#f7e6cf" />
      ))}
    </>
  ),
};
