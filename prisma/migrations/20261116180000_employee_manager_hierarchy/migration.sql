-- Add CEO role
ALTER TYPE "Role" ADD VALUE 'CEO';

-- Reporting hierarchy (manager is another employee)
ALTER TABLE "employees" ADD COLUMN "managerId" TEXT;
ALTER TABLE "employees" ADD COLUMN "managerFeedback" JSONB NOT NULL DEFAULT '{}';

ALTER TABLE "employees" ADD CONSTRAINT "employees_managerId_fkey"
  FOREIGN KEY ("managerId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "employees_managerId_idx" ON "employees"("managerId");

ALTER TABLE "employees" DROP COLUMN IF EXISTS "manager";