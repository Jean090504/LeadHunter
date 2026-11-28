import { PrismaService } from './prisma.service';

const BATCH_SIZE = 500;

export class RetentionService {
  constructor(private readonly prisma: PrismaService) {}

  async purge(now: Date): Promise<number> {
    let deleted = 0;
    while (true) {
      const sessions = await this.prisma.session.findMany({
        where: { expiresAt: { lte: now } },
        select: { id: true },
        orderBy: [{ expiresAt: 'asc' }, { id: 'asc' }],
        take: BATCH_SIZE,
      });
      if (!sessions.length) return deleted;
      // O vencimento também é conferido na exclusão para não remover uma sessão renovada entre as consultas.
      const result = await this.prisma.session.deleteMany({ where: { id: { in: sessions.map((session) => session.id) }, expiresAt: { lte: now } } });
      deleted += result.count;
      if (sessions.length < BATCH_SIZE) return deleted;
    }
  }
}
