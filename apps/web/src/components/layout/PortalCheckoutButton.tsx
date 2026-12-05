import { useState } from "react";
import { LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { usesEmployeeWorkspace } from "@picode-hr/shared";
import { apiSend } from "../../api/client";
import { useApiQuery } from "../../api/hooks";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";

type AttendanceSession =
  | { active: false; reason?: string }
  | {
      active: true;
      checkIn: string | null;
      checkOut: string | null;
      hoursSoFar: number;
      canCheckout: boolean;
      canReopen?: boolean;
      meetsMinimumSoFar: boolean;
      minimumHours: number;
    };

async function invalidateAttendance(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  await queryClient.invalidateQueries({
    queryKey: ["employee-portal", "attendance"],
  });
  await queryClient.invalidateQueries({
    queryKey: ["employee-portal", "attendance", "session"],
  });
  await queryClient.invalidateQueries({
    queryKey: ["employee-portal", "dashboard"],
  });
}

export function PortalCheckoutButton() {
  const { me } = useAuth();
  const queryClient = useQueryClient();
  const [warnOpen, setWarnOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const portalUser = Boolean(me && usesEmployeeWorkspace(me.role));

  const { data: session, isLoading } = useApiQuery<AttendanceSession>(
    ["employee-portal", "attendance", "session"],
    "/employee-portal/attendance/session",
    { enabled: portalUser },
  );

  const minimum =
    session && session.active ? (session.minimumHours ?? 8) : 8;
  const hoursLabel =
    session && session.active
      ? session.hoursSoFar.toLocaleString(undefined, {
          maximumFractionDigits: 2,
        })
      : "0";

  async function completeCheckout() {
    setSubmitting(true);
    try {
      await apiSend("/employee-portal/attendance/checkout", "POST", {});
      await invalidateAttendance(queryClient);
      setWarnOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function reopenSession() {
    setSubmitting(true);
    try {
      await apiSend("/employee-portal/attendance/reopen", "POST", {});
      await invalidateAttendance(queryClient);
    } finally {
      setSubmitting(false);
    }
  }

  function onCheckoutClick() {
    if (!session?.active || !session.canCheckout) return;
    if (session.hoursSoFar < minimum) {
      setWarnOpen(true);
      return;
    }
    void completeCheckout();
  }

  if (!portalUser) {
    return null;
  }

  if (isLoading) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        disabled
      >
        <LogOut className="size-4" aria-hidden />
        Check out
      </Button>
    );
  }

  if (session?.active && session.canReopen && !session.canCheckout) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        disabled={submitting}
        onClick={() => void reopenSession()}
        title="Remove a mistaken check-out and continue working"
      >
        Continue working
      </Button>
    );
  }

  if (!session?.active || !session.canCheckout) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        disabled={submitting}
        onClick={onCheckoutClick}
      >
        <LogOut className="size-4" aria-hidden />
        Check out
      </Button>

      <AlertDialog open={warnOpen} onOpenChange={setWarnOpen}>
        <AlertDialogContent className="data-[size=default]:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Check out under {minimum} hours?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ve been logged in for about{" "}
              <strong>{hoursLabel} hours</strong> today. The expected minimum is{" "}
              {minimum} hours. Check-out will record this session and sync your
              timesheet. You can still log in again later today without changing
              your original check-in time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>
              Stay checked in
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={submitting}
              onClick={() => void completeCheckout()}
            >
              {submitting ? "Checking out…" : "Check out anyway"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}