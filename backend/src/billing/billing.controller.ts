import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { SubscriptionPlan, UserRole } from '../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { BillingService } from './billing.service';

@Controller('billing')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BillingController {
  constructor(private billing: BillingService) {}

  @Get('plans')
  @Roles(UserRole.VIEWER)
  plans() {
    return this.billing.getPlans();
  }

  @Get('subscription')
  @Roles(UserRole.VIEWER)
  subscription(@CurrentUser() user: { id: string }) {
    return this.billing.getSubscription(user.id);
  }

  @Post('change-plan')
  @Roles(UserRole.ADMIN)
  changePlan(
    @CurrentUser() user: { id: string },
    @Body('plan') plan: SubscriptionPlan,
  ) {
    return this.billing.changePlan(user.id, plan);
  }
}
