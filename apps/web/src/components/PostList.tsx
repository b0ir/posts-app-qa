import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Post } from '../posts/post';
import { deletePost, noticeDismissed } from '../posts/postsSlice';
import { selectVisiblePosts } from '../posts/selectors';
import { useAppDispatch, useAppSelector } from '../store';
import controls from '../ui/controls.module.css';
import { ConfirmDialog } from './ConfirmDialog';
import styles from './PostList.module.css';

const NOTICE_COPY = {
  deleteFailed: 'No se pudo eliminar el post',
  alreadyDeleted: 'El post ya no existía',
} as const;

interface PostListProps {
  // Where focus goes when a delete leaves no row to land on.
  headingRef: RefObject<HTMLHeadingElement | null>;
}

export function PostList({ headingRef }: PostListProps) {
  const dispatch = useAppDispatch();
  const status = useAppSelector((state) => state.posts.status);
  const hasPosts = useAppSelector((state) => state.posts.items.length > 0);
  const appliedFilter = useAppSelector((state) => state.posts.appliedFilter);
  const deletingId = useAppSelector((state) => state.posts.deletingId);
  const notice = useAppSelector((state) => state.posts.notice);
  const visiblePosts = useAppSelector(selectVisiblePosts);
  const [confirming, setConfirming] = useState<Post | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const triggerRowRef = useRef(0);
  const tableBodyRef = useRef<HTMLTableSectionElement>(null);

  // Runs after the commit that removed the dialog, when the row buttons are enabled again.
  // Focus goes back to the row's button; if the row is gone, to the row now in its place
  // (the next one, else the previous one), and to the list heading when no row is left.
  useEffect(() => {
    const trigger = triggerRef.current;
    if (confirming !== null || trigger === null) {
      return;
    }
    if (trigger.isConnected) {
      trigger.focus();
      return;
    }
    const rows = tableBodyRef.current?.rows;
    const row = rows?.item(triggerRowRef.current) ?? rows?.item(triggerRowRef.current - 1);
    (row?.querySelector('button') ?? headingRef.current)?.focus();
  }, [confirming, headingRef]);

  function askToDelete(post: Post, trigger: HTMLButtonElement, rowIndex: number) {
    triggerRef.current = trigger;
    triggerRowRef.current = rowIndex;
    setConfirming(post);
  }

  function closeDialog() {
    setConfirming(null);
  }

  async function confirmDelete(post: Post) {
    await dispatch(deletePost(post.id));
    closeDialog();
  }

  if (status === 'failed') {
    return (
      <p role="alert" className={styles.state}>
        No se pudieron cargar los posts. Recarga la página.
      </p>
    );
  }
  if (status !== 'succeeded') {
    return (
      <p role="status" className={styles.state}>
        Cargando posts…
      </p>
    );
  }

  return (
    <>
      {notice && (
        <div role={notice === 'deleteFailed' ? 'alert' : 'status'} className={styles.notice}>
          <span>{NOTICE_COPY[notice]}</span>
          <button
            type="button"
            className={styles.dismiss}
            onClick={() => dispatch(noticeDismissed())}
          >
            Cerrar
          </button>
        </div>
      )}
      {!hasPosts && (
        <p role="status" className={styles.state}>
          Aún no hay posts
        </p>
      )}
      {hasPosts && visiblePosts.length === 0 && (
        <p role="status" className={styles.state}>
          Sin resultados para «{appliedFilter}»
        </p>
      )}
      {visiblePosts.length > 0 && (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col" className={styles.name}>
                Nombre
              </th>
              <th scope="col">Descripción</th>
              <th scope="col" className={styles.actionColumn}>
                Acción
              </th>
            </tr>
          </thead>
          <tbody ref={tableBodyRef}>
            {visiblePosts.map((post, rowIndex) => (
              <tr key={post.id}>
                <td className={styles.name}>{post.name}</td>
                <td className={styles.description}>{post.description}</td>
                <td className={styles.actionColumn}>
                  <button
                    type="button"
                    className={controls.dangerText}
                    aria-label={`Eliminar ${post.name}`}
                    disabled={deletingId !== null}
                    onClick={(event) => {
                      askToDelete(post, event.currentTarget, rowIndex);
                    }}
                  >
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {confirming && (
        <ConfirmDialog
          message={`¿Eliminar el post «${confirming.name}»?`}
          confirmLabel="Eliminar"
          isBusy={deletingId === confirming.id}
          onConfirm={() => void confirmDelete(confirming)}
          onCancel={closeDialog}
        />
      )}
    </>
  );
}
