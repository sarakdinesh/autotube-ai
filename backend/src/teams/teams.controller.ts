import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { InviteMemberDto, UpdateMemberRoleDto } from './dto/team.dto';
import { TeamsService } from './teams.service';

@Controller('teams')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TeamsController {
  constructor(private teams: TeamsService) {}

  @Get('members')
  @Roles(UserRole.VIEWER)
  list(@CurrentUser() user: { id: string }) {
    return this.teams.listMembers(user.id);
  }

  @Post('invite')
  @Roles(UserRole.ADMIN)
  invite(@CurrentUser() user: { id: string }, @Body() dto: InviteMemberDto) {
    return this.teams.invite(user.id, dto.email, dto.role);
  }

  @Patch('members/:id')
  @Roles(UserRole.ADMIN)
  updateRole(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.teams.updateRole(user.id, id, dto.role);
  }

  @Delete('members/:id')
  @Roles(UserRole.ADMIN)
  remove(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.teams.remove(user.id, id);
  }
}
