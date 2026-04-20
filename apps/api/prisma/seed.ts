import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  AnchorSetMode,
  NpsBucket,
  PrismaClient,
} from '../src/generated/prisma/client';

const adapter = new PrismaPg({
  connectionString:
    process.env.DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/call_analyser?schema=public',
});

const prisma = new PrismaClient({ adapter });

const full010 = [
  [0, 'I would strongly warn others not to use this service.'],
  [0, 'This was such a bad experience that I would tell people to avoid it.'],
  [1, 'I would almost certainly discourage friends from using this service.'],
  [1, 'The experience left me very upset and unwilling to recommend it.'],
  [2, 'I would not recommend this service because the issue was handled poorly.'],
  [2, 'I left the call frustrated and doubtful that this company can help me.'],
  [3, 'I would probably advise others to look for a better alternative.'],
  [3, 'The support experience felt difficult and did not restore my confidence.'],
  [4, 'I would be reluctant to recommend this service after this interaction.'],
  [4, 'The call helped only a little, and I still have meaningful concerns.'],
  [5, 'I feel neutral to disappointed and would not actively recommend this service.'],
  [5, 'The experience was acceptable in parts, but not good enough to endorse.'],
  [6, 'I might keep using the service, but I would not recommend it yet.'],
  [6, 'The issue was handled somewhat, but the effort and uncertainty were too high.'],
  [7, 'I would give a cautious recommendation if someone specifically asked me.'],
  [7, 'The experience was mostly okay, though there are still some reservations.'],
  [8, 'I would recommend this service, with a few minor caveats.'],
  [8, 'Support was helpful enough that I feel generally positive about the company.'],
  [9, 'I would confidently recommend this service to others.'],
  [9, 'The support experience increased my trust and made me likely to recommend it.'],
  [10, 'I would enthusiastically recommend this service to almost anyone.'],
  [10, 'The issue was handled so well that I would actively praise the service.'],
] as const;

const supportEffort010 = [
  [0, 'I feel ignored, stuck, and would tell others not to become customers.'],
  [1, 'I had to work too hard and still feel the company failed me.'],
  [2, 'The call made me less loyal because my problem was not taken seriously.'],
  [3, 'I am dissatisfied and would only stay if I had no better option.'],
  [4, 'I got limited help, but the process damaged my confidence.'],
  [5, 'The call was mixed, with neither strong trust nor strong disappointment.'],
  [6, 'I am somewhat satisfied, but not enough to promote the service.'],
  [7, 'The agent helped, but I would recommend the service only carefully.'],
  [8, 'The call was efficient and left me mostly satisfied.'],
  [9, 'I felt heard, the issue was handled well, and I would recommend the service.'],
  [10, 'The support was excellent, effortless, and made me want to promote the service.'],
] as const;

const bucketAnchors = [
  [
    NpsBucket.DETRACTOR,
    'I am unhappy with the experience and would discourage others from using the service.',
  ],
  [
    NpsBucket.DETRACTOR,
    'The issue was unresolved or too painful, so I would not recommend the company.',
  ],
  [
    NpsBucket.DETRACTOR,
    'This call reduced my trust and made me less likely to stay loyal.',
  ],
  [
    NpsBucket.PASSIVE,
    'The experience was acceptable, but not strong enough for me to promote the service.',
  ],
  [
    NpsBucket.PASSIVE,
    'I am somewhat satisfied, though I still have reservations about recommending it.',
  ],
  [
    NpsBucket.PASSIVE,
    'The call helped in parts, but the outcome was not memorable or excellent.',
  ],
  [
    NpsBucket.PROMOTER,
    'I am satisfied and would recommend the service because support handled the issue well.',
  ],
  [
    NpsBucket.PROMOTER,
    'The experience built trust and made me likely to speak positively about the company.',
  ],
  [
    NpsBucket.PROMOTER,
    'The call was helpful, low-effort, and left me confident about recommending the service.',
  ],
] as const;

async function replaceStatements(
  anchorSetId: string,
  statements: Array<{
    score?: number;
    bucket?: NpsBucket;
    text: string;
    paraphraseGroup?: string;
    order: number;
  }>,
) {
  await prisma.anchorStatement.deleteMany({ where: { anchorSetId } });
  await prisma.anchorStatement.createMany({
    data: statements.map((statement) => ({ ...statement, anchorSetId })),
  });
}

async function seedAnchorSets() {
  const defaultFull = await prisma.anchorSet.upsert({
    where: { name_version: { name: 'default-nps-010', version: '2026.04' } },
    update: {
      active: true,
      mode: AnchorSetMode.FULL_11,
      description: 'Default 0-10 NPS semantic anchors for help-center calls.',
      temperature: 0.34,
      smoothing: 0.015,
    },
    create: {
      name: 'default-nps-010',
      version: '2026.04',
      active: true,
      mode: AnchorSetMode.FULL_11,
      description: 'Default 0-10 NPS semantic anchors for help-center calls.',
      temperature: 0.34,
      smoothing: 0.015,
    },
  });

  await replaceStatements(
    defaultFull.id,
    full010.map(([score, text], index) => ({
      score,
      text,
      paraphraseGroup: index % 2 === 0 ? 'recommendation' : 'experience',
      order: index,
    })),
  );

  const effortFull = await prisma.anchorSet.upsert({
    where: {
      name_version: { name: 'support-effort-nps-010', version: '2026.04' },
    },
    update: {
      active: true,
      mode: AnchorSetMode.FULL_11,
      description:
        'Alternative 0-10 anchors emphasizing support effort, trust, and resolution.',
      temperature: 0.38,
      smoothing: 0.02,
    },
    create: {
      name: 'support-effort-nps-010',
      version: '2026.04',
      active: true,
      mode: AnchorSetMode.FULL_11,
      description:
        'Alternative 0-10 anchors emphasizing support effort, trust, and resolution.',
      temperature: 0.38,
      smoothing: 0.02,
    },
  });

  await replaceStatements(
    effortFull.id,
    supportEffort010.map(([score, text], index) => ({
      score,
      text,
      paraphraseGroup: 'support-effort',
      order: index,
    })),
  );

  const bucketSet = await prisma.anchorSet.upsert({
    where: {
      name_version: { name: 'default-nps-3bucket', version: '2026.04' },
    },
    update: {
      active: true,
      mode: AnchorSetMode.THREE_BUCKET,
      description: 'Default promoter/passive/detractor semantic anchors.',
      temperature: 0.32,
      smoothing: 0.02,
    },
    create: {
      name: 'default-nps-3bucket',
      version: '2026.04',
      active: true,
      mode: AnchorSetMode.THREE_BUCKET,
      description: 'Default promoter/passive/detractor semantic anchors.',
      temperature: 0.32,
      smoothing: 0.02,
    },
  });

  await replaceStatements(
    bucketSet.id,
    bucketAnchors.map(([bucket, text], index) => ({
      bucket,
      text,
      paraphraseGroup: bucket.toLowerCase(),
      order: index,
    })),
  );
}

async function main() {
  await prisma.user.upsert({
    where: { email: 'mvp-user@example.com' },
    update: {},
    create: {
      email: 'mvp-user@example.com',
      name: 'MVP Tester',
    },
  });

  await seedAnchorSets();
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
