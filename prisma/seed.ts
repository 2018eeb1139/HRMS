import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../apps/api/src/auth/password";

const prisma = new PrismaClient();
const DEFAULT_USER_PASSWORD = process.env.SEED_USER_PASSWORD ?? "123456";

const DEFAULT_SKILLS = [
  "JavaScript",
  "TypeScript",
  "React",
  "Node.js",
  "PostgreSQL",
];

const DEFAULT_DEPARTMENTS = [
  "Engineering",
  "Product",
  "Design",
  "Human Resources",
];

const DEFAULT_SENIORITY_LEVELS = [
  "Junior",
  "Mid-Level",
  "Senior",
  "Lead",
  "Manager",
];

const DEFAULT_STAGES = [
  { key: "CV_RECEIVED", label: "CV Received", order: 0, isTerminal: false },
  { key: "AI_SCREENING", label: "AI Screening", order: 1, isTerminal: false },
  { key: "ASSIGNMENT", label: "Assignment", order: 2, isTerminal: false },
  {
    key: "TECH_INTERVIEW_1",
    label: "Technical Interview 1",
    order: 3,
    isTerminal: false,
  },
  {
    key: "TECH_INTERVIEW_2",
    label: "Technical Interview 2",
    order: 4,
    isTerminal: false,
  },
  { key: "CULTURAL_FIT", label: "Cultural Fit", order: 5, isTerminal: false },
  { key: "OFFER", label: "Offer", order: 6, isTerminal: false },
  { key: "JOINED", label: "Joined", order: 7, isTerminal: true },
  { key: "REJECTED", label: "Rejected", order: 8, isTerminal: true },
  { key: "WITHDRAWN", label: "Withdrawn", order: 9, isTerminal: true },
  { key: "ON_HOLD", label: "On Hold", order: 10, isTerminal: false },
];

// Demo users for dev-login (DEV_LOGIN_ENABLED=true only).
const DEMO_USERS = [
  { email: "admin@picode.xyz", name: "Picode Admin", role: "ADMIN" as const },
  { email: "hr@picode.xyz", name: "Hana HR", role: "HR" as const },
  { email: "manager@picode.xyz", name: "Morgan Manager", role: "MANAGER" as const },
  { email: "employee@picode.xyz", name: "Evan Employee", role: "EMPLOYEE" as const },
];

async function main() {
  await prisma.orgSetting.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton", headcountCountsOn: "OFFER_ACCEPTED" },
  });

  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@picode.xyz";
  const passwordHash = hashPassword(DEFAULT_USER_PASSWORD);

  for (const user of DEMO_USERS) {
    const email =
      user.email === "admin@picode.xyz" ? adminEmail : user.email;
    await prisma.user.upsert({
      where: { email },
      update: {
        name: user.name,
        role: user.role,
        isActive: true,
        passwordHash,
      },
      create: {
        email,
        name: user.name,
        role: user.role,
        passwordHash,
      },
    });
  }

  const adminUser = await prisma.user.findUnique({
    where: { email: adminEmail },
  });
  const hrUser = await prisma.user.findUnique({
    where: { email: "hr@picode.xyz" },
  });
  const managerUser = await prisma.user.findUnique({
    where: { email: "manager@picode.xyz" },
  });
  const employeeUser = await prisma.user.findUnique({
    where: { email: "employee@picode.xyz" },
  });

  let adminEmployeeId: string | null = null;
  if (adminUser) {
    const adminEmployee = await prisma.employee.upsert({
      where: { userId: adminUser.id },
      update: {
        name: adminUser.name,
        initials: "PA",
        email: adminUser.email,
        department: "Executive",
        designation: "Administrator",
        managerId: null,
      },
      create: {
        userId: adminUser.id,
        name: adminUser.name,
        initials: "PA",
        email: adminUser.email,
        department: "Executive",
        designation: "Administrator",
      },
    });
    adminEmployeeId = adminEmployee.id;
  }

  if (managerUser) {
    await prisma.employee.upsert({
      where: { userId: managerUser.id },
      update: {
        name: managerUser.name,
        initials: "MM",
        email: managerUser.email,
        department: "Engineering",
        designation: "Engineering Manager",
        managerId: adminEmployeeId,
      },
      create: {
        userId: managerUser.id,
        name: managerUser.name,
        initials: "MM",
        email: managerUser.email,
        department: "Engineering",
        designation: "Engineering Manager",
        managerId: adminEmployeeId,
      },
    });
  }

  if (hrUser) {
    await prisma.employee.upsert({
      where: { userId: hrUser.id },
      update: {
        name: hrUser.name,
        initials: "HH",
        email: hrUser.email,
        department: "Human Resources",
        designation: "HR Business Partner",
        managerId: adminEmployeeId,
      },
      create: {
        userId: hrUser.id,
        name: hrUser.name,
        initials: "HH",
        email: hrUser.email,
        department: "Human Resources",
        designation: "HR Business Partner",
        managerId: adminEmployeeId,
      },
    });
  }

  if (employeeUser && managerUser) {
    const managerEmployee = await prisma.employee.findUnique({
      where: { userId: managerUser.id },
    });
    await prisma.employee.upsert({
      where: { userId: employeeUser.id },
      update: {
        name: employeeUser.name,
        initials: "EE",
        email: employeeUser.email,
        managerId: managerEmployee?.id ?? null,
      },
      create: {
        userId: employeeUser.id,
        name: employeeUser.name,
        initials: "EE",
        email: employeeUser.email,
        department: "Engineering",
        designation: "Software Engineer",
        managerId: managerEmployee?.id ?? null,
      },
    });
  }

  for (const stage of DEFAULT_STAGES) {
    await prisma.pipelineStage.upsert({
      where: { key: stage.key },
      update: {
        label: stage.label,
        order: stage.order,
        isTerminal: stage.isTerminal,
      },
      create: stage,
    });
  }

  for (const name of DEFAULT_SKILLS) {
    await prisma.skill.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  for (const name of DEFAULT_DEPARTMENTS) {
    await prisma.department.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  for (const [index, name] of DEFAULT_SENIORITY_LEVELS.entries()) {
    await prisma.seniorityLevel.upsert({
      where: { name },
      update: {},
      create: { name, rank: index + 1 },
    });
  }

  console.log("Seeded org settings, 4 demo users, pipeline stages, and lookup data");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });