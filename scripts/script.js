const STORAGE_KEY = 'connections-community-desk-v1';
const backendSettings = window.CONNECTIONS_BACKEND || {};
const backendConfigured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(backendSettings.supabaseUrl || '')
  && typeof backendSettings.supabasePublishableKey === 'string'
  && backendSettings.supabasePublishableKey.length > 20;
let backendClient = null;
let backendLoadError = null;
let cloudMode = false;
let backendReady = false;
let backendDataError = false;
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

function localDateAfter(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const sampleProjects = [
  {
    id: 'community-garden',
    title: 'Grow a neighborhood garden',
    organization: 'The Oak Street Garden Crew',
    location: 'Alexandria, VA',
    remote: false,
    category: 'Environment',
    hours: 2,
    capacity: 14,
    date: localDateAfter(6),
    time: '09:00',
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
    capacity: 18,
    date: localDateAfter(9),
    time: '10:00',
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
    capacity: 10,
    date: localDateAfter(12),
    time: '16:00',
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
    capacity: 20,
    date: localDateAfter(14),
    time: '08:30',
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
    capacity: 8,
    date: localDateAfter(18),
    time: '13:00',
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
    capacity: 12,
    date: localDateAfter(20),
    time: '11:30',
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
    capacity: 16,
    date: localDateAfter(23),
    time: '15:00',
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
    capacity: 10,
    date: localDateAfter(27),
    time: '10:30',
    description: 'Welcome new community members, share local tips, and help people find their people.'
  }
];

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
const projectForm = document.querySelector('#project-form');
const projectFormMessage = document.querySelector('#project-form-message');
const rosterProject = document.querySelector('#roster-project');
const rosterBody = document.querySelector('#volunteer-roster');
const authDialog = document.querySelector('#auth-dialog');
const authMessage = document.querySelector('#auth-message');
const authSigninForm = document.querySelector('#auth-signin-form');
const authSignupForm = document.querySelector('#auth-signup-form');
const authResetForm = document.querySelector('#auth-reset-form');
const authUpdatePasswordForm = document.querySelector('#auth-update-password-form');
const authDialogClose = authDialog.querySelector('.dialog-close');
let currentUser = null;
let currentProfile = null;
let currentOrganization = null;
let currentOrganizationApplication = null;
let activeCategory = 'All';
let activeView = 'all';
let currentSearch = { keyword: '', location: '' };
let currentProjectId = null;
let toastTimer;
let authMode = 'signin';
let passwordRecovery = false;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
}

function reportBackendError(error, fallback) {
  const message = error && typeof error.message === 'string' ? error.message : fallback;
  showToast(message || fallback);
}

function showBackendLoadError(error, fallback) {
  const message = error && typeof error.message === 'string' ? error.message : fallback;
  const backendErrorMessage = document.querySelector('#backend-error-message');
  if (!cloudMode || !backendErrorMessage) return;
  backendDataError = true;
  backendErrorMessage.hidden = false;
  backendErrorMessage.textContent = /column .*description does not exist/i.test(message)
    ? 'Live projects could not load because the database is missing the organization description migration. Apply supabase-account-experience-migration.sql in the Supabase SQL Editor, then reload.'
    : `Live data could not be loaded. Check the Supabase setup and reload. ${message || fallback}`;
  document.querySelector('#storage-badge').textContent = 'SUPABASE · ERROR';
  showToast(message || fallback);
}

function isManagedProject(project) {
  return !cloudMode || Boolean(currentOrganization && project.organizationId === currentOrganization.id);
}

function managedProjects() {
  return cloudMode ? appState.projects.filter(isManagedProject) : appState.projects;
}

function renderMemberDashboard() {
  if (!currentUser || !currentProfile || currentProfile.account_type !== 'volunteer') return;
  const registrations = appState.registrations
    .filter((registration) => registration.userId === currentUser.id)
    .sort((first, second) => {
      if (first.attended !== second.attended) return first.attended ? -1 : 1;
      const firstProject = appState.projects.find((project) => project.id === first.projectId);
      const secondProject = appState.projects.find((project) => project.id === second.projectId);
      const dateOrder = (firstProject ? firstProject.date : '').localeCompare(secondProject ? secondProject.date : '');
      return first.attended ? -dateOrder : dateOrder;
    });
  const attendedRegistrations = registrations.filter((registration) => registration.attended);
  const verifiedHours = attendedRegistrations.reduce((total, registration) => {
    const project = appState.projects.find((item) => item.id === registration.projectId);
    return total + (project ? Number(project.hours) || 0 : 0);
  }, 0);
  document.querySelector('#volunteer-hours').textContent = formatHours(verifiedHours);
  document.querySelector('#volunteer-attended').textContent = String(new Set(attendedRegistrations.map((registration) => registration.projectId)).size);
  document.querySelector('#volunteer-signups').textContent = String(registrations.filter((registration) => !registration.attended && registration.status !== 'waitlist').length);
  document.querySelector('#volunteer-waitlist').textContent = String(registrations.filter((registration) => !registration.attended && registration.status === 'waitlist').length);
  const list = document.querySelector('#volunteer-project-list');
  if (!registrations.length) {
    list.innerHTML = '<p class="dashboard-empty">No volunteer activity yet. Browse the listings to find a project.</p>';
    return;
  }

  list.innerHTML = registrations.map((registration) => {
    const project = appState.projects.find((item) => item.id === registration.projectId);
    const status = registration.attended ? 'Attended' : registration.status === 'waitlist' ? 'Waitlisted' : 'Registered';
    const hours = project ? Number(project.hours) || 0 : 0;
    return `<article class="dashboard-project">
      <div>
        <span class="managed-category">${status}</span>
        <h4>${escapeHtml(project ? project.title : 'Community project')}</h4>
        <p>${escapeHtml(project ? `${project.organization} · ${formatDate(project.date)} · ${project.location}` : 'Project details are no longer available.')}</p>
        ${hours ? `<span class="dashboard-project-hours">${formatHours(hours)} ${registration.attended ? 'verified' : 'planned'}</span>` : ''}
      </div>
      ${!registration.attended
        ? `<button class="mini-button mini-danger" type="button" data-volunteer-cancel="${escapeHtml(registration.id)}">Cancel sign-up</button>`
        : ''}
    </article>`;
  }).join('');
}

