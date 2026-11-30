import { useMemo, useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { HolidayType } from "@picode-hr/shared";
import { useAuth } from "../../context/AuthContext";
import { apiSend } from "../../api/client";
import { useApiQuery } from "../../api/hooks";
import {
  Button,
  CardContent,
  CardHeader,
  Field,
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
import { Panel } from "./shared";

type Holiday = {
  id: string;
  date: string;
  holiday: string;
  type: string;
  day: string;
};

const HOLIDAYS_KEY = ["holidays"];
const CONFIG_HOLIDAYS_KEY = ["config", "holidays"];

const HOLIDAY_TYPES: HolidayType[] = [
  "National",
  "Company",
  "Optional",
  "Regional",
];

function formatHolidayDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const monthLabel = new Date(year, month - 1, day).toLocaleDateString(
    undefined,
    { month: "short" },
  );
  return `${String(day).padStart(2, "0")} ${monthLabel} ${year}`;
}

function toInputDate(value: string): string {
  return value.slice(0, 10);
}

function weekdayPreview(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "—";
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.valueOf())) return "—";
  return parsed.toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
}

type HolidayForm = {
  date: string;
  holiday: string;
  type: HolidayType;
};

export function Holidays() {
  const { me } = useAuth();
  const canManage = me?.role === "ADMIN" || me?.role === "HR";
  const queryClient = useQueryClient();

  const { data, error, isLoading } = useApiQuery<Holiday[]>(
    HOLIDAYS_KEY,
    "/config/holidays",
  );
  const holidays = data ?? [];

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Holiday | null>(null);
  const [form, setForm] = useState<HolidayForm>({
    date: "",
    holiday: "",
    type: "Company",
  });
  const [formError, setFormError] = useState<string | null>(null);

  const dayPreview = useMemo(() => weekdayPreview(form.date), [form.date]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: HOLIDAYS_KEY });
    await queryClient.invalidateQueries({ queryKey: CONFIG_HOLIDAYS_KEY });
    await queryClient.invalidateQueries({
      queryKey: ["employee-portal", "upcoming-holidays"],
    });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        date: form.date,
        holiday: form.holiday.trim(),
        type: form.type,
      };
      if (editing) {
        return apiSend<Holiday>(
          `/config/holidays/${editing.id}`,
          "PUT",
          payload,
        );
      }
      return apiSend<Holiday>("/config/holidays", "POST", payload);
    },
    onSuccess: async () => {
      await invalidate();
      setModalOpen(false);
      setEditing(null);
      setFormError(null);
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ date: "", holiday: "", type: "Company" });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (row: Holiday) => {
    setEditing(row);
    setForm({
      date: toInputDate(row.date),
      holiday: row.holiday,
      type: (HOLIDAY_TYPES.includes(row.type as HolidayType)
        ? row.type
        : "Company") as HolidayType,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const canSave =
    form.date.trim().length > 0 && form.holiday.trim().length > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Holidays"
        subtitle="Company holidays and observances"
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus data-icon="inline-start" />
              Add holiday
            </Button>
          ) : undefined
        }
      />
      <Panel>
        <CardHeader>
          <h2 className="font-semibold">Holiday calendar</h2>
          {canManage ? (
            <p className="text-sm text-muted-foreground">
              Add or edit entries — employees see updates on their calendar.
            </p>
          ) : null}
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Date</Th>
                <Th>Holiday</Th>
                <Th>Type</Th>
                <Th>Day</Th>
                {canManage ? <Th className="text-right">Actions</Th> : null}
              </Tr>
            </Thead>
            <Tbody>
              {isLoading ? (
                <Tr>
                  <Td colSpan={canManage ? 5 : 4} className="text-center text-muted-foreground">
                    Loading holidays…
                  </Td>
                </Tr>
              ) : error ? (
                <Tr>
                  <Td colSpan={canManage ? 5 : 4}>
                    <p role="alert" className="text-destructive">
                      We couldn&apos;t load holidays. {error.message}
                    </p>
                  </Td>
                </Tr>
              ) : holidays.length ? (
                holidays.map((holiday) => (
                  <Tr key={holiday.id}>
                    <Td>{formatHolidayDate(holiday.date)}</Td>
                    <Td>{holiday.holiday}</Td>
                    <Td>{holiday.type}</Td>
                    <Td>{holiday.day}</Td>
                    {canManage ? (
                      <Td className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(holiday)}
                        >
                          <Pencil className="size-4" data-icon="inline-start" />
                          Edit
                        </Button>
                      </Td>
                    ) : null}
                  </Tr>
                ))
              ) : (
                <Tr>
                  <Td
                    colSpan={canManage ? 5 : 4}
                    className="text-center text-muted-foreground"
                  >
                    No holidays found.
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Panel>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? "Edit holiday" : "Add holiday"}
      >
        <div className="flex flex-col gap-4">
          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          <Field label="Date" required>
            <Input
              type="date"
              value={form.date}
              onChange={(e) =>
                setForm((current) => ({ ...current, date: e.target.value }))
              }
            />
          </Field>
          <Field label="Day of week">
            <p className="text-sm text-muted-foreground">{dayPreview}</p>
          </Field>
          <Field label="Holiday name" required>
            <Input
              value={form.holiday}
              onChange={(e) =>
                setForm((current) => ({ ...current, holiday: e.target.value }))
              }
              placeholder="e.g. Independence Day"
            />
          </Field>
          <Field label="Type" required>
            <Select
              value={form.type}
              onValueChange={(value) =>
                setForm((current) => ({
                  ...current,
                  type: (value ?? "Company") as HolidayType,
                }))
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HOLIDAY_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setModalOpen(false);
                setEditing(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!canSave || saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}