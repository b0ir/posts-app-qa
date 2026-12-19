import { useId, useState, type SubmitEvent } from 'react';
import { truncateToCodePoints } from '../posts/codePoints';
import { filterApplied } from '../posts/postsSlice';
import { NAME_MAX_LENGTH } from '../posts/validatePost';
import { useAppDispatch } from '../store';
import controls from '../ui/controls.module.css';
import styles from './PostFilter.module.css';

// The term is applied on Buscar or Enter, never while typing.
export function PostFilter() {
  const dispatch = useAppDispatch();
  const [term, setTerm] = useState('');
  const inputId = useId();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    dispatch(filterApplied(term));
  }

  return (
    <form role="search" className={styles.filter} onSubmit={handleSubmit}>
      <div className={styles.field}>
        <label htmlFor={inputId} className={controls.label}>
          Filtro de Nombre
        </label>
        <input
          id={inputId}
          className={controls.input}
          type="text"
          value={term}
          onChange={(event) => {
            // No name is longer than this, so a longer term could never match.
            setTerm(truncateToCodePoints(event.target.value, NAME_MAX_LENGTH));
          }}
          autoComplete="off"
        />
      </div>
      <button type="submit" className={controls.secondary}>
        Buscar
      </button>
    </form>
  );
}
