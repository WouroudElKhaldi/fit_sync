import { Controller, Delete, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { FilesService, MAX_FILE, type IncomingFile } from './files.service';

const OneFile = () => UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE, files: 1, fields: 2 } }));

/** Files are opened at /files/<long random name>, see main.ts */
@Throttle({ default: { ttl: 60_000, limit: 20 } })
@Controller('uploads')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post() @OneFile() upload(@CurrentUser() me: AuthUser, @UploadedFile() file: IncomingFile) { return this.files.save(me.id, file); }
  @Post('avatar') @OneFile() avatar(@CurrentUser() me: AuthUser, @UploadedFile() file: IncomingFile) { return this.files.setAvatar(me.id, file); }
  @Delete('avatar') noAvatar(@CurrentUser() me: AuthUser) { return this.files.setAvatar(me.id); }
}
