import { describe, expect, it } from '@jest/globals';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Post } from '../posts/post';
import { PostsClientError } from '../posts/postsClient';
import { makePost } from '../test/fakes';
import { deferred, renderApp, renderLoadedApp } from '../test/render';

const first = makePost({ id: 2, name: 'POST 2', description: 'Segundo' });
const second = makePost({ id: 1, name: 'POST 1', description: 'Primero' });

function renderLoaded() {
  return renderLoadedApp([first, second]);
}

function rowButton(name: string) {
  return screen.getByRole('button', { name: `Eliminar ${name}` });
}

function dialog() {
  return screen.getByRole('dialog');
}

function confirmButton() {
  return within(dialog()).getByRole('button', { name: 'Eliminar' });
}

describe('PostList delete', () => {
  it('[TC-WEB-20] opens a labelled confirm dialog with focus on Cancelar', async () => {
    const { user } = await renderLoaded();

    await user.click(rowButton('POST 1'));

    expect(dialog()).toHaveAttribute('open');
    expect(dialog()).toHaveAccessibleName('¿Eliminar el post «POST 1»?');
    expect(within(dialog()).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    expect(confirmButton()).toBeEnabled();
  });

  it('[TC-WEB-20] keeps focus on Cancelar when opened again, also without StrictMode', async () => {
    renderApp([first, second], { strictMode: false });
    await screen.findByRole('table');
    const user = userEvent.setup();

    await user.click(rowButton('POST 1'));
    expect(within(dialog()).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await user.click(within(dialog()).getByRole('button', { name: 'Cancelar' }));
    expect(rowButton('POST 1')).toHaveFocus();

    await user.click(rowButton('POST 2'));
    expect(within(dialog()).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  });

  it('[TC-WEB-20] closes on Cancelar with no request and returns focus to the row button', async () => {
    const { client, user } = await renderLoaded();

    await user.click(rowButton('POST 1'));
    await user.click(within(dialog()).getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(rowButton('POST 1')).toHaveFocus();
    expect(client.remove).not.toHaveBeenCalled();
  });

  it('[TC-WEB-20] closes on Esc (the dialog cancel event) with no request and returns focus', async () => {
    const { client, user } = await renderLoaded();

    await user.click(rowButton('POST 2'));
    const cancelEvent = new Event('cancel', { cancelable: true });
    fireEvent(dialog(), cancelEvent);

    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(rowButton('POST 2')).toHaveFocus();
    expect(client.remove).not.toHaveBeenCalled();
  });

  it('[TC-WEB-20] closes on a backdrop click, but not on a click inside the panel', async () => {
    const { client, user } = await renderLoaded();

    await user.click(rowButton('POST 1'));
    await user.click(within(dialog()).getByText('¿Eliminar el post «POST 1»?'));
    expect(dialog()).toBeInTheDocument();

    await user.click(dialog());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(rowButton('POST 1')).toHaveFocus();
    expect(client.remove).not.toHaveBeenCalled();
  });

  it('[TC-WEB-20] reports a close by the browser itself as a cancel', async () => {
    const { client, user } = await renderLoaded();

    await user.click(rowButton('POST 1'));
    act(() => {
      (dialog() as HTMLDialogElement).close();
    });

    // A closed <dialog> is hidden from role queries, so check that it was unmounted.
    expect(document.querySelector('dialog')).toBeNull();
    expect(client.remove).not.toHaveBeenCalled();
  });

  it('[TC-WEB-21] confirms with one DELETE, disabled while in flight, then removes the row', async () => {
    const { client, user } = await renderLoaded();
    const deleting = deferred<Post>();
    client.remove.mockReturnValueOnce(deleting.promise);

    await user.click(rowButton('POST 1'));
    await user.dblClick(confirmButton());

    expect(client.remove).toHaveBeenCalledTimes(1);
    expect(client.remove).toHaveBeenCalledWith(1);
    expect(confirmButton()).toBeDisabled();
    expect(within(dialog()).getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    // A dialog the browser closed on its own must not let a second delete start meanwhile.
    expect(rowButton('POST 2')).toBeDisabled();

    const cancelEvent = new Event('cancel', { cancelable: true });
    fireEvent(dialog(), cancelEvent);
    await user.click(dialog());
    expect(dialog()).toBeInTheDocument();

    deleting.resolve(second);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('cell', { name: 'POST 2' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'POST 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(rowButton('POST 2')).toBeEnabled();
  });

  it('[TC-WEB-22] keeps the row and shows "No se pudo eliminar el post" on a network or server error', async () => {
    const { client, user } = await renderLoaded();
    client.remove.mockRejectedValueOnce(new PostsClientError({ kind: 'failed' }));

    await user.click(rowButton('POST 1'));
    await user.click(confirmButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo eliminar el post');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'POST 1' })).toBeInTheDocument();
    expect(rowButton('POST 1')).toHaveFocus();
  });

  it('[TC-WEB-22] removes the row and shows "El post ya no existía" on a 404', async () => {
    const { client, user } = await renderLoaded();
    client.remove.mockRejectedValueOnce(new PostsClientError({ kind: 'notFound' }));

    await user.click(rowButton('POST 1'));
    await user.click(confirmButton());

    expect(await screen.findByRole('status')).toHaveTextContent('El post ya no existía');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'POST 1' })).not.toBeInTheDocument();
  });

  it('[TC-WEB-22] lets the notice be dismissed', async () => {
    const { client, user } = await renderLoaded();
    client.remove.mockRejectedValueOnce(new PostsClientError({ kind: 'failed' }));

    await user.click(rowButton('POST 1'));
    await user.click(confirmButton());
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('PostList focus after the row is removed', () => {
  const third = makePost({ id: 3, name: 'POST 3', description: 'Tercero' });

  async function confirmDeleteOf(name: string, posts: Post[], removed: Post) {
    const view = await renderLoadedApp(posts);
    view.client.remove.mockResolvedValueOnce(removed);
    await view.user.click(rowButton(name));
    await view.user.click(confirmButton());
    await waitFor(() => {
      expect(screen.queryByRole('cell', { name })).not.toBeInTheDocument();
    });
    return view;
  }

  it('[TC-WEB-26] moves focus to the next row after deleting a middle row', async () => {
    await confirmDeleteOf('POST 2', [third, first, second], first);

    expect(rowButton('POST 1')).toHaveFocus();
  });

  it('[TC-WEB-26] moves focus to the previous row after deleting the last row', async () => {
    await confirmDeleteOf('POST 1', [third, first, second], second);

    expect(rowButton('POST 2')).toHaveFocus();
  });

  it('[TC-WEB-26] moves focus to the Lista heading after deleting the only row', async () => {
    const { user } = await confirmDeleteOf('POST 1', [second], second);

    expect(screen.getByRole('heading', { name: 'Lista' })).toHaveFocus();
    // The heading takes focus from script only: Tab moves on to the form, not to another heading.
    await user.tab();
    expect(screen.getByLabelText('Nombre', { exact: true })).toHaveFocus();
  });

  it('[TC-WEB-26] moves focus to the next row when the post was already gone (404)', async () => {
    const { client, user } = await renderLoadedApp([third, first, second]);
    client.remove.mockRejectedValueOnce(new PostsClientError({ kind: 'notFound' }));

    await user.click(rowButton('POST 3'));
    await user.click(confirmButton());

    expect(await screen.findByRole('status')).toHaveTextContent('El post ya no existía');
    expect(rowButton('POST 2')).toHaveFocus();
  });
});
