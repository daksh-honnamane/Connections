const opportunities = [
  {
    id: 'community-garden',
    title: 'Grow a neighborhood garden',
    organization: 'City Roots Community Garden',
    location: 'Alexandria, VA',
    remote: false,
    category: 'Environment',
    hours: 2,
    date: 'Saturday mornings',
    commitment: '2 hours, once or weekly',
    description: 'Help plant seasonal vegetables, care for garden beds, and make fresh produce available to neighbors.',
    image: 'https://pol-public.s3.amazonaws.com/engage/verticals/engage/HCSC-H_1.JPG',
    imageAlt: 'Volunteers tending a shared community garden'
  },
  {
    id: 'food-pantry',
    title: 'Pack pantry boxes for families',
    organization: 'Community Table',
    location: 'Arlington, VA',
    remote: false,
    category: 'Food',
    hours: 2,
    date: 'Weekdays & weekends',
    commitment: '2–3 hours, flexible shifts',
    description: 'Sort donated groceries and prepare welcoming food boxes for local families.',
    image: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=82',
    imageAlt: 'Volunteers preparing donations together'
  },
  {
    id: 'reading-buddies',
    title: 'Become an online reading buddy',
    organization: 'Bright Pages',
    location: 'Remote',
    remote: true,
    category: 'Education',
    hours: 1,
    date: 'Choose your schedule',
    commitment: '1 hour a week',
    description: 'Encourage a young reader through friendly one-to-one video sessions and shared stories.',
    image: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=82',
    imageAlt: 'Student reading and learning'
  },
  {
    id: 'park-cleanup',
    title: 'Give the park a fresh start',
    organization: 'Friends of Four Mile Run',
    location: 'Falls Church, VA',
    remote: false,
    category: 'Environment',
    hours: 3,
    date: 'First Sunday each month',
    commitment: '3 hours, monthly',
    description: 'Join neighbors to pick up litter, care for trails, and keep a favorite local green space beautiful.',
    image: 'https://images.unsplash.com/photo-1618477461853-cf6ed80faba5?auto=format&fit=crop&w=900&q=82',
    imageAlt: 'Community volunteers caring for an outdoor space'
  },
  {
    id: 'senior-tech',
    title: 'Share your tech know-how',
    organization: 'NeighborLink',
    location: 'Remote',
    remote: true,
    category: 'Community',
    hours: 1,
    date: 'Flexible',
    commitment: '1 hour, as needed',
    description: 'Help older adults feel confident using video calls, email, and everyday digital tools.',
    image: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=900&q=82',
    imageAlt: 'People of different generations spending time together'
  },
  {
    id: 'meal-delivery',
    title: 'Bring a meal and a hello',
    organization: 'Open Door Neighbors',
    location: 'Alexandria, VA',
    remote: false,
    category: 'Food',
    hours: 2,
    date: 'Tuesday & Thursday',
    commitment: '2 hours, weekly',
    description: 'Deliver prepared meals to neighbors and make the day a little brighter with a friendly visit.',
    image: 'https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?auto=format&fit=crop&w=900&q=82',
    imageAlt: 'Volunteers connecting with people in their community'
  },
  {
    id: 'school-supply',
    title: 'Get classrooms ready to learn',
    organization: 'Ready Set Learn',
    location: 'Arlington, VA',
    remote: false,
    category: 'Education',
    hours: 2,
    date: 'Weekday afternoons',
    commitment: '2 hours, once a month',
    description: 'Organize donated school supplies and create cheerful learning kits for local students.',
    image: 'https://images.unsplash.com/photo-1497486751825-1233686d5d80?auto=format&fit=crop&w=900&q=82',
    imageAlt: 'A bright, welcoming classroom ready for students'
  },
  {
    id: 'welcome-team',
    title: 'Make new neighbors feel at home',
    organization: 'Welcome Circle',
    location: 'Falls Church, VA',
    remote: false,
    category: 'Community',
    hours: 2,
    date: 'Flexible, by arrangement',
    commitment: '2 hours, twice a month',
    description: 'Welcome new community members, share local resources, and help people build connections.',
    image: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=82',
    imageAlt: 'Friends and neighbors spending time together outdoors'
  }
];

const STORAGE_KEY = 'lightwell-saved-opportunities';
const grid = document.querySelector('#opportunity-grid');
const searchForm = document.querySelector('#search-form');
const keywordInput = document.querySelector('#keyword');
const locationInput = document.querySelector('#location');
const searchMessage = document.querySelector('#search-message');
const resultsCount = document.querySelector('#results-count');
const emptyState = document.querySelector('#empty-state');
const savedCount = document.querySelector('#saved-count');
const savedCountLarge = document.querySelector('#saved-count-large');
const sortSelect = document.querySelector('#sort-opportunities');
const dialog = document.querySelector('#opportunity-dialog');
const toast = document.querySelector('#toast');
let activeCategory = 'All';
let activeView = 'all';
let currentSearch = { keyword: '', location: '' };
let currentOpportunityId = null;
let toastTimer;

