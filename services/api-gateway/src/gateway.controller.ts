import { BadRequestException, Body, Controller, Delete, Get, Headers, Inject, Param, Post, Query, Req, Res } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';
import { DiscoveryProxy } from './discovery-proxy.service';
import { IdentityProxy } from './identity-proxy.service';
import { CrmProxy } from './crm-proxy.service';
import { DigitalProxy } from './digital-proxy.service';

@Controller()
export class GatewayController {
  constructor(@Inject(IdentityProxy) private readonly identity: IdentityProxy, @Inject(DiscoveryProxy) private readonly discovery: DiscoveryProxy, @Inject(CrmProxy) private readonly crm: CrmProxy, @Inject(DigitalProxy) private readonly digital: DigitalProxy) {}

  @Post('organizations/:organizationId/companies/:companyId/website-inspections')
  async inspectWebsite(@Param('organizationId') organizationId: string, @Param('companyId') companyId: string, @Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(companyId)) throw new BadRequestException('Identificador inválido');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.digital.inspect(organizationId, companyId, body, authorization, request.id);
    reply.code(result.status).send(result.body);
  }

  private async send(method: 'GET' | 'POST', path: string, body: unknown, authorization: string | undefined, request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const result = await this.identity.forward(method, path, body, authorization, request.id);
    reply.code(result.status).send(result.body);
  }

  @Post('auth/register')
  register(@Body() body: unknown, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    return this.send('POST', '/api/v1/auth/register', body, undefined, request, reply);
  }

  @Post('auth/login')
  login(@Body() body: unknown, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    return this.send('POST', '/api/v1/auth/login', body, undefined, request, reply);
  }

  @Post('auth/refresh')
  refresh(@Body() body: unknown, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    return this.send('POST', '/api/v1/auth/refresh', body, undefined, request, reply);
  }

  @Post('auth/logout')
  logout(@Body() body: unknown, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    return this.send('POST', '/api/v1/auth/logout', body, undefined, request, reply);
  }

  @Post('auth/change-password')
  async changePassword(@Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    await this.identity.authorize(authorization);
    return this.send('POST', '/api/v1/auth/change-password', body, authorization, request, reply);
  }

  @Get('auth/sessions')
  async listSessions(@Query('page') page: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (page !== undefined && (typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10000)) throw new BadRequestException('Página inválida');
    await this.identity.authorize(authorization);
    const path = `/api/v1/auth/sessions${page === undefined ? '' : `?${new URLSearchParams({ page })}`}`;
    return this.send('GET', path, undefined, authorization, request, reply);
  }

  @Post('auth/sessions/:sessionId/revoke')
  async revokeSession(@Param('sessionId') sessionId: string, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(sessionId)) throw new BadRequestException('Sessão inválida');
    await this.identity.authorize(authorization);
    return this.send('POST', `/api/v1/auth/sessions/${sessionId}/revoke`, {}, authorization, request, reply);
  }

  @Post('auth/sessions/revoke-all')
  async revokeAllSessions(@Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    await this.identity.authorize(authorization);
    return this.send('POST', '/api/v1/auth/sessions/revoke-all', {}, authorization, request, reply);
  }

  @Get('auth/security-events')
  async listSecurityActivity(@Query('page') page: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (page !== undefined && (typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10000)) throw new BadRequestException('Página inválida');
    await this.identity.authorize(authorization);
    const path = `/api/v1/auth/security-events${page === undefined ? '' : `?${new URLSearchParams({ page })}`}`;
    return this.send('GET', path, undefined, authorization, request, reply);
  }

  @Get('auth/data-export/:section')
  async exportIdentityData(@Param('section') section: string, @Query('after') after: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const validSection = ['profile', 'memberships', 'sessions', 'security-events'].includes(section);
    const validCursor = after === undefined || (typeof after === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(after));
    if (!validSection || !validCursor || (section === 'profile' && after !== undefined)) throw new BadRequestException('Consulta de exportação inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const path = `/api/v1/auth/data-export/${section}${after === undefined ? '' : `?${new URLSearchParams({ after })}`}`;
    return this.send('GET', path, undefined, authorization, request, reply);
  }

  @Get('organizations')
  async listOrganizations(@Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    await this.identity.authorize(authorization);
    return this.send('GET', '/api/v1/organizations', undefined, authorization, request, reply);
  }

  @Post('organizations')
  async createOrganization(@Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    await this.identity.authorize(authorization);
    return this.send('POST', '/api/v1/organizations', body, authorization, request, reply);
  }

  @Post('organizations/:organizationId/invitations')
  async createOrganizationInvitation(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    return this.send('POST', `/api/v1/organizations/${organizationId}/invitations`, {}, authorization, request, reply);
  }

  @Get('organizations/:organizationId/invitations')
  async listOrganizationInvitations(@Param('organizationId') organizationId: string, @Query('page') page: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    if (page !== undefined && (typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10000)) throw new BadRequestException('Página inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const path = `/api/v1/organizations/${organizationId}/invitations${page === undefined ? '' : `?${new URLSearchParams({ page })}`}`;
    return this.send('GET', path, undefined, authorization, request, reply);
  }

  @Post('organizations/:organizationId/invitations/:invitationId/revoke')
  async revokeOrganizationInvitation(@Param('organizationId') organizationId: string, @Param('invitationId') invitationId: string, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(invitationId)) throw new BadRequestException('Identificador inválido');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    return this.send('POST', `/api/v1/organizations/${organizationId}/invitations/${invitationId}/revoke`, {}, authorization, request, reply);
  }

  @Post('organizations/invitations/accept')
  async acceptOrganizationInvitation(@Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    return this.send('POST', '/api/v1/organizations/invitations/accept', body, authorization, request, reply);
  }

  @Get('organizations/:organizationId/companies')
  async listCompanies(@Param('organizationId') organizationId: string, @Query() query: { name?: string; city?: string; state?: string; segment?: string; page?: string }, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    const result = await this.discovery.forward('GET', organizationId, query, undefined, authorization, request.id);
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/candidates/osm')
  async listOsmCandidates(@Param('organizationId') organizationId: string, @Query() query: { state?: string; city?: string; segment?: string; page?: string }, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.discovery.forward('GET', organizationId, query, undefined, authorization, request.id, 'candidates/osm');
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/companies/export/:section')
  async exportCompanies(@Param('organizationId') organizationId: string, @Param('section') section: string, @Query('after') after: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const validSection = ['companies', 'batches', 'erasures'].includes(section);
    const validCursor = after === undefined || (typeof after === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(after));
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !validSection || !validCursor) throw new BadRequestException('Consulta de exportação inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const action = `export/${section}` as 'export/companies' | 'export/batches' | 'export/erasures';
    const result = await this.discovery.forward('GET', organizationId, { after }, undefined, authorization, request.id, action);
    reply.code(result.status).send(result.body);
  }

  @Post('organizations/:organizationId/companies/import')
  async importCompanies(@Param('organizationId') organizationId: string, @Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    const result = await this.discovery.forward('POST', organizationId, {}, body, authorization, request.id, 'import');
    reply.code(result.status).send(result.body);
  }

  @Post('organizations/:organizationId/companies/suppressions')
  async suppressCompany(@Param('organizationId') organizationId: string, @Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    const result = await this.discovery.forward('POST', organizationId, {}, body, authorization, request.id, 'suppressions');
    reply.code(result.status).send(result.body);
  }

  @Delete('organizations/:organizationId/companies')
  async eraseCompanies(@Param('organizationId') organizationId: string, @Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    const result = await this.discovery.forward('DELETE', organizationId, {}, body, authorization, request.id);
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/leads')
  async listLeads(@Param('organizationId') organizationId: string, @Query() query: { page?: string; stage?: string }, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.crm.forward('GET', organizationId, undefined, false, query, undefined, authorization, request.id);
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/leads/metrics')
  async leadMetrics(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.crm.forward('GET', organizationId, undefined, false, {}, undefined, authorization, request.id, 'metrics');
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/leads/export')
  async exportLeads(@Param('organizationId') organizationId: string, @Query('after') after: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const validCursor = after === undefined || (typeof after === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(after));
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !validCursor) throw new BadRequestException('Consulta de exportação inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.crm.forward('GET', organizationId, undefined, false, { after }, undefined, authorization, request.id, 'export');
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/leads/export/history')
  async exportLeadHistory(@Param('organizationId') organizationId: string, @Query('after') after: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const validCursor = after === undefined || (typeof after === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(after));
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !validCursor) throw new BadRequestException('Consulta de exportação inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.crm.forward('GET', organizationId, undefined, false, { after }, undefined, authorization, request.id, 'export-history');
    reply.code(result.status).send(result.body);
  }

  @Delete('organizations/:organizationId/leads')
  async eraseLeads(@Param('organizationId') organizationId: string, @Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    const result = await this.crm.forward('DELETE', organizationId, undefined, false, {}, body, authorization, request.id);
    reply.code(result.status).send(result.body);
  }

  @Post('organizations/:organizationId/leads')
  async createLead(@Param('organizationId') organizationId: string, @Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new BadRequestException('Organização inválida');
    await this.identity.authorize(authorization);
    const result = await this.crm.forward('POST', organizationId, undefined, false, {}, body, authorization, request.id);
    reply.code(result.status).send(result.body);
  }

  @Post('organizations/:organizationId/leads/:leadId/stage')
  async setLeadStage(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(leadId)) throw new BadRequestException('Identificador inválido');
    await this.identity.authorize(authorization);
    const result = await this.crm.forward('POST', organizationId, leadId, true, {}, body, authorization, request.id);
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/leads/:leadId/history')
  async leadHistory(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Query('page') page: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(leadId) || (page !== undefined && (typeof page !== 'string' || !/^[1-9]\d{0,3}$/.test(page) || Number(page) > 1000))) throw new BadRequestException('Consulta de histórico inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.crm.forward('GET', organizationId, leadId, false, { page }, undefined, authorization, request.id, 'history');
    reply.code(result.status).send(result.body);
  }

  @Delete('organizations/:organizationId/leads/:leadId')
  async removeLead(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(leadId)) throw new BadRequestException('Identificador inválido');
    await this.identity.authorize(authorization);
    const result = await this.crm.forward('DELETE', organizationId, leadId, false, {}, undefined, authorization, request.id);
    reply.code(result.status).send(result.body);
  }

  @Post('organizations/:organizationId/leads/:leadId/assignment')
  async setLeadAssignment(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(leadId)) throw new BadRequestException('Identificador inválido');
    await this.identity.authorize(authorization);
    const result = await this.crm.forward('POST', organizationId, leadId, false, {}, body, authorization, request.id, 'assignment');
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/leads/:leadId/assignments')
  async leadAssignments(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Query('page') page: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(leadId) || (page !== undefined && (typeof page !== 'string' || !/^[1-9]\d{0,3}$/.test(page) || Number(page) > 1000))) throw new BadRequestException('Consulta de atribuições inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.crm.forward('GET', organizationId, leadId, false, { page }, undefined, authorization, request.id, 'assignments');
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/leads/export/assignments')
  async exportLeadAssignments(@Param('organizationId') organizationId: string, @Query('after') after: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const validCursor = after === undefined || (typeof after === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(after));
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !validCursor) throw new BadRequestException('Consulta de exportação inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.crm.forward('GET', organizationId, undefined, false, { after }, undefined, authorization, request.id, 'export-assignments');
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/leads/export/interactions')
  async exportLeadInteractions(@Param('organizationId') organizationId: string, @Query('after') after: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const validCursor = after === undefined || (typeof after === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(after));
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !validCursor) throw new BadRequestException('Consulta de exportação inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.crm.forward('GET', organizationId, undefined, false, { after }, undefined, authorization, request.id, 'export-interactions');
    reply.code(result.status).send(result.body);
  }

  @Get('organizations/:organizationId/leads/:leadId/interactions')
  async listLeadInteractions(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Query('page') page: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(leadId) || (page !== undefined && (typeof page !== 'string' || !/^[1-9]\d{0,3}$/.test(page) || Number(page) > 1000))) throw new BadRequestException('Consulta de interações inválida');
    await this.identity.authorize(authorization);
    reply.header('Cache-Control', 'no-store');
    const result = await this.crm.forward('GET', organizationId, leadId, false, { page }, undefined, authorization, request.id, 'interactions');
    reply.code(result.status).send(result.body);
  }

  @Post('organizations/:organizationId/leads/:leadId/interactions')
  async createLeadInteraction(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Body() body: unknown, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(leadId)) throw new BadRequestException('Identificador inválido');
    await this.identity.authorize(authorization);
    const result = await this.crm.forward('POST', organizationId, leadId, false, {}, body, authorization, request.id, 'interactions');
    reply.code(result.status).send(result.body);
  }

  @Delete('organizations/:organizationId/leads/:leadId/interactions/:interactionId')
  async removeLeadInteraction(@Param('organizationId') organizationId: string, @Param('leadId') leadId: string, @Param('interactionId') interactionId: string, @Headers('authorization') authorization: string | undefined, @Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (![organizationId, leadId, interactionId].every((id) => /^[0-9a-f-]{36}$/i.test(id))) throw new BadRequestException('Identificador inválido');
    await this.identity.authorize(authorization);
    const result = await this.crm.forward('DELETE', organizationId, leadId, false, {}, undefined, authorization, request.id, 'interactions', interactionId);
    reply.code(result.status).send(result.body);
  }
}
