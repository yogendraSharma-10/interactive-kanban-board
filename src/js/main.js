/**
 * @file main.js
 * @description The main entry point for the Kanban board application.
 * This file orchestrates the application's state, UI rendering,
 * API interactions (local storage), and drag-and-drop functionality.
 */

import { getBoardState, saveBoardState } from './api.js';
import { renderBoard, addList, addCard, makeContentEditable, getListElement, getCardElement } from './ui.js';
import { initializeDragAndDrop } from './dragAndDrop.js';

/**
 * @typedef {object} Card
 * @property {string} id - Unique identifier for the card.
 * @property {string} content - The text content of the card.
 */

/**
 * @typedef {object} List
 * @property {string} id - Unique identifier for the list.
 * @property {string} title - The title of the list.
 * @property {Card[]} cards - An array of cards in the list.
 */

/**
 * @typedef {List[]} BoardState
 */

/**
 * The main application state, representing the entire board.
 * @type {BoardState}
 */
let state = [];

/**
 * Generates a unique ID.
 * A simple implementation for this project. In a real-world scenario,
 * consider using a more robust library like UUID.
 * @returns {string} A unique identifier.
 */
const generateId = () => `id-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

/**
 * Finds a list in the state by its ID.
 * @param {string} listId - The ID of the list to find.
 * @returns {List | undefined} The found list or undefined.
 */
const findListById = (listId) => state.find(list => list.id === listId);

/**
 * Finds a card and its parent list in the state by the card's ID.
 * @param {string} cardId - The ID of the card to find.
 * @returns {{list: List, card: Card, cardIndex: number} | null} An object containing the list, card, and card's index, or null if not found.
 */
const findCardById = (cardId) => {
    for (const list of state) {
        const cardIndex = list.cards.findIndex(card => card.id === cardId);
        if (cardIndex !== -1) {
            return { list, card: list.cards[cardIndex], cardIndex };
        }
    }
    return null;
};

/**
 * Persists the current state to local storage.
 */
const updateAndPersistState = () => {
    saveBoardState(state);
};

/**
 * Handles the creation of a new list.
 */
const handleAddList = () => {
    const newList = {
        id: generateId(),
        title: "New List",
        cards: []
    };

    state.push(newList);
    addList(newList); // Update UI
    updateAndPersistState();

    // Make the new list's title editable immediately
    const listElement = getListElement(newList.id);
    if (listElement) {
        const titleElement = listElement.querySelector('.kanban-list-title');
        makeContentEditable(titleElement, (newTitle) => {
            handleUpdateListTitle(newList.id, newTitle);
        });
        // Optional: focus and select the text for immediate editing
        titleElement.focus();
        document.execCommand('selectAll', false, null);
    }
};

/**
 * Handles the creation of a new card in a specific list.
 * @param {string} listId - The ID of the list to add the card to.
 */
const handleAddCard = (listId) => {
    const list = findListById(listId);
    if (!list) {
        console.error(`List with ID ${listId} not found.`);
        return;
    }

    const newCard = {
        id: generateId(),
        content: "New Card"
    };

    list.cards.push(newCard);
    addCard(listId, newCard); // Update UI
    updateAndPersistState();

    // Make the new card's content editable immediately
    const cardElement = getCardElement(newCard.id);
    if (cardElement) {
        makeContentEditable(cardElement, (newContent) => {
            handleUpdateCardContent(newCard.id, newContent);
        });
        // Optional: focus and select the text for immediate editing
        cardElement.focus();
        document.execCommand('selectAll', false, null);
    }
};

/**
 * Handles updating a list's title.
 * @param {string} listId - The ID of the list to update.
 * @param {string} newTitle - The new title for the list.
 */
const handleUpdateListTitle = (listId, newTitle) => {
    const list = findListById(listId);
    if (list && list.title !== newTitle) {
        list.title = newTitle.trim() || "Untitled List";
        updateAndPersistState();
        // The UI might need a re-render if the trimmed value is different
        const listElement = getListElement(listId);
        if (listElement) {
            listElement.querySelector('.kanban-list-title').textContent = list.title;
        }
    }
};

/**
 * Handles updating a card's content.
 * @param {string} cardId - The ID of the card to update.
 * @param {string} newContent - The new content for the card.
 */
const handleUpdateCardContent = (cardId, newContent) => {
    const result = findCardById(cardId);
    if (result && result.card.content !== newContent) {
        result.card.content = newContent.trim() || "Empty Card";
        updateAndPersistState();
        // The UI might need a re-render if the trimmed value is different
        const cardElement = getCardElement(cardId);
        if (cardElement) {
            cardElement.textContent = result.card.content;
        }
    }
};

/**
 * Handles the reordering of cards after a drag-and-drop operation.
 * This function updates the state to reflect the new card position.
 * @param {object} detail - The event detail from the custom 'cardDropped' event.
 * @param {string} detail.cardId - The ID of the dragged card.
 * @param {string} detail.sourceListId - The ID of the list the card was dragged from.
 * @param {string} detail.destinationListId - The ID of the list the card was dropped into.
 * @param {string | null} detail.nextSiblingId - The ID of the card's next sibling in the new list, or null if it's the last card.
 */
const handleCardDrop = ({ cardId, sourceListId, destinationListId, nextSiblingId }) => {
    // 1. Find and remove the card from the source list in the state
    const sourceList = findListById(sourceListId);
    if (!sourceList) {
        console.error(`Source list with ID ${sourceListId} not found.`);
        return;
    }
    const cardIndex = sourceList.cards.findIndex(card => card.id === cardId);
    if (cardIndex === -1) {
        console.error(`Card with ID ${cardId} not found in source list.`);
        return;
    }
    const [movedCard] = sourceList.cards.splice(cardIndex, 1);

    // 2. Find the destination list and insert the card at the correct position
    const destinationList = findListById(destinationListId);
    if (!destinationList) {
        console.error(`Destination list with ID ${destinationListId} not found.`);
        // As a fallback, we could add the card back to the source list to prevent data loss.
        sourceList.cards.splice(cardIndex, 0, movedCard);
        return;
    }

    if (nextSiblingId) {
        const nextSiblingIndex = destinationList.cards.findIndex(card => card.id === nextSiblingId);
        if (nextSiblingIndex !== -1) {
            destinationList.cards.splice(nextSiblingIndex, 0, movedCard);
        } else {
            // Sibling not found (edge case), append to the end as a fallback
            destinationList.cards.push(movedCard);
        }
    } else {
        // No next sibling, so it's the last card in the list
        destinationList.cards.push(movedCard);
    }

    // 3. Persist the new state
    updateAndPersistState();
};

/**
 * Initializes the application.
 */
const initializeApp = () => {
    // Load initial state from API or set a default
    const initialState = getBoardState();
    if (initialState && Array.isArray(initialState) && initialState.length > 0) {
        state = initialState;
    } else {
        // Default state for a new board
        state = [
            { id: generateId(), title: 'To Do', cards: [{ id: generateId(), content: 'Welcome to your Kanban Board!' }, { id: generateId(), content: 'Drag this card to another list.' }] },
            { id: generateId(), title: 'In Progress', cards: [] },
            { id: generateId(), title: 'Done', cards: [] }
        ];
        updateAndPersistState();
    }

    // Render the entire board from the state
    renderBoard(state);

    // Set up global event listeners
    const addListButton = document.getElementById('add-list-btn');
    if (addListButton) {
        addListButton.addEventListener('click', handleAddList);
    }

    // Set up delegated event listeners for actions within the board
    const boardContainer = document.getElementById('kanban-board');
    if (boardContainer) {
        boardContainer.addEventListener('click', (event) => {
            const target = event.target.closest('.add-card-btn');
            if (target) {
                const listElement = target.closest('.kanban-list');
                if (listElement) {
                    handleAddCard(listElement.dataset.listId);
                }
            }
        });

        // Listen for the custom event dispatched by the dragAndDrop module
        boardContainer.addEventListener('cardDropped', (event) => {
            handleCardDrop(event.detail);
        });
    }

    // Make all existing content editable on initial load
    document.querySelectorAll('.kanban-list-title, .kanban-card').forEach(element => {
        makeContentEditable(element, (newValue) => {
            if (element.classList.contains('kanban-list-title')) {
                const listId = element.closest('.kanban-list').dataset.listId;
                handleUpdateListTitle(listId, newValue);
            } else if (element.classList.contains('kanban-card')) {
                const cardId = element.dataset.cardId;
                handleUpdateCardContent(cardId, newValue);
            }
        });
    });

    // Initialize drag and drop functionality for all cards and lists
    initializeDragAndDrop();
};

// Start the application once the DOM is fully loaded
document.addEventListener('DOMContentLoaded', initializeApp);