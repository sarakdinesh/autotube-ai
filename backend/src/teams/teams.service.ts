import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TeamsService {
  constructor(private prisma: PrismaService) {}

  async listMembers(ownerId: string) {
    return this.prisma.teamMember.findMany({
      where: { ownerId },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async invite(ownerId: string, email: string, role: UserRole = 'VIEWER') {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new NotFoundException('User with this email not found');
    }
    if (user.id === ownerId) {
      throw new ConflictException('Cannot invite yourself');
    }

    const existing = await this.prisma.teamMember.findUnique({
      where: { ownerId_userId: { ownerId, userId: user.id } },
    });
    if (existing) throw new ConflictException('User already on team');

    return this.prisma.teamMember.create({
      data: { ownerId, userId: user.id, role },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });
  }

  async updateRole(ownerId: string, memberId: string, role: UserRole) {
    const member = await this.prisma.teamMember.findFirst({
      where: { id: memberId, ownerId },
    });
    if (!member) throw new NotFoundException('Team member not found');

    return this.prisma.teamMember.update({
      where: { id: memberId },
      data: { role },
    });
  }

  async remove(ownerId: string, memberId: string) {
    const member = await this.prisma.teamMember.findFirst({
      where: { id: memberId, ownerId },
    });
    if (!member) throw new NotFoundException('Team member not found');

    await this.prisma.teamMember.delete({ where: { id: memberId } });
    return { message: 'Member removed' };
  }
}