function readSavedOpportunities() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((id) => opportunities.some((opportunity) => opportunity.id === id)) : [];
  } catch (error) {
    announce('Saved opportunities could not be loaded in this browser.');
    return [];
  }
}

let savedOpportunities = readSavedOpportunities();

function announce(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
}

function saveSavedOpportunities() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedOpportunities));
    return true;
  } catch (error) {
    announce('Your browser could not save this list. It may be full or have storage disabled.');
    return false;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function icon(name) {
  const paths = {
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"></path><circle cx="12" cy="10" r="2.2"></circle>',
    clock: '<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7v5l3.4 2"></path>',
    heart: '<path d="M20.2 8.8c0 4.6-8.2 10-8.2 10s-8.2-5.4-8.2-10a4.8 4.8 0 0 1 8.2-2.9 4.8 4.8 0 0 1 8.2 2.9Z"></path>'
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
}

function matchingOpportunities() {
  const keyword = currentSearch.keyword.toLocaleLowerCase();
  const location = currentSearch.location.toLocaleLowerCase();
  const filtered = opportunities.filter((opportunity) => {
    const searchableText = [
      opportunity.title,
      opportunity.organization,
      opportunity.category,
      opportunity.description,
      opportunity.location,
      opportunity.remote ? 'online remote virtual' : ''
    ].join(' ').toLocaleLowerCase();
    const matchesKeyword = !keyword || searchableText.includes(keyword);
    const matchesLocation = !location || opportunity.location.toLocaleLowerCase().includes(location) || (opportunity.remote && /remote|online|virtual|home/i.test(location));
    const matchesCategory = activeCategory === 'All' || opportunity.category === activeCategory;
    const matchesView = activeView !== 'saved' || savedOpportunities.includes(opportunity.id);
    return matchesKeyword && matchesLocation && matchesCategory && matchesView;
  });

  if (sortSelect.value === 'hours') {
    filtered.sort((first, second) => first.hours - second.hours);
  } else if (sortSelect.value === 'title') {
    filtered.sort((first, second) => first.title.localeCompare(second.title));
  }

  return filtered;
}

function createCard(opportunity) {
  const isSaved = savedOpportunities.includes(opportunity.id);
  return `
    <article class="opportunity-card">
      <div class="card-image">
        <img src="${escapeHtml(opportunity.image)}" alt="${escapeHtml(opportunity.imageAlt)}" loading="lazy">
        <span class="cause-label">${escapeHtml(opportunity.category)}</span>
        <button class="save-button${isSaved ? ' is-saved' : ''}" type="button" data-save="${escapeHtml(opportunity.id)}" aria-label="${isSaved ? 'Remove' : 'Save'} ${escapeHtml(opportunity.title)}" aria-pressed="${isSaved}">
          ${icon('heart')}
        </button>
      </div>
      <div class="card-body">
        <p class="card-organization">${escapeHtml(opportunity.organization)}</p>
        <h3 class="card-title">${escapeHtml(opportunity.title)}</h3>
        <p class="card-description">${escapeHtml(opportunity.description)}</p>
        <div class="card-details">
          <span class="card-detail">${icon('pin')}${escapeHtml(opportunity.location)}</span>
          <span class="card-detail">${icon('clock')}${escapeHtml(opportunity.commitment)}</span>
        </div>
        <div class="card-footer">
          <span class="card-date">${escapeHtml(opportunity.date)}</span>
          <button class="details-button" type="button" data-details="${escapeHtml(opportunity.id)}">View details <span aria-hidden="true">→</span></button>
        </div>
      </div>
    </article>`;
}

function updateSavedCount() {
  savedCount.textContent = String(savedOpportunities.length);
  savedCountLarge.textContent = String(savedOpportunities.length);
}

function renderOpportunities() {
  const matches = matchingOpportunities();
  grid.innerHTML = matches.map(createCard).join('');
  grid.hidden = matches.length === 0;
  emptyState.hidden = matches.length > 0;
  resultsCount.innerHTML = `<strong>${matches.length}</strong> ${matches.length === 1 ? 'opportunity' : 'opportunities'}${activeView === 'saved' ? ' in your saved list' : ''}`;
  updateSavedCount();
}

function setSearch(keyword, location) {
  currentSearch = { keyword: keyword.trim(), location: location.trim() };
  searchMessage.textContent = '';
  renderOpportunities();
  document.querySelector('#opportunities').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function toggleSaved(id) {
  const opportunity = opportunities.find((item) => item.id === id);
  if (!opportunity) {
    announce('That opportunity is no longer available.');
    return;
  }

  const wasSaved = savedOpportunities.includes(id);
  const previousSaved = savedOpportunities;
  savedOpportunities = wasSaved
    ? savedOpportunities.filter((savedId) => savedId !== id)
    : [...savedOpportunities, id];

  if (!saveSavedOpportunities()) {
    savedOpportunities = previousSaved;
    renderOpportunities();
    return;
  }

  announce(wasSaved ? 'Removed from your saved list.' : 'Saved for later on this device.');
  renderOpportunities();

  if (dialog.open && currentOpportunityId === id) {
    updateDialogSaveButton();
  }
}

function updateDialogSaveButton() {
  const button = document.querySelector('#dialog-save');
  const isSaved = savedOpportunities.includes(currentOpportunityId);
  button.textContent = isSaved ? 'Remove from my saved list' : 'Save this opportunity';
  button.setAttribute('aria-pressed', String(isSaved));
}

function openDetails(id) {
  const opportunity = opportunities.find((item) => item.id === id);
  if (!opportunity) {
    announce('That opportunity could not be found.');
    return;
  }

  currentOpportunityId = id;
  document.querySelector('#dialog-image').style.backgroundImage = `url("${opportunity.image.replace(/["\\]/g, '')}")`;
  document.querySelector('#dialog-category').textContent = `${opportunity.category} · ${opportunity.remote ? 'Remote' : 'In person'}`;
  document.querySelector('#dialog-title').textContent = opportunity.title;
  document.querySelector('#dialog-organization').textContent = `Hosted by ${opportunity.organization}`;
  document.querySelector('#dialog-description').textContent = opportunity.description;
  document.querySelector('#dialog-location').textContent = opportunity.location;
  document.querySelector('#dialog-time').textContent = opportunity.commitment;
  document.querySelector('#dialog-date').textContent = opportunity.date;
  updateDialogSaveButton();
  dialog.showModal();
  document.body.classList.add('dialog-open');
}

document.querySelectorAll('.category-chip').forEach((button) => {
  button.addEventListener('click', () => {
    activeCategory = button.dataset.category;
    document.querySelectorAll('.category-chip').forEach((chip) => {
      const isSelected = chip === button;
      chip.classList.toggle('is-selected', isSelected);
      chip.setAttribute('aria-pressed', String(isSelected));
    });
    renderOpportunities();
  });
});

document.querySelectorAll('.filter-tab').forEach((button) => {
  button.addEventListener('click', () => {
    activeView = button.dataset.view;
    document.querySelectorAll('.filter-tab').forEach((tab) => {
      const isSelected = tab === button;
      tab.classList.toggle('is-selected', isSelected);
      tab.setAttribute('aria-pressed', String(isSelected));
    });
    renderOpportunities();
  });
});

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const keyword = keywordInput.value;
  const location = locationInput.value;
  if (!keyword.trim() && !location.trim()) {
    searchMessage.textContent = 'Enter a cause, activity, or location to start your search.';
    keywordInput.focus();
    return;
  }
  setSearch(keyword, location);
});

sortSelect.addEventListener('change', renderOpportunities);

document.querySelector('#clear-filters').addEventListener('click', () => {
  currentSearch = { keyword: '', location: '' };
  keywordInput.value = '';
  locationInput.value = '';
  activeCategory = 'All';
  activeView = 'all';
  sortSelect.value = 'recommended';
  document.querySelectorAll('.category-chip').forEach((button) => {
    const isSelected = button.dataset.category === 'All';
    button.classList.toggle('is-selected', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
  });
  document.querySelectorAll('.filter-tab').forEach((button) => {
    const isSelected = button.dataset.view === 'all';
    button.classList.toggle('is-selected', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
  });
  renderOpportunities();
});

document.querySelector('#reset-search').addEventListener('click', () => {
  document.querySelector('#clear-filters').click();
});

grid.addEventListener('click', (event) => {
  const saveButton = event.target.closest('[data-save]');
  const detailsButton = event.target.closest('[data-details]');
  if (saveButton) {
    toggleSaved(saveButton.dataset.save);
  } else if (detailsButton) {
    openDetails(detailsButton.dataset.details);
  }
});

document.querySelector('#dialog-save').addEventListener('click', () => {
  if (currentOpportunityId) toggleSaved(currentOpportunityId);
});

document.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => document.body.classList.remove('dialog-open'));
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

const menuToggle = document.querySelector('.menu-toggle');
const primaryNav = document.querySelector('#primary-nav');
menuToggle.addEventListener('click', () => {
  const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!isOpen));
  menuToggle.querySelector('.sr-only').textContent = isOpen ? 'Open navigation menu' : 'Close navigation menu';
  primaryNav.classList.toggle('is-open', !isOpen);
});

primaryNav.addEventListener('click', (event) => {
  if (event.target.closest('a')) {
    primaryNav.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.querySelector('.sr-only').textContent = 'Open navigation menu';
  }
});

document.querySelector('#current-year').textContent = String(new Date().getFullYear());
renderOpportunities();
