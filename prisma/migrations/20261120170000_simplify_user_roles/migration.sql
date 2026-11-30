-- Collapse legacy user roles into MANAGER, then shrink the Role enum to four values.
CREATE TYPE "Role_new" AS ENUM ('ADMIN', 'HR', 'MANAGER', 'EMPLOYEE');

ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;

ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING (
  CASE "role"::text
    WHEN 'HIRING_MANAGER' THEN 'MANAGER'::"Role_new"
    WHEN 'PROJECT_MANAGER' THEN 'MANAGER'::"Role_new"
    WHEN 'INTERVIEWER' THEN 'MANAGER'::"Role_new"
    WHEN 'LEADERSHIP' THEN 'MANAGER'::"Role_new"
  ELSE "role"::text::"Role_new"
  END
);

ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";

ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'MANAGER'::"Role";