// Organizer sign-in (shared bookings only) and the one-time choice of a password.
import { esc } from '../theme.js';
import { btn } from '../ui.js';

const s = { message: '', code: '' };
const field = (id, label, auto) => `<label class="eyebrow muted" for="${id}">${label}</label><input id="${id}" class="field" type="password" data-k="${id}" autocomplete="${auto}" maxlength="200" required>`;
const page = (title, lead, form) => `<section class="gutter login"><p class="eyebrow muted">ORGANIZER</p><h1 class="display h64">${title}</h1><p class="s16 ink2 loose">${lead}</p>
  ${form}${s.message ? `<p class="message error" role="alert">${esc(s.message)}</p>` : ''}</section>`;

export default {
  setCode(code) { s.code = code; },
  render({ app }) {
    if (!app.ready && s.code) return page('CHOOSE YOUR PASSWORD', 'This password opens the Organizer on any device. Use at least 10 characters and keep it safe.',
      `<form class="stack12" data-submit="setup">${field('password', 'NEW PASSWORD', 'new-password')}${field('again', 'SAME PASSWORD AGAIN', 'new-password')}<button class="btn primary h54" data-k="go">Save password</button></form>`);
    if (!app.ready) return page('NOT SET UP YET', 'Open the setup link once to choose the organizer password.', '');
    return page('ORGANIZER SIGN-IN', 'Guests can book seats without signing in. The programme, all bookings and customer names are for organizers only.',
      `<form class="stack12" data-submit="login">${field('password', 'PASSWORD', 'current-password')}<button class="btn primary h54" data-k="go">Sign in</button></form><div>${btn('secondary', 'Try the sample Organizer', 'sample')}</div>`);
  },
  actions: {
    async login(_, { app, render, signedIn }) {
      const r = await app.login(document.getElementById('password').value);
      s.message = r.message;
      if (r.ok) signedIn(); else render('password');
    },
    async setup(_, { app, render, signedIn }) {
      const [a, b] = ['password', 'again'].map((id) => document.getElementById(id).value);
      if (a !== b) { s.message = 'The two passwords are not the same.'; return render('password'); }
      const r = await app.setup(s.code, a);
      s.message = r.message;
      if (r.ok) { s.code = ''; signedIn(); } else render('password');
    },
    sample() { location.href = '/demo/#organizer'; },
  },
};
