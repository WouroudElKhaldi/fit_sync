import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { SendMessageSchema } from '@fitsync/shared-types';
import { AccessService } from '../auth/access.service';
import { CurrentUser } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { parse } from '../common/validate';
import { ChatGateway } from './chat.gateway';
import { MessageService } from './message.service';

const required = (value: string | undefined, name: string): string => {
  if (!value || typeof value !== 'string') {
    throw new BadRequestException(`${name} is required`);
  }
  return value;
};

const answer = (status: unknown): 'ACCEPTED' | 'REJECTED' => {
  if (status !== 'ACCEPTED' && status !== 'REJECTED') {
    throw new BadRequestException('status must be ACCEPTED or REJECTED');
  }
  return status;
};

/** The person acting is always the signed-in user. Ids in the address must match it. */
@Controller('messages')
export class MessageController {
  constructor(
    private readonly messages: MessageService,
    private readonly chat: ChatGateway,
    private readonly access: AccessService,
  ) {}

  // ─── Messages ───────────────────────────────────────────

  @Post('send/:senderId')
  async sendMessage(
    @CurrentUser() caller: AuthUser,
    @Param('senderId') senderId: string,
    @Body() payload: unknown,
  ) {
    this.access.self(caller, senderId);
    const data = parse(SendMessageSchema, payload);
    if (data.workoutPlanId) {
      await this.access.readPlan(caller, data.workoutPlanId);
    }
    const message = await this.messages.sendMessage(caller.id, data);
    await this.chat.announceMessage(message);
    return message;
  }

  @Get('conversations/:userId')
  getRecentConversations(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getRecentConversations(userId);
  }

  @Get('conversation/:userId/group/:groupId')
  getGroupConversation(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Param('groupId') groupId: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getGroupConversation(groupId, userId);
  }

  @Get('conversation/:userId')
  getConversation(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Query('with') otherUserId?: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getConversation(userId, required(otherUserId, 'with'));
  }

  @Get('inbox/:userId')
  getInbox(@CurrentUser() caller: AuthUser, @Param('userId') userId: string) {
    this.access.self(caller, userId);
    return this.messages.getInbox(userId);
  }

  @Get('sent/:userId')
  getSentMessages(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getSentMessages(userId);
  }

  @Get('unread/:userId')
  getUnreadCount(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getUnreadCount(userId);
  }

  @Patch('read-all/:receiverId')
  markAllAsRead(
    @CurrentUser() caller: AuthUser,
    @Param('receiverId') receiverId: string,
    @Body() payload: { senderId?: string; groupId?: string },
  ) {
    this.access.self(caller, receiverId);
    if (payload?.groupId) return this.messages.readGroup(caller.id, String(payload.groupId));
    return this.messages.markAllAsRead(
      receiverId,
      required(payload?.senderId, 'senderId'),
    );
  }

  @Patch(':messageId/read')
  markAsRead(
    @CurrentUser() caller: AuthUser,
    @Param('messageId') messageId: string,
  ) {
    return this.messages.markAsRead(messageId, caller.id);
  }

  @Post('mute')
  mute(
    @CurrentUser() caller: AuthUser,
    @Body() payload: { otherUserId?: string; groupId?: string; on?: boolean },
  ) {
    required(payload?.otherUserId ?? payload?.groupId, 'otherUserId or groupId');
    return this.messages.mute(caller.id, payload.on !== false, payload);
  }

  @Post('clear')
  clearChat(
    @CurrentUser() caller: AuthUser,
    @Body() payload: { otherUserId?: string; groupId?: string },
  ) {
    required(payload?.otherUserId ?? payload?.groupId, 'otherUserId or groupId');
    return this.messages.clearChat(
      caller.id,
      payload.otherUserId,
      payload.groupId,
    );
  }

  // ─── Groups ─────────────────────────────────────────────

  @Post('groups')
  async createGroup(
    @CurrentUser() caller: AuthUser,
    @Body() payload: { name?: string },
  ) {
    const name = required(payload?.name, 'name').slice(0, 80);
    const group = await this.messages.createGroup(name, caller.id);
    this.chat.joinGroup(caller.id, group.id);
    return group;
  }

