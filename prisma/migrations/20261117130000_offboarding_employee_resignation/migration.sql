-- AlterTable
ALTER TABLE "Offboarding" ADD COLUMN "resignationReason" TEXT,
ADD COLUMN "submittedByEmployeeAt" TIMESTAMP(3);

-- Optional employee-initiated offboarding without a recruitment offer
ALTER TABLE "Offboarding" ADD COLUMN "employeeId" TEXT;

-- Make offer optional when employeeId is set
ALTER TABLE "Offboarding" ALTER COLUMN "offerId" DROP NOT NULL;

CREATE UNIQUE INDEX "Offboarding_employeeId_key" ON "Offboarding"("employeeId");

ALTER TABLE "Offboarding" ADD CONSTRAINT "Offboarding_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;