function updateAccountUI() {
  const accountButton = document.querySelector('#account-button');
  const authForms = document.querySelector('#auth-forms');
  const authAccount = document.querySelector('#auth-account');
  const authConfigNote = document.querySelector('#auth-config-note');
  const organizerWorkspace = document.querySelector('#organizer-workspace');
  const organizerSection = document.querySelector('#organizer');
  const organizerNavLink = document.querySelector('#organizer-nav-link');
  const managementReport = document.querySelector('#management-report');
  const organizerStatus = document.querySelector('#organizer-status');
  const projectOrganization = document.querySelector('#project-organization');
  const storageBadge = document.querySelector('#storage-badge');
  const memberDashboard = document.querySelector('#member-dashboard');
  const isOrganizationAccount = Boolean(currentProfile && currentProfile.account_type === 'organization');

  accountButton.textContent = currentUser
    ? `Hi, ${currentProfile ? currentProfile.display_name.split(' ')[0] : 'account'}`
    : 'Sign in';
  document.querySelector('#auth-title').textContent = passwordRecovery ? 'Choose a new password.' : currentUser ? 'Your account.' : 'Welcome in.';
  document.querySelector('#auth-intro').textContent = passwordRecovery
    ? 'Set a new password for your Connections account.'
    : currentUser
    ? 'Your Connections account and community activity.'
    : 'Sign in to join projects or manage your organization.';
  authForms.hidden = !cloudMode || Boolean(backendLoadError) || (Boolean(currentUser) && !passwordRecovery);
  authAccount.hidden = !currentUser || passwordRecovery;
  authConfigNote.hidden = cloudMode && !backendLoadError;
  if (backendLoadError) {
    authConfigNote.textContent = 'The Supabase client could not load. Check your internet connection and reload; live sign-ups are unavailable until it reconnects.';
  }
  memberDashboard.hidden = !cloudMode || !currentUser || !currentProfile;
  document.querySelector('#volunteer-dashboard').hidden = !currentUser || !currentProfile || isOrganizationAccount;
  document.querySelector('#volunteer-preferences-panel').hidden = !currentUser || !currentProfile || isOrganizationAccount;
  document.querySelector('#organization-dashboard').hidden = !currentUser || !isOrganizationAccount;
  organizerNavLink.hidden = !currentOrganization;
  organizerSection.hidden = !currentOrganization;

  if (currentUser) {
    const accountType = currentProfile ? currentProfile.account_type : 'member';
    const organizationText = currentOrganization
      ? `${currentOrganization.name} · approved`
      : accountType === 'organization' && currentOrganizationApplication
        ? `${currentOrganizationApplication.name} · ${currentOrganizationApplication.status}`
        : accountType === 'organization' ? 'Organization application' : 'Volunteer account';
    document.querySelector('#auth-account-summary').textContent = `${currentProfile ? currentProfile.display_name : currentUser.email} · ${organizationText}`;
    const firstName = currentProfile ? currentProfile.display_name.split(' ')[0] : 'there';
    document.querySelector('#member-dashboard-title').textContent = isOrganizationAccount
      ? `Welcome, ${firstName}.`
      : `Welcome back, ${firstName}.`;
    document.querySelector('#member-dashboard-intro').textContent = isOrganizationAccount
      ? 'Manage your organization profile and community projects.'
      : 'Review your registrations and browse available volunteer projects.';
    if (isOrganizationAccount) {
      const organization = currentOrganizationApplication;
      const isApproved = Boolean(currentOrganization);
      const isSuspended = organization && (organization.status === 'suspended' || organization.memberStatus === 'suspended');
      document.querySelector('#organization-approval-status').textContent = isApproved ? 'APPROVED' : isSuspended ? 'SUSPENDED' : 'PENDING REVIEW';
      document.querySelector('#organization-dashboard-status').textContent = isApproved
        ? 'Your organization is approved. A clear profile helps volunteers understand your work.'
        : isSuspended
          ? 'Organization access is suspended. Contact the site administrator if you think this is a mistake.'
          : 'Verify your email using the link from Connections, then wait for the site administrator to review your application. Project management unlocks after approval.';
      document.querySelector('#organization-profile-description').value = organization ? organization.description || '' : '';
    } else if (currentProfile) {
      document.querySelectorAll('input[name="profile-interest"]').forEach((input) => {
        input.checked = (currentProfile.volunteer_interests || []).includes(input.value);
      });
      document.querySelector('#profile-volunteer-mode').value = currentProfile.volunteer_mode || 'any';
    }
  }

  if (cloudMode) {
    storageBadge.textContent = backendDataError
      ? 'SUPABASE · ERROR'
      : backendReady ? 'SUPABASE · LIVE' : 'SUPABASE · CONNECTING';
    document.querySelector('#footer-mode-label').textContent = 'Community volunteer platform · hosted data';
    document.querySelector('#report-footnote').textContent = 'Volunteer accounts, organization projects, and sign-ups are stored in Supabase. Saved projects remain in this browser.';
    document.querySelector('.demo-note').textContent = 'Live project listings are provided by approved community organizations.';
    document.querySelector('#signup-help').textContent = 'Sign in with a volunteer account to register. Your organization will receive your name and email.';
    document.querySelector('#demo-signup-fields').hidden = true;
    document.querySelector('#dialog-disclaimer').textContent = 'Check with the organization for current details before attending.';
    const canManage = Boolean(currentOrganization);
    organizerWorkspace.hidden = !canManage;
    managementReport.hidden = !canManage;
    organizerStatus.hidden = canManage;
    if (!currentUser) {
      organizerStatus.textContent = 'Sign in with an approved organization account to create projects and manage volunteer rosters.';
    } else if (currentProfile && currentProfile.account_type === 'organization' && !currentOrganization) {
      organizerStatus.textContent = 'Verify your email using the link from Connections, then wait for the site administrator to review your organization application. Project management becomes available after approval.';
    } else if (!currentProfile || currentProfile.account_type !== 'organization') {
      organizerStatus.textContent = 'The organizer desk is for approved organization accounts. Volunteer accounts can browse projects and join a shift.';
    }
    projectOrganization.readOnly = true;
    projectOrganization.value = currentOrganization ? currentOrganization.name : '';
    renderMemberDashboard();
  } else {
    storageBadge.textContent = 'LOCAL · PRIVATE';
    document.querySelector('#footer-mode-label').textContent = 'A standalone community-project demo';
    document.querySelector('.demo-note').textContent = 'These are sample projects for this standalone demo. Details are examples, not live event listings.';
    document.querySelector('#demo-signup-fields').hidden = false;
    organizerWorkspace.hidden = false;
    managementReport.hidden = false;
    organizerStatus.hidden = true;
    projectOrganization.readOnly = false;
    document.querySelector('#report-footnote').textContent = 'All data is stored in this browser only. Sample projects are examples; locally added project and volunteer data stays on this device.';
    document.querySelector('#signup-help').textContent = 'Your sign-up stays in this browser; this demo doesn’t send your details anywhere.';
    document.querySelector('#dialog-disclaimer').textContent = 'Sample project only. Check with the group for current details.';
  }
}

