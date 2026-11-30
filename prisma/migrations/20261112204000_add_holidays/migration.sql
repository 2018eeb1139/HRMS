CREATE TABLE "holidays" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "holiday" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "day" TEXT NOT NULL,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "holidays_date_holiday_key" ON "holidays"("date", "holiday");
CREATE INDEX "holidays_date_idx" ON "holidays"("date");
