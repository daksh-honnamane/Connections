const projects = [
  {
    id: 'community-garden',
    title: 'Grow a neighborhood garden',
    organization: 'The Oak Street Garden Crew',
    location: 'Alexandria, VA',
    remote: false,
    category: 'Environment',
    hours: 2,
    date: 'Saturday mornings',
    commitment: '2 hours, once or weekly',
    description: 'Plant seasonal vegetables, care for shared garden beds, and help neighbors take home fresh produce.'
  },
  {
    id: 'food-pantry',
    title: 'Pack pantry boxes for families',
    organization: 'The Community Table',
    location: 'Arlington, VA',
    remote: false,
    category: 'Food',
    hours: 2,
    date: 'Weekdays and weekends',
    commitment: '2–3 hours, flexible shifts',
    description: 'Sort donated groceries and put together friendly, useful food boxes for local families.'
  },
  {
    id: 'reading-buddies',
    title: 'Become an online reading buddy',
    organization: 'Bright Pages Club',
    location: 'Remote',
    remote: true,
    category: 'Education',
    hours: 1,
    date: 'Choose your schedule',
    commitment: '1 hour a week',
    description: 'Help a young reader build confidence with stories and a friendly one-to-one video session.'
  },
  {
    id: 'park-cleanup',
    title: 'Give the park a fresh start',
    organization: 'Four Mile Run Neighbors',
    location: 'Falls Church, VA',
    remote: false,
    category: 'Environment',
    hours: 3,
    date: 'First Sunday each month',
    commitment: '3 hours, monthly',
    description: 'Pick up litter, care for the trails, and keep a favorite neighborhood green space welcoming.'
  },
  {
    id: 'senior-tech',
    title: 'Share your tech know-how',
    organization: 'Neighbor Notes',
    location: 'Remote',
    remote: true,
    category: 'Community',
    hours: 1,
    date: 'Flexible',
    commitment: '1 hour, as needed',
    description: 'Help older neighbors feel comfortable with video calls, email, and everyday digital tools.'
  },
  {
    id: 'meal-delivery',
    title: 'Bring a meal and a hello',
    organization: 'Open Door Neighbors',
    location: 'Alexandria, VA',
    remote: false,
    category: 'Food',
    hours: 2,
    date: 'Tuesday and Thursday',
    commitment: '2 hours, weekly',
    description: 'Deliver prepared meals and share a friendly hello with neighbors who could use a hand.'
  },
  {
    id: 'school-supply',
    title: 'Get classrooms ready to learn',
    organization: 'Ready Set Learn Crew',
    location: 'Arlington, VA',
    remote: false,
    category: 'Education',
    hours: 2,
    date: 'Weekday afternoons',
    commitment: '2 hours, once a month',
    description: 'Sort school supplies and make cheerful learning kits for students in the neighborhood.'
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
    description: 'Welcome new community members, share local tips, and help people find their people.'
  }
];

const STORAGE_KEY = 'connections-saved-projects';
const categoryArt = {
  Food: '<path d="M5 11h14l-1.2 7H6.2L5 11Z"></path><path d="M8 8c0-1.2.8-2 2-2m2 2c0-1.2.8-2 2-2m2 2c0-1.2.8-2 2-2"></path><path d="M7 21h10"></path>',
  Education: '<path d="M4 6.5c3.1-1.3 5.8-.8 8 1.1v12c-2.2-1.9-4.9-2.4-8-1.1v-12Zm16 0c-3.1-1.3-5.8-.8-8 1.1v12c2.2-1.9 4.9-2.4 8-1.1v-12Z"></path>',
  Environment: '<path d="M20 4c-9.3 0-15 4.1-15 10a6 6 0 0 0 6 6c5.9 0 9-6.7 9-16Z"></path><path d="M5 20c2-5 5-8 10-11"></path>',
  Community: '<circle cx="9" cy="8" r="3"></circle><circle cx="17" cy="9" r="2.5"></circle><path d="M3.5 19c.4-3.3 2.2-5 5.5-5s5.1 1.7 5.5 5h-11Zm11 0c.3-2.5 1.7-4 4.2-4 1.1 0 2 .3 2.7.9"></path>'
};
const artColors = {
  Food: 'art-food',
  Education: 'art-education',
  Environment: 'art-environment',
  Community: 'art-community'
};

