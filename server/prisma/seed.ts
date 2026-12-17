/**
 * Sample data for testing and screenshots.
 * Run with:  npx prisma db seed
 *
 * Creates a demo account (demo@curbside.test / curbside-demo) and a handful of
 * real Manhattan destinations near Hunter College with realistic entrance notes.
 * Safe to re-run: locations are upserted and the demo user's notes are replaced.
 */
import { PrismaClient, StreetSide } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const DEMO_EMAIL = 'demo@curbside.test';
const DEMO_PASSWORD = 'curbside-demo';

type SeedLocation = {
  name: string;
  normalizedAddress: string;
  latitude: number;
  longitude: number;
  streetBearing: number | null; // street axis in degrees, 0–180
  notes: { sideOfStreet: StreetSide; landmarkText: string }[];
};

const locations: SeedLocation[] = [
  {
    name: 'Hunter College – West Building',
    normalizedAddress: '695 park ave, new york, ny 10065',
    latitude: 40.76854,
    longitude: -73.96491,
    streetBearing: 29, // Lexington/Park Ave run about 29° east of north
    notes: [
      {
        sideOfStreet: 'LEFT',
        landmarkText:
          'Walking north on Lexington, the West Building entrance is on your left just past the 68th St subway stairs. Glass doors, card turnstiles inside. Step-free.',
      },
      {
        sideOfStreet: 'UNKNOWN',
        landmarkText: 'Accessible entrance with automatic door is on 68th St, about 40 feet west of the corner.',
      },
    ],
  },
  {
    name: 'New York Public Library – 67th Street Branch',
    normalizedAddress: '328 e 67th st, new york, ny 10065',
    latitude: 40.76574,
    longitude: -73.95915,
    streetBearing: 119, // crosstown streets run about 119°
    notes: [
      {
        sideOfStreet: 'RIGHT',
        landmarkText:
          'Heading east from 2nd Ave, the branch is on your right, mid-block. Three stone steps at the main door; ramp entrance is to the left of the steps with a push-button opener.',
      },
    ],
  },
  {
    name: 'Trader Joe’s – 72nd & Broadway',
    normalizedAddress: '2073 broadway, new york, ny 10023',
    latitude: 40.77853,
    longitude: -73.98197,
    streetBearing: null, // filled in on first orientation request
    notes: [
      {
        sideOfStreet: 'LEFT',
        landmarkText:
          'Entrance is recessed about 10 feet behind scaffolding. Feel for the scaffolding poles; the doorway is between the 3rd and 4th pole from the corner.',
      },
      {
        sideOfStreet: 'UNKNOWN',
        landmarkText: 'Line often wraps along the building wall in the evening; staff stands at the door.',
      },
    ],
  },
  {
    name: 'CVS Pharmacy – Lexington Ave',
    normalizedAddress: '1101 lexington ave, new york, ny 10075',
    latitude: 40.77246,
    longitude: -73.95961,
    streetBearing: 29,
    notes: [
      {
        sideOfStreet: 'RIGHT',
        landmarkText:
          'Walking south, the door is on your right right after a newsstand. Automatic sliding doors, flush with the sidewalk. The neighboring bank door is a heavy revolving door; skip that one.',
      },
    ],
  },
];

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const demo = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: { email: DEMO_EMAIL, passwordHash },
  });

  for (const { notes, ...loc } of locations) {
    const saved = await prisma.location.upsert({
      where: { normalizedAddress: loc.normalizedAddress },
      update: loc,
      create: loc,
    });
    await prisma.entranceNote.deleteMany({ where: { locationId: saved.id, authorId: demo.id } });
    await prisma.entranceNote.createMany({
      data: notes.map((n) => ({ ...n, locationId: saved.id, authorId: demo.id })),
    });
  }

  console.log(`Seeded ${locations.length} locations. Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
