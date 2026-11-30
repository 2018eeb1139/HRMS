import { Download, FileText } from "lucide-react";
import {
  Button,
  CardContent,
  CardHeader,
  PageHeader,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "../../components/ui";
import { Panel } from "./shared";

export function Documents() {
  const docs = [
    ["Employment contract", "Employment documents", "12 Jan 2022"],
    ["April 2025 payslip", "Payslips", "30 Apr 2025"],
    ["Form 16 — FY 2023-24", "Tax documents", "31 May 2024"],
    ["Code of conduct", "Company policies", "01 Jan 2025"],
    ["B.Tech certificate", "Certificates", "12 Jan 2022"],
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Documents"
        subtitle="Access your employment, payroll, and policy documents"
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {["All documents", "Employment", "Payslips", "Policies"].map(
          (label, i) => (
            <Panel key={label}>
              <CardContent className="flex items-center gap-3">
                <FileText className="size-5 text-indigo-600" />
                <div>
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-xs text-muted-foreground">
                    {i === 0 ? "24 files" : `${[8, 6, 5][i - 1] ?? 5} files`}
                  </p>
                </div>
              </CardContent>
            </Panel>
          ),
        )}
      </div>
      <Panel>
        <CardHeader>
          <h2 className="font-semibold">Your documents</h2>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Document</Th>
                <Th>Category</Th>
                <Th>Uploaded</Th>
                <Th />
              </Tr>
            </Thead>
            <Tbody>
              {docs.map((d) => (
                <Tr key={d[0]}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <span className="rounded-md bg-indigo-50 p-2 text-indigo-600">
                        <FileText className="size-4" />
                      </span>
                      {d[0]}
                    </div>
                  </Td>
                  <Td>{d[1]}</Td>
                  <Td>{d[2]}</Td>
                  <Td>
                    <Button variant="outline" size="sm">
                      <Download className="size-4" />
                      Download
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Panel>
    </div>
  );
}
