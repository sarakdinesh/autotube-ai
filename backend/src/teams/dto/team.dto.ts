import { IsEmail, IsIn, IsOptional } from 'class-validator';

const ROLES = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'EDITOR', 'VIEWER'] as const;

export class InviteMemberDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsIn(ROLES)
  role?: (typeof ROLES)[number];
}

export class UpdateMemberRoleDto {
  @IsIn(ROLES)
  role: (typeof ROLES)[number];
}