  @Get('groups/:groupId')
  getGroup(@CurrentUser() caller: AuthUser, @Param('groupId') groupId: string) {
    return this.messages.getGroup(groupId, caller.id);
  }

  @Post('groups/:groupId/invite')
  async inviteToGroup(
    @CurrentUser() caller: AuthUser,
    @Param('groupId') groupId: string,
    @Body() payload: { inviteeId?: string },
  ) {
    const inviteeId = required(payload?.inviteeId, 'inviteeId');
    const invite = await this.messages.inviteToGroup(
      groupId,
      inviteeId,
      caller.id,
    );
    await this.chat.announceGroupInvite(caller, inviteeId, groupId);
    return invite;
  }

  @Patch('groups/:groupId')
  renameGroup(
    @CurrentUser() caller: AuthUser,
    @Param('groupId') groupId: string,
    @Body() payload: { name?: string },
  ) {
    const name = required(payload?.name, 'name').slice(0, 80);
    return this.messages.renameGroup(groupId, name, caller.id);
  }

  @Delete('groups/:groupId')
  deleteGroup(
    @CurrentUser() caller: AuthUser,
    @Param('groupId') groupId: string,
  ) {
    return this.messages.deleteGroup(groupId, caller.id);
  }

  @Delete('groups/:groupId/members/:memberId')
  async removeMemberFromGroup(
    @CurrentUser() caller: AuthUser,
    @Param('groupId') groupId: string,
    @Param('memberId') memberId: string,
  ) {
    const result = await this.messages.removeMemberFromGroup(
      groupId,
      memberId,
      caller.id,
    );
    this.chat.leaveGroup(memberId, groupId);
    return result;
  }

  @Get('invitations/:userId')
  getPendingInvitations(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getPendingInvitations(userId);
  }

  @Patch('invitations/:membershipId/respond')
  async respondToInvitation(
    @CurrentUser() caller: AuthUser,
    @Param('membershipId') membershipId: string,
    @Body() payload: { status?: string },
  ) {
    const status = answer(payload?.status);
    const member = await this.messages.respondToInvitation(
      membershipId,
      caller.id,
      status,
    );
    if (status === 'ACCEPTED') this.chat.joinGroup(caller.id, member.groupId);
    return member;
  }

  // ─── Connections ────────────────────────────────────────

  @Get('candidates/:userId')
  getChatCandidates(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getChatCandidates(userId);
  }

  @Post('connections/request')
  async sendConnectionRequest(
    @CurrentUser() caller: AuthUser,
    @Body() payload: { addresseeId?: string },
  ) {
    const addresseeId = required(payload?.addresseeId, 'addresseeId');
    const connection = await this.messages.sendConnectionRequest(
      caller.id,
      addresseeId,
    );
    await this.chat.announceConnectionRequest(caller, addresseeId);
    return connection;
  }

  @Patch('connections/:connectionId/respond')
  respondToConnectionRequest(
    @CurrentUser() caller: AuthUser,
    @Param('connectionId') connectionId: string,
    @Body() payload: { status?: string },
  ) {
    return this.messages.respondToConnectionRequest(
      connectionId,
      caller.id,
      answer(payload?.status),
    );
  }

  @Get('connections/pending/:userId')
  getPendingConnections(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getPendingConnections(userId);
  }

  @Get('connections/active/:userId')
  getConnections(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getConnections(userId);
  }

  @Get('connections/discovery/:userId')
  getDiscoveryUsers(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Query('search') search?: string,
  ) {
    this.access.self(caller, userId);
    return this.messages.getDiscoveryUsers(userId, search);
  }

  @Post('block/:userId')
  blockUser(@CurrentUser() caller: AuthUser, @Param('userId') userId: string) {
    return this.messages.blockUser(caller.id, userId);
  }

  @Delete('block/:userId')
  unblockUser(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    return this.messages.unblockUser(caller.id, userId);
  }

  @Delete(':messageId')
  deleteMessage(
    @CurrentUser() caller: AuthUser,
    @Param('messageId') messageId: string,
  ) {
    return this.messages.deleteMessage(caller, messageId);
  }
}
