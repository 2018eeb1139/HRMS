import { useAuth } from "../../context/AuthContext";

function formatLastLogin(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function LastLoginBadge() {
  const { me } = useAuth();
  if (!me?.lastLoginAt) return null;
  const label = formatLastLogin(me.lastLoginAt);
  if (!label) return null;
  return (
    <span
      className="hidden text-xs text-muted-foreground lg:inline"
      title={`Last login: ${label}`}
    >
      Last login · {label}
    </span>
  );
}