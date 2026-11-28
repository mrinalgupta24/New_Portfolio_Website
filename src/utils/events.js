// Small window events so separate parts of the page can talk without sharing state.

// Open a project's detail popup: detail = { title }
export const OPEN_PROJECT_EVENT = 'open-project'
export const openProject = (title) => window.dispatchEvent(new CustomEvent(OPEN_PROJECT_EVENT, { detail: { title } }))

// Pre-fill the contact form: detail = { subject, message }
export const PREFILL_CONTACT_EVENT = 'prefill-contact'
export const prefillContact = (subject, message) =>
  window.dispatchEvent(new CustomEvent(PREFILL_CONTACT_EVENT, { detail: { subject, message } }))
