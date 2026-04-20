import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateAnchorSetDto, UpdateAnchorSetDto } from './dto/anchor-set.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnchorSetsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.anchorSet.findMany({
      orderBy: [{ active: 'desc' }, { updatedAt: 'desc' }],
      include: {
        statements: {
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });
  }

  async create(dto: CreateAnchorSetDto) {
    return this.prisma.anchorSet.create({
      data: {
        name: dto.name,
        version: dto.version,
        description: dto.description,
        mode: dto.mode,
        active: dto.active ?? false,
        temperature: dto.temperature ?? 0.35,
        smoothing: dto.smoothing ?? 0.02,
        statements: {
          createMany: {
            data: dto.statements.map((statement, index) => ({
              score: statement.score,
              bucket: statement.bucket,
              text: statement.text,
              paraphraseGroup: statement.paraphraseGroup,
              weight: statement.weight ?? 1,
              order: index,
            })),
          },
        },
      },
      include: { statements: { orderBy: { order: 'asc' } } },
    });
  }

  async update(id: string, dto: UpdateAnchorSetDto) {
    const existing = await this.prisma.anchorSet.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Anchor set ${id} was not found.`);
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.statements) {
        await tx.anchorStatement.deleteMany({ where: { anchorSetId: id } });
      }

      return tx.anchorSet.update({
        where: { id },
        data: {
          name: dto.name,
          version: dto.version,
          description: dto.description,
          mode: dto.mode,
          active: dto.active,
          temperature: dto.temperature,
          smoothing: dto.smoothing,
          statements: dto.statements
            ? {
                createMany: {
                  data: dto.statements.map((statement, index) => ({
                    score: statement.score,
                    bucket: statement.bucket,
                    text: statement.text,
                    paraphraseGroup: statement.paraphraseGroup,
                    weight: statement.weight ?? 1,
                    order: index,
                  })),
                },
              }
            : undefined,
        },
        include: { statements: { orderBy: { order: 'asc' } } },
      });
    });
  }
}
