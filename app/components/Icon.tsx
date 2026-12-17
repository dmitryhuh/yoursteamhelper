export type IconName =
  | "steam"
  | "search"
  | "bookmark"
  | "tag"
  | "chevron"
  | "sort"
  | "external"
  | "close"
  | "refresh"
  | "compare"
  | "check"
  | "user";

export default function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "steam":
      return (
        <svg {...common}>
          <circle cx="15.7" cy="7.1" r="4.2" />
          <circle cx="15.7" cy="7.1" r="1.65" />
          <circle cx="6.2" cy="16.8" r="3.1" />
          <path d="m8.8 15.2 3.5-2.1 1.3-2.9" />
          <path d="m4.2 15.4 3 1.3" />
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <circle cx="10.8" cy="10.8" r="6.5" />
          <path d="m16 16 4.2 4.2" />
        </svg>
      );
    case "bookmark":
      return (
        <svg {...common}>
          <path d="M6.5 4.5h11v16l-5.5-3.8-5.5 3.8z" />
        </svg>
      );
    case "tag":
      return (
        <svg {...common}>
          <path d="M20 13 13 20 4 11V4h7z" />
          <circle cx="8" cy="8" r="1.1" />
        </svg>
      );
    case "chevron":
      return (
        <svg {...common}>
          <path d="m7 10 5 5 5-5" />
        </svg>
      );
    case "sort":
      return (
        <svg {...common}>
          <path d="M8 5v14m0 0-3-3m3 3 3-3M16 19V5m0 0-3 3m3-3 3 3" />
        </svg>
      );
    case "external":
      return (
        <svg {...common}>
          <path d="M13 5h6v6" />
          <path d="m19 5-9 9" />
          <path d="M18 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      );
    case "refresh":
      return (
        <svg {...common}>
          <path d="M20 7v5h-5" />
          <path d="M4.8 10a7.5 7.5 0 0 1 12.7-3L20 12M4 17v-5h5" />
          <path d="M19.2 14a7.5 7.5 0 0 1-12.7 3L4 12" />
        </svg>
      );
    case "compare":
      return (
        <svg {...common}>
          <path d="M5 20V11M12 20V4M19 20v-6" />
        </svg>
      );
    case "check":
      return (
        <svg {...common}>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      );
    case "user":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      );
    default:
      return null;
  }
}