function showAuthMode(mode) {
  authMode = mode;
  authSigninForm.hidden = mode !== 'signin';
  authSignupForm.hidden = mode !== 'signup';
  authResetForm.hidden = mode !== 'reset';
  authUpdatePasswordForm.hidden = mode !== 'update-password';
  document.querySelector('#auth-title').textContent = mode === 'signup'
    ? 'Create your account.'
    : mode === 'reset'
      ? 'Reset your password.'
      : mode === 'update-password'
        ? 'Choose a new password.'
        : currentUser ? 'Your account.' : 'Welcome in.';
  document.querySelector('#auth-intro').textContent = mode === 'signup'
    ? 'Tell us a little about yourself to get started.'
    : mode === 'reset'
      ? 'We’ll email you a secure link to choose a new password.'
      : mode === 'update-password'
        ? 'Set a new password for your Connections account.'
        : currentUser
          ? 'Your Connections account and community activity.'
          : 'Sign in to join projects or manage your organization.';
  authMessage.textContent = '';
}

function getAuthRedirectUrl() {
  return new URL('../', window.location.href).href;
}

function openAuthDialog(mode) {
  if (!cloudMode) {
    showAuthMode('signin');
    authMessage.textContent = backendLoadError
      ? 'The account service could not be loaded. Check your internet connection and reload.'
      : '';
    authDialog.showModal();
    return;
  }
  showAuthMode(mode || (currentUser ? 'account' : 'signin'));
  if (currentUser) {
    document.querySelector('#auth-forms').hidden = true;
    document.querySelector('#auth-account').hidden = false;
  }
  authDialog.showModal();
}

async function loadCloudState() {
  const savedIds = appState.savedIds;
  if (!currentUser) {
    currentProfile = null;
    currentOrganization = null;
    currentOrganizationApplication = null;
    appState = { projects: [], registrations: [], savedIds };
  } else {
    const profileResult = await backendClient.from('profiles')
      .select('id, display_name, email, account_type, volunteer_interests, volunteer_mode')
      .eq('id', currentUser.id)
      .single();
    if (profileResult.error) throw profileResult.error;
    currentProfile = profileResult.data;

    const membershipResult = await backendClient.from('organization_members')
      .select('organization_id, member_role, status, organization:organizations(id, name, description, status)')
      .eq('user_id', currentUser.id);
    if (membershipResult.error) throw membershipResult.error;
    const organizationMembership = membershipResult.data.find((membership) => membership.organization);
    currentOrganizationApplication = organizationMembership
      ? { ...organizationMembership.organization, memberStatus: organizationMembership.status }
      : null;
    const activeMembership = membershipResult.data.find((membership) =>
      membership.status === 'active'
      && membership.organization
      && membership.organization.status === 'approved');
    currentOrganization = activeMembership
      ? { ...activeMembership.organization, memberRole: activeMembership.member_role }
      : null;
  }

  const projectResult = await backendClient.from('projects')
    .select('id, organization_id, title, category, location, date, time, hours, capacity, description, status, organization:organizations(name, description)')
    .order('date', { ascending: true });
  if (projectResult.error) throw projectResult.error;

  const countResult = await backendClient.rpc('get_project_signup_counts');
  if (countResult.error) throw countResult.error;
  const counts = new Map(countResult.data.map((item) => [item.project_id, item]));
  const projects = projectResult.data.map((project) => {
    const projectCounts = counts.get(project.id) || {};
    return {
      id: project.id,
      organizationId: project.organization_id,
      title: project.title,
      organization: project.organization ? project.organization.name : 'Community organization',
      organizationDescription: project.organization ? project.organization.description || '' : '',
      category: project.category,
      location: project.location,
      remote: /^(remote|online|virtual)$/i.test(project.location),
      date: project.date,
      time: project.time.slice(0, 5),
      hours: Number(project.hours),
      capacity: Number(project.capacity),
      description: project.description,
      status: project.status,
      confirmedCount: Number(projectCounts.registered_count || 0),
      waitlistCount: Number(projectCounts.waitlist_count || 0)
    };
  });

  let registrations = [];
  if (currentUser) {
    const registrationResult = await backendClient.from('registrations')
      .select('id, project_id, user_id, status, attended, profile:profiles(display_name, email)');
    if (registrationResult.error) throw registrationResult.error;
    registrations = registrationResult.data.map((registration) => ({
      id: registration.id,
      projectId: registration.project_id,
      userId: registration.user_id,
      name: registration.profile ? registration.profile.display_name : 'Volunteer',
      email: registration.profile ? registration.profile.email : '',
      status: registration.status,
      attended: registration.attended
    }));
  }

  appState = { projects, registrations, savedIds };
  backendReady = true;
  backendDataError = false;
  document.querySelector('#backend-error-message').hidden = true;
  document.querySelector('#backend-error-message').textContent = '';
  renderAll();
  updateAccountUI();
}

async function refreshCloudState() {
  if (!cloudMode) return;
  try {
    await loadCloudState();
  } catch (error) {
    showBackendLoadError(error, 'Could not load live project data.');
    throw error;
  }
}

async function handleAuthState(session, event) {
  currentUser = session ? session.user : null;
  if (event === 'PASSWORD_RECOVERY') {
    passwordRecovery = true;
    showAuthMode('update-password');
  } else if (!session) {
    passwordRecovery = false;
  }
  try {
    await loadCloudState();
    if (event === 'PASSWORD_RECOVERY') {
      if (!authDialog.open) authDialog.showModal();
      authMessage.textContent = 'Choose a new password for your account.';
    } else if (currentUser) {
      authMessage.textContent = currentProfile.account_type === 'organization' && !currentOrganization
        ? 'You’re signed in. Verify your email if you have not already; the site administrator must review your organization application before organizer tools are available.'
        : 'You’re signed in.';
    } else {
      authMessage.textContent = '';
    }
  } catch (error) {
    showBackendLoadError(error, 'Could not load your account data.');
    updateAccountUI();
  }
}

function isProject(value) {
  return value && typeof value.id === 'string'
    && typeof value.title === 'string'
    && typeof value.organization === 'string'
    && typeof value.location === 'string'
    && ['Food', 'Education', 'Environment', 'Community'].includes(value.category)
    && Number.isFinite(Number(value.hours))
    && Number.isFinite(Number(value.capacity))
    && typeof value.date === 'string'
    && typeof value.time === 'string'
    && typeof value.description === 'string';
}

function isRegistration(value) {
  return value && typeof value.id === 'string'
    && typeof value.projectId === 'string'
    && typeof value.name === 'string'
    && typeof value.email === 'string'
    && ['registered', 'waitlist'].includes(value.status)
    && typeof value.attended === 'boolean';
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (cloudMode) {
      if (!raw) return { projects: [], registrations: [], savedIds: [] };
      const saved = JSON.parse(raw);
      return {
        projects: [],
        registrations: [],
        savedIds: Array.isArray(saved.savedIds) ? saved.savedIds.filter((id) => typeof id === 'string') : []
      };
    }
    if (!raw) return { projects: sampleProjects, registrations: [], savedIds: [] };

    const stored = JSON.parse(raw);
    if (!stored || !Array.isArray(stored.projects) || !Array.isArray(stored.registrations) || !Array.isArray(stored.savedIds)) {
      throw new Error('Stored Connections data has an invalid structure.');
    }

    const projects = stored.projects.filter(isProject);
    const projectIds = new Set(projects.map((project) => project.id));
    return {
      projects,
      registrations: stored.registrations.filter((registration) => isRegistration(registration) && projectIds.has(registration.projectId)),
      savedIds: stored.savedIds.filter((id) => typeof id === 'string' && projectIds.has(id))
    };
  } catch (error) {
    showToast('Saved data could not be loaded. The sample projects are still available.');
    return { projects: sampleProjects, registrations: [], savedIds: [] };
  }
}