const grid = document.querySelector('#opportunity-grid');
const searchForm = document.querySelector('#search-form');
const keywordInput = document.querySelector('#keyword');
const locationInput = document.querySelector('#location');
const searchMessage = document.querySelector('#search-message');
const resultsCount = document.querySelector('#results-count');
const emptyState = document.querySelector('#empty-state');
const savedCount = document.querySelector('#saved-count');
const savedCountInline = document.querySelector('#saved-count-inline');
const sortSelect = document.querySelector('#sort-opportunities');
const dialog = document.querySelector('#opportunity-dialog');
const toast = document.querySelector('#toast');
let activeCategory = 'All';
let activeView = 'all';
let currentSearch = { keyword: '', location: '' };
let currentProjectId = null;
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
}

function readSavedProjects() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((id) => projects.some((project) => project.id === id)) : [];
  } catch (error) {
    showToast('Your saved list could not be read in this browser.');
    return [];
  }
}

let savedProjects = readSavedProjects();

function writeSavedProjects() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedProjects));
    return true;
  } catch (error) {
    showToast('This browser could not save your list. Check its storage settings.');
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
    bookmark: '<path d="M5 5.5h14v16l-7-4-7 4v-16Z"></path>'
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
}

function matchingProjects() {
  const keyword = currentSearch.keyword.toLocaleLowerCase();
  const location = currentSearch.location.toLocaleLowerCase();
  const matches = projects.filter((project) => {
    const searchableText = [
      project.title,
      project.organization,
      project.category,
      project.description,
      project.location,
      project.remote ? 'online remote virtual home' : ''
    ].join(' ').toLocaleLowerCase();
    const matchesKeyword = !keyword || searchableText.includes(keyword);
    const matchesLocation = !location
      || project.location.toLocaleLowerCase().includes(location)
      || (project.remote && /remote|online|virtual|home/i.test(location));
    const matchesCategory = activeCategory === 'All' || project.category === activeCategory;
    const matchesView = activeView !== 'saved' || savedProjects.includes(project.id);
    return matchesKeyword && matchesLocation && matchesCategory && matchesView;
  });

  if (sortSelect.value === 'hours') {
    matches.sort((first, second) => first.hours - second.hours);
  } else if (sortSelect.value === 'title') {
    matches.sort((first, second) => first.title.localeCompare(second.title));
  }

  return matches;
}

function createProjectCard(project) {
  const isSaved = savedProjects.includes(project.id);
  const art = categoryArt[project.category];
  return `
    <article class="opportunity-card">
      <div class="card-illustration ${artColors[project.category]}">
        <span class="art-tag">${escapeHtml(project.remote ? 'REMOTE' : project.category.toUpperCase())}</span>
        <svg class="art-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true">${art}</svg>
        <button class="save-button${isSaved ? ' is-saved' : ''}" type="button" data-save="${escapeHtml(project.id)}" aria-label="${isSaved ? 'Remove' : 'Save'} ${escapeHtml(project.title)}" aria-pressed="${isSaved}">
          ${icon('bookmark')}
        </button>
      </div>
      <div class="card-body">
        <p class="card-organization">${escapeHtml(project.organization)}</p>
        <h3 class="card-title">${escapeHtml(project.title)}</h3>
        <p class="card-description">${escapeHtml(project.description)}</p>
        <div class="card-details">
          <span class="card-detail">${icon('pin')}${escapeHtml(project.location)}</span>
          <span class="card-detail">${icon('clock')}${escapeHtml(project.commitment)}</span>
        </div>
        <div class="card-footer">
          <span class="card-date">${escapeHtml(project.date)}</span>
          <button class="details-button" type="button" data-details="${escapeHtml(project.id)}">Project details <span aria-hidden="true">↗</span></button>
        </div>
      </div>
    </article>`;
}

function updateSavedCount() {
  savedCount.textContent = String(savedProjects.length);
  savedCountInline.textContent = String(savedProjects.length);
}

function renderProjects() {
  const matches = matchingProjects();
  grid.innerHTML = matches.map(createProjectCard).join('');
  grid.hidden = matches.length === 0;
  emptyState.hidden = matches.length > 0;
  resultsCount.innerHTML = `<strong>${matches.length}</strong> ${matches.length === 1 ? 'project' : 'projects'}${activeView === 'saved' ? ' saved by you' : ''}`;

  if (activeView === 'saved' && matches.length === 0) {
    emptyState.querySelector('h3').textContent = 'Your list starts with one good idea.';
    emptyState.querySelector('p').textContent = 'Save any project that catches your eye and it will show up here.';
    document.querySelector('#reset-search').textContent = 'Browse all projects';
  } else {
    emptyState.querySelector('h3').textContent = 'No projects found this time.';
    emptyState.querySelector('p').textContent = 'Try another search or clear a filter to see what’s happening nearby.';
    document.querySelector('#reset-search').textContent = 'See every project';
  }

  updateSavedCount();
}

