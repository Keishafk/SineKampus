
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFonts, PlayfairDisplay_500Medium } from '@expo-google-fonts/playfair-display';
import { Inter_400Regular, Inter_500Medium } from '@expo-google-fonts/inter';

// Import the app's shared colors and font names.
import { colors, fonts } from './src/theme';

// Import the three main screens.
import HomeScreen from './src/screens/HomeScreen';
import FavoritesScreen from './src/screens/FavoritesScreen';
import FilmDetailsScreen from './src/screens/FilmDetailsScreen';

// This component displays the sheet where users can organize films into folders.
import SaveToFolderSheet from './src/components/SaveToFolderSheet';

// This function retrieves the film records from the backend/API.
import { getFilms } from './src/api/films';


// These are the keys used to identify saved data in AsyncStorage.
// AsyncStorage stores data on the device so it can still be available after closing the app.
const FAVORITES_KEY = 'sinekampus_favorites';
const FOLDERS_KEY = 'sinekampus_folders';


// These folders are created when the user has no previously saved folder data.
const DEFAULT_FOLDERS = [
  {
    id: 'watch-later',
    name: 'Watch Later',
    filmIds: [],
  },
  {
    id: 'my-favorites',
    name: 'My Favorites',
    filmIds: [],
  },
  {
    id: 'already-watched',
    name: 'Already Watched',
    filmIds: [],
  },
];


// Create the two navigation systems used by the app.
//
// Tab = bottom navigation between Home and Favorites.
// Stack = navigation between the tab screens and FilmDetails.
const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();


// Customize React Navigation's built-in dark theme using our app colors.
// This controls navigation-related background, card, border, and text colors.
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.background,
    border: colors.border,
    text: colors.text,
  },
};


