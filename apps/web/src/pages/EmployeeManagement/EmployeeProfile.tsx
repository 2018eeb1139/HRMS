import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Mail, MapPin, Pencil } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  CardContent,
  CardHeader,
  Field,
  Input,
  Modal,
  PageHeader,
  Textarea,
} from "../../components/ui";
import { apiSend } from "../../api/client";
import { useApiQuery } from "../../api/hooks";
import { badge, Panel } from "./shared";

type EmployeeProfileData = {
  id: string;
  name: string;
  initials: string;
  email: string;
  department: string | null;
  designation: string | null;
  manager: string | null;
  joinedDate: string | null;
  status: string;
  location: string | null;
  phone: string | null;
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelationship: string | null;
  bankAccountHolderName: string | null;
  bankName: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  projects: Array<{ id: string; name: string }>;
};

type ProfileFormState = {
  location: string;
  phone: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
  bankAccountHolderName: string;
  bankName: string;
  bankAccountNumber: string;
  bankIfsc: string;
};

const SELF_PROFILE_KEY = ["employee-portal", "profile"];

function display(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "—";
}

function maskAccountNumber(value: string | null): string {
  if (!value?.trim()) return "—";
  const digits = value.trim();
  if (digits.length <= 4) return "••••";
  return `•••• ${digits.slice(-4)}`;
}

function toFormState(employee: EmployeeProfileData): ProfileFormState {
  return {
    location: employee.location ?? "",
    phone: employee.phone ?? "",
    address: employee.address ?? "",
    emergencyContactName: employee.emergencyContactName ?? "",
    emergencyContactPhone: employee.emergencyContactPhone ?? "",
    emergencyContactRelationship: employee.emergencyContactRelationship ?? "",
    bankAccountHolderName: employee.bankAccountHolderName ?? "",
    bankName: employee.bankName ?? "",
    bankAccountNumber: employee.bankAccountNumber ?? "",
    bankIfsc: employee.bankIfsc ?? "",
  };
}