function setSearch(keyword, location) {
  currentSearch = { keyword: keyword.trim(), location: location.trim() };
  searchMessage.textContent = '';
  renderProjects();
  document.querySelector('#opportunities').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function toggleSaved(id) {
  const project = projects.find((item) => item.id === id);
  if (!project) {
    showToast('That project could not be found.');
    return;
  }

  const wasSaved = savedProjects.includes(id);
  const previousSaved = savedProjects;
  savedProjects = wasSaved
    ? savedProjects.filter((savedId) => savedId !== id)
    : [...savedProjects, id];

  if (!writeSavedProjects()) {
    savedProjects = previousSaved;
    renderProjects();
    return;
  }

  showToast(wasSaved ? 'Removed from your saved projects.' : 'Saved on this device for later.');
  renderProjects();

  if (dialog.open && currentProjectId === id) {
    updateDialogSaveButton();
  }
}

function updateDialogSaveButton() {
  const button = document.querySelector('#dialog-save');
  const isSaved = savedProjects.includes(currentProjectId);
  button.textContent = isSaved ? 'Remove from saved projects' : 'Save this project';
  button.setAttribute('aria-pressed', String(isSaved));
}

function openDetails(id) {
  const project = projects.find((item) => item.id === id);
  if (!project) {
    showToast('That project could not be found.');
    return;
  }

  currentProjectId = id;
  const art = categoryArt[project.category];
  const dialogArt = document.querySelector('#dialog-art');
  dialogArt.className = `dialog-art ${artColors[project.category]}`;
  dialogArt.innerHTML = `<svg class="art-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true">${art}</svg>`;
  document.querySelector('#dialog-category').textContent = `${project.category} · ${project.remote ? 'Remote' : 'In person'}`;
  document.querySelector('#dialog-title').textContent = project.title;
  document.querySelector('#dialog-organization').textContent = `A sample project by ${project.organization}`;
  document.querySelector('#dialog-description').textContent = project.description;
  document.querySelector('#dialog-location').textContent = project.location;
  document.querySelector('#dialog-time').textContent = project.commitment;
  document.querySelector('#dialog-date').textContent = project.date;
  updateDialogSaveButton();
  dialog.showModal();
  document.body.classList.add('dialog-open');
}

function selectView(view) {
  activeView = view;
  document.querySelectorAll('.filter-tab').forEach((button) => {
    const isSelected = button.dataset.view === view;
    button.classList.toggle('is-selected', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
  });
  renderProjects();
}

document.querySelectorAll('.category-chip').forEach((button) => {
  button.addEventListener('click', () => {
    activeCategory = button.dataset.category;
    document.querySelectorAll('.category-chip').forEach((chip) => {
      const isSelected = chip === button;
      chip.classList.toggle('is-selected', isSelected);
      chip.setAttribute('aria-pressed', String(isSelected));
    });
    renderProjects();
  });
});

document.querySelectorAll('.filter-tab').forEach((button) => {
  button.addEventListener('click', () => selectView(button.dataset.view));
});

document.querySelectorAll('[data-open-saved]').forEach((link) => {
  link.addEventListener('click', () => selectView('saved'));
});

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const keyword = keywordInput.value;
  const location = locationInput.value;
  if (!keyword.trim() && !location.trim()) {
    searchMessage.textContent = 'Add an activity or a place to start searching.';
    keywordInput.focus();
    return;
  }
  setSearch(keyword, location);
});

sortSelect.addEventListener('change', renderProjects);

document.querySelector('#clear-filters').addEventListener('click', () => {
  currentSearch = { keyword: '', location: '' };
  keywordInput.value = '';
  locationInput.value = '';
  activeCategory = 'All';
  sortSelect.value = 'recommended';
  document.querySelectorAll('.category-chip').forEach((button) => {
    const isSelected = button.dataset.category === 'All';
    button.classList.toggle('is-selected', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
  });
  selectView('all');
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
  if (currentProjectId) toggleSaved(currentProjectId);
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
renderProjects();
