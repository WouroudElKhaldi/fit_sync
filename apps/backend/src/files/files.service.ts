import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { prisma } from '@fitsync/database';
import { randomBytes } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { join, resolve } from 'path';

export interface IncomingFile { originalname: string; size: number; buffer: Buffer }
export const UPLOADS = resolve(process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads'));
export const MAX_FILE = 15 * 1024 * 1024;

const starts = (b: Buffer, ...bytes: number[]) => bytes.every((x, i) => b[i] === x);
const word = (b: Buffer, at: number, text: string) => b.subarray(at, at + text.length).toString('latin1') === text;
const zipped = (b: Buffer) => starts(b, 0x50, 0x4b, 3, 4);
const oldOffice = (b: Buffer) => starts(b, 0xd0, 0xcf, 0x11, 0xe0);
/** What may be sent. The first bytes decide, the name only helps where the bytes look the same. */
const KINDS: { ext: string; type: string; is: (b: Buffer, name: string) => boolean }[] = [
  { ext: 'jpg', type: 'image/jpeg', is: (b) => starts(b, 0xff, 0xd8, 0xff) },
  { ext: 'png', type: 'image/png', is: (b) => starts(b, 0x89, 0x50, 0x4e, 0x47) },
  { ext: 'gif', type: 'image/gif', is: (b) => word(b, 0, 'GIF8') },
  { ext: 'webp', type: 'image/webp', is: (b) => word(b, 0, 'RIFF') && word(b, 8, 'WEBP') },
  { ext: 'heic', type: 'image/heic', is: (b) => word(b, 4, 'ftyp') && /hei[cx]|mif1|hevc/.test(b.subarray(8, 12).toString('latin1')) },
  { ext: 'pdf', type: 'application/pdf', is: (b) => word(b, 0, '%PDF-') },
  { ext: 'm4a', type: 'audio/mp4', is: (b, n) => word(b, 4, 'ftyp') && (word(b, 8, 'M4A') || /\.m4a$/i.test(n)) },
  { ext: 'mov', type: 'video/quicktime', is: (b) => word(b, 4, 'ftypqt') },
  { ext: 'mp4', type: 'video/mp4', is: (b) => word(b, 4, 'ftyp') },
  { ext: 'mp3', type: 'audio/mpeg', is: (b) => word(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2) },
  { ext: 'docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', is: (b, n) => zipped(b) && /\.docx$/i.test(n) },
  { ext: 'xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', is: (b, n) => zipped(b) && /\.xlsx$/i.test(n) },
  { ext: 'doc', type: 'application/msword', is: (b, n) => oldOffice(b) && /\.doc$/i.test(n) },
  { ext: 'xls', type: 'application/vnd.ms-excel', is: (b, n) => oldOffice(b) && /\.xls$/i.test(n) },
  { ext: 'txt', type: 'text/plain', is: (b, n) => /\.(txt|csv)$/i.test(n) && !b.subarray(0, 4096).includes(0) },
];

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  async save(userId: string, file: IncomingFile | undefined, onlyPhoto = false) {
    if (!file?.buffer?.length) throw new BadRequestException('Choose a file');
    const name = Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/[\\/\u0000-\u001f]/g, ' ').trim().slice(-120) || 'file';
    const kind = KINDS.find((k) => k.is(file.buffer, name));
    if (!kind || (onlyPhoto && !/jpeg|png|webp/.test(kind.type))) throw new BadRequestException(onlyPhoto ? 'Choose a JPG, PNG or WebP photo' : 'This kind of file cannot be sent');
    const stored = `${randomBytes(24).toString('base64url')}.${kind.ext}`;
    await mkdir(UPLOADS, { recursive: true });
    await writeFile(join(UPLOADS, stored), file.buffer, { flag: 'wx' });
    return prisma.upload.create({ data: { userId, file: stored, name, type: kind.type, size: file.size }, select: { id: true, file: true, name: true, type: true, size: true } });
  }

  /** Also from the disk. The row goes first: a file nobody can find is better than a link to nothing. */
  async remove(where: { id?: string; file?: string; userId?: string }) {
    const files = await prisma.upload.findMany({ where, select: { id: true, file: true } });
    await prisma.upload.deleteMany({ where: { id: { in: files.map((f) => f.id) } } });
    for (const { file } of files) await unlink(join(UPLOADS, file)).catch((e: unknown) => this.logger.warn(`Could not delete a file: ${String(e)}`));
  }

  async setAvatar(userId: string, file?: IncomingFile) {
    const before = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { avatar: true } });
    const avatar = file ? `/files/${(await this.save(userId, file, true)).file}` : null;
    await prisma.user.update({ where: { id: userId }, data: { avatar } });
    if (before.avatar) await this.remove({ file: before.avatar.replace('/files/', ''), userId });
    return { avatar };
  }
}
