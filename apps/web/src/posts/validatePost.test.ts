import { describe, expect, it } from '@jest/globals';
import { DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH, validatePost } from './validatePost';

const valid = { name: 'POST 1', description: 'Hola, ¿cómo estás?' };

function nameError(name: string) {
  return validatePost({ ...valid, name }).errors.name;
}

function descriptionError(description: string) {
  return validatePost({ ...valid, description }).errors.description;
}

describe('validatePost', () => {
  it('[TC-WEB-09] uses the API limits', () => {
    expect(NAME_MAX_LENGTH).toBe(100);
    expect(DESCRIPTION_MAX_LENGTH).toBe(500);
  });

  it('[TC-WEB-09] accepts a valid post and returns it trimmed', () => {
    expect(
      validatePost({ name: '  POST 1 ', description: '\tHola, ¿cómo estás?\n' }),
    ).toStrictEqual({
      values: valid,
      errors: {},
    });
  });

  it('[TC-WEB-09] accepts 1 and 100 code points in the name, rejects 101', () => {
    expect(nameError('a')).toBeUndefined();
    expect(nameError('a'.repeat(100))).toBeUndefined();
    expect(nameError('a'.repeat(101))).toBe('El nombre no puede superar los 100 caracteres');
  });

  it('[TC-WEB-09] accepts 1 and 500 code points in the description, rejects 501', () => {
    expect(descriptionError('a')).toBeUndefined();
    expect(descriptionError('a'.repeat(500))).toBeUndefined();
    expect(descriptionError('a'.repeat(501))).toBe(
      'La descripción no puede superar los 500 caracteres',
    );
  });

  it('[TC-WEB-09] counts code points, not UTF-16 units: an emoji counts as one', () => {
    expect(nameError(`${'a'.repeat(99)}😀`)).toBeUndefined();
    expect(descriptionError(`${'a'.repeat(499)}😀`)).toBeUndefined();
    expect(nameError(`${'a'.repeat(100)}\uFE0F`)).toBe(
      'El nombre no puede superar los 100 caracteres',
    );
  });

  it('[TC-WEB-09] checks the length after trimming', () => {
    expect(nameError(`  ${'a'.repeat(100)}  `)).toBeUndefined();
  });

  it('[TC-WEB-09] rejects empty and whitespace-only values', () => {
    expect(nameError('')).toBe('El nombre es obligatorio');
    expect(nameError('   \t')).toBe('El nombre es obligatorio');
    expect(descriptionError('')).toBe('La descripción es obligatoria');
    expect(descriptionError(' \n ')).toBe('La descripción es obligatoria');
  });

  it('[TC-WEB-09] rejects NUL characters', () => {
    expect(nameError('a\u0000b')).toBe('El nombre contiene caracteres no permitidos');
    expect(descriptionError('a\u0000b')).toBe('La descripción contiene caracteres no permitidos');
  });

  it('[TC-WEB-09] reports NUL before length, as the API does', () => {
    expect(nameError(`${'a'.repeat(101)}\u0000`)).toBe(
      'El nombre contiene caracteres no permitidos',
    );
  });

  it('[TC-WEB-09] accepts accents and emoji', () => {
    expect(
      validatePost({ name: 'Café ñandú 🎉', description: 'Pingüino 🐧' }).errors,
    ).toStrictEqual({});
  });

  it('[TC-WEB-09] reports one message per invalid field', () => {
    expect(validatePost({ name: ' ', description: 'a'.repeat(501) }).errors).toStrictEqual({
      name: 'El nombre es obligatorio',
      description: 'La descripción no puede superar los 500 caracteres',
    });
  });
});
