import { useEffect, useId, type ReactNode } from 'react';
import styles from './App.module.css';
import { PostFilter } from './components/PostFilter';
import { PostForm } from './components/PostForm';
import { PostList } from './components/PostList';
import { fetchPosts } from './posts/postsSlice';
import { useAppDispatch } from './store';

function Region({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section className={styles.region} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.regionTitle}>
        <span className={styles.regionNumber} aria-hidden="true">
          {number}
        </span>
        {title}
      </h2>
      <div className={styles.regionBody}>{children}</div>
    </section>
  );
}

export function App() {
  const dispatch = useAppDispatch();

  // The list endpoint is called once per view load; the thunk's condition makes
  // StrictMode's second effect run a no-op.
  // Stryker disable ArrayDeclaration: dispatch never changes, so [] behaves the same
  useEffect(() => {
    void dispatch(fetchPosts());
  }, [dispatch]);
  // Stryker restore ArrayDeclaration

  return (
    <main className={styles.app}>
      <header className={styles.masthead}>
        <h1 className={styles.title}>Posts</h1>
      </header>
      <Region number="01" title="Filtro">
        <PostFilter />
      </Region>
      <Region number="02" title="Lista">
        <PostList />
      </Region>
      <Region number="03" title="Formulario">
        <PostForm />
      </Region>
    </main>
  );
}