let appState = loadState();

function persistState() {
  try {
    const storedState = cloudMode
      ? { projects: [], registrations: [], savedIds: appState.savedIds }
      : appState;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedState));
    return true;
  } catch (error) {
    showToast('Your browser could not save this change. Check its storage settings.');
    return false;
  }
}

function commitState(change) {
  const previousState = appState;
  appState = JSON.parse(JSON.stringify(appState));
  change(appState);
  if (!persistState()) {
    // Keep the last saved data visible if this browser cannot persist the draft.
    appState = previousState;
    renderAll();
    return false;
  }
  renderAll();
  return true;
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

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T12:00:00`);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(value) {
  if (!/^\d{2}:\d{2}$/.test(value)) return value;
  const [hours, minutes] = value.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function formatHours(value) {
  return `${Number(value)} ${Number(value) === 1 ? 'hour' : 'hours'}`;
}

function icon(name) {
  const paths = {
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"></path><circle cx="12" cy="10" r="2.2"></circle>',
    clock: '<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7v5l3.4 2"></path>',
    bookmark: '<path d="M5 5.5h14v16l-7-4-7 4v-16Z"></path>'
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
}

function projectSignups(projectId) {
  return appState.registrations.filter((registration) => registration.projectId === projectId);
}

function confirmedSignups(projectId) {
  return projectSignups(projectId).filter((registration) => registration.status === 'registered');
}

function confirmedSignupCount(projectId) {
  const project = appState.projects.find((item) => item.id === projectId);
  return cloudMode && project ? project.confirmedCount : confirmedSignups(projectId).length;
}

function waitlistSignupCount(projectId) {
  const project = appState.projects.find((item) => item.id === projectId);
  return cloudMode && project ? project.waitlistCount : projectSignups(projectId).filter((registration) => registration.status === 'waitlist').length;
}

function matchingProjects() {
  const keyword = currentSearch.keyword.toLocaleLowerCase();
  const location = currentSearch.location.toLocaleLowerCase();
  const matches = appState.projects.filter((project) => {
    if (cloudMode && project.date < localDateAfter(0)) return false;
    const searchableText = [
      project.title,
      project.organization,
      project.category,
      project.description,
      project.location,
      formatDate(project.date),
      project.remote ? 'online remote virtual home' : ''
    ].join(' ').toLocaleLowerCase();
    const matchesKeyword = !keyword || searchableText.includes(keyword);
    const matchesLocation = !location
      || project.location.toLocaleLowerCase().includes(location)
      || (project.remote && /remote|online|virtual|home/i.test(location));
    const matchesCategory = activeCategory === 'All' || project.category === activeCategory;
    const matchesView = activeView !== 'saved' || appState.savedIds.includes(project.id);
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
  const isSaved = appState.savedIds.includes(project.id);
  const art = categoryArt[project.category];
  const openSpots = Math.max(0, Number(project.capacity) - confirmedSignupCount(project.id));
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
          <span class="card-detail">${icon('clock')}${formatHours(project.hours)} per volunteer</span>
        </div>
        <div class="card-footer">
          <span class="card-date">${escapeHtml(formatDate(project.date))} · ${escapeHtml(formatTime(project.time))} · ${openSpots} spots</span>
          <button class="details-button" type="button" data-details="${escapeHtml(project.id)}">Join project</button>
        </div>
      </div>
    </article>`;
}

