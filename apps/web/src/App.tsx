import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import styles from './App.module.css';
import { PostFilter } from './components/PostFilter';
import { PostForm } from './components/PostForm';
import { PostList } from './components/PostList';
import { fetchPosts } from './posts/postsSlice';
import { useAppDispatch } from './store';

interface RegionProps {
  title: string;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}

// The heading takes focus only from script (tabIndex -1): it is not a Tab stop.
function Region({ title, headingRef, children }: RegionProps) {
  const headingId = useId();
  return (
    <section className={styles.region} aria-labelledby={headingId}>
      <h2 ref={headingRef} id={headingId} className={styles.regionTitle} tabIndex={-1}>
        {title}
      </h2>
      <div className={styles.panel}>{children}</div>
    </section>
  );
}

export function App() {
  const dispatch = useAppDispatch();
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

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
      <Region title="Filtro">
        <PostFilter />
      </Region>
      <Region title="Lista" headingRef={listHeadingRef}>
        <PostList headingRef={listHeadingRef} />
      </Region>
      <Region title="Formulario">
        <PostForm />
      </Region>
    </main>
  );
}
