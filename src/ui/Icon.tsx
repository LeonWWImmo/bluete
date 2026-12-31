const PATHS = {
  back: 'm15 5-7 7 7 7',
  basket: 'M4 9.500h16l-1.500 10h-13zM8 9.500l3-5.500M16 9.500 13 4',
  body: 'M12 19.500C6.500 15.500 4 12.700 4 9.500A4 4 0 0 1 12 7.700 4 4 0 0 1 20 9.500C20 12.700 17.500 15.500 12 19.500',
  book: 'M5 5.500A2 2 0 0 1 7 3.500h12v14H7a2 2 0 0 0-2 2zM5 19.500a2 2 0 0 0 2 1.500h12v-3.500M9 8h6M9 11.500h4',
  camera: 'M4 8h3l1.6-2.5h6.8L17 8h3v11H4zM15.4 13.2a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  cloud:
    'M7 17.5a4 4 0 0 1-.5-7.9 5.5 5.5 0 0 1 10.6.9A3.5 3.5 0 0 1 17 17.5M12 20v-7M9.5 15.2 12 12.7l2.5 2.5',
  forward: 'm9 5 7 7-7 7',
  garden: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z',
  home: 'M4 11.5 12 5l8 6.5V19H4z',
  image: 'M4 5h16v14H4zM4 16l4.5-4.5L13 16l3-3 4 4M15.5 9.2a.8.8 0 1 1 0-.1',
  light:
    'M9.500 17.500h5M10.300 20.500h3.400M12 3.500a5.500 5.500 0 0 0-3 10.100V15h6v-1.400a5.500 5.500 0 0 0-3-10.100',
  list: 'M5 7h14M5 12h14M5 17h9',
  minus: 'M5 12h14',
  oven: 'M4.500 4h15v16h-15zM4.500 9h15M8 6.500h.01M11 6.500h.01M8 12h8v5H8z',
  strength: 'M3.500 10v4M6.500 7.500v9M17.500 7.500v9M20.500 10v4M6.500 12h11',
  person: 'M15.5 8.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M5 19.5c.8-3.6 3.6-5.2 7-5.2s6.2 1.6 7 5.2',
  plus: 'M12 5v14M5 12h14',
  pin: 'M9 4h6l-.8 6 3.300 3.500H6.500L9.800 10zM12 13.500V20',
  search: 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0M15.5 15.5l4 4',
  shuffle:
    'M4 7h3.500l9 10H20M4 17h3.500l2.800-3.100M13.700 10.100 16.500 7H20M17.500 4.500 20 7l-2.500 2.500M17.500 14.500 20 17l-2.500 2.500',
  switch:
    'M5 10a7.200 7.200 0 0 1 13.200-1.800M18.500 4.500v4h-4M19 14a7.200 7.200 0 0 1-13.200 1.800M5.500 19.500v-4h4',
  timer: 'M19 13.500a7 7 0 1 1-14 0 7 7 0 0 1 14 0M12 9.500v4l2.500 1.500M9.500 3.500h5',
  trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.500h8.4L17 7M10.300 10.500v5.500M13.700 10.500v5.500',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
