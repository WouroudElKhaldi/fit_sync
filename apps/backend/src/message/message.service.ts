import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '@fitsync/database';
import type { SendMessageDto } from '@fitsync/shared-types';
import type { AuthUser } from '../auth/token.service';
import { FilesService } from '../files/files.service';
import { PERSON_CARD, RelationsService } from '../social/relations.service';

const FILE = { select: { id: true, file: true, name: true, type: true, size: true } } as const;
const PERSON = { select: { id: true, fullName: true, role: true, avatar: true } } as const;

@Injectable()
export class MessageService {
  constructor(
    private readonly relations: RelationsService,
    private readonly files: FilesService,
  ) {}

  async sendMessage(senderId: string, payload: SendMessageDto) {
    if (payload.groupId) {
      if (!(await this.isGroupMember(payload.groupId, senderId))) {
        throw new ForbiddenException('You are not in this group');
      }
    } else if (payload.receiverId) {
      await this.relations.assertCanMessage(senderId, payload.receiverId);
    }
    if (payload.uploadId) {
      // Only a file you sent up yourself, and only once.
      const file = await prisma.upload.findFirst({ where: { id: payload.uploadId, userId: senderId, message: null }, select: { id: true } });
      if (!file) throw new BadRequestException('Choose the file again');
    }

    return prisma.message.create({
      data: {
        senderId,
        receiverId: payload.receiverId || null,
        groupId: payload.groupId || null,
        content: payload.content,
        workoutPlanId: payload.workoutPlanId || null,
        uploadId: payload.uploadId || null,
      },
      include: {
        upload: FILE,
        sender: PERSON,
        receiver: PERSON,
        group: { select: { id: true, name: true } },
        workoutPlan: { select: { id: true, title: true } },
      },
    });
  }

