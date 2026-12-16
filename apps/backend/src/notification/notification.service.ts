import { Injectable } from '@nestjs/common';
import { prisma } from '@fitsync/database';

export interface NewNotification {
  userId: string;
  title: string;
  message: string;
  type:
    | 'CONNECTION_REQUEST'
    | 'GROUP_INVITATION'
    | 'NEW_MESSAGE'
    | 'TRAINER_REQUEST'
    | 'FOLLOW'
    | 'FOLLOW_REQUEST'
    | 'POST_LIKE'
    | 'POST_COMMENT'
    | 'CHALLENGE';
  /** What to open when you tap it */
  data?: { userId?: string; postId?: string; challengeId?: string };
}

@Injectable()
export class NotificationService {
  createNotification(data: NewNotification) {
    return prisma.notification.create({ data });
  }

  getUserNotifications(userId: string) {
    return prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async markAsRead(id: string, userId: string) {
    const { count } = await prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    return { updated: count };
  }

  async markAllAsRead(userId: string) {
    const { count } = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { updated: count };
  }
}