function updateSavedCount() {
  savedCount.textContent = String(appState.savedIds.length);
  savedCountInline.textContent = String(appState.savedIds.length);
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

function renderManagementProjects() {
  const list = document.querySelector('#management-project-list');
  const projects = managedProjects();
  document.querySelector('#managed-project-count').textContent = `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`;

  if (!projects.length) {
    list.innerHTML = '<p class="management-empty">No projects yet. Use the form to add your first one.</p>';
    return;
  }

  list.innerHTML = projects.map((project) => {
    const registered = confirmedSignupCount(project.id);
    const waitlisted = waitlistSignupCount(project.id);
    return `
      <article class="managed-project">
        <div class="managed-project-copy">
          <span class="managed-category">${escapeHtml(project.category)}${project.remote ? ' · Remote' : ''}</span>
          <h4>${escapeHtml(project.title)}</h4>
          <p>${escapeHtml(project.organization)} · ${escapeHtml(formatDate(project.date))}, ${escapeHtml(formatTime(project.time))}</p>
          <span class="managed-capacity">${registered}/${Number(project.capacity)} spots filled${waitlisted ? ` · ${waitlisted} waitlisted` : ''}</span>
        </div>
        <div class="managed-actions">
          <button class="mini-button" type="button" data-project-edit="${escapeHtml(project.id)}">Edit</button>
          <button class="mini-button" type="button" data-project-manage="${escapeHtml(project.id)}">Roster</button>
          <button class="mini-button mini-danger" type="button" data-project-delete="${escapeHtml(project.id)}" aria-label="Delete ${escapeHtml(project.title)}">Delete</button>
        </div>
      </article>`;
  }).join('');
}

function renderRoster() {
  const selectedId = rosterProject.value;
  const projects = managedProjects();
  rosterProject.innerHTML = projects.length
    ? projects.map((project) => `<option value="${escapeHtml(project.id)}">${escapeHtml(project.title)}</option>`).join('')
    : '<option value="">No projects yet</option>';
  if (projects.some((project) => project.id === selectedId)) rosterProject.value = selectedId;

  const projectId = rosterProject.value;
  const registrations = projectId ? projectSignups(projectId) : [];
  document.querySelector('#roster-empty').hidden = registrations.length > 0;
  rosterBody.innerHTML = registrations.map((registration) => {
    const isWaitlisted = registration.status === 'waitlist';
    const status = isWaitlisted ? 'Waitlisted' : (registration.attended ? 'Checked in' : 'Registered');
    const action = isWaitlisted
      ? `<button class="mini-button" type="button" data-registration-promote="${escapeHtml(registration.id)}">Promote</button>`
      : `<button class="mini-button" type="button" data-registration-attendance="${escapeHtml(registration.id)}">${registration.attended ? 'Undo check-in' : 'Check in'}</button>`;
    return `<tr>
      <td><strong>${escapeHtml(registration.name)}</strong><span class="table-subtext">${escapeHtml(registration.email)}</span></td>
      <td><span class="status-pill${isWaitlisted ? ' status-waitlist' : ''}">${status}</span></td>
      <td>${registration.attended ? 'Present' : 'Not checked in'}</td>
      <td class="row-actions">${action}<button class="mini-button mini-danger" type="button" data-registration-remove="${escapeHtml(registration.id)}" aria-label="Remove ${escapeHtml(registration.name)}">Remove</button></td>
    </tr>`;
  }).join('');
}

function renderReport() {
  const projects = managedProjects();
  const projectIds = new Set(projects.map((project) => project.id));
  const registrations = appState.registrations.filter((registration) => projectIds.has(registration.projectId));
  const confirmed = registrations.filter((registration) => registration.status === 'registered');
  const attended = confirmed.filter((registration) => registration.attended);
  // Only checked-in volunteers count toward completed service hours.
  const servedHours = attended.reduce((total, registration) => {
    const project = appState.projects.find((item) => item.id === registration.projectId);
    return total + (project ? Number(project.hours) : 0);
  }, 0);
  const attendanceRate = confirmed.length ? Math.round((attended.length / confirmed.length) * 100) : 0;

  document.querySelector('#stat-projects').textContent = String(projects.length);
  document.querySelector('#stat-signups').textContent = String(registrations.length);
  document.querySelector('#stat-attended').textContent = String(attended.length);
  document.querySelector('#stat-hours').textContent = String(servedHours);
  document.querySelector('#report-projects').textContent = String(projects.length);
  document.querySelector('#report-signups').textContent = String(registrations.length);
  document.querySelector('#report-attendance-rate').textContent = `${attendanceRate}%`;
  document.querySelector('#report-hours').textContent = String(servedHours);

  const rows = projects.map((project) => {
    const projectRegistrations = projectSignups(project.id);
    const projectConfirmed = projectRegistrations.filter((registration) => registration.status === 'registered');
    const projectAttended = projectConfirmed.filter((registration) => registration.attended);
    const hours = projectAttended.length * Number(project.hours);
    return `<tr>
      <th scope="row">${escapeHtml(project.title)}<span class="table-subtext">${escapeHtml(project.organization)}</span></th>
      <td>${escapeHtml(formatDate(project.date))}<span class="table-subtext">${escapeHtml(formatTime(project.time))}</span></td>
      <td>${confirmedSignupCount(project.id)}/${Number(project.capacity)}</td>
      <td>${cloudMode ? project.confirmedCount + project.waitlistCount : projectRegistrations.length}</td>
      <td>${projectAttended.length}</td>
      <td>${hours}</td>
    </tr>`;
  });
  document.querySelector('#report-rows').innerHTML = rows.length
    ? rows.join('')
    : '<tr><td colspan="6">Add a project to begin your impact report.</td></tr>';
}

function renderAll() {
  renderProjects();
  renderManagementProjects();
  renderRoster();
  renderReport();
}

function setProjectFormMode(isEditing) {
  document.querySelector('#project-form-title').textContent = isEditing ? 'Edit community project' : 'Add a community project';
  document.querySelector('#project-form-submit').innerHTML = isEditing
    ? 'Save changes'
    : 'Add project <span aria-hidden="true">+</span>';
  document.querySelector('#cancel-project-edit').hidden = !isEditing;
}

function resetProjectForm() {
  projectForm.reset();
  document.querySelector('#project-id').value = '';
  document.querySelector('#project-date').min = localDateAfter(0);
  document.querySelector('#project-hours').value = '2';
  document.querySelector('#project-capacity').value = '12';
  projectFormMessage.textContent = '';
  setProjectFormMode(false);
}

function editProject(id) {
  const project = appState.projects.find((item) => item.id === id);
  if (!project) {
    showToast('That project could not be found.');
    return;
  }

  document.querySelector('#project-id').value = project.id;
  document.querySelector('#project-date').min = project.date;
  document.querySelector('#project-name').value = project.title;
  document.querySelector('#project-organization').value = currentOrganization
    ? currentOrganization.name
    : project.organization;
  document.querySelector('#project-category').value = project.category;
  document.querySelector('#project-location').value = project.location;
  document.querySelector('#project-date').value = project.date;
  document.querySelector('#project-time').value = project.time;
  document.querySelector('#project-hours').value = String(project.hours);
  document.querySelector('#project-capacity').value = String(project.capacity);
  document.querySelector('#project-description').value = project.description;
  projectFormMessage.textContent = '';
  setProjectFormMode(true);
  document.querySelector('#project-name').focus();
}

function openDetails(id) {
  const project = appState.projects.find((item) => item.id === id);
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
  document.querySelector('#dialog-organization').textContent = `A community project by ${project.organization}`;
  const organizationDescription = document.querySelector('#dialog-organization-description');
  organizationDescription.textContent = project.organizationDescription || '';
  organizationDescription.hidden = !project.organizationDescription;
  document.querySelector('#dialog-description').textContent = project.description;
  document.querySelector('#dialog-location').textContent = project.location;
  document.querySelector('#dialog-time').textContent = `${formatHours(project.hours)} per volunteer`;
  document.querySelector('#dialog-date').textContent = `${formatDate(project.date)} · ${formatTime(project.time)}`;
  updateDialogAvailability();
  document.querySelector('#signup-message').textContent = '';
  document.querySelector('#signup-form').reset();
  updateDialogSaveButton();
  dialog.showModal();
  document.body.classList.add('dialog-open');
}

function updateDialogAvailability() {
  const project = appState.projects.find((item) => item.id === currentProjectId);
  if (!project) return;
  const places = Math.max(0, Number(project.capacity) - confirmedSignupCount(project.id));
  document.querySelector('#dialog-availability').textContent = places ? `${places} open` : 'Full · waitlist open';
}

function updateDialogSaveButton() {
  const button = document.querySelector('#dialog-save');
  const isSaved = appState.savedIds.includes(currentProjectId);
  button.textContent = isSaved ? 'Remove from saved projects' : 'Save this project';
  button.setAttribute('aria-pressed', String(isSaved));
}

function toggleSaved(id) {
  const project = appState.projects.find((item) => item.id === id);
  if (!project) {
    showToast('That project could not be found.');
    return;
  }

  const isSaved = appState.savedIds.includes(id);
  const saved = commitState((state) => {
    state.savedIds = isSaved
      ? state.savedIds.filter((savedId) => savedId !== id)
      : [...state.savedIds, id];
  });
  if (!saved) return;

  showToast(isSaved ? 'Removed from your saved projects.' : 'Saved on this device for later.');
  if (dialog.open && currentProjectId === id) updateDialogSaveButton();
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

function validateProjectForm() {
  const title = document.querySelector('#project-name').value.trim();
  const organization = document.querySelector('#project-organization').value.trim();
  const location = document.querySelector('#project-location').value.trim();
  const description = document.querySelector('#project-description').value.trim();
  const capacity = Number(document.querySelector('#project-capacity').value);
  const hours = Number(document.querySelector('#project-hours').value);

  if (title.length < 5 || organization.length < 2 || location.length < 2 || description.length < 20) {
    projectFormMessage.textContent = 'Please replace blank spaces with useful project details.';
    return false;
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 250 || !Number.isFinite(hours) || hours < 0.5 || hours > 12) {
    projectFormMessage.textContent = 'Enter 1–250 volunteer spots and a time commitment from 0.5–12 hours.';
    return false;
  }

  const editingId = document.querySelector('#project-id').value;
  const confirmed = editingId ? confirmedSignupCount(editingId) : 0;
  if (capacity < confirmed) {
    projectFormMessage.textContent = `Capacity cannot be lower than the ${confirmed} confirmed volunteer${confirmed === 1 ? '' : 's'} already signed up.`;
    return false;
  }

  projectFormMessage.textContent = '';
  return true;
}

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const keyword = keywordInput.value;
  const location = locationInput.value;
  if (!keyword.trim() && !location.trim()) {
    searchMessage.textContent = 'Add an activity or a place to start searching.';
    keywordInput.focus();
    return;
  }
  currentSearch = { keyword: keyword.trim(), location: location.trim() };
  searchMessage.textContent = '';
  renderProjects();
  document.querySelector('#opportunities').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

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

projectForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!projectForm.reportValidity() || !validateProjectForm()) return;

  const editingId = document.querySelector('#project-id').value;
  const hours = Number(document.querySelector('#project-hours').value);
  const location = document.querySelector('#project-location').value.trim();
  const project = {
    id: editingId || makeId('project'),
    organizationId: currentOrganization ? currentOrganization.id : '',
    title: document.querySelector('#project-name').value.trim(),
    organization: document.querySelector('#project-organization').value.trim(),
    category: document.querySelector('#project-category').value,
    location,
    remote: /^(remote|online|virtual)$/i.test(location),
    date: document.querySelector('#project-date').value,
    time: document.querySelector('#project-time').value,
    hours,
    capacity: Number(document.querySelector('#project-capacity').value),
    description: document.querySelector('#project-description').value.trim()
  };

  if (cloudMode) {
    if (!currentUser || !currentOrganization) {
      projectFormMessage.textContent = 'Sign in with an approved organization account to publish a project.';
      return;
    }
    const projectRow = {
      title: project.title,
      category: project.category,
      location: project.location,
      date: project.date,
      time: project.time,
      hours: project.hours,
      capacity: project.capacity,
      description: project.description,
      status: 'published'
    };
    try {
      const result = editingId
        ? await backendClient.from('projects').update(projectRow).eq('id', editingId).eq('organization_id', currentOrganization.id)
        : await backendClient.from('projects').insert({
          ...projectRow,
          organization_id: currentOrganization.id,
          created_by: currentUser.id
        });
      if (result.error) throw result.error;
      await refreshCloudState();
    } catch (error) {
      reportBackendError(error, 'Could not save this project.');
      projectFormMessage.textContent = error.message || 'Could not save this project.';
      return;
    }
  } else {
    const saved = commitState((state) => {
      const index = state.projects.findIndex((item) => item.id === editingId);
      if (index === -1) state.projects.unshift(project);
      else state.projects[index] = project;
    });
    if (!saved) return;
  }
  {
    resetProjectForm();
    showToast(editingId ? 'Project details updated.' : 'Your project is open for sign-ups.');
  }
});

