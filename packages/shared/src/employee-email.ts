const PICODE_EMAIL_DOMAIN = "picode.xyz";

function slugNamePart(part: string): string {
  const slug = part
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "");
  return slug || "employee";
}

/** Local part for firstname.lastname@picode.xyz from a display name. */
export function employeeEmailLocalFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${slugNamePart(parts[0])}.${slugNamePart(parts[parts.length - 1])}`;
  }
  return slugNamePart(parts[0] ?? "employee");
}

export function proposeEmployeeEmailFromName(name: string): string {
  return `${employeeEmailLocalFromName(name)}@${PICODE_EMAIL_DOMAIN}`;
}

export const DEFAULT_EMPLOYEE_PASSWORD = "123456";