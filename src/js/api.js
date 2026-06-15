/**
 * @module api
 * @description Handles all interactions with the browser's localStorage to persist the Kanban board state.
 * This module provides a simple, synchronous API for getting, setting, and clearing board data.
 */

/**
 * The key used to store the Kanban board state in localStorage.
 * @constant {string}
 */
const STORAGE_KEY = 'kanbanBoardState';

/**
 * Provides a default initial state for the Kanban board.
 * This is used when no data is found in localStorage, populating the board with sample data.
 * @returns {Array<Object>} The default board state, consisting of lists and cards.
 */
const getDefaultState = () => {
    // Using Date.now() to create somewhat unique IDs for the default items.
    // In a real-world scenario with a backend, these would be UUIDs.
    const timestamp = Date.now();
    return [
        {
            id: `list-${timestamp}-1`,
            title: 'To Do',
            cards: [
                { id: `card-${timestamp}-1`, content: 'Design the main UI layout' },
                { id: `card-${timestamp}-2`, content: 'Set up the project structure' },
            ],
        },
        {
            id: `list-${timestamp}-2`,
            title: 'In Progress',
            cards: [
                { id: `card-${timestamp}-3`, content: 'Implement the local storage API' },
            ],
        },
        {
            id: `list-${timestamp}-3`,
            title: 'Done',
            cards: [],
        },
    ];
};

/**
 * Retrieves the entire board state from localStorage.
 * If no state is found, it initializes and returns the default state.
 * It includes error handling for cases where localStorage is disabled or the data is corrupted.
 *
 * @returns {Array<Object>} The current or default board state.
 */
export const getBoardState = () => {
    try {
        const savedState = localStorage.getItem(STORAGE_KEY);

        if (savedState === null) {
            console.log('No saved state found. Initializing with default state.');
            const defaultState = getDefaultState();
            // Persist the default state for subsequent loads
            saveBoardState(defaultState);
            return defaultState;
        }

        const parsedState = JSON.parse(savedState);

        // Basic validation to ensure the stored data is in the expected format (an array)
        if (!Array.isArray(parsedState)) {
            console.warn('Stored state is not an array. Reverting to default state.');
            return getDefaultState();
        }

        return parsedState;
    } catch (error) {
        console.error('Failed to retrieve or parse board state from localStorage:', error);
        // Fallback to the default state in case of any errors
        return getDefaultState();
    }
};

/**
 * Saves the entire board state to localStorage.
 * The state is serialized to a JSON string before being stored.
 *
 * @param {Array<Object>} state The board state to save. It must be an array of list objects.
 * @returns {boolean} True if the state was saved successfully, false otherwise.
 */
export const saveBoardState = (state) => {
    if (!Array.isArray(state)) {
        console.error('Invalid state provided to saveBoardState. State must be an array.');
        return false;
    }

    try {
        const stateString = JSON.stringify(state);
        localStorage.setItem(STORAGE_KEY, stateString);
        return true;
    } catch (error) {
        console.error('Failed to save board state to localStorage:', error);
        // This can happen if storage is full (QUOTA_EXCEEDED_ERR) or disabled.
        alert('Error: Could not save board state. Your browser storage might be full or disabled.');
        return false;
    }
};

/**
 * Clears the board state from localStorage.
 * This is useful for resetting the board to its initial default state.
 */
export const clearBoardState = () => {
    try {
        localStorage.removeItem(STORAGE_KEY);
        console.log('Board state cleared from localStorage.');
    } catch (error) {
        console.error('Failed to clear board state from localStorage:', error);
    }
};