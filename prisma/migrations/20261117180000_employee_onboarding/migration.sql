CREATE TYPE "EmployeeOnboardingDocumentKind" AS ENUM ('ID_PROOF', 'ADDRESS_PROOF', 'EDUCATION_CERTIFICATE');

ALTER TABLE "employees" ADD COLUMN "policiesAcknowledgedAt" TIMESTAMP(3);

CREATE TABLE "employee_onboarding_documents" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "kind" "EmployeeOnboardingDocumentKind" NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_onboarding_documents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "employee_onboarding_documents_employeeId_kind_key" ON "employee_onboarding_documents"("employeeId", "kind");
CREATE INDEX "employee_onboarding_documents_employeeId_idx" ON "employee_onboarding_documents"("employeeId");

ALTER TABLE "employee_onboarding_documents" ADD CONSTRAINT "employee_onboarding_documents_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;