import { topics } from "../src/data/syllabus.js";
import { prisma } from "../server/db.js";

async function seedTopics() {
  for (const [sortOrder, topic] of topics.entries()) {
    await prisma.topic.upsert({
      where: { key: topic.key },
      update: {
        subject: topic.subject,
        category: topic.category,
        name: topic.name,
        description: topic.description,
        sortOrder,
      },
      create: {
        key: topic.key,
        subject: topic.subject,
        category: topic.category,
        name: topic.name,
        description: topic.description,
        sortOrder,
      },
    });
  }
  console.info(`Seeded ${topics.length} curriculum topics.`);
}

try {
  await seedTopics();
} finally {
  await prisma.$disconnect();
}
