import { useMutation } from "@tanstack/react-query";
import { DEFAULT_EMPLOYEE_PASSWORD } from "@picode-hr/shared";
import { apiSend } from "../../api/client";
import { Button, Modal } from "../../components/ui";

type ResetPasswordResponse = {
  loginEmail: string;
  temporaryPassword: string;
  name: string;
};

export function ResetEmployeePasswordModal({
  open,
  employeeId,
  employeeName,
  employeeEmail,
  onClose,
  onDone,
}: {
  open: boolean;
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  onClose: () => void;
  onDone?: () => void;
}) {
  const resetMutation = useMutation({
    mutationFn: () =>
      apiSend<ResetPasswordResponse>(
        `/users/employees/${employeeId}/reset-password`,
        "POST",
        {},
      ),
    onSuccess: () => {
      onDone?.();
    },
  });

  const result = resetMutation.data;
  const password = result?.temporaryPassword ?? DEFAULT_EMPLOYEE_PASSWORD;
  const email = result?.loginEmail ?? employeeEmail;

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!resetMutation.isPending) {
          resetMutation.reset();
          onClose();
        }
      }}
      title={result ? "Password reset" : "Reset password?"}
    >
      {result ? (
        <div className="flex flex-col gap-4 text-sm">
          <p>
            Password for <span className="font-medium">{employeeName}</span> was
            reset to the default temporary password.
          </p>
          <dl className="rounded-md border border-border bg-muted/40 p-3 space-y-2">
            <div>
              <dt className="text-muted-foreground">Sign-in email</dt>
              <dd className="font-mono font-medium">{email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Temporary password</dt>
              <dd className="font-mono font-medium">{password}</dd>
            </div>
          </dl>
          <div className="flex justify-end">
            <Button
              type="button"
              onClick={() => {
                resetMutation.reset();
                onClose();
              }}
            >
              Done
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 text-sm">
          <p>
            Reset the password for{" "}
            <span className="font-medium">{employeeName}</span> (
            <span className="font-mono text-xs">{employeeEmail}</span>) to{" "}
            <span className="font-mono">{DEFAULT_EMPLOYEE_PASSWORD}</span>?
          </p>
          {resetMutation.error && (
            <p role="alert" className="text-destructive">
              {resetMutation.error.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={resetMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={resetMutation.isPending}
              onClick={() => resetMutation.mutate()}
            >
              Reset password
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}