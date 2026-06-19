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
import { CreateWorkflowDto, UpdateWorkflowDto } from './dto/workflow.dto';
import { WorkflowsService } from './workflows.service';

@Controller('workflows')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkflowsController {
  constructor(private workflows: WorkflowsService) {}

  @Get()
  @Roles(UserRole.VIEWER)
  findAll(@CurrentUser() user: { id: string }) {
    return this.workflows.findAll(user.id);
  }

  @Post()
  @Roles(UserRole.MANAGER)
  create(@CurrentUser() user: { id: string }, @Body() dto: CreateWorkflowDto) {
    return this.workflows.create(user.id, dto);
  }

  @Patch(':id')
  @Roles(UserRole.MANAGER)
  update(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body() dto: UpdateWorkflowDto,
  ) {
    return this.workflows.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.MANAGER)
  remove(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.workflows.remove(user.id, id);
  }
}
