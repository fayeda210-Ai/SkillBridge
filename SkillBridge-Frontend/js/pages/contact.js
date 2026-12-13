import { bootPage } from '../core/boot.js';
import { field, $ } from '../utils/dom.js';
import { contactService } from '../services/contact.service.js';
import { withLoading } from '../ui/loading.js';
import { showMessage, hideMessage, clearFieldErrors, setFieldError, applyFieldErrors, liveClear, toast } from '../ui/feedback.js';
import * as v from '../utils/validators.js';

const session = await bootPage();
const form = $('#contactForm');
const status = $('#formStatus');
liveClear(form);

if (session.user) {
  field(form, 'email').value = session.user.email;
  if (session.profile?.display_name) field(form, 'name').value = session.profile.display_name;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(status); clearFieldErrors(form);

  const values = { name: field(form, 'name').value.trim(), email: field(form, 'email').value.trim(), subject: field(form, 'subject').value.trim(), message: field(form, 'message').value.trim(), website: field(form, 'website').value };
  const problems = v.collect({
    name: () => v.length(values.name, { min: 2, max: 120, label: 'Name' }),
    email: () => v.email(values.email),
    subject: () => v.length(values.subject, { min: 3, max: 190, label: 'Subject' }),
    message: () => v.length(values.message, { min: 10, max: 5000, label: 'Message' }),
  });
  if (Object.keys(problems).length) {
    Object.entries(problems).forEach(([field, message]) => setFieldError(form, field, message));
    form.querySelector('.invalid')?.focus();
    return;
  }

  await withLoading($('#sendBtn'), 'Sending…', async () => {
    try {
      await contactService.send(values);          // resolves only after the message is stored in MySQL
      showMessage(status, 'Message sent successfully. Thank you — we will get back to you soon.', 'success');
      toast('Message sent successfully.');
      field(form, 'message').value = ''; field(form, 'subject').value = '';
    } catch (error) {
      if (error.status === 422 && Object.keys(error.errors).length) {
        const rest = applyFieldErrors(form, error.errors);
        if (rest.length) showMessage(status, rest.join(' '));
      } else if (error.status === 429) {
        showMessage(status, error.message);
      } else {
        showMessage(status, error.status === 0 ? error.message : 'Your message could not be sent. Please try again later.');
      }
    }
  });
});
