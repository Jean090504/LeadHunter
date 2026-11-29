import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AccessService } from './access.service';
import { WebsiteInspectionController } from './website-inspection.controller';
import { WebsiteInspectionService } from './website-inspection.service';

const organizationId = 'd1f285da-39df-4b67-a354-7d34cfe2d77e';

describe('WebsiteInspectionController', () => {
  it('exige vínculo e confirmação antes de inspecionar', async () => {
    const access = { requireMembership: vi.fn().mockRejectedValueOnce(new ForbiddenException()).mockResolvedValue(undefined) };
    const inspection = { inspect: vi.fn().mockResolvedValue({ availability: 'REACHABLE' }) };
    const controller = new WebsiteInspectionController(access as unknown as AccessService, inspection as unknown as WebsiteInspectionService);
    await expect(controller.inspect(organizationId, 'Bearer token', { website: 'https://site.com', confirmed: true })).rejects.toThrow(ForbiddenException);
    await expect(controller.inspect(organizationId, 'Bearer token', { website: 'https://site.com', confirmed: false })).rejects.toThrow('Informe um website');
    expect(inspection.inspect).not.toHaveBeenCalled();
    await expect(controller.inspect(organizationId, 'Bearer token', { website: 'https://site.com', confirmed: true })).resolves.toEqual({ availability: 'REACHABLE' });
    expect(inspection.inspect).toHaveBeenCalledWith('https://site.com');
  });
});
