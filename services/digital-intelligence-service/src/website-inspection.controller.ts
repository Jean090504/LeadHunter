import { BadRequestException, Body, Controller, Headers, Inject, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { AccessService } from './access.service';
import { WebsiteInspectionService, WebsiteInspection } from './website-inspection.service';

const inputSchema = z.strictObject({ website: z.url().max(500), confirmed: z.literal(true) });

@Controller('organizations/:organizationId/websites')
export class WebsiteInspectionController {
  constructor(@Inject(AccessService) private readonly access: AccessService, @Inject(WebsiteInspectionService) private readonly inspection: WebsiteInspectionService) {}

  @Post('inspect')
  async inspect(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Body() body: unknown): Promise<WebsiteInspection> {
    if (!z.uuid().safeParse(organizationId).success) throw new BadRequestException('Organização inválida');
    await this.access.requireMembership(organizationId, authorization);
    const input = inputSchema.safeParse(body);
    if (!input.success) throw new BadRequestException('Informe um website e confirme a inspeção');
    return this.inspection.inspect(input.data.website);
  }
}