// TABS COMPONENT
// This component defines the bottom tab navigation.
//
// App.js sends shared data and functions to Tabs through props.
// Tabs then passes the required props to HomeScreen and FavoritesScreen.
function Tabs({
  favoriteIds,
  toggleFavorite,
  films,
  filmsLoading,
  filmsError,
  reloadFilms,
  folderApi,
}) {
  // Gets the safe-area space at the bottom of the device.
  // This helps prevent the tab bar from overlapping the phone's navigation area.
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        // We use our own screen headings, so the default navigation headers are hidden.
        headerShown: false,

        // Colors for selected and unselected tab icons and labels.
        tabBarActiveTintColor: colors.accentLight,
        tabBarInactiveTintColor: colors.textMuted,

        // Customize the appearance and size of the bottom tab bar.
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          height: 70 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 16) + 14,
          paddingTop: 8,
        },

        // Customize the text displayed below each tab icon.
        tabBarLabelStyle: {
          fontFamily: fonts.body,
          fontSize: 11,
        },

        // Select an icon depending on the current tab's route name.
        // Home gets a home icon; Favorites gets a heart icon.
        tabBarIcon: ({ color, size }) => (
          <Ionicons
            name={
              route.name === 'Home'
                ? 'home-outline'
                : 'heart-outline'
            }
            size={size}
            color={color}
          />
        ),
      })}
    >
      {/* HOME TAB */}
      <Tab.Screen name="Home">
        {(props) => (
          <HomeScreen
            // Passes navigation and route props provided by React Navigation.
            {...props}

            // Shared favorite information and action from App.js.
            favoriteIds={favoriteIds}
            toggleFavorite={toggleFavorite}

            // Film data and its loading/error states.
            films={films}
            loading={filmsLoading}
            error={filmsError}

            // Function called when the user wants to retry loading films.
            onRetry={reloadFilms}
          />
        )}
      </Tab.Screen>

      {/* FAVORITES TAB */}
      <Tab.Screen name="Favorites">
        {(props) => (
          <FavoritesScreen
            {...props}

            // The same shared favorite information used by HomeScreen.
            favoriteIds={favoriteIds}
            toggleFavorite={toggleFavorite}

            // The complete film list is passed so FavoritesScreen can find
            // the actual film objects using their IDs.
            films={films}
            loading={filmsLoading}
            error={filmsError}
            onRetry={reloadFilms}

            // Gives FavoritesScreen access to folder-related functions.
            folderApi={folderApi}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}


// MAIN APP COMPONENT
// This is the root component of the application.
// It manages shared state, loads data, defines folder functions,
// and connects the screens through React Navigation.
export default function App() {

  // Load the custom fonts before displaying the app.
  // loaded becomes true when all specified fonts are ready.
  const [loaded] = useFonts({
    PlayfairDisplay_500Medium,
    Inter_400Regular,
    Inter_500Medium,
  });


  // FOLDER STATES

  // Stores all user-created and default folders.
  // Each folder contains an id, name, and array of film IDs.
  const [folders, setFolders] = useState(DEFAULT_FOLDERS);

  // Tracks whether the saved folders have finished loading from storage.
  // This prevents the initial default folders from overwriting saved folders
  // before the loading process has finished.
  const [foldersLoaded, setFoldersLoaded] = useState(false);

  // Stores the film currently selected for the SaveToFolderSheet.
  // null means the sheet is closed.
  const [selectedFilm, setSelectedFilm] = useState(null);


  // FILM STATES

  // Stores the film records retrieved from the backend.
  const [films, setFilms] = useState([]);

  // Tracks whether the film data is currently being loaded.
  const [filmsLoading, setFilmsLoading] = useState(true);

  // Stores an error message if the film request fails.
  // null means there is currently no error.
  const [filmsError, setFilmsError] = useState(null);


  // LOAD SAVED FOLDERS
  // useEffect runs this operation when App first mounts.
  // The empty dependency array means it does not rerun because of state changes.
  useEffect(() => {

    // This flag prevents state updates if the component has already unmounted.
    let active = true;

    // async allows us to use await when reading saved data.
    async function loadFolders() {
      try {

        // Get the saved folder data using its storage key.
        const savedFolders = await AsyncStorage.getItem(FOLDERS_KEY);

        // If saved folder data exists, convert its JSON string into JavaScript data.
        if (savedFolders) {
          const parsedFolders = JSON.parse(savedFolders);

          // Make sure the saved data is an array before using it.
          if (Array.isArray(parsedFolders)) {

            // Keep only folders with a valid ID and name.
            // Also make sure each folder has a valid filmIds array.
            const validFolders = parsedFolders
              .filter((folder) => folder && folder.id && folder.name)
              .map((folder) => ({
                id: String(folder.id),
                name: String(folder.name),
                filmIds: Array.isArray(folder.filmIds)
                  ? folder.filmIds.map(String)
                  : [],
              }));

            // Update the folder state if the component is still active.
            if (active) {
              setFolders(validFolders);
            }

            // Stop here because valid saved folders were already found.
            return;
          }
        }


        // MIGRATION OF OLD FAVORITES
        // This handles older app data that stored favorite IDs separately.
        // If no valid folder data exists, check the old favorites storage key.
        const savedFavorites = await AsyncStorage.getItem(FAVORITES_KEY);

        if (savedFavorites) {

          // The old format stored IDs as a comma-separated string.
          // split(',') converts it into an array.
          // filter(Boolean) removes empty values.
          const oldFavoriteIds = savedFavorites
            .split(',')
            .filter(Boolean);

          // Recreate the default folders.
          // Put the old favorite IDs inside the My Favorites folder.
          const migratedFolders = DEFAULT_FOLDERS.map((folder) => ({
            ...folder,
            filmIds:
              folder.id === 'my-favorites'
                ? oldFavoriteIds
                : [],
          }));

          if (active) {
            setFolders(migratedFolders);
          }
        }

      } catch (error) {
        // Log an error if reading or processing the saved folder data fails.
        console.warn('Could not load favorite folders:', error);

      } finally {

        // Mark folder loading as complete even if an error occurs.
        // This allows the saving effect below to start.
        if (active) {
          setFoldersLoaded(true);
        }
      }
    }

    // Start loading the saved folders.
    loadFolders();

    // Cleanup function runs when the component unmounts.
    // It prevents the asynchronous operation from updating an inactive component.
    return () => {
      active = false;
    };
  }, []);


  // SAVE FOLDERS
  // This effect runs whenever folders or foldersLoaded changes.
  useEffect(() => {

    // Do not save the initial default folders before saved data has loaded.
    if (!foldersLoaded) return;

    // Convert the folders array into a JSON string and save it locally.
    // JSON.stringify converts JavaScript data into a string.
    AsyncStorage.setItem(FOLDERS_KEY, JSON.stringify(folders)).catch(() => {
      // If saving fails, folder changes can still be used during the current session.
    });

  }, [folders, foldersLoaded]);


  // LOAD FILMS FROM THE BACKEND
  // This effect runs once when App first mounts.
  useEffect(() => {

    // AbortController allows the request to be cancelled when necessary.
    const controller = new AbortController();

    // Call getFilms() to request the film records.
    // The signal is passed so the request can be cancelled.
    getFilms(controller.signal)

      // Runs when the request succeeds.
      .then((loadedFilms) => {
        if (!controller.signal.aborted) {

          // Store the returned film records in the films state.
          setFilms(loadedFilms);

          // Clear any previous error.
          setFilmsError(null);
        }
      })

      // Runs when the request fails.
      .catch((error) => {
        if (
          error.name !== 'AbortError' &&
          !controller.signal.aborted
        ) {

          // Store the error message so screens can display it.
          setFilmsError(error.message);
        }
      })

      // Runs after the request succeeds or fails.
      .finally(() => {
        if (!controller.signal.aborted) {

          // Stop displaying the loading state.
          setFilmsLoading(false);
        }
      });

    // Cleanup: cancel the request if the component unmounts.
    return () => controller.abort();

  }, []);


  // RELOAD FILMS
  // This function is passed to the screens as onRetry.
  // It is called when the user presses the retry button after a failed request.
  //
  // useCallback keeps the same function reference between renders
  // unless one of its dependencies changes.
  const reloadFilms = useCallback(async () => {

    // Show the loading state again and clear the previous error.
    setFilmsLoading(true);
    setFilmsError(null);

    try {

      // Request the film records again.
      const loadedFilms = await getFilms();

      // Replace the current film data with the newly retrieved data.
      setFilms(loadedFilms);

    } catch (error) {

      // Store the error if the request fails.
      if (error.name !== 'AbortError') {
        setFilmsError(error.message);
      }

    } finally {

      // Stop loading whether the request succeeds or fails.
      setFilmsLoading(false);
    }

  }, []);


  // CREATE THE FAVORITE ID LIST
  // A film is considered a favorite if it exists in at least one folder.
  //
  // useMemo caches the result and recalculates it only when folders changes.
  const favoriteIds = useMemo(() => {

    // Set stores unique values, so duplicate film IDs are removed automatically.
    const ids = new Set();

    // Loop through every folder.
    folders.forEach((folder) => {

      // Loop through the film IDs inside the current folder.
      folder.filmIds.forEach((id) => {

        // Add each ID to the Set.
        ids.add(String(id));
      });
    });

    // Convert the Set back into an array.
    // This array is passed to the screens as favoriteIds.
    return Array.from(ids);

  }, [folders]);


  // CREATE A NEW FOLDER
  // Receives the folder name from the screen or sheet.
  const createFolder = useCallback((name) => {

    // Remove unnecessary spaces at the beginning and end.
    const trimmedName = name.trim();

    // Do not create a folder if its name is empty.
    if (!trimmedName) return null;

    // Create a new folder object.
    const newFolder = {
      // Date.now() creates a time-based value used here as the folder ID.
      id: `folder-${Date.now()}`,
      name: trimmedName,
      filmIds: [],
    };

    // Add the new folder to the existing folder array.
    // The previous folders are preserved using the spread operator.
    setFolders((current) => [...current, newFolder]);

    // Return the new folder ID so another function can use it.
    return newFolder.id;

  }, []);


  // RENAME AN EXISTING FOLDER
  // Receives the ID of the folder to rename and its new name.
  const renameFolder = useCallback((folderId, name) => {

    const trimmedName = name.trim();

    // Do not allow an empty folder name.
    if (!trimmedName) return;

    // map() creates a new array by checking every folder.
    setFolders((current) =>
      current.map((folder) =>

        // If the folder ID matches, return a copy with the new name.
        // Otherwise, keep the original folder unchanged.
        folder.id === folderId
          ? { ...folder, name: trimmedName }
          : folder
      )
    );

  }, []);


  // DELETE A FOLDER
  // Receives the ID of the folder that should be removed.
  const deleteFolder = useCallback((folderId) => {

    // filter() creates a new array without the folder being deleted.
    setFolders((current) =>
      current.filter((folder) => folder.id !== folderId)
    );

  }, []);


  // ADD OR REMOVE ONE FILM FROM A FOLDER
  // This function toggles a film's membership in the selected folder.
  const toggleFilmInFolder = useCallback((folderId, filmId) => {

    // Convert the film ID into a string to keep ID comparisons consistent.
    const normalizedFilmId = String(filmId);

    setFolders((current) =>
      current.map((folder) => {

        // If this is not the selected folder, leave it unchanged.
        if (folder.id !== folderId) return folder;

        // Check whether the film ID already exists in this folder.
        const exists = folder.filmIds.some(
          (id) => String(id) === normalizedFilmId
        );

        // Return a copy of the folder with an updated filmIds array.
        return {
          ...folder,

          // If the film already exists, remove it.
          // Otherwise, add it to the folder.
          filmIds: exists
            ? folder.filmIds.filter(
                (id) => String(id) !== normalizedFilmId
              )
            : [...folder.filmIds, normalizedFilmId],
        };
      })
    );

  }, []);


  // ADD MULTIPLE FILMS TO ONE FOLDER
  // Receives the folder ID and an array of film IDs.
  const addFilmsToFolder = useCallback((folderId, filmIds) => {

    // Convert every film ID into a string.
    const normalizedIds = filmIds.map(String);

    setFolders((current) =>
      current.map((folder) => {

        // Only update the folder whose ID matches folderId.
        if (folder.id !== folderId) return folder;

        // Create a Set containing the IDs already in the folder.
        // This prevents duplicate IDs from being added.
        const existingIds = new Set(
          folder.filmIds.map(String)
        );

        return {
          ...folder,

          // Keep existing IDs and add only IDs that are not already present.
          filmIds: [
            ...folder.filmIds,
            ...normalizedIds.filter((id) => !existingIds.has(id)),
          ],
        };
      })
    );

  }, []);


  // OPEN THE SAVE-TO-FOLDER SHEET
  // This function is passed to screens as toggleFavorite.
  //
  // Important: despite the prop name toggleFavorite, this function does not
  // directly add or remove a favorite. It opens the sheet where the user
  // chooses which folder to add the film to or remove it from.
  const openSaveToFolder = useCallback((filmId) => {

    // Find the complete film object using the selected film's ID.
    const film = films.find(
      (item) => String(item.id) === String(filmId)
    );

    // Store the selected film's ID and title.
    // Updating selectedFilm makes the SaveToFolderSheet visible.
    setSelectedFilm({
      id: String(filmId),
      title: film?.title || 'this film',
    });

  }, [films]);


  // CREATE A FOLDER AND ADD A FILM TO IT
  // This combines two existing functions into one operation.
  const createFolderWithFilm = useCallback((name, filmId) => {

    // First, create the folder and receive its new ID.
    const folderId = createFolder(name);

    // Only add the film if folder creation succeeded.
    if (folderId) {
      addFilmsToFolder(folderId, [filmId]);
    }

  }, [createFolder, addFilmsToFolder]);


  // FOLDER API OBJECT
  // Group related folder functions into one object.
  // This object is passed to FavoritesScreen through the folderApi prop.
  const folderApi = {
    folders,
    createFolder,
    renameFolder,
    deleteFolder,
    toggleFilmInFolder,
    addFilmsToFolder,
  };


  // WAIT FOR FONTS
  // Do not render the app until the custom fonts have loaded.
  if (!loaded) return null;


  // MAIN APP UI
  return (
    <>
      {/* Controls the appearance of the phone's status bar. */}
      <StatusBar style="light" />

      {/* NavigationContainer is the root container for React Navigation.
          It manages navigation state and applies the custom navigation theme. */}
      <NavigationContainer theme={navTheme}>

        {/* STACK NAVIGATION
            The stack contains the Tabs screen and FilmDetails screen.
            This allows the app to open FilmDetails on top of the bottom tabs. */}
        <Stack.Navigator>

          {/* TABS SCREEN */}
          <Stack.Screen
            name="Tabs"
            options={{ headerShown: false }}
          >
            {() => (

              // Render the Tabs component and pass the shared app data to it.
              <Tabs
                favoriteIds={favoriteIds}

                // Opens the SaveToFolderSheet when a screen requests this action.
                toggleFavorite={openSaveToFolder}

                films={films}
                filmsLoading={filmsLoading}
                filmsError={filmsError}
                reloadFilms={reloadFilms}

                // Gives the tab screens access to folder operations.
                folderApi={folderApi}
              />
            )}
          </Stack.Screen>


          {/* FILM DETAILS SCREEN */}
          <Stack.Screen
            name="FilmDetails"
            options={{
              title: '',

              // Controls the color of the navigation back arrow.
              headerTintColor: colors.text,

              // Makes the navigation header transparent so the screen content
              // can appear behind it.
              headerTransparent: true,

              headerStyle: {
                backgroundColor: 'transparent',
              },

              // Removes the line or shadow below the header.
              headerShadowVisible: false,
            }}
          >
            {(props) => (

              // props contains navigation and route from React Navigation.
              // FilmDetailsScreen uses route.params to identify which film to show.
              <FilmDetailsScreen
                {...props}

                // Shared favorite data and the action for opening the folder sheet.
                favoriteIds={favoriteIds}
                toggleFavorite={openSaveToFolder}

                // Film data and loading/error information.
                films={films}
                filmsLoading={filmsLoading}
                filmsError={filmsError}
                reloadFilms={reloadFilms}
              />
            )}
          </Stack.Screen>

        </Stack.Navigator>
      </NavigationContainer>


      {/* SAVE TO FOLDER SHEET
          This component is outside the navigator, so it can appear over
          the current screen regardless of whether the user is on Home,
          Favorites, or FilmDetails. */}
      <SaveToFolderSheet
        // Boolean(selectedFilm) is true when a film has been selected.
        // If selectedFilm is null, visible becomes false.
        visible={Boolean(selectedFilm)}

        // Pass the selected film's ID and title to the sheet.
        filmId={selectedFilm?.id}
        filmTitle={selectedFilm?.title}

        // Give the sheet the current folder list.
        folders={folders}

        // Functions the sheet can call to update folder contents.
        onToggle={toggleFilmInFolder}
        onCreate={createFolderWithFilm}

        // Close the sheet by clearing the selected film.
        onClose={() => setSelectedFilm(null)}
      />
    </>
  );
}