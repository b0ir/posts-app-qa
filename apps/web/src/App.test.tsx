import { describe, expect, it } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import type { Post } from './posts/post';
import { PostsClientError } from './posts/postsClient';
import { makePost } from './test/fakes';
import { deferred, renderApp } from './test/render';

const newer = makePost({ id: 2, name: 'POST 2', description: 'Segundo' });
const older = makePost({ id: 1, name: 'POST 1', description: 'Primero' });

function rowsOf(table: HTMLElement) {
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    );
}

describe('App', () => {
  it('[TC-WEB-12] calls the list endpoint once when rendered under StrictMode', async () => {
    const { client } = renderApp([older]);

    expect(await screen.findByRole('cell', { name: 'POST 1' })).toBeInTheDocument();
    expect(client.list).toHaveBeenCalledTimes(1);
  });

  it('[TC-WEB-12] never calls the list endpoint again after creating, deleting or filtering', async () => {
    const { client, user } = renderApp([older]);
    await screen.findByRole('cell', { name: 'POST 1' });
    client.create.mockResolvedValueOnce(makePost({ id: 3, name: 'Nuevo', description: 'Tres' }));
    client.remove.mockResolvedValueOnce(older);

    await user.type(screen.getByLabelText('Nombre'), 'Nuevo');
    await user.type(screen.getByLabelText('Descripción'), 'Tres');
    await user.click(screen.getByRole('button', { name: 'Crear' }));
    await screen.findByRole('cell', { name: 'Nuevo' });

    await user.click(screen.getByRole('button', { name: 'Eliminar POST 1' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar' }));
    expect(screen.queryByRole('cell', { name: 'POST 1' })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Filtro de Nombre'), 'nuevo');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(client.list).toHaveBeenCalledTimes(1);
  });

  it('[TC-WEB-13] shows the Filtro, Lista and Formulario regions in wireframe order', async () => {
    renderApp();
    await screen.findByText('Aún no hay posts');

    expect(screen.getByRole('heading', { level: 1, name: 'Posts' })).toBeInTheDocument();
    expect(screen.getAllByRole('region')).toEqual([
      screen.getByRole('region', { name: 'Filtro' }),
      screen.getByRole('region', { name: 'Lista' }),
      screen.getByRole('region', { name: 'Formulario' }),
    ]);
    expect(screen.getByRole('region', { name: 'Filtro' })).toContainElement(
      screen.getByLabelText('Filtro de Nombre'),
    );
    expect(screen.getByRole('region', { name: 'Lista' })).toContainElement(
      screen.getByText('Aún no hay posts'),
    );
    expect(screen.getByRole('region', { name: 'Formulario' })).toContainElement(
      screen.getByRole('button', { name: 'Crear' }),
    );
  });

  it('[TC-WEB-13] shows "Cargando posts…" while the list is loading', async () => {
    const listing = deferred<Post[]>();
    renderApp(listing.promise);
    const lista = screen.getByRole('region', { name: 'Lista' });

    expect(within(lista).getByRole('status')).toHaveTextContent('Cargando posts…');

    listing.resolve([older]);
    expect(await within(lista).findByRole('table')).toBeInTheDocument();
    expect(within(lista).queryByText('Cargando posts…')).not.toBeInTheDocument();
  });

  it('[TC-WEB-13] lists one row per post in API order under Nombre, Descripción and Acción', async () => {
    renderApp([newer, older]);
    const table = await screen.findByRole('table');

    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Nombre', 'Descripción', 'Acción']);
    expect(rowsOf(table)).toEqual([
      ['POST 2', 'Segundo', 'Eliminar'],
      ['POST 1', 'Primero', 'Eliminar'],
    ]);
    expect(screen.queryByText(/Sin resultados/)).not.toBeInTheDocument();
  });

  it('[TC-WEB-13] shows "Aún no hay posts" when there are none', async () => {
    renderApp([]);

    expect(await screen.findByText('Aún no hay posts')).toHaveAttribute('role', 'status');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/Sin resultados/)).not.toBeInTheDocument();
  });

  it('[TC-WEB-13] shows the load error, with no retry, when the list fails', async () => {
    renderApp(Promise.reject(new PostsClientError({ kind: 'failed' })));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudieron cargar los posts. Recarga la página.',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reintentar|recargar/i })).not.toBeInTheDocument();
  });

  it('[TC-WEB-14] shows a name and description that contain HTML as plain text', async () => {
    const markup = '<img src=x onerror="alert(1)">';
    const { container } = renderApp([makePost({ name: markup, description: `<b>${markup}</b>` })]);
    const table = await screen.findByRole('table');

    expect(rowsOf(table)).toEqual([[markup, `<b>${markup}</b>`, 'Eliminar']]);
    expect(container.querySelector('img, b')).toBeNull();
  });
});
