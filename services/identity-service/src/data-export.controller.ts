import { BadRequestException, Controller, Get, Header, Headers, Inject, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { DataExportService, IdentityDataItem } from './data-export.service';

const sectionSchema = z.enum(['profile', 'memberships', 'sessions', 'security-events']);
const querySchema = z.object({ after: z.uuid().optional() }).strict();

@Controller('auth/data-export')
export class DataExportController {
  constructor(@Inject(AuthService) private readonly auth: AuthService, @Inject(DataExportService) private readonly exportService: DataExportService) {}

  @Get(':section')
  @Header('Cache-Control', 'no-store')
  async page(@Headers('authorization') authorization: string | undefined, @Param('section') section: string, @Query() query: unknown): Promise<{ items: IdentityDataItem[]; nextCursor: string | null }> {
    const { userId } = await this.auth.verifyAccessToken(authorization);
    const parsedSection = sectionSchema.safeParse(section);
    const parsedQuery = querySchema.safeParse(query);
    if (!parsedSection.success || !parsedQuery.success || (parsedSection.data === 'profile' && parsedQuery.data.after)) throw new BadRequestException('Consulta de exportação inválida');
    return this.exportService.page(userId, parsedSection.data, parsedQuery.data.after);
  }
}
