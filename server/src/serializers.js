const NEW_COLLECTION_SLUG = 'new';
const NEW_COLLECTION_TITLE = 'New this Semester';

export function serializeFilm(film, req) {
  const genreNames = film.genres.map(({ genre }) => genre.name);

  const storedCollections = film.collections
    .map(({ collection }) => collection)
    .filter(
      (collection) =>
        !['new', 'winners2025', 'winners2026'].includes(collection.slug)
    );

  const isNewThisSemester =
    film.releaseYear === new Date().getFullYear();

  const tags = storedCollections.map((collection) => collection.slug);

  const collections = storedCollections.map((collection) => ({
    id: collection.id,
    slug: collection.slug,
    title: collection.title,
  }));

  if (isNewThisSemester) {
    tags.push(NEW_COLLECTION_SLUG);

    collections.push({
      id: NEW_COLLECTION_SLUG,
      slug: NEW_COLLECTION_SLUG,
      title: NEW_COLLECTION_TITLE,
    });
  }

  const posterUrl = film.posterReference
    ? `${req.protocol}://${req.get('host')}/assets/posters/${encodeURIComponent(film.posterReference)}`
    : null;

  return {
    id: film.id,
    title: film.title,
    description: film.description,

    genre: genreNames.join(','),
    genres: genreNames,

    year: film.releaseYear,
    releaseYear: film.releaseYear,
    department: film.department.name,

    departmentDetails: {
      id: film.department.id,
      name: film.department.name,
      slug: film.department.slug,
    },

    poster: posterUrl,
    posterUrl,
    posterAsset: film.posterReference,

    link: film.facebookVideoUrl ?? '',
    facebookVideoUrl: film.facebookVideoUrl,
    publicationStatus: film.publicationStatus,
    tags,

    collections,

    createdAt: film.createdAt,
    updatedAt: film.updatedAt,
  };
}

export const filmInclude = {
  department: true,
  genres: {
    include: { genre: true },
    orderBy: { genre: { name: 'asc' } },
  },
  collections: {
    include: { collection: true },
    orderBy: { position: 'asc' },
  },
};