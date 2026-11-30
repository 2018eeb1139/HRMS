INSERT INTO "PipelineStage" ("id", "key", "label", "order", "isTerminal")
VALUES
  (gen_random_uuid()::text, 'ASSIGNMENT', 'Assignment', 2, false),
  (gen_random_uuid()::text, 'TECH_INTERVIEW_1', 'Technical Interview 1', 3, false),
  (gen_random_uuid()::text, 'TECH_INTERVIEW_2', 'Technical Interview 2', 4, false),
  (gen_random_uuid()::text, 'CULTURAL_FIT', 'Cultural Fit', 5, false)
ON CONFLICT ("key") DO UPDATE SET
  "label" = EXCLUDED."label",
  "order" = EXCLUDED."order",
  "isTerminal" = EXCLUDED."isTerminal";

UPDATE "PipelineStage" SET "order" = 0, "label" = 'CV Received' WHERE "key" = 'CV_RECEIVED';
UPDATE "PipelineStage" SET "order" = 1, "label" = 'AI Screening' WHERE "key" = 'AI_SCREENING';
UPDATE "PipelineStage" SET "order" = 6, "label" = 'Offer' WHERE "key" = 'OFFER';
UPDATE "PipelineStage" SET "order" = 7, "label" = 'Joined', "isTerminal" = true WHERE "key" = 'JOINED';
UPDATE "PipelineStage" SET "order" = 8, "isTerminal" = true WHERE "key" = 'REJECTED';
UPDATE "PipelineStage" SET "order" = 9, "isTerminal" = true WHERE "key" = 'WITHDRAWN';
UPDATE "PipelineStage" SET "order" = 10 WHERE "key" = 'ON_HOLD';

UPDATE "PipelineStage" SET "order" = 90 WHERE "key" = 'HR_REVIEW';
UPDATE "PipelineStage" SET "order" = 91 WHERE "key" = 'SHORTLISTED';
UPDATE "PipelineStage" SET "order" = 92 WHERE "key" = 'HR_SCREEN';
UPDATE "PipelineStage" SET "order" = 93 WHERE "key" = 'TECH_INTERVIEW';
UPDATE "PipelineStage" SET "order" = 94 WHERE "key" = 'HM_INTERVIEW';
UPDATE "PipelineStage" SET "order" = 95 WHERE "key" = 'FINAL_INTERVIEW';
UPDATE "PipelineStage" SET "order" = 96 WHERE "key" = 'SELECTED';