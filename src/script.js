/* ==========================================================================
   Artin Kurdish Kitchen — Main Interactive Script
   1. Light / Dark theme toggle (saved in localStorage)
   2. Responsive hamburger navigation menu
   3. Menu page: accent-insensitive search, vegetarian filter, interactive
      order cart (+/- quantities, itemized summary, localStorage) & print
   4. Reservations page: form validation, localStorage persistence & cancel
   5. Contact page: form validation & feedback banner
   ========================================================================== */

(() => {
  'use strict';

  const {
    formatLocalDate,
    addDaysToDateString,
    calculateCartSummary,
    countMatchingDishes,
    matchesDish,
    validateContact,
    validateReservation,
  } = window.ArtinValidation;

  const RESERVATIONS_STORAGE_KEY = 'artin_reservations_v1';
  const THEME_STORAGE_KEY = 'artin_theme_v1';
  const CART_STORAGE_KEY = 'artin_cart_v1';

  /* ------------------------------------------------------------------------
     Shared DOM & Storage Helpers
     ------------------------------------------------------------------------ */

  /**
   * Create a DOM element with an optional class name and plain text content.
   * Using textContent keeps user input safe from HTML injection.
   */
  function createElement(tagName, className = '', text = '') {
    const element = document.createElement(tagName);
    if (className) {
      element.className = className;
    }
    if (text) {
      element.textContent = text;
    }
    return element;
  }

  /**
   * Display a styled success or error banner inside a form feedback container.
   */
  function showFormFeedback(feedbackBox, isSuccess, message) {
    if (!feedbackBox) {
      return;
    }
    const stateClass = isSuccess ? 'is-success' : 'is-error';
    feedbackBox.className = `form-feedback ${stateClass}`;
    feedbackBox.textContent = message;
  }

  /**
   * Safely read a JSON value from localStorage with a fallback.
   */
  function readStorageJson(key, fallbackValue) {
    try {
      const rawValue = localStorage.getItem(key);
      return rawValue ? JSON.parse(rawValue) : fallbackValue;
    } catch {
      return fallbackValue;
    }
  }

  /**
   * Safely save a JSON value to localStorage.
   */
  function writeStorageJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or private-mode restrictions gracefully
    }
  }

  /* ------------------------------------------------------------------------
     1. Light / Dark Theme Toggle
     ------------------------------------------------------------------------ */

  function initThemeToggle() {
    const themeButton = document.querySelector('#theme-toggle');

    function applyTheme(theme) {
      document.documentElement.dataset.theme = theme;

      if (!themeButton) {
        return;
      }

      const isDark = theme === 'dark';
      themeButton.textContent = isDark ? 'Light' : 'Dark';
      themeButton.setAttribute('aria-pressed', String(isDark));
      themeButton.setAttribute(
        'aria-label',
        isDark ? 'Switch to light theme' : 'Switch to dark theme'
      );
    }

    let savedTheme = 'light';
    try {
      savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || 'light';
    } catch {
      savedTheme = 'light';
    }

    applyTheme(savedTheme);

    if (themeButton) {
      themeButton.addEventListener('click', () => {
        const currentTheme = document.documentElement.dataset.theme;
        const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
        try {
          localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
        } catch {
          // Ignore storage restrictions
        }
        applyTheme(nextTheme);
      });
    }
  }

  /* ------------------------------------------------------------------------
     2. Responsive Hamburger Navigation Menu
     ------------------------------------------------------------------------ */

  function initMobileNavigation() {
    const nav = document.querySelector('#primary-nav');
    const menuToggle = document.querySelector('.menu-toggle');

    if (!nav || !menuToggle) {
      return;
    }

    function setMenuOpen(isOpen) {
      nav.classList.toggle('is-open', isOpen);
      menuToggle.setAttribute('aria-expanded', String(isOpen));
      menuToggle.setAttribute(
        'aria-label',
        isOpen ? 'Close navigation menu' : 'Open navigation menu'
      );
    }

    menuToggle.addEventListener('click', () => {
      const isCurrentlyOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isCurrentlyOpen);
    });

    // Close the drawer when any navigation link is clicked
    nav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    // Allow keyboard users to close the drawer with Escape
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. Menu Page: Print, Search, Vegetarian Filter & Order Cart
     ------------------------------------------------------------------------ */

  function initMenuPage() {
    const printButton = document.querySelector('#print-menu-btn');
    if (printButton) {
      printButton.addEventListener('click', () => window.print());
    }

    const vegCheckbox = document.querySelector('#veg-only');
    const searchInput = document.querySelector('#menu-search');
    const dishElements = [...document.querySelectorAll('.menu-item')];

    if (!vegCheckbox || dishElements.length === 0) {
      return;
    }

    const tabsContainer = document.querySelector('.tabs');
    const statusText = document.querySelector('#menu-status');
    const emptyStateText = document.querySelector('#menu-empty');
    const cartTotalLabel = document.querySelector('#cart-total');
    const cartItemsList = document.querySelector('#cart-items');
    const clearCartButton = document.querySelector('#clear-cart');

    // Capture clean dish metadata BEFORE appending cart buttons so search
    // never matches button labels like "+ Add" or "Remove".
    const dishes = dishElements.map((dishElement, index) => {
      const name = dishElement.querySelector('h3')?.textContent.trim() || `Dish ${index + 1}`;
      const description = dishElement.querySelector('p')?.textContent.trim() || '';
      const dietaryLabel = dishElement.querySelector('small')?.textContent.trim() || '';
      const rawPrice = dishElement.querySelector('.price')?.textContent || '0';
      const price = Number(rawPrice.replace(/[^\d.]/g, '')) || 0;
      const id = `dish-${index + 1}`;

      return {
        id,
        name,
        price,
        vegetarian: dishElement.hasAttribute('data-veg'),
        searchText: `${name} ${description} ${dietaryLabel}`,
        element: dishElement,
        controlSlot: null,
      };
    });

    // Load saved cart quantities and keep only valid dish IDs
    const rawSavedCart = readStorageJson(CART_STORAGE_KEY, {});
    const cartQuantities = new Map();
    dishes.forEach((dish) => {
      const savedQty = Number(rawSavedCart[dish.id] || 0);
      if (Number.isInteger(savedQty) && savedQty > 0) {
        cartQuantities.set(dish.id, savedQty);
      }
    });

    function persistCart() {
      const serialized = {};
      cartQuantities.forEach((quantity, dishId) => {
        if (quantity > 0) {
          serialized[dishId] = quantity;
        }
      });
      writeStorageJson(CART_STORAGE_KEY, serialized);
    }

    function setDishQuantity(dish, nextQuantity) {
      const clampedQty = Math.max(0, Math.min(20, nextQuantity));
      if (clampedQty === 0) {
        cartQuantities.delete(dish.id);
      } else {
        cartQuantities.set(dish.id, clampedQty);
      }
      persistCart();
      renderDishControl(dish);
      renderCartSummary();
    }

    function renderDishControl(dish) {
      if (!dish.controlSlot) {
        return;
      }

      const quantity = cartQuantities.get(dish.id) || 0;
      dish.element.classList.toggle('is-in-cart', quantity > 0);
      dish.controlSlot.replaceChildren();

      if (quantity === 0) {
        const addButton = createElement('button', 'pick-btn', '+ Add');
        addButton.type = 'button';
        addButton.setAttribute(
          'aria-label',
          `Add ${dish.name} ($${dish.price}) to order cart`
        );
        addButton.addEventListener('click', () => setDishQuantity(dish, 1));
        dish.controlSlot.append(addButton);
        return;
      }

      const stepper = createElement('div', 'qty-stepper');

      const decreaseButton = createElement('button', 'qty-btn', '−');
      decreaseButton.type = 'button';
      decreaseButton.setAttribute('aria-label', `Decrease quantity of ${dish.name}`);
      decreaseButton.addEventListener('click', () =>
        setDishQuantity(dish, quantity - 1)
      );

      const countBadge = createElement('span', 'qty-count', String(quantity));
      countBadge.setAttribute('aria-live', 'polite');

      const increaseButton = createElement('button', 'qty-btn', '+');
      increaseButton.type = 'button';
      increaseButton.setAttribute('aria-label', `Increase quantity of ${dish.name}`);
      increaseButton.addEventListener('click', () =>
        setDishQuantity(dish, quantity + 1)
      );

      stepper.append(decreaseButton, countBadge, increaseButton);
      dish.controlSlot.append(stepper);
    }

    function renderCartSummary() {
      const selectedItems = dishes
        .filter((dish) => (cartQuantities.get(dish.id) || 0) > 0)
        .map((dish) => ({
          dish,
          name: dish.name,
          price: dish.price,
          quantity: cartQuantities.get(dish.id) || 0,
        }));

      const { itemCount, total } = calculateCartSummary(selectedItems);

      if (cartTotalLabel) {
        if (itemCount > 0) {
          const itemNoun = itemCount === 1 ? 'item' : 'items';
          cartTotalLabel.textContent = `Order Cart: ${itemCount} ${itemNoun} · $${total}`;
        } else {
          cartTotalLabel.textContent =
            'Click + Add on dishes to build your order and calculate the total.';
        }
      }

      if (clearCartButton) {
        clearCartButton.classList.toggle('is-hidden', itemCount === 0);
      }

      if (!cartItemsList) {
        return;
      }

      cartItemsList.replaceChildren();
      cartItemsList.classList.toggle('is-hidden', itemCount === 0);

      selectedItems.forEach(({ dish, name, price, quantity }) => {
        const listItem = createElement('li', 'cart-item');
        const nameSpan = createElement('span', 'cart-item-name', name);
        const calcSpan = createElement(
          'span',
          'cart-item-calc',
          `${quantity} × $${price} = $${quantity * price}`
        );

        const removeButton = createElement('button', 'cart-remove-btn', 'Remove');
        removeButton.type = 'button';
        removeButton.setAttribute('aria-label', `Remove ${name} from cart`);
        removeButton.addEventListener('click', () => setDishQuantity(dish, 0));

        listItem.append(nameSpan, calcSpan, removeButton);
        cartItemsList.append(listItem);
      });
    }

    // Build footer rows with dietary tag + cart button for every menu item
    dishes.forEach((dish) => {
      const footerRow = createElement('div', 'menu-item-foot');
      const dietaryTag = dish.element.querySelector('small');
      const controlSlot = createElement('div', 'dish-cart-control');
      dish.controlSlot = controlSlot;

      if (dietaryTag) {
        footerRow.append(dietaryTag, controlSlot);
      } else {
        footerRow.append(controlSlot);
      }

      dish.element.append(footerRow);
      renderDishControl(dish);
    });

    if (clearCartButton) {
      clearCartButton.addEventListener('click', () => {
        cartQuantities.clear();
        persistCart();
        dishes.forEach(renderDishControl);
        renderCartSummary();
      });
    }

    renderCartSummary();

    // Filter dishes across categories by search query and vegetarian flag
    function filterMenu() {
      const query = searchInput ? searchInput.value : '';
      const isSearching = query.trim().length > 0;

      if (tabsContainer) {
        tabsContainer.classList.toggle('is-searching', isSearching);
      }

      const dishRecords = dishes.map((dish) => {
        const record = {
          vegetarian: dish.vegetarian,
          text: dish.searchText,
        };
        const isVisible = matchesDish(record, vegCheckbox.checked, query);
        dish.element.classList.toggle('is-hidden', !isVisible);
        return record;
      });

      // Hide empty category panels while displaying search results
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        const hasVisibleDish = Boolean(
          panel.querySelector('.menu-item:not(.is-hidden)')
        );
        panel.classList.toggle('is-empty', !hasVisibleDish);
      });

      const matchingCount = countMatchingDishes(
        dishRecords,
        vegCheckbox.checked,
        query
      );

      if (emptyStateText) {
        emptyStateText.classList.toggle('is-hidden', matchingCount > 0);
      }

      if (statusText) {
        if (isSearching || vegCheckbox.checked) {
          statusText.textContent = `Showing ${matchingCount} of ${dishRecords.length} matching Kurdish dishes.`;
        } else {
          statusText.textContent = `Showing all ${matchingCount} Kurdish dishes.`;
        }
      }
    }

    vegCheckbox.addEventListener('change', filterMenu);
    if (searchInput) {
      searchInput.addEventListener('input', filterMenu);
    }
    filterMenu();
  }

  /* ------------------------------------------------------------------------
     4. Reservations Page: Validate, Save to localStorage & Cancel
     ------------------------------------------------------------------------ */

  function initReservationsPage() {
    const reservationForm = document.querySelector('#reservation-form');
    const bookingsList = document.querySelector('#saved-bookings');
    const feedbackBox = document.querySelector('#res-feedback');

    if (!reservationForm || !bookingsList) {
      return;
    }

    const today = formatLocalDate();
    const maxDate = addDaysToDateString(today, 30);
    const dateInput = document.querySelector('#res-date');

    if (dateInput) {
      dateInput.min = today;
      dateInput.max = maxDate;
    }

    function loadSavedBookings() {
      const bookings = readStorageJson(RESERVATIONS_STORAGE_KEY, []);
      return Array.isArray(bookings) ? bookings : [];
    }

    function saveBookings(bookings) {
      writeStorageJson(RESERVATIONS_STORAGE_KEY, bookings);
      renderSavedBookings();
    }

    function renderSavedBookings() {
      const bookings = loadSavedBookings();
      bookingsList.replaceChildren();

      if (bookings.length === 0) {
        bookingsList.append(
          createElement('p', 'muted', 'No reservations saved on this browser yet.')
        );
        return;
      }

      bookings.forEach((booking) => {
        const card = createElement('div', 'booking-card');
        const headerRow = createElement('div', 'row');

        const guestLabel = booking.guests === '1' ? 'Guest' : 'Guests';
        const title = createElement(
          'strong',
          '',
          `${booking.name} · ${booking.guests} ${guestLabel}`
        );
        const dateAndTime = createElement(
          'span',
          'booking-meta',
          `${booking.date} at ${booking.time}`
        );
        headerRow.append(title, dateAndTime);

        const detailsText = booking.notes
          ? `${booking.seating} · ${booking.notes}`
          : booking.seating;
        const details = createElement('p', 'booking-meta', detailsText);

        const cancelButton = createElement('button', 'cancel-btn', 'Cancel booking');
        cancelButton.type = 'button';
        cancelButton.setAttribute(
          'aria-label',
          `Cancel booking for ${booking.name} on ${booking.date}`
        );
        cancelButton.addEventListener('click', () => {
          const remaining = loadSavedBookings().filter(
            (item) => item.id !== booking.id
          );
          saveBookings(remaining);
          showFormFeedback(
            feedbackBox,
            true,
            `Reservation for ${booking.name} has been cancelled.`
          );
        });

        card.append(headerRow, details, cancelButton);
        bookingsList.append(card);
      });
    }

    reservationForm.addEventListener('submit', (event) => {
      event.preventDefault();

      const formData = Object.fromEntries(new FormData(reservationForm));
      const currentToday = formatLocalDate();
      const result = validateReservation(formData, currentToday);

      if (!result.valid) {
        showFormFeedback(feedbackBox, false, result.errors[0]);
        return;
      }

      const newBooking = {
        ...formData,
        name: String(formData.name || '').trim(),
        notes: String(formData.notes || '').trim(),
        id: String(Date.now()),
      };

      saveBookings([newBooking, ...loadSavedBookings()]);
      showFormFeedback(
        feedbackBox,
        true,
        `Confirmed: Table for ${newBooking.guests} on ${newBooking.date} at ${newBooking.time} (${newBooking.seating}).`
      );
      reservationForm.reset();
    });

    renderSavedBookings();
  }

  /* ------------------------------------------------------------------------
     5. Contact Page: Form Validation
     ------------------------------------------------------------------------ */

  function initContactPage() {
    const contactForm = document.querySelector('#contact-form');
    const feedbackBox = document.querySelector('#contact-feedback');

    if (!contactForm) {
      return;
    }

    contactForm.addEventListener('submit', (event) => {
      event.preventDefault();

      const formData = Object.fromEntries(new FormData(contactForm));
      const result = validateContact(formData);

      if (!result.valid) {
        showFormFeedback(feedbackBox, false, result.errors[0]);
        return;
      }

      const senderName = String(formData.name).trim();
      const topic = String(formData.topic).toLowerCase();
      showFormFeedback(
        feedbackBox,
        true,
        `Thank you, ${senderName}. Your ${topic} has been received.`
      );
      contactForm.reset();
    });
  }

  /* ------------------------------------------------------------------------
     Initialize All Interactive Modules
     ------------------------------------------------------------------------ */

  initThemeToggle();
  initMobileNavigation();
  initMenuPage();
  initReservationsPage();
  initContactPage();
})();
