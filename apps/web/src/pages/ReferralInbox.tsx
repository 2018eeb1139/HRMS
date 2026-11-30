import { Link } from "react-router-dom";
import { useApiQuery } from "../api/hooks";
import {
  Badge,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  Spinner,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "../components/ui";

type ReferralRow = {
  id: string;
  submittedAt: string;
  status: string;
  relationship: string | null;
  notes: string | null;
  referrerName: string;
  referrerDepartment: string | null;
  referrerEmail: string;
  roleId: string;
  roleTitle: string;
  projectName: string | null;
  candidateId: string;
  candidateName: string;
  candidateEmail: string | null;
  candidatePhone: string;
  applicationStatus: string;
  stageLabel: string;
};

const LIST_KEY = ["referrals"];

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString();
}

export function ReferralInbox() {
  const { data, isLoading, error } = useApiQuery<ReferralRow[]>(
    LIST_KEY,
    "/referrals",
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  if (error) {
    return (
      <PageHeader
        title="Employee referrals"
        subtitle="We could not load referrals."
      />
    );
  }

  const rows = data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee referrals"
        subtitle="Referrals submitted by employees for open roles. Open the candidate profile to continue in the hiring pipeline."
      />

      <Card>
        <CardContent className="pt-6">
          {rows.length === 0 ? (
            <EmptyState title="No employee referrals yet" />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Submitted</Th>
                  <Th>Referrer</Th>
                  <Th>Candidate</Th>
                  <Th>Role</Th>
                  <Th>Stage</Th>
                  <Th>Notes</Th>
                </Tr>
              </Thead>
              <Tbody>
                {rows.map((row) => (
                  <Tr key={row.id}>
                    <Td>{fmtDate(row.submittedAt)}</Td>
                    <Td>
                      <span className="font-medium">{row.referrerName}</span>
                      {row.referrerDepartment ? (
                        <span className="text-muted-foreground block text-xs">
                          {row.referrerDepartment}
                        </span>
                      ) : null}
                      <span className="text-muted-foreground block text-xs">
                        {row.referrerEmail}
                      </span>
                    </Td>
                    <Td>
                      <Link
                        to={`/candidates/${row.candidateId}`}
                        className="text-primary font-medium hover:underline"
                      >
                        {row.candidateName}
                      </Link>
                      <span className="text-muted-foreground block text-xs">
                        {row.candidatePhone}
                        {row.candidateEmail
                          ? ` · ${row.candidateEmail}`
                          : null}
                      </span>
                      {row.relationship ? (
                        <span className="text-muted-foreground block text-xs">
                          {row.relationship}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      <Link
                        to={`/roles/${row.roleId}`}
                        className="hover:underline"
                      >
                        {row.roleTitle}
                      </Link>
                      {row.projectName ? (
                        <span className="text-muted-foreground block text-xs">
                          {row.projectName}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      <Badge variant="secondary">{row.stageLabel}</Badge>
                      <span className="text-muted-foreground block text-xs">
                        {row.applicationStatus}
                      </span>
                    </Td>
                    <Td className="max-w-[200px] truncate text-sm">
                      {row.notes ?? "—"}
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