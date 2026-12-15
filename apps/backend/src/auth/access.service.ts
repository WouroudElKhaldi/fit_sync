import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '@fitsync/database';
import type { AuthUser } from './token.service';

/**
 * The one place that decides who may reach whose data.
 * A trainer sees their own clients, a client sees themselves, an admin sees everyone.
 */
@Injectable()
export class AccessService {
  self(caller: AuthUser, userId: string): void {
    if (caller.id !== userId) this.deny();
  }

  selfOrAdmin(caller: AuthUser, userId: string): void {
    if (caller.role !== 'ADMIN') this.self(caller, userId);
  }

  async user(caller: AuthUser, userId: string): Promise<void> {
    if (caller.id === userId || caller.role === 'ADMIN') return;
    const client = await prisma.user.findFirst({
      where: { id: userId, trainerId: caller.id },
      select: { id: true },
    });
    if (!client) this.deny();
  }

  async readPlan(caller: AuthUser, planId: string): Promise<void> {
    const plan = await this.findPlan(planId);
    if (this.ownsPlan(caller, plan) || plan.clientId === caller.id) return;
    // A plan sent in a chat can be opened by the people in that chat.
    const shared = await prisma.message.findFirst({
      where: {
        workoutPlanId: planId,
        OR: [
          { receiverId: caller.id },
          {
            group: {
              members: { some: { userId: caller.id, status: 'ACCEPTED' } },
            },
          },
        ],
      },
      select: { id: true },
    });
    if (!shared) this.deny();
  }

  async writePlan(caller: AuthUser, planId: string): Promise<void> {
    if (!this.ownsPlan(caller, await this.findPlan(planId))) this.deny();
  }

  async writePlanExercise(caller: AuthUser, id: string): Promise<void> {
    const entry = await prisma.workoutExercise.findUnique({
      where: { id },
      select: { workoutPlanId: true },
    });
    if (!entry) throw new NotFoundException('Workout exercise not found');
    await this.writePlan(caller, entry.workoutPlanId);
  }

  async writePlanSet(caller: AuthUser, id: string): Promise<void> {
    const set = await prisma.workoutSet.findUnique({
      where: { id },
      select: { workoutExercise: { select: { workoutPlanId: true } } },
    });
    if (!set) throw new NotFoundException('Workout set not found');
    await this.writePlan(caller, set.workoutExercise.workoutPlanId);
  }

  /** Only the athlete records their own workout. */
  async trainPlan(caller: AuthUser, planId: string): Promise<void> {
    this.self(caller, (await this.findPlan(planId)).clientId);
  }

  private ownsPlan(
    caller: AuthUser,
    plan: { createdById: string; client: { trainerId: string | null } },
  ): boolean {
    return (
      caller.role === 'ADMIN' ||
      plan.createdById === caller.id ||
      plan.client.trainerId === caller.id
    );
  }

  private async findPlan(id: string) {
    const plan = await prisma.workoutPlan.findUnique({
      where: { id },
      select: {
        createdById: true,
        clientId: true,
        client: { select: { trainerId: true } },
      },
    });
    if (!plan) throw new NotFoundException('Workout plan not found');
    return plan;
  }

  private deny(): never {
    throw new ForbiddenException('You do not have access to this');
  }
}
