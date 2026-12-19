import '@testing-library/jest-dom/jest-globals';

// jsdom has HTMLDialogElement but neither showModal() nor close(). This stub only toggles
// `open` and fires `close`; real modality, Esc handling and inertness are browser behaviour.
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  if (this.open) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  }
};
