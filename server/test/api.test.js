import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { serializeFilm } from '../src/serializers.js';

const currentYear = new Date().getFullYear();

const createFilm = (overrides = {}) => ({
  id: '1',
  title: 'Test Film',
  description: 'Test description',
  releaseYear: currentYear,
  posterReference: null,
  facebookVideoUrl: null,
  publicationStatus: 'PUBLISHED',
  department: {
    id: 1,
    name: 'College of Computing and Information Sciences',
    slug: 'college-of-computing-and-information-sciences',
  },
  genres: [],
  collections: [],
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

let collectionRecords = [];
let currentYearFilms = [];

const prisma = {
  $queryRaw: async () => [{ '?column?': 1 }],
  $transaction: async () => [[], 0],

  film: {
    findMany: async (args) => {
      if (args?.where?.releaseYear === currentYear) {
        return currentYearFilms;
      }

      return [];
    },
    count: async () => 0,
    findFirst: async () => null,
  },

  genre: {
    findMany: async () => [],
  },

  department: {
    findMany: async () => [],
  },

  collection: {
    findMany: async () => collectionRecords,
  },
};

const app = createApp({ prisma });

const req = {
  protocol: 'http',
  get: () => 'localhost:4000',
};

test('GET /api/health reports database connectivity', async () => {
  const response = await request(app).get('/api/health').expect(200);

  assert.deepEqual(response.body, {
    status: 'ok',
    database: 'connected',
  });
});

test('GET /api/films returns pagination', async () => {
  const response = await request(app).get('/api/films?year=2025').expect(200);

  assert.deepEqual(response.body, {
    data: [],
    pagination: {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    },
  });
});

test('GET /api/collections returns Winners and New this Semester', async () => {
  collectionRecords = [
    {
      id: 1,
      slug: 'winners',
      title: 'Winners of SineLikha',
      description: '',
      films: [],
    },
  ];

  currentYearFilms = [];

  const response = await request(app)
    .get('/api/collections')
    .expect(200);

  const winners = response.body.data.find(
    (collection) => collection.slug === 'winners'
  );

  const newCollection = response.body.data.find(
    (collection) => collection.slug === 'new'
  );

  assert.ok(winners);
  assert.equal(winners.title, 'Winners of SineLikha');

  assert.ok(newCollection);
  assert.equal(newCollection.title, 'New this Semester');
  assert.deepEqual(newCollection.films, []);

  collectionRecords = [];
});

test('New this Semester only includes films from the current calendar year', async () => {
  const currentFilm = createFilm({
    id: 'current-year-film',
    title: 'Current Year Film',
    releaseYear: currentYear,
  });

  currentYearFilms = [currentFilm];

  const response = await request(app)
    .get('/api/collections')
    .expect(200);

  const newCollection = response.body.data.find(
    (collection) => collection.slug === 'new'
  );

  assert.ok(newCollection);
  assert.equal(newCollection.films.length, 1);
  assert.equal(newCollection.films[0].title, 'Current Year Film');
  assert.equal(newCollection.films[0].year, currentYear);
  assert.ok(newCollection.films[0].tags.includes('new'));

  currentYearFilms = [];
});

test('Old manually assigned new tags are ignored', () => {
  const oldFilm = createFilm({
    releaseYear: currentYear - 1,
    collections: [
      {
        collection: {
          id: 3,
          slug: 'new',
          title: 'New this Semester',
        },
      },
      {
        collection: {
          id: 1,
          slug: 'winners',
          title: 'Winners of SineLikha',
        },
      },
    ],
  });

  const serializedFilm = serializeFilm(oldFilm, req);

  assert.ok(!serializedFilm.tags.includes('new'));
  assert.ok(serializedFilm.tags.includes('winners'));

  assert.ok(
    !serializedFilm.collections.some(
      (collection) => collection.slug === 'new'
    )
  );
});

test('Current-year films receive the new tag automatically', () => {
  const film = createFilm({
    releaseYear: currentYear,
  });

  const serializedFilm = serializeFilm(film, req);

  assert.ok(serializedFilm.tags.includes('new'));

  assert.ok(
    serializedFilm.collections.some(
      (collection) => collection.slug === 'new'
    )
  );
});

test('films from different years can belong to Winners of SineLikha', () => {
  const winningFilm2025 = createFilm({
    id: 'film-2025',
    releaseYear: 2025,
    collections: [
      {
        collection: {
          id: 1,
          slug: 'winners',
          title: 'Winners of SineLikha',
        },
      },
    ],
  });

  const winningFilm2026 = createFilm({
    id: 'film-2026',
    releaseYear: 2026,
    collections: [
      {
        collection: {
          id: 1,
          slug: 'winners',
          title: 'Winners of SineLikha',
        },
      },
    ],
  });

  const serialized2025 = serializeFilm(winningFilm2025, req);
  const serialized2026 = serializeFilm(winningFilm2026, req);

  assert.ok(serialized2025.tags.includes('winners'));
  assert.ok(serialized2026.tags.includes('winners'));

  assert.equal(serialized2025.collections[0].slug, 'winners');
  assert.equal(serialized2026.collections[0].slug, 'winners');
});

test('invalid filters and missing films produce safe errors', async () => {
  await request(app).get('/api/films?page=0').expect(400);

  const response = await request(app)
    .get('/api/films/missing')
    .expect(404);

  assert.equal(response.body.error.message, 'Film not found.');
});