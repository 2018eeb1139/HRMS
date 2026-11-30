CREATE TYPE "EmployeeReferralStatus" AS ENUM ('SUBMITTED', 'IN_REVIEW', 'CLOSED');

CREATE TABLE "employee_referrals" (
    "id" TEXT NOT NULL,
    "referrerUserId" TEXT NOT NULL,
    "referrerEmployeeId" TEXT,
    "roleId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "relationship" TEXT,
    "notes" TEXT,
    "status" "EmployeeReferralStatus" NOT NULL DEFAULT 'SUBMITTED',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_referrals_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "employee_referrals_candidateId_key" ON "employee_referrals"("candidateId");
CREATE UNIQUE INDEX "employee_referrals_applicationId_key" ON "employee_referrals"("applicationId");
CREATE INDEX "employee_referrals_referrerUserId_idx" ON "employee_referrals"("referrerUserId");
CREATE INDEX "employee_referrals_roleId_idx" ON "employee_referrals"("roleId");
CREATE INDEX "employee_referrals_submittedAt_idx" ON "employee_referrals"("submittedAt");

ALTER TABLE "employee_referrals" ADD CONSTRAINT "employee_referrals_referrerUserId_fkey" FOREIGN KEY ("referrerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_referrals" ADD CONSTRAINT "employee_referrals_referrerEmployeeId_fkey" FOREIGN KEY ("referrerEmployeeId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "employee_referrals" ADD CONSTRAINT "employee_referrals_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_referrals" ADD CONSTRAINT "employee_referrals_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_referrals" ADD CONSTRAINT "employee_referrals_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;