import { BadRequestException, Controller, ForbiddenException, Get, Header, Headers, Inject, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { AccessService } from './access.service';
import { CompanyExportItem, CompanyExportService } from './company-export.service';

const sectionSchema = z.enum(['companies', 'batches', 'erasures']);
const querySchema = z.object({ after: z.uuid().optional() }).strict();

@Controller('organizations/:organizationId/companies/export')
export class CompanyExportController {
  constructor(@Inject(AccessService) private readonly access: AccessService, @Inject(CompanyExportService) private readonly exportService: CompanyExportService) {}

  @Get(':section')
  @Header('Cache-Control', 'no-store')
  async page(@Param('organizationId') organizationId: string, @Param('section') section: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<{ items: CompanyExportItem[]; nextCursor: string | null }> {
    if (!z.uuid().safeParse(organizationId).success) throw new BadRequestException('Organização inválida');
    const actor = await this.access.requireMembership(organizationId, authorization);
    if (actor.role !== 'OWNER') throw new ForbiddenException('Somente o proprietário pode exportar dados de descoberta');
    const parsedSection = sectionSchema.safeParse(section);
    const parsedQuery = querySchema.safeParse(query);
    if (!parsedSection.success || !parsedQuery.success) throw new BadRequestException('Consulta de exportação inválida');
    return this.exportService.page(organizationId, parsedSection.data, parsedQuery.data.after);
  }
}