function EditProfileModal({
  open,
  initial,
  onClose,
}: {
  open: boolean;
  initial: ProfileFormState;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProfileFormState>(initial);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(initial);
      setError(null);
    }
  }, [open, initial]);

  const save = useMutation({
    mutationFn: () =>
      apiSend<EmployeeProfileData>("/employee-portal/profile", "PUT", {
        location: form.location.trim() || null,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        emergencyContactName: form.emergencyContactName.trim() || null,
        emergencyContactPhone: form.emergencyContactPhone.trim() || null,
        emergencyContactRelationship:
          form.emergencyContactRelationship.trim() || null,
        bankAccountHolderName: form.bankAccountHolderName.trim() || null,
        bankName: form.bankName.trim() || null,
        bankAccountNumber: form.bankAccountNumber.trim() || null,
        bankIfsc: form.bankIfsc.trim() || null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SELF_PROFILE_KEY });
      await queryClient.invalidateQueries({
        queryKey: ["employee-portal", "dashboard"],
      });
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  const set =
    (key: keyof ProfileFormState) =>
    (value: string) => {
      setForm((prev) => ({ ...prev, [key]: value }));
    };

  return (
    <Modal open={open} onClose={onClose} title="Edit profile">
      <div className="flex max-h-[70vh] flex-col gap-6 overflow-y-auto pr-1">
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Personal details</h3>
          <Field label="Location / city">
            <Input
              value={form.location}
              onChange={(e) => set("location")(e.target.value)}
              placeholder="e.g. Bengaluru"
            />
          </Field>
          <Field label="Personal phone">
            <Input
              value={form.phone}
              onChange={(e) => set("phone")(e.target.value)}
              placeholder="+91 …"
            />
          </Field>
          <Field label="Residential address">
            <Textarea
              rows={3}
              value={form.address}
              onChange={(e) => set("address")(e.target.value)}
              placeholder="Street, city, postal code"
            />
          </Field>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Emergency contact</h3>
          <Field label="Contact name">
            <Input
              value={form.emergencyContactName}
              onChange={(e) => set("emergencyContactName")(e.target.value)}
            />
          </Field>
          <Field label="Contact phone">
            <Input
              value={form.emergencyContactPhone}
              onChange={(e) => set("emergencyContactPhone")(e.target.value)}
            />
          </Field>
          <Field label="Relationship">
            <Input
              value={form.emergencyContactRelationship}
              onChange={(e) =>
                set("emergencyContactRelationship")(e.target.value)
              }
              placeholder="e.g. Spouse, Parent"
            />
          </Field>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Bank details (payroll)</h3>
          <Field label="Account holder name">
            <Input
              value={form.bankAccountHolderName}
              onChange={(e) => set("bankAccountHolderName")(e.target.value)}
            />
          </Field>
          <Field label="Bank name">
            <Input
              value={form.bankName}
              onChange={(e) => set("bankName")(e.target.value)}
            />
          </Field>
          <Field label="Account number">
            <Input
              value={form.bankAccountNumber}
              onChange={(e) => set("bankAccountNumber")(e.target.value)}
              autoComplete="off"
            />
          </Field>
          <Field label="IFSC / routing code">
            <Input
              value={form.bankIfsc}
              onChange={(e) => set("bankIfsc")(e.target.value)}
            />
          </Field>
        </section>

        <div className="flex justify-end gap-2 border-t border-border pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={save.isPending}
            onClick={() => save.mutate()}
          >
            {save.isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ProfileDetailRows({
  rows,
}: {
  rows: ReadonlyArray<readonly [string, string]>;
}) {
  return (
    <CardContent className="space-y-3 text-sm">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="flex justify-between gap-4 border-b border-border pb-2 last:border-0"
        >
          <span className="text-muted-foreground">{label}</span>
          <span className="max-w-[60%] text-right font-medium break-words">
            {value}
          </span>
        </div>
      ))}
    </CardContent>
  );
}

export function EmployeeProfile() {
  const { id } = useParams();
  const isSelfProfile = !id;
  const [editOpen, setEditOpen] = useState(false);

  const selfQuery = useApiQuery<EmployeeProfileData>(
    SELF_PROFILE_KEY,
    "/employee-portal/profile",
    { enabled: isSelfProfile },
  );

  const profileQuery = useApiQuery<EmployeeProfileData>(
    ["employees", "profile", id ?? ""],
    `/users/employees/${id}`,
    { enabled: Boolean(id) },
  );

  const isLoading = isSelfProfile ? selfQuery.isLoading : profileQuery.isLoading;
  const error = isSelfProfile ? selfQuery.error : profileQuery.error;

  const employee = isSelfProfile ? selfQuery.data : profileQuery.data;

  if (isLoading) {
    return (
      <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
        Loading profile…
      </div>
    );
  }
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-lg border border-destructive/30 p-6 text-sm text-destructive"
      >
        We couldn&apos;t load this employee profile.
      </p>
    );
  }
  if (!employee) {
    return (
      <p
        role="alert"
        className="rounded-lg border p-6 text-sm text-muted-foreground"
      >
        Employee profile not found.
      </p>
    );
  }

  const joinedDate = employee.joinedDate
    ? new Date(employee.joinedDate).toLocaleDateString()
    : "Not provided";

  const projectNames =
    employee.projects.length > 0
      ? employee.projects.map((p) => p.name).join(", ")
      : "No projects assigned";

  const formSnapshot = isSelfProfile ? toFormState(employee) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={employee.name}
        subtitle={`${employee.id} · Employee profile`}
        actions={
          isSelfProfile ? (
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil data-icon="inline-start" className="size-4" />
              Edit profile
            </Button>
          ) : null
        }
      />
      <Panel>
        <CardContent className="flex flex-col gap-5 md:flex-row md:items-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-indigo-100 text-2xl font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            {employee.initials}
          </span>
          <div className="flex-1">
            <h2 className="text-xl font-semibold">{employee.name}</h2>
            <p className="text-muted-foreground">
              {employee.designation ?? "—"} · {employee.department ?? "—"}
            </p>
            <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Mail className="size-4" />
                {employee.email}
              </span>
              {employee.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="size-4" />
                  {employee.location}
                </span>
              )}
            </div>
          </div>
          {badge(employee.status)}
        </CardContent>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <CardHeader>
            <h3 className="font-semibold">Personal information</h3>
          </CardHeader>
          <ProfileDetailRows
            rows={[
              ["Full name", employee.name],
              ["Work email", employee.email],
              ["Location", display(employee.location)],
              ["Personal phone", display(employee.phone)],
              ["Address", display(employee.address)],
            ]}
          />
        </Panel>

        <Panel>
          <CardHeader>
            <h3 className="font-semibold">Employment information</h3>
          </CardHeader>
          <ProfileDetailRows
            rows={[
              ["Employee ID", employee.id],
              ["Department", employee.department ?? "—"],
              ["Designation", employee.designation ?? "—"],
              ["Joining date", joinedDate],
              ["Reporting manager", employee.manager ?? "—"],
              ["Status", employee.status.replace(/_/g, " ")],
              ...(isSelfProfile
                ? [["Assigned projects", projectNames] as const]
                : []),
            ]}
          />
        </Panel>

        {isSelfProfile ? (
          <>
            <Panel>
              <CardHeader>
                <h3 className="font-semibold">Emergency contact</h3>
              </CardHeader>
              <ProfileDetailRows
                rows={[
                  ["Name", display(employee.emergencyContactName)],
                  ["Phone", display(employee.emergencyContactPhone)],
                  ["Relationship", display(employee.emergencyContactRelationship)],
                ]}
              />
            </Panel>

            <Panel>
              <CardHeader>
                <h3 className="font-semibold">Bank details</h3>
              </CardHeader>
              <ProfileDetailRows
                rows={[
                  ["Account holder", display(employee.bankAccountHolderName)],
                  ["Bank", display(employee.bankName)],
                  ["Account number", maskAccountNumber(employee.bankAccountNumber)],
                  ["IFSC / routing", display(employee.bankIfsc)],
                ]}
              />
            </Panel>
          </>
        ) : (
          <Panel>
            <CardHeader>
              <h3 className="font-semibold">Projects</h3>
            </CardHeader>
            <CardContent className="text-sm">{projectNames}</CardContent>
          </Panel>
        )}
      </div>

      {isSelfProfile && formSnapshot ? (
        <EditProfileModal
          open={editOpen}
          initial={formSnapshot}
          onClose={() => setEditOpen(false)}
        />
      ) : null}
    </div>
  );
}