import { PrismaService } from './prisma.service';

const BATCH_SIZE = 500;
const SECURITY_EVENT_RETENTION_DAYS = 90;

export class RetentionService {
  constructor(private readonly prisma: PrismaService) {}

  async purge(now: Date): Promise<{ deletedSessions: number; deletedSecurityEvents: number; deletedInvitations: number }> {
    let deletedSessions = 0;
    while (true) {
      const sessions = await this.prisma.session.findMany({
        where: { expiresAt: { lte: now } },
        select: { id: true },
        orderBy: [{ expiresAt: 'asc' }, { id: 'asc' }],
        take: BATCH_SIZE,
      });
      if (!sessions.length) break;
      // O vencimento também é conferido na exclusão para não remover uma sessão renovada entre as consultas.
      const result = await this.prisma.session.deleteMany({ where: { id: { in: sessions.map((session) => session.id) }, expiresAt: { lte: now } } });
      deletedSessions += result.count;
      if (sessions.length < BATCH_SIZE) break;
    }
    const cutoff = new Date(now.getTime() - SECURITY_EVENT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    let deletedSecurityEvents = 0;
    while (true) {
      const events = await this.prisma.securityEvent.findMany({ where: { createdAt: { lte: cutoff } }, select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: BATCH_SIZE });
      if (!events.length) break;
      deletedSecurityEvents += (await this.prisma.securityEvent.deleteMany({ where: { id: { in: events.map((event) => event.id) }, createdAt: { lte: cutoff } } })).count;
      if (events.length < BATCH_SIZE) break;
    }
    let deletedInvitations = 0;
    while (true) {
      const invitations = await this.prisma.organizationInvitation.findMany({ where: { expiresAt: { lte: now } }, select: { id: true }, orderBy: [{ expiresAt: 'asc' }, { id: 'asc' }], take: BATCH_SIZE });
      if (!invitations.length) break;
      deletedInvitations += (await this.prisma.organizationInvitation.deleteMany({ where: { id: { in: invitations.map((invitation) => invitation.id) }, expiresAt: { lte: now } } })).count;
      if (invitations.length < BATCH_SIZE) break;
    }
    return { deletedSessions, deletedSecurityEvents, deletedInvitations };
  }
}
