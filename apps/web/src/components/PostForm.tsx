import { useId, useRef, useState, type SubmitEvent, type RefObject } from 'react';
import type { NewPost } from '../posts/post';
import { createPost } from '../posts/postsSlice';
import { validatePost, type PostFieldErrors } from '../posts/validatePost';
import { useAppDispatch, useAppSelector } from '../store';
import controls from '../ui/controls.module.css';
import styles from './PostForm.module.css';

const EMPTY: NewPost = { name: '', description: '' };

export function PostForm() {
  const dispatch = useAppDispatch();
  const isPending = useAppSelector((state) => state.posts.createStatus === 'pending');
  const createError = useAppSelector((state) => state.posts.createError);
  const [values, setValues] = useState<NewPost>(EMPTY);
  const [errors, setErrors] = useState<PostFieldErrors>({});
  const nameRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLInputElement>(null);
  const ids = { name: useId(), description: useId() };

  function update(field: keyof NewPost, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validatePost(values);
    setErrors(validation.errors);
    if (validation.errors.name !== undefined) {
      nameRef.current?.focus();
      return;
    }
    if (validation.errors.description !== undefined) {
      descriptionRef.current?.focus();
      return;
    }
    const result = await dispatch(createPost(validation.values));
    if (createPost.fulfilled.match(result)) {
      setValues(EMPTY);
    }
  }

  function field(name: keyof NewPost, label: string, ref: RefObject<HTMLInputElement | null>) {
    const error = errors[name];
    const errorId = `${ids[name]}-error`;
    return (
      <div className={styles.field}>
        <label htmlFor={ids[name]} className={controls.label}>
          {label}
        </label>
        <input
          ref={ref}
          id={ids[name]}
          className={controls.input}
          type="text"
          value={values[name]}
          onChange={(event) => {
            update(name, event.target.value);
          }}
          aria-invalid={error !== undefined}
          aria-describedby={error !== undefined ? errorId : undefined}
          autoComplete="off"
        />
        {error !== undefined && (
          <p id={errorId} className={controls.fieldError}>
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)} noValidate>
      <div className={styles.fields}>
        {field('name', 'Nombre', nameRef)}
        {field('description', 'Descripción', descriptionRef)}
      </div>
      {createError?.kind === 'validation' && (
        <div role="alert" className={styles.serverError}>
          <p>El servidor rechazó el post:</p>
          <ul>
            {createError.messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}
      {createError?.kind === 'failed' && (
        <p role="alert" className={styles.serverError}>
          No se pudo crear el post
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={controls.primary} disabled={isPending}>
          Crear
        </button>
      </div>
    </form>
  );
}
