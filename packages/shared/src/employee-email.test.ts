import { describe, expect, it } from "vitest";
import {
  employeeEmailLocalFromName,
  proposeEmployeeEmailFromName,
} from "./employee-email";

describe("employee email", () => {
  it("builds firstname.lastname local part", () => {
    expect(employeeEmailLocalFromName("Jordan Lee")).toBe("jordan.lee");
    expect(proposeEmployeeEmailFromName("Jordan Lee")).toBe(
      "jordan.lee@picode.xyz",
    );
  });

  it("uses a single name when only one word is provided", () => {
    expect(proposeEmployeeEmailFromName("Morgan")).toBe("morgan@picode.xyz");
  });
});