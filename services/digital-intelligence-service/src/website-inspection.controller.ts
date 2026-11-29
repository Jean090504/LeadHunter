import { BadRequestException, Body, Controller, Headers, Inject, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { AccessService } from './access.service';
import { CompanySourceService } from './company-source.service';
import { WebsiteInspectionService, WebsiteInspection } from './website-inspection.service';
import { LocalAiService, LocalAiResult } from './local-ai.service';

const inputSchema = z.strictObject({ confirmed: z.literal(true) });

@Controller('organizations/:organizationId/companies/:companyId/website-inspections')
export class WebsiteInspectionController {
  constructor(@Inject(AccessService) private readonly access: AccessService, @Inject(CompanySourceService) private readonly companies: CompanySourceService, @Inject(WebsiteInspectionService) private readonly inspection: WebsiteInspectionService, @Inject(LocalAiService) private readonly ai: LocalAiService) {}

  @Post()
  async inspect(@Param('organizationId') organizationId: string, @Param('companyId') companyId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<WebsiteInspection & { ai: LocalAiResult }> {
    if (!z.uuid().safeParse(organizationId).success || !z.uuid().safeParse(companyId).success) throw new BadRequestException('Identificador inválido');
    await this.access.requireMembership(organizationId, authorization);
    const input = inputSchema.safeParse(body);
    if (!input.success) throw new BadRequestException('Confirme a inspeção');
    const website = await this.companies.website(organizationId, companyId, authorization ?? '');
    const result = await this.inspection.inspect(website);
    return { ...result, ai: await this.ai.summarize(result.evidence) };
  }
}
