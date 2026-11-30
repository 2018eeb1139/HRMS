import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  forgotPasswordCompleteSchema,
  forgotPasswordVerifySchema,
} from "./auth.schemas";

describe("changePasswordSchema", () => {
  it("accepts a valid password change", () => {
    expect(
      changePasswordSchema.parse({
        currentPassword: "123456",
        newPassword: "newpass9",
        confirmPassword: "newpass9",
      }),
    ).toMatchObject({ newPassword: "newpass9" });
  });

  it("rejects mismatched confirmation", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "123456",
        newPassword: "newpass9",
        confirmPassword: "other",
      }).success,
    ).toBe(false);
  });

  it("accepts forgot-password verify payload", () => {
    expect(
      forgotPasswordVerifySchema.parse({
        email: "a@picode.xyz",
        code: "123456",
      }),
    ).toBeTruthy();
  });

  it("accepts forgot-password complete payload", () => {
    expect(
      forgotPasswordCompleteSchema.parse({
        resetToken: "token",
        newPassword: "newpass9",
        confirmPassword: "newpass9",
      }),
    ).toBeTruthy();
  });
});