import { useId, useState, type SubmitEvent } from 'react';
import { filterApplied } from '../posts/postsSlice';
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
            setTerm(event.target.value);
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
