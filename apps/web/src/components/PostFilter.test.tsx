import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react';
import { makePost } from '../test/fakes';
import { renderLoadedApp, rowNames } from '../test/render';

const posts = [
  makePost({ id: 3, name: 'Café de la mañana' }),
  makePost({ id: 2, name: 'POST 2' }),
  makePost({ id: 1, name: 'post 2 bis' }),
];

function renderLoaded() {
  return renderLoadedApp(posts);
}

function filterInput() {
  return screen.getByLabelText('Filtro de Nombre');
}

describe('PostFilter', () => {
  it('[TC-WEB-23] applies the filter on Buscar, not while typing', async () => {
    const { user } = await renderLoaded();

    await user.type(filterInput(), 'cafe');
    expect(rowNames()).toEqual(['Café de la mañana', 'POST 2', 'post 2 bis']);

    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(rowNames()).toEqual(['Café de la mañana']);
  });

  it('[TC-WEB-23] applies the filter on Enter, ignoring case, accents and surrounding spaces', async () => {
    const { user } = await renderLoaded();

    await user.type(filterInput(), '  POST 2 {Enter}');
    expect(rowNames()).toEqual(['POST 2', 'post 2 bis']);

    await user.clear(filterInput());
    await user.type(filterInput(), 'MAÑANA{Enter}');
    expect(rowNames()).toEqual(['Café de la mañana']);
  });

  it('[TC-WEB-23] shows every post again for an empty or whitespace-only term', async () => {
    const { user } = await renderLoaded();

    await user.type(filterInput(), 'cafe{Enter}');
    await user.clear(filterInput());
    await user.type(filterInput(), '   {Enter}');

    expect(rowNames()).toEqual(['Café de la mañana', 'POST 2', 'post 2 bis']);
  });

  it('[TC-WEB-23] shows "Sin resultados para «term»" when nothing matches', async () => {
    const { user } = await renderLoaded();

    await user.type(filterInput(), '  zzz {Enter}');

    expect(screen.getByRole('status')).toHaveTextContent('Sin resultados para «zzz»');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('[TC-WEB-24] accepts at most 100 code points, counting an emoji as one', async () => {
    const { user } = await renderLoaded();

    await user.click(filterInput());
    await user.paste(`${'a'.repeat(99)}😀😀 extra`);
    expect(filterInput()).toHaveValue(`${'a'.repeat(99)}😀`);

    await user.type(filterInput(), 'b');
    expect(filterInput()).toHaveValue(`${'a'.repeat(99)}😀`);

    await user.clear(filterInput());
    await user.click(filterInput());
    await user.paste('a'.repeat(100));
    expect(filterInput()).toHaveValue('a'.repeat(100));
  });

  it('[TC-WEB-23] sends no request when filtering', async () => {
    const { client, user } = await renderLoaded();

    await user.type(filterInput(), 'cafe{Enter}');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    // fireEvent returns false when the handler cancelled the event: no page navigation.
    expect(fireEvent.submit(screen.getByRole('search'))).toBe(false);
    expect(client.list).toHaveBeenCalledTimes(1);
    expect(client.create).not.toHaveBeenCalled();
    expect(client.remove).not.toHaveBeenCalled();
  });
});
