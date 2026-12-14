import type { CSSProperties } from "react";

const paths = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  briefcase:
    "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2 M3 7h18v13H3z M3 11l9 4 9-4 M12 12v4",
  bookmark: "M6 3h12v18l-6-4-6 4V3Z",
  search: "M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15 M16 16l5 5",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2",
  pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  refresh:
    "M20 7a8.5 8.5 0 0 0-14-2L3 8 M3 3v5h5 M4 17a8.5 8.5 0 0 0 14 2l3-3 M21 21v-5h-5",
  arrow: "M19 12H5 M11 6l-6 6 6 6",
  external:
    "M14 3h7v7 M21 3 10 14 M10 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-6",
  shield: "M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7L12 3Z M8 12l3 3 5-6",
  check: "M5 12l4 4L19 6",
  chevron: "m8 10 4 4 4-4",
  close: "m6 6 12 12 M18 6 6 18",
  coffee:
    "M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z M17 9h2a3 3 0 1 1 0 6h-2 M7 3v2 M11 3v2 M15 3v2 M3 22h16",
  utensils:
    "M4 3v6a3 3 0 0 0 6 0V3 M7 3v18 M17 3c-3 4-3 8 0 9h3V3h-3Z M20 12v9",
  bag: "M4 7h16l1 14H3L4 7Z M8 8V6a4 4 0 0 1 8 0v2",
  laptop: "M4 3h16v13H4z M2 20h20l-2-4H4l-2 4Z",
  users:
    "M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3 M17 3a4 4 0 0 1 0 8 M19 13a5 5 0 0 1 3 5v3",
  user: "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M4 21v-3a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v3",
  headset:
    "M3 13v-1a9 9 0 0 1 18 0v1 M3 12h3v7H3z M18 12h3v7h-3z M20 19v1a2 2 0 0 1-2 2h-4",
  wallet: "M3 5h16v16H3V5Z M3 5V3h13v2 M15 11h6v5h-6v-5Z M17 13.5h1",
  list: "M9 5h12 M9 12h12 M9 19h12 M3 5h1 M3 12h1 M3 19h1",
  chart: "M3 3v18h18 M7 15v3 M12 9v9 M17 5v13",
  message: "M21 11a9 9 0 0 1-9 9H4l-3 2 2-6a9 9 0 1 1 18-5Z M7 10h10 M7 14h7",
  filter: "M4 7h16 M4 17h16 M8 4v6 M16 14v6",
  globe:
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M3 12h18 M12 3c5 5 5 13 0 18-5-5-5-13 0-18",
  car: "M3 13l2-6h14l2 6v7h-3v-3H6v3H3v-7Z M3 13h18 M7 15h1 M16 15h1 M2 2l20 20",
  bell: "M6 9a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9 M10 21h4",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 11v6 M12 7v1",
  spark: "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z",
  copy: "M9 9h12v12H9z M15 6V3H3v12h3",
  calendar: "M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18 M7 14h2 M13 14h2",
  wrench:
    "M14 4a6 6 0 0 0-7 8L2 17a3 3 0 0 0 5 5l6-6a6 6 0 0 0 7-8l-4 4-4-4 4-4Z",
  help: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5 M12 17v1",
  send: "M22 2 11 13 M22 2l-7 20-4-9-9-4 20-7Z",
  phone:
    "M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M22 6l-10 7L2 6",
  sliders: "M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6",
  compass: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12Z",
  building: "M4 21h16 M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16 M10 9h4 M10 13h4 M10 17h4",
  star: "m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2Z",
  trash: "M3 6h18 M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2 M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6",
  plus: "M12 5v14 M5 12h14",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  layers: "m12 2 10 5-10 5L2 7l10-5Z M2 12l10 5 10-5 M2 17l10 5 10-5",
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 20,
  className = "",
  style,
}: {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
