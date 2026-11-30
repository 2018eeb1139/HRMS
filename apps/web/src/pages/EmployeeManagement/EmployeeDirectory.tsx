import { useEffect, useRef, useState } from "react";
import { Filter, Mail, Search } from "lucide-react";
import {
  CardContent,
  Input,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui";
import {
  Command,
  CommandEmpty,
  CommandItem,
  CommandList,
} from "../../components/ui/command";
import { useApiQuery } from "../../api/hooks";
import { Panel } from "./shared";

type DirectoryEmployee = {
  id: string;
  name: string;
  initials: string;
  email: string;
  department: string | null;
  designation: string | null;
  location: string | null;
};

type EmployeeDirectoryResponse = {
  employees: DirectoryEmployee[];
  departments: string[];
  locations: string[];
};

function EmployeeDirectoryCard({
  employee,
}: {
  employee: DirectoryEmployee;
}) {
  return (
    <Panel className="max-w-lg">
      <CardContent className="flex gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
          {employee.initials}
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold text-foreground">{employee.name}</h2>
          <p className="truncate text-sm text-muted-foreground">
            {employee.designation ?? "Role not specified"}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {employee.department ?? "Department not specified"} ·{" "}
            {employee.location ?? "Location not specified"}
          </p>
          <a
            className="mt-2 flex items-center gap-1 text-xs text-indigo-600 hover:underline dark:text-indigo-400"
            href={`mailto:${employee.email}`}
          >
            <Mail className="size-3 shrink-0" />
            {employee.email}
          </a>
        </div>
      </CardContent>
    </Panel>
  );
}

export function EmployeeDirectory() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [location, setLocation] = useState("all");
  const [typeaheadOpen, setTypeaheadOpen] = useState(false);
  const [selected, setSelected] = useState<DirectoryEmployee | null>(null);
  const [filterOptions, setFilterOptions] = useState<{
    departments: string[];
    locations: string[];
  }>({ departments: [], locations: [] });

  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    if (!typeaheadOpen) return;
    function handlePointerDown(event: MouseEvent) {
      const node = searchRef.current;
      if (node && !node.contains(event.target as Node)) {
        setTypeaheadOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [typeaheadOpen]);

  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (department !== "all") params.set("department", department);
  if (location !== "all") params.set("location", location);
  const queryString = params.toString();
  const typeaheadEnabled = search.length >= 1;

  const { data, error, isLoading, isFetching } =
    useApiQuery<EmployeeDirectoryResponse>(
      ["employee-directory", search, department, location],
      `/users/directory${queryString ? `?${queryString}` : ""}`,
      { enabled: typeaheadEnabled },
    );

  const suggestions = data?.employees ?? [];

  useEffect(() => {
    if (!data) return;
    setFilterOptions({
      departments: data.departments,
      locations: data.locations,
    });
  }, [data]);

  function pickEmployee(employee: DirectoryEmployee) {
    setSelected(employee);
    setSearchInput(employee.name);
    setTypeaheadOpen(false);
  }

  const showTypeahead = typeaheadOpen && typeaheadEnabled;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Employee directory"
        subtitle="Find and connect with colleagues across Picode HR"
      />
      <div className="flex flex-col gap-3 md:flex-row">
        <div ref={searchRef} className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            className="pl-9"
            role="combobox"
            aria-expanded={showTypeahead}
            aria-controls="employee-directory-suggestions"
            aria-autocomplete="list"
            placeholder="Search by name, role, or department"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setSelected(null);
              setTypeaheadOpen(true);
            }}
            onFocus={() => setTypeaheadOpen(true)}
          />
          {showTypeahead && (
            <div
              id="employee-directory-suggestions"
              role="listbox"
              className="absolute top-full z-50 mt-1 w-full overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-md"
            >
              <Command shouldFilter={false}>
                <CommandList>
                  {isLoading || isFetching ? (
                    <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                      Searching…
                    </div>
                  ) : error ? (
                    <div
                      role="alert"
                      className="px-3 py-6 text-center text-sm text-destructive"
                    >
                      Could not load results.
                    </div>
                  ) : suggestions.length ? (
                    suggestions.map((employee) => (
                      <CommandItem
                        key={employee.id}
                        value={employee.id}
                        onMouseDown={(event) => event.preventDefault()}
                        onSelect={() => pickEmployee(employee)}
                        className="cursor-pointer"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          {employee.initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{employee.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {employee.designation ?? "—"}
                            {employee.department
                              ? ` · ${employee.department}`
                              : null}
                          </p>
                        </div>
                      </CommandItem>
                    ))
                  ) : (
                    <CommandEmpty>No colleagues match your search.</CommandEmpty>
                  )}
                </CommandList>
              </Command>
            </div>
          )}
        </div>
        <Select
          value={department}
          onValueChange={(value) => {
            setDepartment(value ?? "all");
            setSelected(null);
          }}
        >
          <SelectTrigger
            aria-label="Filter by department"
            className="w-full md:w-52"
          >
            <Filter className="size-4" />
            <SelectValue placeholder="Department" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All departments</SelectItem>
            {filterOptions.departments.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={location}
          onValueChange={(value) => {
            setLocation(value ?? "all");
            setSelected(null);
          }}
        >
          <SelectTrigger
            aria-label="Filter by location"
            className="w-full md:w-48"
          >
            <SelectValue placeholder="Location" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All locations</SelectItem>
            {filterOptions.locations.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selected ? (
        <EmployeeDirectoryCard employee={selected} />
      ) : (
        <Panel>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {searchInput.trim().length === 0
              ? "Start typing to search for a colleague, then select them to view their profile."
              : "Select a colleague from the suggestions to view their profile."}
          </CardContent>
        </Panel>
      )}
    </div>
  );
}