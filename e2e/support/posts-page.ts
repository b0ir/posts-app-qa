import { expect, type Locator, type Page } from '@playwright/test';

// The posts page, located by role and accessible name only (what a user and assistive tech see).
export class PostsPage {
  readonly filterRegion: Locator;
  readonly listRegion: Locator;
  readonly formRegion: Locator;
  readonly listHeading: Locator;
  readonly filterInput: Locator;
  readonly searchButton: Locator;
  readonly nameInput: Locator;
  readonly descriptionInput: Locator;
  readonly createButton: Locator;
  readonly dialog: Locator;
  readonly cancelButton: Locator;
  readonly confirmButton: Locator;

  constructor(readonly page: Page) {
    this.filterRegion = page.getByRole('region', { name: 'Filtro' });
    this.listRegion = page.getByRole('region', { name: 'Lista' });
    this.formRegion = page.getByRole('region', { name: 'Formulario' });
    this.listHeading = page.getByRole('heading', { name: 'Lista' });
    this.filterInput = this.filterRegion.getByLabel('Filtro de Nombre');
    this.searchButton = this.filterRegion.getByRole('button', { name: 'Buscar' });
    this.nameInput = this.formRegion.getByLabel('Nombre', { exact: true });
    this.descriptionInput = this.formRegion.getByLabel('Descripción', { exact: true });
    this.createButton = this.formRegion.getByRole('button', { name: 'Crear' });
    this.dialog = page.getByRole('dialog');
    this.cancelButton = this.dialog.getByRole('button', { name: 'Cancelar' });
    this.confirmButton = this.dialog.getByRole('button', { name: 'Eliminar' });
  }

  // Opens the page and waits until the list request has been answered and rendered.
  async goto() {
    const listed = this.page.waitForResponse((response) => isListRequest(response.request()));
    await this.page.goto('/');
    await listed;
    await expect(this.status('Cargando posts…')).toBeHidden();
  }

  async reload() {
    const listed = this.page.waitForResponse((response) => isListRequest(response.request()));
    await this.page.reload();
    await listed;
    await expect(this.status('Cargando posts…')).toBeHidden();
  }

  row(name: string) {
    return this.listRegion
      .getByRole('row')
      .filter({ has: this.page.getByRole('cell', { name, exact: true }) });
  }

  deleteButton(name: string) {
    return this.listRegion.getByRole('button', { name: `Eliminar ${name}`, exact: true });
  }

  // Names of the listed posts that contain `text`, in table order.
  async listedNames(text: string) {
    const rows = await this.listRegion
      .getByRole('row')
      .filter({ has: this.page.getByRole('cell') })
      .all();
    const names = await Promise.all(rows.map((row) => row.getByRole('cell').first().innerText()));
    return names.filter((name) => name.includes(text));
  }

  async fillPost(name: string, description: string) {
    await this.nameInput.fill(name);
    await this.descriptionInput.fill(description);
  }

  async createPost(name: string, description: string) {
    await this.fillPost(name, description);
    await this.createButton.click();
    await expect(this.row(name)).toBeVisible();
  }

  async applyFilter(term: string) {
    await this.filterInput.fill(term);
    await this.searchButton.click();
  }

  status(text: string | RegExp) {
    return this.listRegion.getByRole('status').filter({ hasText: text });
  }

  alert(text: string | RegExp) {
    return this.page.getByRole('alert').filter({ hasText: text });
  }
}

export function isListRequest(request: { url(): string; method(): string }) {
  return request.method() === 'GET' && new URL(request.url()).pathname === '/api/posts';
}
