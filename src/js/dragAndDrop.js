```javascript
/**
 * @file dragAndDrop.js
 * @description Manages all drag-and-drop functionality for cards between lists.
 * This module uses event delegation on the main board container for efficiency,
 * allowing dynamically added cards and lists to be draggable without re-binding events.
 *
 * @requires ./api.js
 */

import { updateCardPosition } from './api.js';

/**
 * Finds the sibling element that the dragged card should be placed before.
 * This is determined by finding which element's vertical midpoint the cursor is above.
 *
 * @param {HTMLElement} container - The list-cards container element.
 * @param {number} y - The clientY coordinate of the mouse pointer from the drag event.
 * @returns {HTMLElement|null} The element to insert before, or null to append at the end of the list.
 */
function getDragAfterElement(container, y) {
  const draggableElements = [...container.querySelectorAll('.kanban-card:not(.dragging)')];

  return draggableElements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    // Calculate the offset of the mouse pointer from the center of the element.
    const offset = y - box.top - box.height / 2;

    // We are looking for the element just below the cursor.
    // This means the offset should be negative (cursor is above the midpoint).
    // We want the element with the negative offset that is closest to zero.
    if (offset < 0 && offset > closest.offset) {
      return { offset: offset, element: child };
    } else {
      return closest;
    }
  }, { offset: Number.NEGATIVE_INFINITY }).element;
}


/**
 * Initializes drag and drop functionality for the entire Kanban board.
 * Sets up a suite of event listeners on the main board container.
 */
export function initDragAndDrop() {
  const board = document.querySelector('.kanban-board');
  if (!board) {
    console.error('Kanban board container not found for drag and drop initialization.');
    return;
  }

  // --- DRAG START ---
  // Fired on a draggable element when the user starts dragging it.
  board.addEventListener('dragstart', (event) => {
    const target = event.target;
    // Ensure we are only acting on cards.
    if (target.classList.contains('kanban-card')) {
      // Add a 'dragging' class for visual feedback (e.g., reduced opacity).
      target.classList.add('dragging');
    }
  });

  // --- DRAG END ---
  // Fired on the source element when a drag operation is finished (e.g., drop or cancel).
  board.addEventListener('dragend', (event) => {
    const target = event.target;
    if (target.classList.contains('kanban-card')) {
      // Clean up by removing the 'dragging' class.
      target.classList.remove('dragging');
    }
  });

  // --- DRAG OVER ---
  // Fired continuously on an element when a dragged element is over it.
  board.addEventListener('dragover', (event) => {
    // The default action for dragover is to not allow a drop.
    // We must prevent this default to enable the 'drop' event.
    event.preventDefault();

    const listCardsContainer = event.target.closest('.list-cards');
    if (!listCardsContainer) return;

    // Add a visual indicator to the list being hovered over.
    // First, remove the class from all lists to handle moving between them.
    const allLists = board.querySelectorAll('.list-cards');
    allLists.forEach(list => {
        if (list !== listCardsContainer) {
            list.classList.remove('drag-over');
        }
    });
    listCardsContainer.classList.add('drag-over');
  });

  // --- DRAG LEAVE ---
  // Fired when a dragged element leaves a valid drop target.
  board.addEventListener('dragleave', (event) => {
    const listCardsContainer = event.target.closest('.list-cards');
    if (listCardsContainer) {
      // Clean up the visual indicator.
      listCardsContainer.classList.remove('drag-over');
    }
  });

  // --- DROP ---
  // Fired on the drop target when the card is released.
  board.addEventListener('drop', (event) => {
    event.preventDefault();
    const listCardsContainer = event.target.closest('.list-cards');
    if (!listCardsContainer) return;

    // Clean up visual indicator.
    listCardsContainer.classList.remove('drag-over');

    const draggedCard = document.querySelector('.dragging');
    if (!draggedCard) return;

    // Determine the exact position to insert the card within the list.
    const afterElement = getDragAfterElement(listCardsContainer, event.clientY);

    // Perform the DOM update to move the card.
    if (afterElement == null) {
      listCardsContainer.appendChild(draggedCard);
    } else {
      listCardsContainer.insertBefore(draggedCard, afterElement);
    }

    // --- Persist the state change ---
    const cardId = draggedCard.dataset.cardId;
    const newListId = listCardsContainer.closest('.kanban-list').dataset.listId;

    // Get the new order of all card IDs in the destination list.
    const cardsInList = [...listCardsContainer.querySelectorAll('.kanban-card')];
    const newOrder = cardsInList.map(card => card.dataset.cardId);

    // Call the API to update the state in localStorage.
    // This single call will handle both moving a card to a new list and reordering within the same list.
    updateCardPosition(cardId, newListId, newOrder);
  });
}
```