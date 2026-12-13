import { el, $, $$ } from '../utils/dom.js';
import { ROLE_HOME, ROLE_PROFILE } from '../config.js';
import { currentPage, canAccess } from '../core/auth-guard.js';
import { authService } from '../services/auth.service.js';
import { setFlash } from '../core/session.js';
import { createThemeToggle } from './theme.js';
import { icons } from './icons.js';
import { toastError } from './feedback.js';

async function doLogout(button) {
  if (button) button.disabled = true;
  try {
    await authService.logout();
    setFlash('You have been signed out.', 'success');
    location.href = 'index.html';
  } catch (error) {
    if (button) button.disabled = false;
    toastError(error.message || 'Could not sign out. Please try again.');
  }
}

/* ---------- public top navbar (Home / Jobs / About / Contact) ---------- */
function renderPublicNavbar(navbar, session) {
  const page = currentPage();
  const logo = $('.logo', navbar);
  const link = (href, label) => el('a', { href, class: page === href ? 'active' : null, text: label });
  const links = el('div', { class: 'nav-links' },
    link('index.html', 'Home'), link('jobs.html', 'Jobs'), link('about.html', 'About'), link('contact.html', 'Contact'));

  const right = el('div', { class: 'nav-right' }, createThemeToggle());
  const user = session.user;

  if (!user) {
    right.append(el('div', { class: 'nav-buttons' },
      el('a', { href: 'login.html', class: 'btn-outline', text: 'Login' }),
      el('a', { href: 'register.html', class: 'btn', text: 'Register' })));
  } else {
    const name = session.profile?.display_name || user.email;
    const menu = el('div', { class: 'dropdown', role: 'menu', hidden: true },
      el('div', { class: 'dropdown-meta' }, el('strong', { text: name }), el('p', { class: 'gray', text: `${user.role} · ${user.email}` })),
      el('a', { href: ROLE_HOME[user.role], role: 'menuitem', text: 'Dashboard' }),
      el('a', { href: ROLE_PROFILE[user.role], role: 'menuitem', text: 'Profile' }),
      el('button', { type: 'button', role: 'menuitem', text: 'Logout', onClick: (e) => doLogout(e.currentTarget) }));
    const trigger = el('button', { type: 'button', class: 'user-menu-btn', 'aria-haspopup': 'true', 'aria-expanded': 'false' },
      el('img', { src: 'images/avatar.svg', alt: '', class: 'avatar' }), el('span', { class: 'user-menu-name', text: name }));
    const wrap = el('div', { class: 'user-menu' }, trigger, menu);
    const setOpen = (open) => { menu.hidden = !open; trigger.setAttribute('aria-expanded', String(open)); };
    trigger.addEventListener('click', (e) => { e.stopPropagation(); setOpen(menu.hidden); });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    right.append(wrap);
  }

  const toggle = el('button', { type: 'button', class: 'icon-btn nav-toggle', 'aria-label': 'Toggle menu', 'aria-expanded': 'false' }, icons.menu());
  toggle.addEventListener('click', () => {
    const open = navbar.classList.toggle('menu-open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  navbar.replaceChildren(logo, toggle, links, right);
}

/* ---------- dashboard sidebar ---------- */
function enhanceSidebar(sidebar, session) {
  const user = session.user;
  const logo = $('.logo', sidebar);
  const name = session.profile?.display_name || user.email;
  const info = el('div', { class: 'sidebar-user' }, el('strong', { text: name }), el('span', { text: user.role }));
  logo.after(info);

  $$('a[href="login.html"]', sidebar).forEach((a) => {
    const btn = el('button', { type: 'button', class: 'sidebar-link', text: 'Logout' });
    btn.addEventListener('click', () => doLogout(btn));
    a.replaceWith(btn);
  });

  const row = el('div', { class: 'sidebar-user', style: { borderBottom: 'none', paddingTop: '10px' } }, createThemeToggle());
  sidebar.append(row);
}

/* ---------- footer: role-aware "For Students / For Companies" ---------- */
function enhanceFooter(session) {
  const role = session.user?.role || null;
  $$('.footer-col[data-audience]').forEach((col) => {
    const audience = col.dataset.audience;
    if (role && role !== audience) { col.hidden = true; return; }   // a Company never sees the Student links, ...
    if (role === audience) return;                                   // matching role: links work as written
    // guest: never open internal pages; send to sign-in and come back afterwards
    $$('a', col).forEach((a) => {
      const target = a.getAttribute('href');
      a.setAttribute('href', `login.html?role=${audience}&next=${encodeURIComponent(target)}`);
    });
  });
}

export function renderChrome(session, { layout = 'public' } = {}) {
  const navbar = $('.navbar[data-navbar]');
  if (navbar) renderPublicNavbar(navbar, session);
  const sidebar = $('.sidebar');
  if (sidebar && session.user) enhanceSidebar(sidebar, session);
  if (layout === 'auth') {
    document.body.append(el('div', { class: 'theme-floating' }, createThemeToggle()));
  }
  enhanceFooter(session);
}

export { canAccess };
