export const isAbort = (error: unknown) => error instanceof Error && error.name === "AbortError";

export function timeAgo(timestamp: number): string {
  const minutes = Math.max(0, Math.round((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `${hours} h ago`;
}

export const formatHours = (minutes: number) => {
  if (minutes < 60) return `${minutes} min`;
  return `${(minutes / 60).toLocaleString("en-US", { maximumFractionDigits: 1 })} hrs`;
};
