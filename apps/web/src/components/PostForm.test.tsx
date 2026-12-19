import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { Post } from '../posts/post';
import { PostsClientError } from '../posts/postsClient';
import { makePost } from '../test/fakes';
import { deferred, renderApp } from '../test/render';

const existing = makePost({ id: 1, name: 'POST 1', description: 'Primero' });
const created = makePost({ id: 2, name: 'Nuevo', description: 'Recién creado' });

async function renderLoaded(posts: Post[] = [existing]) {
  const view = renderApp(posts);
  await screen.findByRole('table');
  return view;
}

function nameInput() {
  return screen.getByLabelText('Nombre');
}

function descriptionInput() {
  return screen.getByLabelText('Descripción');
}

function rowNames() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent);
}

describe('PostForm', () => {
  it('[TC-WEB-15] shows the message next to each invalid field and sends nothing', async () => {
    const { client, user } = await renderLoaded();

    await user.type(nameInput(), '   ');
    await user.click(descriptionInput());
    await user.paste('a'.repeat(501));
    await user.click(screen.getByRole('button', { name: 'Crear' }));

    expect(nameInput()).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput()).toHaveAccessibleDescription('El nombre es obligatorio');
    expect(descriptionInput()).toHaveAccessibleDescription(
      'La descripción no puede superar los 500 caracteres',
    );
    expect(nameInput()).toHaveFocus();
    expect(client.create).not.toHaveBeenCalled();
    // fireEvent returns false when the handler cancelled the event: no page navigation.
    expect(fireEvent.submit(screen.getByRole('button', { name: 'Crear' }))).toBe(false);
  });

  it('[TC-WEB-15] rejects a 101-character name and a NUL character on the client', async () => {
    const { client, user } = await renderLoaded();

    await user.click(nameInput());
    await user.paste('a'.repeat(101));
    await user.type(descriptionInput(), 'ok');
    await user.click(screen.getByRole('button', { name: 'Crear' }));
    expect(nameInput()).toHaveAccessibleDescription(
      'El nombre no puede superar los 100 caracteres',
    );

    await user.clear(nameInput());
    await user.type(nameInput(), 'ok');
    await user.clear(descriptionInput());
    await user.click(descriptionInput());
    await user.paste('a\u0000b');
    await user.click(screen.getByRole('button', { name: 'Crear' }));
    expect(descriptionInput()).toHaveAccessibleDescription(
      'La descripción contiene caracteres no permitidos',
    );
    expect(descriptionInput()).toHaveFocus();
    expect(client.create).not.toHaveBeenCalled();
  });

  it('[TC-WEB-15] clears a field message as soon as that field is edited', async () => {
    const { user } = await renderLoaded();

    await user.click(screen.getByRole('button', { name: 'Crear' }));
    expect(screen.getByText('El nombre es obligatorio')).toBeInTheDocument();
    expect(screen.getByText('La descripción es obligatoria')).toBeInTheDocument();

    await user.type(nameInput(), 'x');
    expect(screen.queryByText('El nombre es obligatorio')).not.toBeInTheDocument();
    expect(nameInput()).toHaveAttribute('aria-invalid', 'false');
    expect(nameInput()).not.toHaveAttribute('aria-describedby');
    expect(nameInput().parentElement?.querySelector('p')).toBeNull();
    expect(screen.getByText('La descripción es obligatoria')).toBeInTheDocument();
  });

  it('[TC-WEB-16] creates on Crear: one request with trimmed values, the post on top, the form cleared', async () => {
    const { client, user } = await renderLoaded();
    client.create.mockResolvedValueOnce(created);

    await user.type(nameInput(), '  Nuevo ');
    await user.type(descriptionInput(), ' Recién creado ');
    await user.click(screen.getByRole('button', { name: 'Crear' }));

    expect(await screen.findByRole('cell', { name: 'Nuevo' })).toBeInTheDocument();
    expect(client.create).toHaveBeenCalledTimes(1);
    expect(client.create).toHaveBeenCalledWith({ name: 'Nuevo', description: 'Recién creado' });
    expect(rowNames()).toEqual(['Nuevo', 'POST 1']);
    expect(nameInput()).toHaveValue('');
    expect(descriptionInput()).toHaveValue('');
  });

  it('[TC-WEB-16] creates on Enter in a field', async () => {
    const { client, user } = await renderLoaded();
    client.create.mockResolvedValueOnce(created);

    await user.type(nameInput(), 'Nuevo');
    await user.type(descriptionInput(), 'Recién creado{Enter}');

    expect(await screen.findByRole('cell', { name: 'Nuevo' })).toBeInTheDocument();
    expect(client.create).toHaveBeenCalledTimes(1);
  });

  it('[TC-WEB-17] disables Crear while the request is in flight, so a double click sends one request', async () => {
    const { client, user } = await renderLoaded();
    const creating = deferred<Post>();
    client.create.mockReturnValueOnce(creating.promise);

    await user.type(nameInput(), 'Nuevo');
    await user.type(descriptionInput(), 'Recién creado');
    await user.dblClick(screen.getByRole('button', { name: 'Crear' }));

    expect(screen.getByRole('button', { name: 'Crear' })).toBeDisabled();
    expect(client.create).toHaveBeenCalledTimes(1);

    creating.resolve(created);
    expect(await screen.findByRole('cell', { name: 'Nuevo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear' })).toBeEnabled();
  });

  it('[TC-WEB-18] shows the server messages of a 400 and keeps the values', async () => {
    const { client, user } = await renderLoaded();
    client.create.mockRejectedValueOnce(
      new PostsClientError({
        kind: 'validation',
        messages: ['name must be at most 100 characters', 'description must not be empty'],
      }),
    );

    await user.type(nameInput(), 'Nuevo');
    await user.type(descriptionInput(), 'Recién creado');
    await user.click(screen.getByRole('button', { name: 'Crear' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('El servidor rechazó el post:');
    expect(
      within(alert)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['name must be at most 100 characters', 'description must not be empty']);
    expect(nameInput()).toHaveValue('Nuevo');
    expect(descriptionInput()).toHaveValue('Recién creado');
    expect(rowNames()).toEqual(['POST 1']);
  });

  it('[TC-WEB-18] shows "No se pudo crear el post" on a network or server error and keeps the values', async () => {
    const { client, user } = await renderLoaded();
    client.create.mockRejectedValueOnce(new PostsClientError({ kind: 'failed' }));

    await user.type(nameInput(), 'Nuevo');
    await user.type(descriptionInput(), 'Recién creado');
    await user.click(screen.getByRole('button', { name: 'Crear' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo crear el post');
    expect(nameInput()).toHaveValue('Nuevo');
    expect(descriptionInput()).toHaveValue('Recién creado');

    client.create.mockResolvedValueOnce(created);
    await user.click(screen.getByRole('button', { name: 'Crear' }));
    expect(await screen.findByRole('cell', { name: 'Nuevo' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('[TC-WEB-19] shows a new post only if it matches the applied filter', async () => {
    const { client, user } = await renderLoaded([makePost({ id: 1, name: 'Café' })]);
    await user.type(screen.getByLabelText('Filtro de Nombre'), 'cafe{Enter}');

    client.create.mockResolvedValueOnce(makePost({ id: 2, name: 'Té verde' }));
    await user.type(nameInput(), 'Té verde');
    await user.type(descriptionInput(), 'Uno{Enter}');
    await waitFor(() => {
      expect(nameInput()).toHaveValue('');
    });
    expect(client.create).toHaveBeenCalledTimes(1);
    expect(rowNames()).toEqual(['Café']);

    client.create.mockResolvedValueOnce(makePost({ id: 3, name: 'Otro café' }));
    await user.type(nameInput(), 'Otro café');
    await user.type(descriptionInput(), 'Dos{Enter}');
    expect(await screen.findByRole('cell', { name: 'Otro café' })).toBeInTheDocument();
    expect(rowNames()).toEqual(['Otro café', 'Café']);
  });
});
