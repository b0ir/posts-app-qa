import type { NewPost } from './post';

export const NAME_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 500;

export type PostFieldErrors = Partial<Record<keyof NewPost, string>>;

export interface PostValidation {
  values: NewPost;
  errors: PostFieldErrors;
}

interface FieldCopy {
  required: string;
  tooLong: string;
  forbidden: string;
}

const COPY: Record<keyof NewPost, FieldCopy> = {
  name: {
    required: 'El nombre es obligatorio',
    tooLong: `El nombre no puede superar los ${String(NAME_MAX_LENGTH)} caracteres`,
    forbidden: 'El nombre contiene caracteres no permitidos',
  },
  description: {
    required: 'La descripción es obligatoria',
    tooLong: `La descripción no puede superar los ${String(DESCRIPTION_MAX_LENGTH)} caracteres`,
    forbidden: 'La descripción contiene caracteres no permitidos',
  },
};

// Length is counted in Unicode code points, as the API and Postgres varchar(n) do.
function codePointLength(value: string): number {
  // eslint-disable-next-line @typescript-eslint/no-misused-spread -- code points are the unit on purpose (see above)
  return [...value].length;
}

// Same rules, in the same order, as the API's post text validator.
function fieldError(value: string, maxLength: number, copy: FieldCopy): string | undefined {
  if (value.length === 0) {
    return copy.required;
  }
  if (value.includes('\u0000')) {
    return copy.forbidden;
  }
  if (codePointLength(value) > maxLength) {
    return copy.tooLong;
  }
  return undefined;
}

export function validatePost(input: NewPost): PostValidation {
  const values: NewPost = { name: input.name.trim(), description: input.description.trim() };
  const errors: PostFieldErrors = {};
  const nameError = fieldError(values.name, NAME_MAX_LENGTH, COPY.name);
  if (nameError !== undefined) {
    errors.name = nameError;
  }
  const descriptionError = fieldError(values.description, DESCRIPTION_MAX_LENGTH, COPY.description);
  if (descriptionError !== undefined) {
    errors.description = descriptionError;
  }
  return { values, errors };
}
