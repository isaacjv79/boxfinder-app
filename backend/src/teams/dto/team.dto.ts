import { Transform } from 'class-transformer';
import { IsString, IsNotEmpty, IsOptional, IsEmail, IsIn } from 'class-validator';
import { TEAM_ROLES } from '../../access/access.util';

export class CreateTeamDto {
  @IsString()
  @IsNotEmpty()
  name: string;
}

export class UpdateTeamDto {
  @IsString()
  @IsOptional()
  name?: string;
}

export class InviteMemberDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsOptional()
  @IsIn(TEAM_ROLES, { message: 'role debe ser admin, member o viewer' })
  role?: string; // "admin", "member", "viewer"
}

export class UpdateMemberRoleDto {
  @IsIn(TEAM_ROLES, { message: 'role debe ser admin, member o viewer' })
  role: string;
}

export class TeamResponse {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  memberCount: number;
  createdAt: Date;
}

export class TeamMemberResponse {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: string;
  joinedAt: Date;
}
