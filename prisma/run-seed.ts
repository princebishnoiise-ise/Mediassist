import { PrismaClient } from "@prisma/client";
import { ensureDoctorsSeeded } from "./seed";

const prisma = new PrismaClient();

ensureDoctorsSeeded(prisma)
  .then(async (seeded) => {
    const cityCounts = await prisma.doctor.groupBy({ by: ["city"], _count: { _all: true } });
    const coverageCounts = await prisma.doctor.groupBy({
      by: ["city", "specialty"],
      _count: { _all: true },
    });
    const total = cityCounts.reduce((sum, city) => sum + city._count._all, 0);
    console.log(`Added ${seeded} doctors with clinic and video slots.`);
    console.log(`${total} doctors across ${cityCounts.length} cities: ${cityCounts.map(({ city, _count }) => `${city} (${_count._all})`).join(", ")}`);
    console.log(`${coverageCounts.length} city-specialty combinations; ${coverageCounts.filter(({ _count }) => _count._all > 1).length} combinations have multiple doctors.`);
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
