import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  assignEmployeeManagerSchema,
  createEmployeeSchema,
  inviteUserSchema,
  ok,
} from "@picode-hr/shared";
import { z } from "zod";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../rbac/roles.guard";
import { Roles } from "../rbac/roles.decorator";
import { UsersService } from "./users.service";

const employeeDirectoryFiltersSchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    department: z.string().trim().max(100).optional(),
    location: z.string().trim().max(100).optional(),
  })
  .strict();

const employeeManagementFiltersSchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    department: z.string().trim().max(100).optional(),
    status: z.enum(["ACTIVE", "ON_LEAVE", "PROBATION", "PIP"]).optional(),
    skip: z.coerce.number().int().min(0).optional(),
    take: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

@Controller("users")
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private users: UsersService) {}

  @Get()
  @Roles("ADMIN", "HR", "MANAGER")
  async list() {
    return ok(await this.users.list());
  }

  @Get("directory")
  async directory(@Query() query: unknown) {
    return ok(
      await this.users.directory(employeeDirectoryFiltersSchema.parse(query)),
    );
  }

  @Get("employees/management")
  @Roles("ADMIN", "HR")
  async employeesManagement(@Query() query: unknown) {
    return ok(
      await this.users.employeesManagement(
        employeeManagementFiltersSchema.parse(query),
      ),
    );
  }

  @Get("employees/:id")
  @Roles("ADMIN", "HR")
  async getEmployee(@Param("id") id: string) {
    const employee = await this.users.getEmployeeById(id);
    if (!employee) throw new NotFoundException("Employee not found");
    return ok(employee);
  }

  @Post("employees")
  @Roles("ADMIN", "HR")
  async createEmployee(@Body() body: unknown) {
    return ok(
      await this.users.createEmployee(createEmployeeSchema.parse(body)),
    );
  }

  @Post("employees/:id/reset-password")
  @Roles("ADMIN", "HR")
  async resetEmployeePassword(@Param("id") id: string) {
    return ok(await this.users.resetEmployeePassword(id));
  }

  @Put("employees/:id/manager")
  @Roles("ADMIN", "HR")
  async assignEmployeeManager(
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const input = assignEmployeeManagerSchema.parse(body);
    return ok(await this.users.assignManager(id, input.managerId));
  }

  @Post("invite")
  @Roles("ADMIN", "HR")
  async invite(@Body() body: unknown) {
    return ok(await this.users.invite(inviteUserSchema.parse(body)));
  }
}
