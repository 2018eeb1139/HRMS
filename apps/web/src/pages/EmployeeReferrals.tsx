import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiMultipartPost } from "../api/client";
import { useApiQuery } from "../api/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Spinner,
  Table,
  Tbody,
  Td,
  Textarea,
  Th,
  Thead,
  Tr,
} from "../components/ui";

type OpenRole = {
  id: string;
  title: string;
  location: string | null;
  employmentType: string | null;
  departmentName: string | null;
  projectName: string | null;
};

type MyReferral = {
  id: string;
  submittedAt: string;
  status: string;
  relationship: string | null;
  roleTitle: string;
  projectName: string | null;
  candidateName: string;
  candidateId: string;
  applicationStatus: string;
  stageLabel: string;
};

const ROLES_KEY = ["employee-portal", "referrals", "open-roles"];
const LIST_KEY = ["employee-portal", "referrals"];

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString();
}

function roleLabel(role: OpenRole): string {
  const bits = [role.title];
  if (role.projectName) bits.push(role.projectName);
  if (role.departmentName) bits.push(role.departmentName);
  return bits.join(" · ");
}

export function EmployeeReferrals() {
  const queryClient = useQueryClient();
  const { data: openRoles, isLoading: rolesLoading } = useApiQuery<OpenRole[]>(
    ROLES_KEY,
    "/employee-portal/referrals/open-roles",
  );
  const {
    data: myReferrals,
    isLoading: listLoading,
    error: listError,
  } = useApiQuery<MyReferral[]>(LIST_KEY, "/employee-portal/referrals");

  const [roleId, setRoleId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [currentCompany, setCurrentCompany] = useState("");
  const [currentRole, setCurrentRole] = useState("");
  const [relationship, setRelationship] = useState("");
  const [notes, setNotes] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const roleOptions = openRoles ?? [];
  const selectedRole = useMemo(
    () => roleOptions.find((role) => role.id === roleId),
    [roleOptions, roleId],
  );

  const submit = useMutation({
    mutationFn: async () => {
      if (!resumeFile) {
        throw new Error("Resume is required.");
      }
      const fields: Record<string, string> = {
        roleId,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        currentCompany: currentCompany.trim(),
        currentRole: currentRole.trim(),
        relationship: relationship.trim(),
      };
      const linkedin = linkedinUrl.trim();
      if (linkedin) fields.linkedinUrl = linkedin;
      const noteText = notes.trim();
      if (noteText) fields.notes = noteText;

      return apiMultipartPost<{ id: string; roleTitle: string }>(
        "/employee-portal/referrals",
        fields,
        resumeFile,
      );
    },
    onSuccess: async (created) => {
      setFormError(null);
      setFormSuccess(
        `Referral submitted for ${created.roleTitle}. HR will review the application.`,
      );
      setRoleId("");
      setName("");
      setEmail("");
      setPhone("");
      setLinkedinUrl("");
      setCurrentCompany("");
      setCurrentRole("");
      setRelationship("");
      setNotes("");
      setResumeFile(null);
      await queryClient.invalidateQueries({ queryKey: LIST_KEY });
    },
    onError: (err: Error) => {
      setFormSuccess(null);
      setFormError(err.message || "Could not submit referral");
    },
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormSuccess(null);
    if (!roleId) {
      setFormError("Select an open role.");
      return;
    }
    if (
      !name.trim() ||
      !phone.trim() ||
      !email.trim() ||
      !currentCompany.trim() ||
      !currentRole.trim() ||
      !relationship.trim()
    ) {
      setFormError(
        "Fill in candidate name, phone, email, current company, current role, and how you know them.",
      );
      return;
    }
    if (!resumeFile) {
      setFormError("Attach the candidate's resume.");
      return;
    }
    setFormError(null);
    submit.mutate();
  };

  if (rolesLoading || listLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  const referrals = myReferrals ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Refer a candidate"
        subtitle="Submit someone you know for an open role. HR reviews referrals in the same hiring pipeline as other applicants."
      />

      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">New referral</h2>
        </CardHeader>
        <CardContent>
          {roleOptions.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              There are no roles listed for referrals right now. Only roles with
              status <strong className="font-medium">Open</strong> or{" "}
              <strong className="font-medium">In progress</strong> appear here
              (draft or pending roles are hidden). Ask HR to publish the role
              from the role page before you can refer someone.
            </p>
          ) : (
            <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
              <Field label="Open role" required className="md:col-span-2">
                <Select
                  value={roleId || null}
                  onValueChange={(value) => setRoleId(value ?? "")}
                >
                  <SelectTrigger className="w-full min-w-0">
                    <span className="line-clamp-2 flex-1 text-left text-sm">
                      {selectedRole ? (
                        roleLabel(selectedRole)
                      ) : (
                        <span className="text-muted-foreground">
                          Select role
                        </span>
                      )}
                    </span>
                  </SelectTrigger>
                  <SelectContent className="w-[var(--anchor-width)] max-w-[min(100vw-2rem,40rem)]">
                    {roleOptions.map((role) => (
                      <SelectItem
                        key={role.id}
                        value={role.id}
                        className="whitespace-normal"
                      >
                        {roleLabel(role)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Candidate name" required>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </Field>
              <Field label="Phone" required>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </Field>
              <Field label="Email" required>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </Field>
              <Field label="LinkedIn (optional)">
                <Input
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://"
                />
              </Field>
              <Field label="Current company" required>
                <Input
                  value={currentCompany}
                  onChange={(e) => setCurrentCompany(e.target.value)}
                  required
                />
              </Field>
              <Field label="Current role" required>
                <Input
                  value={currentRole}
                  onChange={(e) => setCurrentRole(e.target.value)}
                  required
                />
              </Field>
              <Field label="How do you know them?" required>
                <Input
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder="e.g. Former colleague"
                  required
                />
              </Field>
              <Field label="Resume" required className="md:col-span-2">
                <Input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) =>
                    setResumeFile(e.target.files?.[0] ?? null)
                  }
                  required
                />
              </Field>
              <Field label="Notes for HR (optional)" className="md:col-span-2">
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                />
              </Field>
              {formError ? (
                <p className="text-destructive text-sm md:col-span-2">
                  {formError}
                </p>
              ) : null}
              {formSuccess ? (
                <p className="text-sm text-emerald-600 dark:text-emerald-400 md:col-span-2">
                  {formSuccess}
                </p>
              ) : null}
              <div className="md:col-span-2">
                <Button type="submit" disabled={submit.isPending}>
                  {submit.isPending ? "Submitting…" : "Submit referral"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Your referrals</h2>
        </CardHeader>
        <CardContent>
          {listError ? (
            <p className="text-destructive text-sm">
              Could not load your referrals.
            </p>
          ) : referrals.length === 0 ? (
            <EmptyState title="No referrals yet" />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Submitted</Th>
                  <Th>Candidate</Th>
                  <Th>Role</Th>
                  <Th>Stage</Th>
                  <Th>Status</Th>
                </Tr>
              </Thead>
              <Tbody>
                {referrals.map((row) => (
                  <Tr key={row.id}>
                    <Td>{fmtDate(row.submittedAt)}</Td>
                    <Td>{row.candidateName}</Td>
                    <Td>
                      {row.roleTitle}
                      {row.projectName ? (
                        <span className="text-muted-foreground block text-xs">
                          {row.projectName}
                        </span>
                      ) : null}
                    </Td>
                    <Td>{row.stageLabel}</Td>
                    <Td>
                      <Badge variant="secondary">{row.applicationStatus}</Badge>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}