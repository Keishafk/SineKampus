
import { useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, layout } from '../theme';
import { rows } from '../data/rows';
import FilmRow from '../components/FilmRow';
import FilmCard from '../components/FilmCard';
import FilterSheet from '../components/FilterSheet';

// These are the three available filters.
// The key matches the property name in the filters state.
// The label is the text displayed on the filter button.
const FILTERS = [
  { key: 'genre', label: 'Genre' },
  { key: 'year', label: 'Year' },
  { key: 'department', label: 'Department' },
];

// HomeScreen receives data and functions from App.js through props.
// App.js passes films, favoriteIds, toggleFavorite, loading, error, and onRetry.
// navigation is provided automatically by React Navigation.
export default function HomeScreen({
  navigation,
  favoriteIds,
  toggleFavorite,
  films,
  loading,
  error,
  onRetry,
}) {
  // SEARCH STATE
  // query stores the text entered by the user.
  // setQuery updates the value whenever the user types.
  const [query, setQuery] = useState('');

  // FILTER STATE
  // Stores the selected value for each filter.
  // null means that the filter is not currently active.
  const [filters, setFilters] = useState({
    genre: null,
    year: null,
    department: null,
  });

  // FILTER SHEET STATE
  // null means no filter sheet is open.
  // Otherwise, it stores the key of the opened filter:
  // 'genre', 'year', or 'department'.
  const [openFilter, setOpenFilter] = useState(null);

  // Prepare the search text.
  // trim() removes spaces at the beginning and end.
  // toLowerCase() makes the search case-insensitive.
  const searchText = query.trim().toLowerCase();

  // True when the user has entered at least one character.
  // This determines whether to display search results or normal sections.
  const isSearching = searchText.length > 0;

  // Checks whether a Year filter is active.
  // The application uses this for its special Year display behavior.
  const isYearFiltered = filters.year !== null;

  // GET AVAILABLE FILTER OPTIONS
  // This function collects the available values from the loaded films.
  // The key tells the function which property to collect.
  const uniqueValues = (key) => [
    ...new Set(
      key === 'genre'
        // A film may have multiple genres.
        // flatMap() collects all genres into one array.
        // If genres is missing, it uses the single genre property.
        ? films.flatMap((f) => f.genres ?? [f.genre])

        // For Year and Department, collect the corresponding property.
        : films.map((f) => f[key])
    ),
    // Set removes duplicate values.
  ].sort(); // sort() arranges the options.

  // SEARCH AND FILTER LOGIC
  // films comes from App.js through props.
  // filter() checks every film and returns a new array
  // containing only films that satisfy all active conditions.
  const filteredFilms = films.filter((f) => {

    // SEARCH CONDITION
    // Checks whether the film title starts with the search text.
    // String() ensures the title is treated as a string.
    // ?? '' provides an empty string if the title is null or undefined.
    const matchesSearch = String(f.title ?? '')
      .trim()
      .toLowerCase()
      .startsWith(searchText);

    // GENRE CONDITION
    // If no genre is selected, the film passes this condition.
    // Otherwise, checks whether the selected genre exists in the film.
    // includes() checks whether an array contains a specific value.
    const matchesGenre =
      filters.genre === null ||
      (f.genres ?? [f.genre]).includes(filters.genre);

    // YEAR CONDITION
    // If no year is selected, all years pass.
    // Otherwise, the film's year must match the selected year.
    const matchesYear =
      filters.year === null || f.year === filters.year;

    // DEPARTMENT CONDITION
    // If no department is selected, all departments pass.
    // Otherwise, the film's department must match the selection.
    const matchesDept =
      filters.department === null ||
      f.department === filters.department;

    // LOGICAL AND (&&)
    // All four conditions must be true for the film to remain.
    // This means Search, Genre, Year, and Department work together.
    return (
      matchesSearch &&
      matchesGenre &&
      matchesYear &&
      matchesDept
    );
  });

  // SECTION ASSIGNMENT
  // rows comes from rows.js, where the section IDs and titles are defined.
  // map() loops through every section in rows.js.
  const sections = rows.map((row) => ({
    // Spread operator (...) copies the existing section information,
    // including its id and title.
    ...row,

    // Assign films to this section by checking their tags.
    // A film belongs to a section if its tags contain that section's ID.
    // filteredFilms is used, so search and filters are already applied.
    films: filteredFilms.filter((f) =>
      (f.tags ?? []).includes(row.id)
    ),
  }));

  // ALL FILMS SECTION
  // Adds one additional section that contains every film
  // that passed the Search and Filter conditions.
  // Unlike the other sections, it does not check film tags.
  sections.push({
    id: 'all',
    title: 'All Films',
    films: filteredFilms,
  });

  // VISIBLE SECTIONS
  // Hide sections that have no films.
  // Special behavior: when a Year is selected,
  // only the All Films section is displayed.
  const visibleSections = sections.filter(
    (section) =>
      section.films.length > 0 &&
      (!isYearFiltered || section.id === 'all')
  );

  // NAVIGATION
  // This function runs when a user presses a film card.
  // It navigates to the FilmDetails screen.
  // Only the film ID is passed, so the destination can identify the film.
  const openFilm = (film) => {
    navigation.navigate('FilmDetails', {
      filmId: film.id,
    });
  };

  // USER INTERFACE
  return (
    <View style={styles.screen}>

      {/* App logo */}
      <Text style={styles.logo}>
        Sine<Text style={styles.logoAccent}>Kampus</Text>
      </Text>

      {/* SEARCH INPUT
          value displays the current query state.
          onChangeText updates query whenever the user types.
          This makes the TextInput a controlled input. */}
      <View style={styles.search}>
        <Ionicons
          name="search"
          size={18}
          color={colors.textMuted}
        />

        <TextInput
          style={styles.searchInput}
          placeholder="Search campus short films"
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {/* FILTER BUTTONS
          FILTERS.map() creates one button for each filter definition.
          Pressing a button stores its key in openFilter.
          That key determines which options FilterSheet displays. */}
      <View style={styles.chips}>
        {FILTERS.map((f) => {
          // Get the currently selected value for this filter.
          const value = filters[f.key];

          // A filter is active when its value is not null.
          const active = value !== null;

          return (
            <Pressable
              key={f.key}
              style={[
                styles.chip,
                active && styles.chipActive,
              ]}
              onPress={() => setOpenFilter(f.key)}
            >
              <Text style={styles.chipText}>
                {active ? String(value) : f.label}
              </Text>

              <Ionicons
                name="chevron-down"
                size={14}
                color={colors.text}
              />
            </Pressable>
          );
        })}
      </View>

      {/* MAIN CONTENT
          ScrollView makes the film content vertically scrollable.
          The logo, search box, and filter buttons are outside this area. */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >

        {/* LOADING STATE
            Show the loading indicator while films are being fetched,
            but only when there are currently no films available. */}
        {loading && films.length === 0 && (
          <ActivityIndicator
            color={colors.accentLight}
            style={styles.status}
          />
        )}

        {/* ERROR STATE
            If loading fails and there are no films,
            display the error message and a retry button.
            onRetry comes from App.js and is connected to reloadFilms. */}
        {error && films.length === 0 && (
          <View style={styles.status}>
            <Text style={styles.empty}>
              Films could not be loaded. {error}
            </Text>

            <Pressable
              style={styles.retryButton}
              onPress={onRetry}
            >
              <Text style={styles.retryText}>
                Try again
              </Text>
            </Pressable>
          </View>
        )}

        {/* CONDITIONAL DISPLAY
            There are two display modes:

            1. If the user is searching:
               Display matching FilmCards directly in the search layout.
               FilmRow is not used in this branch.

            2. If the user is not searching:
               Display the normal sections using FilmRow.

            FilmCard is a reusable component.
            FilmRow uses that same FilmCard component for every film.
            The card design is written once, not separately for every section. */}
        {isSearching ? (

          // SEARCH RESULTS
          // filteredFilms already contains the films that passed
          // the search and active filter conditions.
          <View style={styles.searchResults}>
            {filteredFilms.map((film) => (
              <View
                key={film.id}
                style={styles.searchResultRow}
              >
                <View style={styles.searchResultCard}>

                  {/* Reuse FilmCard for each matching film.
                      film passes the current film object.
                      isFavorite checks whether its ID is saved.
                      onPress opens the FilmDetails screen.
                      onToggleFavorite handles its save action. */}
                  <FilmCard
                    film={film}
                    isFavorite={favoriteIds.includes(film.id)}
                    onPress={() => openFilm(film)}
                    onToggleFavorite={() =>
                      toggleFavorite(film.id)
                    }
                  />

                </View>
              </View>
            ))}
          </View>

        ) : (

          // NORMAL FILM SECTIONS
          // visibleSections contains the sections that should appear.
          // map() creates one FilmRow component for every visible section.
          // Each FilmRow receives its own title and assigned films.
          visibleSections.map((section) => (
            <FilmRow
              key={section.id}
              title={section.title}
              films={section.films}
              favoriteIds={favoriteIds}
              onOpen={openFilm}
              onToggleFavorite={toggleFavorite}
            />
          ))
        )}

        {/* EMPTY STATE
            Display this message when loading is finished,
            there is no error, and no results are available.
            The condition checks search results or normal sections
            depending on the current display mode. */}
        {!loading &&
          !error &&
          (isSearching
            ? filteredFilms.length === 0
            : visibleSections.length === 0) && (
            <Text style={styles.empty}>
              No films found. Try another search.
            </Text>
          )}

      </ScrollView>

      {/* FILTER SHEET
          This component is responsible for displaying the filter options.
          HomeScreen passes the selected filter, available options,
          and callback functions through props. */}

      <FilterSheet
        // The sheet is visible when a filter key is selected.
        visible={openFilter !== null}

        // Find the label that matches the currently opened filter.
        title={
          FILTERS.find((f) => f.key === openFilter)?.label ?? ''
        }

        // Get the available options for the opened filter.
        // If no filter is open, pass an empty array.
        options={
          openFilter ? uniqueValues(openFilter) : []
        }

        // Pass the currently selected value to FilterSheet.
        selected={
          openFilter ? filters[openFilter] : null
        }

        // CALLBACK: runs when the user selects a filter option.
        onSelect={(value) => {
          setFilters({
            // Preserve the other selected filters.
            ...filters,

            // Update only the filter that is currently open.
            [openFilter]: value,
          });

          // Close the filter sheet after selection.
          setOpenFilter(null);
        }}

        // CALLBACK: closes the sheet without selecting another option.
        onClose={() => setOpenFilter(null)}
      />

    </View>
  );
}

// STYLES
// These styles control the HomeScreen layout.
// FilmCard's appearance is defined in FilmCard.js.
// Horizontal section layout is defined in FilmRow.js.
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: layout.topPadding,
  },

  logo: {
    fontFamily: fonts.title,
    fontSize: 28,
    color: colors.text,
    paddingHorizontal: 16,
    paddingTop: 8,
  },

  logoAccent: {
    color: colors.accentLight,
  },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    marginHorizontal: 16,
    marginTop: 12,
  },

  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.text,
  },

  chips: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    width: '100%',
    flexWrap: 'wrap',
  },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 0.5,
    borderColor: colors.border,
  },

  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },

  chipText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.text,
  },

  content: {
    paddingTop: 8,
    paddingBottom: 110,
  },

  searchResults: {
    width: '100%',
    paddingHorizontal: 10,
    gap: 24,
  },

  searchResultRow: {
    width: '100%',
    flexDirection: 'row',
    paddingHorizontal: 6,
  },

  searchResultCard: {
    width: '50%',
  },

  empty: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 40,
    paddingHorizontal: 20,
  },

  status: {
    marginTop: 36,
    alignItems: 'center',
    paddingHorizontal: 24,
  },

  retryButton: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 14,
  },

  retryText: {
    fontFamily: fonts.bodyBold,
    color: colors.text,
  },
});
