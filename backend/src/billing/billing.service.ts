import { Injectable, NotFoundException } from '@nestjs/common';
import { SubscriptionPlan } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const PLANS = {
  STARTER: { name: 'Starter', price: 29, channels: 1, videos: 30 },
  PRO: { name: 'Pro', price: 99, channels: 10, videos: 300 },
  AGENCY: { name: 'Agency', price: 299, channels: Infinity, videos: Infinity },
};

@Injectable()
export class BillingService {
  constructor(private prisma: PrismaService) {}

  getPlans() {
    return Object.entries(PLANS).map(([id, plan]) => ({ id, ...plan }));
  }

  async getSubscription(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!user) throw new NotFoundException('User not found');

    const sub = user.subscriptions[0];
    const planInfo = PLANS[user.subscriptionPlan as keyof typeof PLANS];

    return {
      plan: user.subscriptionPlan,
      planInfo,
      subscription: sub,
    };
  }

  async changePlan(userId: string, plan: SubscriptionPlan) {
    if (!PLANS[plan]) throw new NotFoundException('Invalid plan');

    await this.prisma.user.update({
      where: { id: userId },
      data: { subscriptionPlan: plan },
    });

    await this.prisma.subscription.create({
      data: {
        userId,
        plan,
        status: 'ACTIVE',
        renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return this.getSubscription(userId);
  }
}
