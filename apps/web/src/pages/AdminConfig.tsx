import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useApiMutation, useApiQuery } from "../api/hooks";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "../components/ui";

type Department = { id: string; name: string };
type Skill = { id: string; name: string };
type Seniority = { id: string; name: string; rank: number };
type PipelineStage = {
  id: string;
  key: string;
  label: string;
  order: number;
  isTerminal?: boolean;
};
type Holiday = {
  id: string;
  date: string;
  holiday: string;
  type: string;
  day: string;
};
type OrgSetting = { id: string; headcountCountsOn: "OFFER_ACCEPTED" | "JOINED" };

type AdminTab = "general" | "lookups" | "pipeline" | "holidays";

const TABS: { id: AdminTab; label: string }[] = [
  { id: "general", label: "Organization" },
  { id: "lookups", label: "Departments & skills" },
  { id: "pipeline", label: "Pipeline stages" },
  { id: "holidays", label: "Holidays" },
];

function formatHolidayDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function ConfigTabs({
  active,
  onChange,
}: {
  active: AdminTab;
  onChange: (tab: AdminTab) => void;
}) {
  return (
    <div
      className="flex w-fit gap-1 rounded-lg bg-muted p-1"
      aria-label="Admin configuration sections"
    >
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`rounded-md px-3 py-2 text-sm ${
            active === tab.id
              ? "bg-card font-medium shadow-sm"
              : "text-muted-foreground"
          }`}
          aria-pressed={active === tab.id}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function LookupCard({
  title,
  description,
  rows,
  isLoading,
  name,
  onNameChange,
  onAdd,
  adding,
  addDisabled,
  extraFields,
}: {
  title: string;
  description: string;
  rows: Array<{ id: string; primary: string; secondary?: string }>;
  isLoading: boolean;
  name: string;
  onNameChange: (value: string) => void;
  onAdd: () => void;
  adding: boolean;
  addDisabled?: boolean;
  extraFields?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : rows.length ? (
          <Table>
            <Thead>
              <Tr>
                <Th>Name</Th>
                {rows.some((row) => row.secondary) ? <Th>Details</Th> : null}
              </Tr>
            </Thead>
            <Tbody>
              {rows.map((row) => (
                <Tr key={row.id}>
                  <Td className="font-medium">{row.primary}</Td>
                  {rows.some((r) => r.secondary) ? (
                    <Td className="text-muted-foreground">
                      {row.secondary ?? "—"}
                    </Td>
                  ) : null}
                </Tr>
              ))}
            </Tbody>
          </Table>
        ) : (
          <p className="text-sm text-muted-foreground">No records yet.</p>
        )}

        {!addDisabled && (
          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end">
            <Field label="Add new" htmlFor={`add-${title}`} className="flex-1">
              <Input
                id={`add-${title}`}
                value={name}
                placeholder={`New ${title.toLowerCase().slice(0, -1)}…`}
                onChange={(event) => onNameChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    onAdd();
                  }
                }}
              />
            </Field>
            {extraFields}
            <Button
              type="button"
              onClick={onAdd}
              loading={adding}
              disabled={!name.trim()}
            >
              Add
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function AdminConfig() {
  const { me } = useAuth();
  const isAdmin = me?.role === "ADMIN";
  const canAddSkill =
    me?.role === "ADMIN" ||
    me?.role === "HR" ||
    me?.role === "MANAGER" ||
    me?.role === "MANAGER" ||
    me?.role === "MANAGER";

  const [tab, setTab] = useState<AdminTab>("general");
  const [deptName, setDeptName] = useState("");
  const [skillName, setSkillName] = useState("");
  const [seniorityName, setSeniorityName] = useState("");
  const [seniorityRank, setSeniorityRank] = useState("1");
  const [stageKey, setStageKey] = useState("");
  const [stageLabel, setStageLabel] = useState("");
  const [stageOrder, setStageOrder] = useState("0");
  const [headcountRule, setHeadcountRule] = useState<
    "OFFER_ACCEPTED" | "JOINED" | ""
  >("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const departmentsQuery = useApiQuery<Department[]>(
    ["config", "departments"],
    "/config/departments",
  );
  const skillsQuery = useApiQuery<Skill[]>(["config", "skills"], "/config/skills");
  const seniorityQuery = useApiQuery<Seniority[]>(
    ["config", "seniority"],
    "/config/seniority",
  );
  const stagesQuery = useApiQuery<PipelineStage[]>(
    ["config", "stages"],
    "/config/stages",
  );
  const holidaysQuery = useApiQuery<Holiday[]>(
    ["config", "holidays"],
    "/config/holidays",
  );
  const orgQuery = useApiQuery<OrgSetting>(["config", "org-setting"], "/config/org-setting", {
    enabled: isAdmin,
  });

  const deptMutation = useApiMutation<Department>(
    "/config/departments",
    "POST",
    [["config", "departments"]],
  );
  const skillMutation = useApiMutation<Skill>("/config/skills", "POST", [
    ["config", "skills"],
  ]);
  const seniorityMutation = useApiMutation<Seniority>(
    "/config/seniority",
    "POST",
    [["config", "seniority"]],
  );
  const stageMutation = useApiMutation<PipelineStage>(
    "/config/stages",
    "POST",
    [["config", "stages"]],
  );
  const orgMutation = useApiMutation<OrgSetting>("/config/org-setting", "PUT", [
    ["config", "org-setting"],
  ]);

  const orgHeadcount =
    headcountRule || orgQuery.data?.headcountCountsOn || "OFFER_ACCEPTED";

  async function addDepartment() {
    if (!deptName.trim()) return;
    setError(null);
    try {
      await deptMutation.mutateAsync({ name: deptName.trim() });
      setDeptName("");
      setNotice("Department added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add department.");
    }
  }

  async function addSkill() {
    if (!skillName.trim()) return;
    setError(null);
    try {
      await skillMutation.mutateAsync({ name: skillName.trim() });
      setSkillName("");
      setNotice("Skill added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add skill.");
    }
  }

  async function addSeniority() {
    const rank = Number(seniorityRank);
    if (!seniorityName.trim() || !Number.isInteger(rank) || rank < 0) return;
    setError(null);
    try {
      await seniorityMutation.mutateAsync({
        name: seniorityName.trim(),
        rank,
      });
      setSeniorityName("");
      setSeniorityRank("1");
      setNotice("Seniority level added.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not add seniority level.",
      );
    }
  }

  async function addStage() {
    const order = Number(stageOrder);
    if (!stageKey.trim() || !stageLabel.trim() || !Number.isInteger(order) || order < 0) {
      return;
    }
    setError(null);
    try {
      await stageMutation.mutateAsync({
        key: stageKey.trim().toUpperCase().replace(/\s+/g, "_"),
        label: stageLabel.trim(),
        order,
      });
      setStageKey("");
      setStageLabel("");
      setStageOrder(String((stagesQuery.data?.length ?? 0) + 1));
      setNotice("Pipeline stage added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add stage.");
    }
  }

  async function saveOrgSetting() {
    if (!isAdmin) return;
    const rule = headcountRule || orgQuery.data?.headcountCountsOn;
    if (!rule) return;
    setError(null);
    setNotice(null);
    try {
      await orgMutation.mutateAsync({ headcountCountsOn: rule });
      setHeadcountRule("");
      setNotice("Organization settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Admin configuration"
        subtitle="Organization settings, lookup data, and hiring pipeline defaults"
      />

      {!isAdmin && (
        <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          Some actions are limited to <strong className="text-foreground">ADMIN</strong> users.
          You can browse holidays and reference data below.
        </p>
      )}

      {(error || notice) && (
        <p
          role={error ? "alert" : "status"}
          className={`text-sm ${error ? "text-destructive" : "text-muted-foreground"}`}
        >
          {error ?? notice}
        </p>
      )}

      <ConfigTabs
        active={tab}
        onChange={(next) => {
          setTab(next);
          setError(null);
          setNotice(null);
        }}
      />

      {tab === "general" && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">Headcount counting</h2>
            <p className="text-sm text-muted-foreground">
              Choose when a filled role increments project headcount.
            </p>
          </CardHeader>
          <CardContent className="flex max-w-md flex-col gap-4">
            {isAdmin ? (
              <>
                {orgQuery.isLoading ? (
                  <Spinner />
                ) : orgQuery.error ? (
                  <p className="text-sm text-destructive">{orgQuery.error.message}</p>
                ) : (
                  <>
                    <Field label="Count headcount when" htmlFor="headcount-rule">
                      <Select
                        value={orgHeadcount}
                        onValueChange={(value) => {
                          if (value === "OFFER_ACCEPTED" || value === "JOINED") {
                            setHeadcountRule(value);
                          }
                        }}
                      >
                        <SelectTrigger id="headcount-rule" className="w-full">
                          <SelectValue placeholder="Select rule" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="OFFER_ACCEPTED">
                            Offer accepted
                          </SelectItem>
                          <SelectItem value="JOINED">Candidate joined</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Button
                      type="button"
                      onClick={() => void saveOrgSetting()}
                      loading={orgMutation.isPending}
                    >
                      Save settings
                    </Button>
                  </>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Only administrators can change this setting.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "lookups" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <LookupCard
            title="Departments"
            description="Used for roles, employees, and filtering."
            rows={(departmentsQuery.data ?? []).map((d) => ({
              id: d.id,
              primary: d.name,
            }))}
            isLoading={departmentsQuery.isLoading}
            name={deptName}
            onNameChange={setDeptName}
            onAdd={() => void addDepartment()}
            adding={deptMutation.isPending}
            addDisabled={!isAdmin}
          />
          <LookupCard
            title="Skills"
            description="Candidate and role skill tags."
            rows={(skillsQuery.data ?? []).map((s) => ({
              id: s.id,
              primary: s.name,
            }))}
            isLoading={skillsQuery.isLoading}
            name={skillName}
            onNameChange={setSkillName}
            onAdd={() => void addSkill()}
            adding={skillMutation.isPending}
            addDisabled={!canAddSkill}
          />
          <LookupCard
            title="Seniority levels"
            description="Ordered levels for roles and feedback templates."
            rows={(seniorityQuery.data ?? []).map((s) => ({
              id: s.id,
              primary: s.name,
              secondary: `Rank ${s.rank}`,
            }))}
            isLoading={seniorityQuery.isLoading}
            name={seniorityName}
            onNameChange={setSeniorityName}
            onAdd={() => void addSeniority()}
            adding={seniorityMutation.isPending}
            addDisabled={!isAdmin}
            extraFields={
              <Field label="Rank" htmlFor="seniority-rank" className="w-28">
                <Input
                  id="seniority-rank"
                  type="number"
                  min={0}
                  step={1}
                  value={seniorityRank}
                  onChange={(event) => setSeniorityRank(event.target.value)}
                />
              </Field>
            }
          />
        </div>
      )}

      {tab === "pipeline" && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">Pipeline stages</h2>
            <p className="text-sm text-muted-foreground">
              Kanban columns and application stage keys (order matters).
            </p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {stagesQuery.isLoading ? (
              <Spinner />
            ) : stagesQuery.error ? (
              <p className="text-sm text-destructive">{stagesQuery.error.message}</p>
            ) : (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Order</Th>
                    <Th>Key</Th>
                    <Th>Label</Th>
                    <Th>Terminal</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {(stagesQuery.data ?? []).map((stage) => (
                    <Tr key={stage.id}>
                      <Td>{stage.order}</Td>
                      <Td className="font-mono text-xs">{stage.key}</Td>
                      <Td className="font-medium">{stage.label}</Td>
                      <Td className="text-muted-foreground">
                        {stage.isTerminal ? "Yes" : "—"}
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}

            {isAdmin && (
              <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
                <Field label="Stage key" htmlFor="stage-key">
                  <Input
                    id="stage-key"
                    placeholder="e.g. SCREENING"
                    value={stageKey}
                    onChange={(event) => setStageKey(event.target.value)}
                  />
                </Field>
                <Field label="Label" htmlFor="stage-label">
                  <Input
                    id="stage-label"
                    placeholder="Screening"
                    value={stageLabel}
                    onChange={(event) => setStageLabel(event.target.value)}
                  />
                </Field>
                <Field label="Order" htmlFor="stage-order">
                  <Input
                    id="stage-order"
                    type="number"
                    min={0}
                    value={stageOrder}
                    onChange={(event) => setStageOrder(event.target.value)}
                  />
                </Field>
                <Button
                  type="button"
                  onClick={() => void addStage()}
                  loading={stageMutation.isPending}
                >
                  Add stage
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "holidays" && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">Company holidays</h2>
            <p className="text-sm text-muted-foreground">
              Use the Holidays page to add or edit calendar entries (HR / Admin).
            </p>
          </CardHeader>
          <CardContent>
            {holidaysQuery.isLoading ? (
              <Spinner />
            ) : holidaysQuery.error ? (
              <p className="text-sm text-destructive">{holidaysQuery.error.message}</p>
            ) : (holidaysQuery.data ?? []).length ? (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Date</Th>
                    <Th>Holiday</Th>
                    <Th>Type</Th>
                    <Th>Day</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {(holidaysQuery.data ?? []).map((row) => (
                    <Tr key={row.id}>
                      <Td>{formatHolidayDate(row.date)}</Td>
                      <Td className="font-medium">{row.holiday}</Td>
                      <Td className="text-muted-foreground">{row.type}</Td>
                      <Td className="text-muted-foreground">{row.day}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            ) : (
              <p className="text-sm text-muted-foreground">No holidays configured.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}