document.querySelector('#cancel-project-edit').addEventListener('click', resetProjectForm);

document.querySelector('#management-project-list').addEventListener('click', async (event) => {
  const editButton = event.target.closest('[data-project-edit]');
  const rosterButton = event.target.closest('[data-project-manage]');
  const deleteButton = event.target.closest('[data-project-delete]');

  if (editButton) {
    editProject(editButton.dataset.projectEdit);
  } else if (rosterButton) {
    rosterProject.value = rosterButton.dataset.projectManage;
    renderRoster();
    document.querySelector('#roster-title').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } else if (deleteButton) {
    const project = appState.projects.find((item) => item.id === deleteButton.dataset.projectDelete);
    const deletionScope = cloudMode ? 'and its registrations?' : 'and its local sign-ups?';
    if (!project || !window.confirm(`Delete "${project.title}" ${deletionScope}`)) return;
    if (cloudMode) {
      try {
        const result = await backendClient.from('projects')
          .delete()
          .eq('id', project.id)
          .eq('organization_id', currentOrganization.id);
        if (result.error) throw result.error;
        await refreshCloudState();
        showToast('Project and its registrations were deleted.');
      } catch (error) {
        reportBackendError(error, 'Could not delete this project.');
      }
    } else {
      const deleted = commitState((state) => {
        state.projects = state.projects.filter((item) => item.id !== project.id);
        state.registrations = state.registrations.filter((item) => item.projectId !== project.id);
        state.savedIds = state.savedIds.filter((id) => id !== project.id);
      });
      if (deleted) showToast('Project and its sign-ups were removed from this device.');
    }
  }
});

rosterProject.addEventListener('change', renderRoster);

document.querySelector('#volunteer-roster').addEventListener('click', async (event) => {
  const attendanceButton = event.target.closest('[data-registration-attendance]');
  const promoteButton = event.target.closest('[data-registration-promote]');
  const removeButton = event.target.closest('[data-registration-remove]');

  if (attendanceButton) {
    const registration = appState.registrations.find((item) => item.id === attendanceButton.dataset.registrationAttendance);
    if (!registration || registration.status !== 'registered') return;
    if (cloudMode) {
      try {
        const result = await backendClient.rpc('set_registration_attendance', {
          p_registration_id: registration.id,
          p_attended: !registration.attended
        });
        if (result.error) throw result.error;
        await refreshCloudState();
      } catch (error) {
        reportBackendError(error, 'Could not update attendance.');
      }
    } else {
      commitState((state) => {
        const item = state.registrations.find((entry) => entry.id === registration.id);
        item.attended = !item.attended;
      });
    }
  } else if (promoteButton) {
    const registration = appState.registrations.find((item) => item.id === promoteButton.dataset.registrationPromote);
    const project = registration && appState.projects.find((item) => item.id === registration.projectId);
    if (!registration || !project) return;
    // Capacity may have changed since signup, so recheck it before promotion.
    if (!cloudMode && confirmedSignupCount(project.id) >= Number(project.capacity)) {
      showToast('This project is full. Increase its capacity before promoting a volunteer.');
      return;
    }
    if (cloudMode) {
      try {
        const result = await backendClient.rpc('promote_waitlisted_registration', { p_registration_id: registration.id });
        if (result.error) throw result.error;
        await refreshCloudState();
      } catch (error) {
        reportBackendError(error, 'Could not promote this volunteer.');
      }
    } else {
      commitState((state) => {
        state.registrations.find((item) => item.id === registration.id).status = 'registered';
      });
    }
  } else if (removeButton) {
    const registration = appState.registrations.find((item) => item.id === removeButton.dataset.registrationRemove);
    if (!registration || !window.confirm(`Remove ${registration.name} from this project?`)) return;
    if (cloudMode) {
      try {
        const result = await backendClient.rpc('remove_registration', { p_registration_id: registration.id });
        if (result.error) throw result.error;
        await refreshCloudState();
      } catch (error) {
        reportBackendError(error, 'Could not remove this volunteer.');
      }
    } else {
      commitState((state) => {
        state.registrations = state.registrations.filter((item) => item.id !== registration.id);
      });
    }
  }
});

