ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT;

UPDATE "User"
SET email = REPLACE(email, '@picode.example', '@picode.xyz')
WHERE email LIKE '%@picode.example';

UPDATE "employees"
SET email = REPLACE(email, '@picode.example', '@picode.xyz')
WHERE email LIKE '%@picode.example';