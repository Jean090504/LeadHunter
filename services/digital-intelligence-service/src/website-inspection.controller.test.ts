import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AccessService } from './access.service';
import { CompanySourceService } from './company-source.service';
import { WebsiteInspectionController } from './website-inspection.controller';
import { WebsiteInspectionService } from './website-inspection.service';
import { LocalAiService } from './local-ai.service';

const organizationId = 'd1f285da-39df-4b67-a354-7d34cfe2d77e';
const companyId = '087bb039-52bd-4424-928e-6b9237aaae1c';

describe('WebsiteInspectionController', () => {
  it('exige vínculo e confirmação antes de inspecionar', async () => {
    const access = { requireMembership: vi.fn().mockRejectedValueOnce(new ForbiddenException()).mockResolvedValue(undefined) };
    const companies = { website: vi.fn().mockResolvedValue('https://site.com') };
    const inspection = { inspect: vi.fn().mockResolvedValue({ availability: 'REACHABLE' }) };
    const ai = { summarize: vi.fn().mockResolvedValue({ status: 'DISABLED', summary: null }) };
    const controller = new WebsiteInspectionController(access as unknown as AccessService, companies as unknown as CompanySourceService, inspection as unknown as WebsiteInspectionService, ai as unknown as LocalAiService);
    await expect(controller.inspect(organizationId, companyId, 'Bearer token', { confirmed: true })).rejects.toThrow(ForbiddenException);
    await expect(controller.inspect(organizationId, companyId, 'Bearer token', { confirmed: false })).rejects.toThrow('Confirme a inspeção');
    expect(inspection.inspect).not.toHaveBeenCalled();
    await expect(controller.inspect(organizationId, companyId, 'Bearer token', { confirmed: true })).resolves.toEqual({ availability: 'REACHABLE', ai: { status: 'DISABLED', summary: null } });
    expect(companies.website).toHaveBeenCalledWith(organizationId, companyId, 'Bearer token');
    expect(inspection.inspect).toHaveBeenCalledWith('https://site.com');
    expect(ai.summarize).toHaveBeenCalledWith(undefined);
  });
});
