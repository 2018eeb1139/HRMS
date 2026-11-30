-- Reassign any CEO users before the app stops recognizing the role (enum value may remain in Postgres).
UPDATE "User" SET role = 'ADMIN' WHERE role = 'CEO';

DELETE FROM "User" WHERE email = 'ceo@picode.example';