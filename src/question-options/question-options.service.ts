import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type QuestionOptionClient = Pick<Prisma.TransactionClient, 'questionOption'>;

export interface McqOptionInput {
  text: string;
  isTrue: boolean;
}

@Injectable()
export class QuestionOptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async createMcqQuestionOptions(
    mcqId: string,
    options: McqOptionInput[],
    client: QuestionOptionClient = this.prisma,
  ) {
    const createdOptions: Array<{
      id: string;
      text: string;
      isTrue: boolean;
      mcqId: string | null;
    }> = [];
    for (const option of options) {
      createdOptions.push(
        await client.questionOption.create({
          data: { mcqId, text: option.text, isTrue: option.isTrue },
          select: { id: true, text: true, isTrue: true, mcqId: true },
        }),
      );
    }
    return createdOptions;
  }

  deleteMcqQuestionOptions(
    mcqIds: string[],
    client: QuestionOptionClient = this.prisma,
  ) {
    if (mcqIds.length === 0) {
      return Promise.resolve({ count: 0 });
    }
    return client.questionOption.deleteMany({
      where: { mcqId: { in: mcqIds } },
    });
  }
}
