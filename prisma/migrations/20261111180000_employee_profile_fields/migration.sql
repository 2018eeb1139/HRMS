CREATE TYPE "EmployeeStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'PROBATION', 'PIP');

ALTER TABLE "employees"
  RENAME COLUMN "jobTitle" TO "designation";

ALTER TABLE "employees"
  RENAME COLUMN "employmentDate" TO "joinedDate";

ALTER TABLE "employees"
  ADD COLUMN "initials" TEXT,
  ADD COLUMN "manager" TEXT,
  ADD COLUMN "status" "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "location" TEXT;

UPDATE "employees"
SET "initials" = upper(
  left(split_part(trim("name"), ' ', 1), 1) ||
  CASE
    WHEN strpos(trim("name"), ' ') > 0
      THEN left(split_part(trim("name"), ' ', 2), 1)
    ELSE ''
  END
);

ALTER TABLE "employees"
  ALTER COLUMN "initials" SET NOT NULL;
