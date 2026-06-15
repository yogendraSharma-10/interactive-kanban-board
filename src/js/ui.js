```javascript
/**
 * @file ui.js
 * @description Manages all UI-related operations and DOM manipulations for the Kanban board.
 * This module is responsible for creating, updating, and removing DOM elements,
 * as well as handling user interactions like clicks, double-clicks for editing, and form submissions.
 * It does not manage application state; it only reflects the state provided to it and
 * calls handler functions (passed from main.js) in response to user actions.
 */

import { addDragAndDropListeners } from './dragAndDrop.js';

// --- DOM Selectors ---

const boardContainer = document.getElementById('kanban-board');
const addListButton = document.getElementById('add-list-btn');
const newListForm = document.getElementById('new-list-form');
const newListInput = document.getElementById('new-list-title');
const cancelAddListBtn = document.getElementById('cancel-add-list');

// --- Private Helper Functions ---

/**
 * Enables in-place editing for a text element.
 * Replaces the element with an input/textarea and handles save/cancel logic.
 * @param {HTMLElement} textElement - The element to make editable (e.g., a title or card content).
 * @param {string} initialValue - The initial text content.
 * @param {Function} onSave - Callback function to execute with the new value on save.
 * @param {boolean} [isTextarea=false] - If true, use a textarea for multi-line editing.
 */
function enableEditing(textElement, initialValue, onSave, isTextarea = false) {
    const parent = textElement.parentElement;
    const inputElement = document.createElement(isTextarea ? 'textarea' : 'input');

    if (isTextarea) {
        inputElement.classList.add('edit-card-textarea');
        inputElement.value = initialValue;
    } else {
        inputElement.type = 'text';
        inputElement.classList.add('edit-title-input');
        inputElement.value = initialValue;
    }

    textElement.style.display = 'none';
    parent.insertBefore(inputElement, textElement.nextSibling);
    inputElement.focus();
    inputElement.select();

    const save = () => {
        const newValue = inputElement.value.trim();
        // Only call onSave if the value has actually changed and is not empty
        if (newValue && newValue !== initialValue) {
            onSave(newValue);
        } else {
            // If value is empty or unchanged, revert to the original text without saving
            textElement.textContent = initialValue;
        }
        cleanup();
    };

    const cancel = () => {
        textElement.textContent = initialValue;
        cleanup();
    };

    const cleanup = () => {
        if (parent.contains(inputElement)) {
            parent.removeChild(inputElement);
        }
        textElement.style.display = '';
        inputElement.removeEventListener('blur', save);
        inputElement.removeEventListener('keydown', handleKeydown);
    };

    const handleKeydown = (e) => {
        if (e.key === 'Enter') {
            // For textareas, only save on Enter if Shift is not pressed
            if (!isTextarea || !e.shiftKey) {
                e.preventDefault();
                save();
            }
        } else if (e.key === 'Escape') {
            cancel();
        }
    };

    inputElement.addEventListener('blur', save);
    inputElement.addEventListener('keydown', handleKeydown);
}


// --- Public API ---

/**
 * Renders the entire Kanban board from a given state.
 * Clears existing content and builds all lists and cards.
 * @param {Array<Object>} lists - Array of list objects from the data model.
 * @param {Object} handlers - Collection of event handler functions from main.js.
 */
export function renderBoard(lists, handlers) {
    boardContainer.innerHTML = ''; // Clear the board to prevent duplication
    lists.forEach(list => {
        const listElement = createListElement(list, handlers);
        list.cards.forEach(card => {
            const cardElement = createCardElement(card, handlers);
            listElement.querySelector('.cards-container').appendChild(cardElement);
        });
        boardContainer.appendChild(listElement);
    });
}

/**
 * Creates and returns a list element, including its header, card container, and footer.
 * Attaches all necessary event listeners for list-specific actions.
 * @param {Object} list - The list data object { id, title }.
 * @param {Object} handlers - Collection of event handler functions.
 * @returns {HTMLElement} The fully constructed list element.
 */
export function createListElement(list, handlers) {
    const listElement = document.createElement('div');
    listElement.className = 'kanban-list';
    listElement.setAttribute('data-list-id', list.id);

    listElement.innerHTML = `
        <div class="list-header">
            <h3 class="list-title" tabindex="0">${list.title}</h3>
            <button class="delete-list-btn" aria-label="Delete list">&times;</button>
        </div>
        <ul class="cards-container"></ul>
        <div class="list-footer">
            <form class="add-card-form" style="display: none;">
                <textarea class="add-card-textarea" placeholder="Enter a title for this card..."></textarea>
                <div class="form-actions">
                    <button type="submit" class="save-card-btn">Add card</button>
                    <button type="button" class="cancel-add-card-btn" aria-label="Cancel adding card">&times;</button>
                </div>
            </form>
            <button class="add-card-btn">
                <img src="assets/icons/add-plus.svg" alt="Add icon" />
                <span>Add a card</span>
            </button>
        </div>
    `;

    // --- Event Listeners for the list ---
    const listTitle = listElement.querySelector('.list-title');
    listTitle.addEventListener('dblclick', () => {
        enableEditing(listTitle, list.title, (newTitle) => {
            handlers.onUpdateListTitle(list.id, newTitle);
        });
    });

    listElement.querySelector('.delete-list-btn').addEventListener('click', () => {
        if (confirm(`Are you sure you want to delete the list "${list.title}"? This action cannot be undone.`)) {
            handlers.onDeleteList(list.id);
        }
    });

    const addCardBtn = listElement.querySelector('.add-card-btn');
    const addCardForm = listElement.querySelector('.add-card-form');
    const cancelAddCardBtn = listElement.querySelector('.cancel-add-card-btn');
    const addCardTextarea = listElement.querySelector('.add-card-textarea');

    addCardBtn.addEventListener('click', () => {
        addCardBtn.style.display = 'none';
        addCardForm.style.display = 'block';
        addCardTextarea.focus();
    });

    cancelAddCardBtn.addEventListener('click', () => {
        addCardForm.style.display = 'none';
        addCardBtn.style.display = 'flex';
        addCardTextarea.value = '';
    });

    addCardForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cardContent = addCardTextarea.value.trim();
        if (cardContent) {
            handlers.onAddCard(list.id, cardContent);
            addCardTextarea.value = '';
            addCardTextarea.focus(); // Allow adding multiple cards quickly
        }
    });

    // Add drag and drop listeners to the card container for drop events
    addDragAndDropListeners(listElement.querySelector('.cards-container'), handlers);

    return listElement;
}

/**
 * Creates and returns a card element.
 * @param {Object} card - The card data object { id, content }.
 * @param {Object} handlers - Collection of event handler functions.
 * @returns {HTMLElement} The constructed card element.
 */
export function createCardElement(card, handlers) {
    const cardElement = document.createElement('li');
    cardElement.className = 'kanban-card';
    cardElement.setAttribute('data-card-id', card.id);
    cardElement.setAttribute('draggable', 'true');

    cardElement.innerHTML = `
        <p class="card-content" tabindex="0">${card.content}</p>
        <button class="delete-card-btn" aria-label="Delete card">&times;</button>
    `;

    // --- Event Listeners for the card ---
    const cardContentElement = cardElement.querySelector('.card-content');
    cardContentElement.addEventListener('dblclick', () => {
        enableEditing(cardContentElement, card.content, (newContent) => {
            handlers.onUpdateCardContent(card.id, newContent);
        }, true); // Use textarea for card content
    });

    cardElement.querySelector('.delete-card-btn').addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent triggering parent listeners
        if (confirm('Are you sure you want to delete this card?')) {
            handlers.onDeleteCard(card