document.querySelector('#volunteer-project-list').addEventListener('click', async (event) => {
  const cancelButton = event.target.closest('[data-volunteer-cancel]');
  if (!cancelButton) return;
  const registration = appState.registrations.find((item) => item.id === cancelButton.dataset.volunteerCancel);
  if (!registration || !window.confirm('Cancel your sign-up for this project?')) return;
  try {
    const result = await backendClient.rpc('remove_registration', { p_registration_id: registration.id });
    if (result.error) throw result.error;
    await refreshCloudState();
  } catch (error) {
    reportBackendError(error, 'Could not cancel your sign-up.');
  }
});

document.querySelector('#signup-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const message = document.querySelector('#signup-message');

  const project = appState.projects.find((item) => item.id === currentProjectId);
  if (!project) {
    message.textContent = 'This project is no longer available.';
    return;
  }

  if (cloudMode) {
    if (!currentUser) {
      message.textContent = 'Sign in or create a volunteer account before joining.';
      openAuthDialog('signin');
      return;
    }
    if (!currentProfile || currentProfile.account_type !== 'volunteer') {
      message.textContent = 'Project sign-ups are for volunteer accounts.';
      return;
    }
    try {
      const result = await backendClient.rpc('signup_for_project', { p_project_id: project.id });
      if (result.error) throw result.error;
      message.textContent = result.data === 'waitlist'
        ? 'This project is full, so you’re on the waitlist.'
        : 'You’re registered. The organization can now see your sign-up.';
      await refreshCloudState();
      updateDialogAvailability();
    } catch (error) {
      message.textContent = /duplicate key|already exists/i.test(error.message || '')
        ? 'This account is already signed up for the project.'
        : /verify your email/i.test(error.message || '')
          ? 'Verify your email address before joining a project.'
        : error.message || 'Could not save your sign-up.';
      reportBackendError(error, 'Could not save your sign-up.');
    }
    return;
  }

  const name = document.querySelector('#volunteer-name').value.trim();
  const email = document.querySelector('#volunteer-email').value.trim().toLocaleLowerCase();
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    message.textContent = 'Enter a name and a valid email address.';
    return;
  }
  if (appState.registrations.some((registration) => registration.projectId === project.id && registration.email === email)) {
    message.textContent = 'This email is already signed up for the project.';
    return;
  }

  const isFull = confirmedSignupCount(project.id) >= Number(project.capacity);
  // Keep additional volunteers in the waitlist until capacity is available.
  const registration = {
    id: makeId('volunteer'),
    projectId: project.id,
    name,
    email,
    status: isFull ? 'waitlist' : 'registered',
    attended: false
  };
  if (!commitState((state) => state.registrations.push(registration))) return;

  form.reset();
  message.textContent = isFull
    ? 'Added to the waitlist. The organizer can promote you if a spot opens.'
    : 'You’re on the list. Your organizer can now see your sign-up.';
  updateDialogAvailability();
});

document.querySelector('#account-button').addEventListener('click', () => {
  primaryNav.classList.remove('is-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.querySelector('.sr-only').textContent = 'Open navigation menu';
  openAuthDialog(currentUser ? 'account' : 'signin');
});

document.querySelector('#show-signup').addEventListener('click', () => showAuthMode('signup'));
document.querySelector('#show-signin').addEventListener('click', () => showAuthMode('signin'));
document.querySelectorAll('[data-toggle-password]').forEach((button) => {
  const passwordInput = document.getElementById(button.getAttribute('aria-controls'));
  button.addEventListener('click', () => {
    const shouldShowPassword = passwordInput.type === 'password';
    passwordInput.type = shouldShowPassword ? 'text' : 'password';
    button.setAttribute('aria-label', shouldShowPassword ? 'Hide password' : 'Show password');
    button.setAttribute('aria-pressed', String(shouldShowPassword));
    button.querySelector('[data-eye-open]').hidden = shouldShowPassword;
    button.querySelector('[data-eye-closed]').hidden = !shouldShowPassword;
    button.querySelector('.sr-only').textContent = shouldShowPassword ? 'Hide password' : 'Show password';
  });
});
document.querySelector('#show-password-reset').addEventListener('click', () => {
  document.querySelector('#reset-email').value = document.querySelector('#signin-email').value.trim();
  showAuthMode('reset');
});
document.querySelector('#reset-back-to-signin').addEventListener('click', () => showAuthMode('signin'));

document.querySelector('#signup-account-type').addEventListener('change', (event) => {
  const isOrganization = event.currentTarget.value === 'organization';
  const organizationField = document.querySelector('#signup-organization-field');
  const organizationInput = document.querySelector('#signup-organization');
  const organizationDescriptionField = document.querySelector('#signup-organization-description-field');
  const organizationDescription = document.querySelector('#signup-organization-description');
  document.querySelector('#organization-review-help').hidden = !isOrganization;
  organizationField.hidden = !isOrganization;
  organizationInput.required = isOrganization;
  organizationDescriptionField.hidden = !isOrganization;
  organizationDescription.required = isOrganization;
});

authResetForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!authResetForm.reportValidity()) return;
  const email = document.querySelector('#reset-email').value.trim();
  authMessage.textContent = 'Sending password reset link…';
  try {
    const result = await backendClient.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthRedirectUrl()
    });
    if (result.error) throw result.error;
    authMessage.textContent = 'If an account uses that email, a password reset link is on its way. Check your inbox.';
  } catch (error) {
    authMessage.textContent = error.message || 'Could not send a password reset email.';
  }
});

authUpdatePasswordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!authUpdatePasswordForm.reportValidity()) return;
  const password = document.querySelector('#new-password').value;
  authMessage.textContent = 'Updating your password…';
  try {
    const result = await backendClient.auth.updateUser({ password });
    if (result.error) throw result.error;
    passwordRecovery = false;
    await handleAuthState(result.data.user ? { user: result.data.user } : null);
    showAuthMode('account');
    updateAccountUI();
    authMessage.textContent = 'Your password has been updated.';
  } catch (error) {
    authMessage.textContent = error.message || 'Could not update your password.';
  }
});

authSigninForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!authSigninForm.reportValidity()) return;
  const email = document.querySelector('#signin-email').value.trim();
  const password = document.querySelector('#signin-password').value;
  authMessage.textContent = 'Signing in…';
  try {
    const result = await backendClient.auth.signInWithPassword({ email, password });
    if (result.error) throw result.error;
    await handleAuthState(result.data.session);
    authMessage.textContent = 'You’re signed in.';
  } catch (error) {
    authMessage.textContent = error.message || 'Could not sign in.';
  }
});

authSignupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!authSignupForm.reportValidity()) return;
  const name = document.querySelector('#signup-name').value.trim();
  const email = document.querySelector('#signup-email').value.trim();
  const password = document.querySelector('#signup-password').value;
  const accountType = document.querySelector('#signup-account-type').value;
  const organizationName = document.querySelector('#signup-organization').value.trim();
  const organizationDescription = document.querySelector('#signup-organization-description').value.trim();
  if (accountType === 'organization' && organizationName.length < 2) {
    authMessage.textContent = 'Enter your organization name.';
    return;
  }
  if (accountType === 'organization' && organizationDescription.length < 20) {
    authMessage.textContent = 'Tell volunteers a little more about your organization (at least 20 characters).';
    return;
  }
  authMessage.textContent = 'Creating your account…';
  try {
    const result = await backendClient.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
        data: {
          display_name: name,
          account_type: accountType,
          organization_name: accountType === 'organization' ? organizationName : '',
          organization_description: accountType === 'organization' ? organizationDescription : ''
        }
      }
    });
    if (result.error) throw result.error;
    if (result.data.session) {
      await handleAuthState(result.data.session);
      authMessage.textContent = accountType === 'organization'
        ? 'Account created. Check your email and verify your address. The site administrator will then review your organization application before organizer tools are available.'
        : 'Account created. You can now join projects.';
    } else {
      authMessage.textContent = `Check your email to verify your address, then sign in. ${accountType === 'organization' ? 'The site administrator manually reviews organization applications before organizer tools are available.' : 'Your account is ready for sign-in after email verification.'}`;
    }
    authSignupForm.reset();
    document.querySelector('#signup-account-type').value = 'volunteer';
    document.querySelector('#signup-organization-field').hidden = true;
    document.querySelector('#signup-organization').required = false;
    document.querySelector('#signup-organization-description-field').hidden = true;
    document.querySelector('#signup-organization-description').required = false;
    document.querySelector('#organization-review-help').hidden = true;
  } catch (error) {
    authMessage.textContent = error.message || 'Could not create your account.';
  }
});

document.querySelector('#volunteer-preferences-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#volunteer-preferences-message');
  if (!currentUser || !currentProfile || currentProfile.account_type !== 'volunteer') return;
  const interests = Array.from(document.querySelectorAll('input[name="profile-interest"]:checked'))
    .map((input) => input.value);
  if (!interests.length) {
    message.textContent = 'Choose at least one cause you’re interested in.';
    return;
  }
  message.textContent = 'Saving your preferences…';
  try {
    const result = await backendClient.from('profiles').update({
      volunteer_interests: interests,
      volunteer_mode: document.querySelector('#profile-volunteer-mode').value
    }).eq('id', currentUser.id).select('id').single();
    if (result.error) throw result.error;
    currentProfile.volunteer_interests = interests;
    currentProfile.volunteer_mode = document.querySelector('#profile-volunteer-mode').value;
    message.textContent = 'Your preferences have been saved.';
  } catch (error) {
    message.textContent = error.message || 'Could not save your preferences.';
  }
});

document.querySelector('#organization-profile-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#organization-profile-message');
  const description = document.querySelector('#organization-profile-description').value.trim();
  if (!currentUser || !currentProfile || currentProfile.account_type !== 'organization' || !currentOrganizationApplication) return;
  if (!event.currentTarget.reportValidity()) return;
  message.textContent = 'Saving your organization profile…';
  try {
    const result = await backendClient.from('organizations')
      .update({ description })
      .eq('id', currentOrganizationApplication.id)
      .select('id')
      .maybeSingle();
    if (result.error) throw result.error;
    if (!result.data) throw new Error('Your organization profile could not be updated. Check your account permissions.');
    currentOrganizationApplication.description = description;
    if (currentOrganization) currentOrganization.description = description;
    message.textContent = 'Your organization description has been saved.';
  } catch (error) {
    message.textContent = error.message || 'Could not save your organization description.';
  }
});

document.querySelector('#signout-button').addEventListener('click', async () => {
  try {
    const result = await backendClient.auth.signOut();
    if (result.error) throw result.error;
    await handleAuthState(null);
    showAuthMode('signin');
    authDialog.close();
  } catch (error) {
    authMessage.textContent = error.message || 'Could not sign out.';
  }
});

authDialogClose.addEventListener('click', () => authDialog.close());
authDialog.addEventListener('click', (event) => {
  if (event.target === authDialog) authDialog.close();
});

document.querySelector('#dialog-save').addEventListener('click', () => {
  if (currentProjectId) toggleSaved(currentProjectId);
});

dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => document.body.classList.remove('dialog-open'));
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

document.querySelector('#print-report').addEventListener('click', () => window.print());
document.querySelector('#export-report').addEventListener('click', () => {
  const projects = managedProjects();
  const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const header = ['Project', 'Organization', 'Date', 'Time', 'Capacity', 'Confirmed', 'Waitlisted', 'Attended', 'Volunteer hours'];
  const rows = projects.map((project) => {
    const registrations = projectSignups(project.id);
    const confirmed = registrations.filter((registration) => registration.status === 'registered').length;
    const waitlisted = registrations.filter((registration) => registration.status === 'waitlist').length;
    const attended = registrations.filter((registration) => registration.status === 'registered' && registration.attended).length;
    return [
      project.title,
      project.organization,
      project.date,
      formatTime(project.time),
      project.capacity,
      confirmed,
      waitlisted,
      attended,
      attended * Number(project.hours)
    ].map(csvCell).join(',');
  });
  const csv = `\ufeff${[header.map(csvCell).join(','), ...rows].join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = `connections-impact-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(download);
  download.click();
  download.remove();
  URL.revokeObjectURL(url);
  showToast('Impact report exported as CSV.');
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
document.querySelector('#project-date').min = localDateAfter(0);
updateAccountUI();
renderAll();

async function initializeBackend() {
  if (!backendConfigured) return;
  try {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    backendClient = createClient(backendSettings.supabaseUrl, backendSettings.supabasePublishableKey);
  } catch (error) {
    backendLoadError = error;
    cloudMode = true;
    appState = loadState();
    updateAccountUI();
    renderAll();
    showBackendLoadError(error, 'Supabase could not load.');
    return;
  }

  cloudMode = true;
  backendReady = false;
  appState = loadState();
  updateAccountUI();
  renderAll();
  backendClient.auth.onAuthStateChange((event, session) => {
    window.setTimeout(() => {
      handleAuthState(session, event).catch((error) => reportBackendError(error, 'Could not load account data.'));
    }, 0);
  });
  try {
    const { data, error } = await backendClient.auth.getSession();
    if (error) throw error;
    await handleAuthState(data.session);
  } catch (error) {
    showBackendLoadError(error, 'Could not connect to Supabase.');
  }
}

initializeBackend();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('../service-worker.js').catch(() => {
      showToast('Offline backup could not be installed. Connect to the internet before presenting.');
    });
  });
}
