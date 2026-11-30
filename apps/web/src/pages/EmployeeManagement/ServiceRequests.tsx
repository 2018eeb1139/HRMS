import { useState } from "react";
import { Plus } from "lucide-react";
import {
  Button,
  CardContent,
  CardHeader,
  Input,
  Modal,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "../../components/ui";
import { badge, Panel, Stat } from "./shared";

export function ServiceRequests() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Service requests"
        subtitle="Get support from HR, IT, Finance, and Administration"
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus data-icon="inline-start" />
            Create request
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Open requests" value="3" detail="1 high priority" />
        <Stat label="Resolved this month" value="18" detail="94% within SLA" />
        <Stat label="Average response" value="6h" detail="Down from 8h" />
      </div>
      <Panel>
        <CardHeader>
          <h2 className="font-semibold">My requests</h2>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Request</Th>
                <Th>Category</Th>
                <Th>Created</Th>
                <Th>Priority</Th>
                <Th>Status</Th>
              </Tr>
            </Thead>
            <Tbody>
              {[
                [
                  "Laptop access for new project",
                  "IT",
                  "Apr 14, 2025",
                  "High",
                  "In progress",
                ],
                [
                  "Update bank account details",
                  "Payroll",
                  "Apr 12, 2025",
                  "Normal",
                  "Open",
                ],
                [
                  "Employment verification letter",
                  "HR",
                  "Apr 08, 2025",
                  "Normal",
                  "Resolved",
                ],
              ].map((r) => (
                <Tr key={r[0]}>
                  {r.map((c, i) => (
                    <Td key={c}>{i === 4 ? badge(c) : c}</Td>
                  ))}
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Panel>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Create service request"
      >
        <div className="flex flex-col gap-4">
          <Input placeholder="Request title" />
          <Select>
            <SelectTrigger>
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              {[
                "HR",
                "IT",
                "Finance",
                "Payroll",
                "Administration",
                "Other",
              ].map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input placeholder="Describe what you need" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setOpen(false)}>Submit request</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
