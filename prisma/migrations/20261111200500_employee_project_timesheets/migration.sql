CREATE TABLE "employee_projects" (
    "employeeId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_projects_pkey" PRIMARY KEY ("employeeId", "projectId")
);

ALTER TABLE "employee_timesheets"
    ADD COLUMN "projectId" TEXT,
    ADD COLUMN "workDate" DATE,
    ADD COLUMN "description" TEXT;

DROP INDEX "employee_timesheets_employeeId_weekStart_key";

CREATE UNIQUE INDEX "employee_timesheets_employeeId_projectId_workDate_key"
    ON "employee_timesheets"("employeeId", "projectId", "workDate");
CREATE INDEX "employee_timesheets_employeeId_workDate_idx"
    ON "employee_timesheets"("employeeId", "workDate");
CREATE INDEX "employee_projects_projectId_idx"
    ON "employee_projects"("projectId");

ALTER TABLE "employee_projects"
    ADD CONSTRAINT "employee_projects_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "employees"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "employee_projects"
    ADD CONSTRAINT "employee_projects_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "employee_timesheets"
    ADD CONSTRAINT "employee_timesheets_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