  async isGroupMember(groupId: string, userId: string): Promise<boolean> {
    const member = await prisma.chatGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
      select: { status: true },
    });
    return member?.status === 'ACCEPTED';
  }

  /**
   * A coach can only be in a group with their own clients, because other people may not know this coach.
   * The same the other way round: with a coach inside, only clients of that coach can come in.
   */
  private async assertFits(groupId: string, newcomerId: string) {
    const [newcomer, members] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: newcomerId }, select: { id: true, role: true, trainerId: true } }),
      prisma.chatGroupMember.findMany({ where: { groupId, status: { not: 'REJECTED' }, userId: { not: newcomerId } }, select: { user: { select: { id: true, role: true, trainerId: true } } } }),
    ]);
    const others = members.map((m) => m.user);
    if (newcomer.role === 'TRAINER' && others.some((u) => u.trainerId !== newcomer.id)) {
      throw new BadRequestException('A coach can only join when they coach everybody in this group');
    }
    if (others.some((u) => u.role === 'TRAINER' && u.id !== newcomer.trainerId)) {
      throw new BadRequestException('There is a coach in this group, so only their clients can join');
    }
  }

  /** My chats with the last message of each, newest first. The database picks the last ones, so a long history stays fast. */
  async getRecentConversations(userId: string) {
    const [memberships, clears, mutes, people] = await Promise.all([
      prisma.chatGroupMember.findMany({ where: { userId, status: 'ACCEPTED' }, select: { groupId: true, lastReadAt: true, group: { select: { name: true, createdById: true, createdAt: true, _count: { select: { members: { where: { status: 'ACCEPTED' } } } } } } } }),
      prisma.chatClear.findMany({ where: { userId } }),
      prisma.chatMute.findMany({ where: { userId } }),
      this.getChatCandidates(userId),
    ]);
    const groups = new Map(memberships.map((m) => [m.groupId, m]));
    const cleared = new Map(clears.map((c) => [(c.groupId ?? c.otherUserId)!, c.clearedAt]));
    const muted = new Set(mutes.map((m) => m.groupId ?? m.otherUserId));
    const last = await prisma.$queryRaw<{ id: string; chat: string }[]>`
      SELECT DISTINCT ON (chat) id, chat FROM (
        SELECT id, "createdAt", COALESCE("groupId", CASE WHEN "senderId" = ${userId} THEN "receiverId" ELSE "senderId" END) AS chat
        FROM "Message"
        WHERE ("groupId" IS NULL AND ("senderId" = ${userId} OR "receiverId" = ${userId})) OR "groupId" = ANY(${[...groups.keys()]}::text[])
      ) m ORDER BY chat, "createdAt" DESC`;
    const [messages, unread, groupUnread] = await Promise.all([
      prisma.message.findMany({ where: { id: { in: last.map((l) => l.id) } }, include: { upload: FILE, sender: { select: { ...PERSON.select, isOnline: true, lastActiveAt: true } }, receiver: { select: { ...PERSON.select, isOnline: true, lastActiveAt: true } } } }),
      prisma.message.groupBy({ by: ['senderId'], where: { receiverId: userId, isRead: false }, _count: true }),
      Promise.all(memberships.map(async (m) => [m.groupId, await prisma.message.count({ where: { groupId: m.groupId, senderId: { not: userId }, createdAt: { gt: m.lastReadAt } } })] as const)),
    ]);
    const unreadOf = new Map([...unread.map((u) => [u.senderId, u._count] as const), ...groupUnread]);

    const chatOf = (id: string, base: { name: string; avatar?: string | null; isGroup: boolean; rawTime: Date; isOnline?: boolean; lastActiveAt?: Date; createdById?: string; members?: number }) => ({
      id, avatar: null, isOnline: false, lastActiveAt: null, ...base,
      muted: muted.has(id), unreadCount: unreadOf.get(id) ?? 0, unread: (unreadOf.get(id) ?? 0) > 0, lastMessage: '', hasMessages: false, mine: false,
    });
    const chats = new Map(memberships.map((m) => [m.groupId, chatOf(m.groupId, { name: m.group.name, isGroup: true, rawTime: m.group.createdAt, createdById: m.group.createdById, members: m.group._count.members })]));
    // A coach and the accepted requests are there before the first message.
    for (const p of people.filter((x) => x.close)) chats.set(p.id, chatOf(p.id, { name: p.fullName, avatar: p.avatar, isGroup: false, rawTime: new Date(0), isOnline: p.isOnline, lastActiveAt: p.lastActiveAt }));
    const byId = new Map(messages.map((m) => [m.id, m]));
    for (const { id, chat } of last) {
      const message = byId.get(id);
      if (!message || (cleared.get(chat) ?? 0) >= message.createdAt) continue;
      const other = message.groupId ? null : message.senderId === userId ? message.receiver : message.sender;
      const entry = chats.get(chat) ?? (other && chatOf(chat, { name: other.fullName, avatar: other.avatar, isGroup: false, rawTime: message.createdAt, isOnline: other.isOnline, lastActiveAt: other.lastActiveAt }));
      if (!entry) continue;
      const what = message.content || (message.upload?.type.startsWith('image/') ? 'Photo' : (message.upload?.name ?? ''));
      chats.set(chat, { ...entry, hasMessages: true, mine: message.senderId === userId, rawTime: message.createdAt, lastMessage: message.groupId && message.senderId !== userId ? `${message.sender.fullName.split(' ')[0]}: ${what}` : what });
    }
    return [...chats.values()].sort((a, b) => b.rawTime.getTime() - a.rawTime.getTime());
  }

  async mute(userId: string, on: boolean, chat: { otherUserId?: string; groupId?: string }) {
    const where = { userId, ...(chat.groupId ? { groupId: chat.groupId } : { otherUserId: chat.otherUserId }) };
    await prisma.chatMute.deleteMany({ where });
    if (on) await prisma.chatMute.create({ data: where });
    return { muted: on };
  }

  async isMuted(userId: string, otherUserId: string) {
    return !!(await prisma.chatMute.findFirst({ where: { userId, otherUserId }, select: { id: true } }));
  }

  async readGroup(userId: string, groupId: string) {
    await prisma.chatGroupMember.updateMany({ where: { userId, groupId }, data: { lastReadAt: new Date() } });
    return { success: true };
  }

  // Create a new chat group
  async createGroup(name: string, creatorId: string) {
    if (!name.trim()) {
      throw new BadRequestException('Group name cannot be empty');
    }

    const creator = await prisma.user.findUnique({ where: { id: creatorId } });
    if (!creator) throw new NotFoundException('Creator not found');

    const group = await prisma.chatGroup.create({
      data: {
        name: name.trim(),
        createdById: creatorId,
      },
    });

    await prisma.chatGroupMember.create({
      data: {
        groupId: group.id,
        userId: creatorId,
        status: 'ACCEPTED',
        joinedAt: new Date(),
      },
    });

    return group;
  }

  /** The group with everybody in it or invited. Only for members. */
  async getGroup(groupId: string, userId: string) {
    if (!(await this.isGroupMember(groupId, userId))) throw new NotFoundException('This group is not here');
    return prisma.chatGroup.findUniqueOrThrow({
      where: { id: groupId },
      select: {
        id: true, name: true, createdById: true,
        members: { where: { status: { not: 'REJECTED' } }, orderBy: [{ status: 'desc' }, { createdAt: 'asc' }], select: { status: true, user: { select: PERSON_CARD } } },
      },
    });
  }

  // Invite user to group
  async inviteToGroup(groupId: string, inviteeId: string, inviterId: string) {
    const [group, invitee, inviter] = await Promise.all([
      prisma.chatGroup.findUnique({ where: { id: groupId } }),
      prisma.user.findUnique({ where: { id: inviteeId } }),
      prisma.user.findUnique({ where: { id: inviterId } }),
    ]);

    if (!group) throw new NotFoundException('Group not found');
    if (!invitee) throw new NotFoundException('Invitee not found');
    if (!inviter) throw new NotFoundException('Inviter not found');

    const membership = await prisma.chatGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId: inviterId } },
    });
    if (!membership || membership.status !== 'ACCEPTED') {
      throw new BadRequestException('You are not authorized to invite members to this group');
    }

    await this.relations.assertCanMessage(inviterId, inviteeId);
    await this.assertFits(groupId, inviteeId);

    const existingMember = await prisma.chatGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId: inviteeId } },
    });

    if (existingMember) {
      if (existingMember.status === 'ACCEPTED') {
        throw new BadRequestException('User is already a member of this group');
      }
      return prisma.chatGroupMember.update({
        where: { id: existingMember.id },
        data: { status: 'PENDING' },
      });
    }

    return prisma.chatGroupMember.create({
      data: {
        groupId,
        userId: inviteeId,
        status: 'PENDING',
      },
    });
  }

  // Get pending invitations for a user
  async getPendingInvitations(userId: string) {
    return prisma.chatGroupMember.findMany({
      where: { userId, status: 'PENDING' },
      include: {
        group: {
          select: {
            id: true,
            name: true,
            createdBy: { select: { id: true, fullName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Accept or reject an invitation
  async respondToInvitation(membershipId: string, userId: string, status: 'ACCEPTED' | 'REJECTED') {
    const member = await prisma.chatGroupMember.findUnique({
      where: { id: membershipId },
    });

    if (!member) throw new NotFoundException('Invitation not found');
    if (member.userId !== userId) {
      throw new BadRequestException('You are not authorized to respond to this invitation');
    }

    // The group may have changed since the invitation.
    if (status === 'ACCEPTED') await this.assertFits(member.groupId, userId);

    return prisma.chatGroupMember.update({
      where: { id: membershipId },
      data: {
        lastReadAt: new Date(),
        status,
        joinedAt: status === 'ACCEPTED' ? new Date() : null,
      },
      include: {
        group: true,
      },
    });
  }

  /** People I can start a chat with: my coach or clients, and everybody I follow who accepts messages. */
  async getChatCandidates(userId: string) {
    const select = { ...PERSON_CARD, isOnline: true, lastActiveAt: true, messagesFrom: true } as const;
    const [me, clients, connections, follows, apart, closed] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { trainer: { select } } }),
      prisma.user.findMany({ where: { trainerId: userId }, select }),
      prisma.connection.findMany({ where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { addresseeId: userId }] }, select: { requesterId: true, requester: { select }, addressee: { select } } }),
      prisma.follow.findMany({ where: { followerId: userId, status: 'ACCEPTED', followed: { messagesFrom: { not: 'NO_ONE' } } }, select: { followed: { select } } }),
      this.relations.apartFrom(userId),
      prisma.restriction.findMany({ where: { restrictedId: userId }, select: { userId: true } }),
    ]);
    const close = [...(me.trainer ? [me.trainer] : []), ...clients, ...connections.map((c) => (c.requesterId === userId ? c.addressee : c.requester))];
    const away = new Set([...apart, ...closed.map((c) => c.userId)]);
    const all = new Map<string, (typeof close)[number] & { close: boolean }>();
    for (const p of follows) all.set(p.followed.id, { ...p.followed, close: false });
    for (const p of close) all.set(p.id, { ...p, close: true });
    return [...all.values()].filter((p) => !away.has(p.id)).map(({ messagesFrom: _, ...p }) => p);
  }

  // Get conversation history for a group
  async getGroupConversation(groupId: string, userId: string) {
    const membership = await prisma.chatGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!membership || membership.status !== 'ACCEPTED') {
      throw new BadRequestException('You are not authorized to view this group history');
    }

    const clearRecord = await prisma.chatClear.findUnique({
      where: { userId_groupId: { userId, groupId } }
    });

    return prisma.message.findMany({
      where: { 
        groupId,
        ...(clearRecord ? { createdAt: { gt: clearRecord.clearedAt } } : {})
      },
      include: {
        upload: FILE,
        sender: PERSON,
        workoutPlan: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  // User: get full conversation thread with another specific user
  async getConversation(userId: string, otherUserId: string) {
    const clearRecord = await prisma.chatClear.findUnique({
      where: { userId_otherUserId: { userId, otherUserId } }
    });

    return prisma.message.findMany({
      where: {
        groupId: null,
        OR: [
          { senderId: userId, receiverId: otherUserId },
          { senderId: otherUserId, receiverId: userId },
        ],
        ...(clearRecord ? { createdAt: { gt: clearRecord.clearedAt } } : {})
      },
      include: {
        upload: FILE,
        sender: PERSON,
        receiver: PERSON,
        workoutPlan: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  // User: mark a received message as read
  async markAsRead(messageId: string, userId: string) {
    const message = await prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!message) throw new NotFoundException('Message not found');
    if (message.receiverId !== userId) {
      throw new BadRequestException(
        'You can only mark your own received messages as read',
      );
    }
    return prisma.message.update({
      where: { id: messageId },
      data: { isRead: true },
    });
  }

  // User: mark all inbox messages from a sender as read
  async markAllAsRead(receiverId: string, senderId: string) {
    await prisma.message.updateMany({
      where: { receiverId, senderId, isRead: false },
      data: { isRead: true },
    });
    return { message: 'All messages marked as read', success: true };
  }

  // User: count unread messages
  async getUnreadCount(userId: string) {
    const count = await prisma.message.count({
      where: { receiverId: userId, isRead: false },
    });
    return { unreadCount: count };
  }

  // User: get their inbox (all received messages)
  async getInbox(userId: string) {
    return prisma.message.findMany({
      where: { receiverId: userId },
      include: {
        sender: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // User: get their sent message history
  async getSentMessages(userId: string) {
    return prisma.message.findMany({
      where: { senderId: userId },
      include: {
        receiver: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** You can delete what you wrote. An admin can delete anything. */
  async deleteMessage(caller: AuthUser, messageId: string) {
    const message = await prisma.message.findUnique({ where: { id: messageId }, select: { uploadId: true } });
    const { count } = await prisma.message.deleteMany({
      where: {
        id: messageId,
        ...(caller.role !== 'ADMIN' && { senderId: caller.id }),
      },
    });
    if (!count) throw new NotFoundException('Message not found');
    if (message?.uploadId) await this.files.remove({ id: message.uploadId });
    return { message: 'Message deleted', success: true };
  }

  // Send connection request
  async sendConnectionRequest(requesterId: string, addresseeId: string) {
    if (requesterId === addresseeId) {
      throw new BadRequestException('Cannot connect with yourself');
    }

    const [requester, addressee] = await Promise.all([
      prisma.user.findUnique({ where: { id: requesterId } }),
      prisma.user.findUnique({ where: { id: addresseeId } }),
    ]);

    if (!requester) throw new NotFoundException('Requester not found');
    if (!addressee) throw new NotFoundException('Addressee not found');

    // Check if there is an existing connection
    const existing = await prisma.connection.findFirst({
      where: {
        OR: [
          { requesterId, addresseeId },
          { requesterId: addresseeId, addresseeId: requesterId },
        ],
      },
    });

    if (existing) {
      if (existing.status === 'ACCEPTED') {
        throw new BadRequestException('You are already connected with this user');
      }
      if (existing.status === 'PENDING') {
        if (existing.requesterId === requesterId) {
          throw new BadRequestException('Connection request already pending');
        } else {
          // If the other person had already requested us, auto-accept it!
          return this.respondToConnectionRequest(
            existing.id,
            requesterId,
            'ACCEPTED',
          );
        }
      }
      if (existing.status === 'REJECTED') {
        // Reset to pending and set the requester to current user
        return prisma.connection.update({
          where: { id: existing.id },
          data: {
            requesterId,
            addresseeId,
            status: 'PENDING',
          },
        });
      }
    }

    return prisma.connection.create({
      data: {
        requesterId,
        addresseeId,
        status: 'PENDING',
      },
    });
  }

  // Accept or decline connection request
  async respondToConnectionRequest(connectionId: string, userId: string, status: 'ACCEPTED' | 'REJECTED') {
    const conn = await prisma.connection.findUnique({
      where: { id: connectionId },
      include: {
        requester: { select: { role: true } },
        addressee: { select: { role: true } },
      },
    });

    if (!conn) throw new NotFoundException('Connection request not found');
    if (conn.addresseeId !== userId) {
      throw new BadRequestException('You are not authorized to respond to this connection request');
    }

    if (status === 'REJECTED') {
      // Delete connection to allow re-requesting later
      await prisma.connection.delete({ where: { id: connectionId } });
      return { success: true, message: 'Connection request declined' };
    }

    if (conn.status === 'ACCEPTED') return conn;
    const updated = await prisma.connection.update({
      where: { id: connectionId },
      data: { status: 'ACCEPTED' },
    });

    // Auto-bind trainer relation if it's a trainer-athlete connection
    if (conn.requester.role === 'USER' && conn.addressee.role === 'TRAINER') {
      await prisma.user.update({
        where: { id: conn.requesterId },
        data: { trainerId: conn.addresseeId },
      });
    } else if (conn.requester.role === 'TRAINER' && conn.addressee.role === 'USER') {
      await prisma.user.update({
        where: { id: conn.addresseeId },
        data: { trainerId: conn.requesterId },
      });
    }

    return updated;
  }

  // Get all pending connection requests received by user
  async getPendingConnections(userId: string) {
    return prisma.connection.findMany({
      where: { addresseeId: userId, status: 'PENDING' },
      include: {
        requester: {
          select: {
            id: true,
            fullName: true,
            avatar: true,
            username: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Get active accepted connections for a user
  async getConnections(userId: string) {
    const connections = await prisma.connection.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: userId },
          { addresseeId: userId },
        ],
      },
      include: {
        requester: {
          select: {
            id: true,
            fullName: true,
            avatar: true,
            username: true,
            role: true,
            isOnline: true,
            lastActiveAt: true,
          },
        },
        addressee: {
          select: {
            id: true,
            fullName: true,
            avatar: true,
            username: true,
            role: true,
            isOnline: true,
            lastActiveAt: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return connections.map(c => {
      const otherUser = c.requesterId === userId ? c.addressee : c.requester;
      return {
        connectionId: c.id,
        otherUser,
      };
    });
  }

  // Discover other trainers/admins and their connection relationship with current user
  async getDiscoveryUsers(userId: string, search?: string) {
    const blocks = await prisma.block.findMany({
      where: {
        OR: [{ blockerId: userId }, { blockedId: userId }]
      }
    });
    const blockedUserIds = blocks.map(b => b.blockerId === userId ? b.blockedId : b.blockerId);

    const whereClause: any = {
      id: { 
        not: userId,
        notIn: blockedUserIds
      },
      role: { in: ['TRAINER', 'ADMIN'] },
    };

    if (search) {
      whereClause.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { username: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, sentReqs, receivedReqs] = await Promise.all([
      prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          fullName: true,
          avatar: true,
          username: true,
          role: true,
          isOnline: true,
          lastActiveAt: true,
        },
        orderBy: { fullName: 'asc' },
      }),
      prisma.connection.findMany({
        where: { requesterId: userId },
      }),
      prisma.connection.findMany({
        where: { addresseeId: userId },
      }),
    ]);

    const sentMap = new Map(sentReqs.map(r => [r.addresseeId, r]));
    const receivedMap = new Map(receivedReqs.map(r => [r.requesterId, r]));

    return users.map(u => {
      let connectionStatus: 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'CONNECTED' = 'NONE';
      let connectionId: string | undefined;

      const sent = sentMap.get(u.id);
      const received = receivedMap.get(u.id);

      if (sent) {
        connectionId = sent.id;
        connectionStatus = sent.status === 'ACCEPTED' ? 'CONNECTED' : 'PENDING_SENT';
      } else if (received) {
        connectionId = received.id;
        connectionStatus = received.status === 'ACCEPTED' ? 'CONNECTED' : 'PENDING_RECEIVED';
      }

      return {
        id: u.id,
        fullName: u.fullName,
        avatar: u.avatar,
        username: u.username,
        role: u.role,
        isOnline: u.isOnline,
        lastActiveAt: u.lastActiveAt,
        connectionStatus,
        connectionId,
      };
    });
  }

  // ================= GROUP MANAGEMENT =================

  async renameGroup(groupId: string, name: string, requesterId: string) {
    if (!name.trim()) throw new BadRequestException('Group name cannot be empty');
    
    const group = await prisma.chatGroup.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');
    
    if (group.createdById !== requesterId) {
      throw new BadRequestException('Only the group creator can rename it');
    }
    
    return prisma.chatGroup.update({
      where: { id: groupId },
      data: { name: name.trim() },
    });
  }

  async deleteGroup(groupId: string, requesterId: string) {
    const group = await prisma.chatGroup.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');
    
    if (group.createdById !== requesterId) {
      throw new BadRequestException('Only the group creator can delete it');
    }
    
    await prisma.chatGroup.delete({ where: { id: groupId } });
    return { success: true, message: 'Group deleted' };
  }

  async removeMemberFromGroup(groupId: string, memberId: string, requesterId: string) {
    const group = await prisma.chatGroup.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');
    
    // Everybody can leave. Only the person who made the group can remove somebody else.
    if (group.createdById !== requesterId && memberId !== requesterId) {
      throw new BadRequestException('Only the group creator can remove members');
    }
    if (memberId === group.createdById) {
      throw new BadRequestException('You made this group: delete it instead');
    }
    
    const membership = await prisma.chatGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId: memberId } }
    });
    
    if (!membership) throw new NotFoundException('User is not in this group');
    
    await prisma.chatGroupMember.delete({ where: { id: membership.id } });
    return { success: true, message: 'Member removed' };
  }

  // ================= CHAT CLEARING (SOFT DELETE) =================

  async clearChat(userId: string, otherUserId?: string, groupId?: string) {
    if (otherUserId) {
      // Find or create clear record for direct chat
      const existing = await prisma.chatClear.findUnique({
        where: { userId_otherUserId: { userId, otherUserId } }
      });
      if (existing) {
        return prisma.chatClear.update({
          where: { id: existing.id },
          data: { clearedAt: new Date() }
        });
      }
      return prisma.chatClear.create({
        data: { userId, otherUserId, clearedAt: new Date() }
      });
    } else if (groupId) {
      // Find or create clear record for group chat
      const existing = await prisma.chatClear.findUnique({
        where: { userId_groupId: { userId, groupId } }
      });
      if (existing) {
        return prisma.chatClear.update({
          where: { id: existing.id },
          data: { clearedAt: new Date() }
        });
      }
      return prisma.chatClear.create({
        data: { userId, groupId, clearedAt: new Date() }
      });
    }
  }

  // ================= BLOCKING =================

  async blockUser(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) {
      throw new BadRequestException('Cannot block yourself');
    }
    
    const blockedUser = await prisma.user.findUnique({ where: { id: blockedId } });
    if (!blockedUser) throw new NotFoundException('User not found');
    
    if (blockedUser.role === 'ADMIN') {
      throw new BadRequestException('Admins cannot be blocked');
    }
    
    const existing = await prisma.block.findUnique({
      where: { blockerId_blockedId: { blockerId, blockedId } }
    });
    
    if (existing) throw new BadRequestException('User is already blocked');
    
    const [block] = await prisma.$transaction([
      prisma.block.create({ data: { blockerId, blockedId } }),
      prisma.follow.deleteMany({ where: { OR: [{ followerId: blockerId, followedId: blockedId }, { followerId: blockedId, followedId: blockerId }] } }),
      prisma.challenge.updateMany({ where: { status: { in: ['PENDING', 'ACCEPTED'] }, OR: [{ challengerId: blockerId, challengedId: blockedId }, { challengerId: blockedId, challengedId: blockerId }] }, data: { status: 'DECLINED' } }),
    ]);
    return block;
  }

  async unblockUser(blockerId: string, blockedId: string) {
    const existing = await prisma.block.findUnique({
      where: { blockerId_blockedId: { blockerId, blockedId } }
    });
    
    if (!existing) throw new BadRequestException('User is not blocked');
    
    await prisma.block.delete({ where: { id: existing.id } });
    return { success: true, message: 'User unblocked' };
  }
}
