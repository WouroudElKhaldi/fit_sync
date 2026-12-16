import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { prisma } from '@fitsync/database';
import { SendMessageSchema } from '@fitsync/shared-types';
import type { Server, Socket } from 'socket.io';
import { AccessService } from '../auth/access.service';
import { AuthUser, TokenService } from '../auth/token.service';
import { allowedOrigins } from '../common/origins';
import { parse } from '../common/validate';
import {
  NewNotification,
  NotificationService,
} from '../notification/notification.service';
import { MessageService } from './message.service';

type ChatMessage = Awaited<ReturnType<MessageService['sendMessage']>>;
type ChatSocket = Socket<any, any, any, { user?: AuthUser }>;

/**
 * Live chat. The socket says who it is once, with the sign-in token, and the server puts it
 * in its own room (the user id) and its groups. Nothing the client sends later can change that.
 */
@WebSocketGateway({ cors: { origin: allowedOrigins() } })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly messages: MessageService,
    private readonly notifications: NotificationService,
    private readonly tokens: TokenService,
    private readonly access: AccessService,
  ) {}

  async handleConnection(client: ChatSocket) {
    try {
      const token = client.handshake.auth?.token as string | undefined;
      const user = await this.tokens.authenticate(token);
      client.data.user = user;
      const groups = await prisma.chatGroupMember.findMany({
        where: { userId: user.id, status: 'ACCEPTED' },
        select: { groupId: true },
      });
      await client.join([user.id, ...groups.map((g) => g.groupId)]);
      await this.setPresence(user.id, true);
    } catch {
      client.emit('error', { message: 'Please sign in again' });
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: ChatSocket) {
    const userId = client.data.user?.id;
    if (!userId) return;
    // Another tab or phone may still be open.
    const others = await this.server.in(userId).fetchSockets();
    if (!others.length) await this.setPresence(userId, false);
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @MessageBody() payload: unknown,
    @ConnectedSocket() client: ChatSocket,
  ) {
    try {
      if (!client.data.user) throw new Error('Please sign in again');
      // Checked again for every message: the account may have been signed out since.
      const user = await this.tokens.authenticate(
        client.handshake.auth?.token as string,
      );
      const data = parse(SendMessageSchema, payload);
      if (data.workoutPlanId) {
        await this.access.readPlan(user, data.workoutPlanId);
      }
      await this.announceMessage(
        await this.messages.sendMessage(user.id, data),
      );
    } catch (error) {
      client.emit('error', {
        message: error instanceof Error ? error.message : 'Message not sent',
      });
    }
  }

  async announceMessage(message: ChatMessage) {
    if (message.groupId) {
      this.server.to(message.groupId).emit('receive_message', message);
      return;
    }
    if (!message.receiverId) return;
    const muted = await this.messages.isMuted(message.receiverId, message.senderId);
    this.server
      .to([message.senderId, message.receiverId])
      .emit('receive_message', message);
    if (muted) return;
    await this.notify(
      {
        userId: message.receiverId,
        title: 'New message',
        message: `You have a new message from ${message.sender.fullName}`,
        type: 'NEW_MESSAGE',
      },
      { senderId: message.senderId },
    );
  }

  announceConnectionRequest(from: AuthUser, addresseeId: string) {
    return this.notify(
      {
        userId: addresseeId,
        title: 'Connection request',
        message: `${from.fullName} wants to connect with you.`,
        type: 'CONNECTION_REQUEST',
      },
      { requesterId: from.id },
    );
  }

  async announceGroupInvite(
    from: AuthUser,
    inviteeId: string,
    groupId: string,
  ) {
    const group = await prisma.chatGroup.findUnique({
      where: { id: groupId },
      select: { name: true },
    });
    await this.notify(
      {
        userId: inviteeId,
        title: 'Group invitation',
        message: `${from.fullName} invited you to "${group?.name ?? 'a group'}".`,
        type: 'GROUP_INVITATION',
      },
      { groupId },
    );
  }

  joinGroup(userId: string, groupId: string) {
    this.server.in(userId).socketsJoin(groupId);
  }

  leaveGroup(userId: string, groupId: string) {
    this.server.in(userId).socketsLeave(groupId);
  }

  /** A notification that fails must not undo the message or request it is about. */
  async notify(
    notification: NewNotification,
    details: Record<string, string> = {},
  ) {
    try {
      await this.notifications.createNotification(notification);
      this.server.to(notification.userId).emit('new_notification', {
        type: notification.type,
        message: notification.message,
        data: notification.data,
        ...details,
      });
    } catch (error) {
      this.logger.error('Could not send a notification', error);
    }
  }

  private async setPresence(userId: string, isOnline: boolean) {
    const lastActiveAt = new Date();
    const { count } = await prisma.user.updateMany({
      where: { id: userId, isOnline: !isOnline },
      data: { isOnline, lastActiveAt },
    });
    if (!count) return;
    const connections = await this.messages.getConnections(userId);
    if (!connections.length) return;
    this.server
      .to(connections.map((c) => c.otherUser.id))
      .emit('user_status_change', { userId, isOnline, lastActiveAt });
  }
}
