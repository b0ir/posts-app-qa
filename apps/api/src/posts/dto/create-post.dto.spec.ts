import { BadRequestException } from '@nestjs/common';
import { createValidationPipe } from '../../app.setup';
import { CreatePostDto, trimIfString } from './create-post.dto';

const metadata = { type: 'body' as const, metatype: CreatePostDto };

async function validate(body: unknown): Promise<string[]> {
  try {
    await createValidationPipe().transform(body, metadata);
    return [];
  } catch (error: unknown) {
    if (!(error instanceof BadRequestException)) {
      throw error;
    }
    return (error.getResponse() as { message: string[] }).message;
  }
}

const emoji = '😀';

describe('CreatePostDto', () => {
  describe('[TC-API-06] length boundaries in code points', () => {
    it.each([
      ['name', 1, 100],
      ['description', 1, 500],
    ])('%s accepts %d and %d code points', async (field, min, max) => {
      expect(await validate({ name: 'n', description: 'd', [field]: 'a'.repeat(min) })).toEqual([]);
      expect(await validate({ name: 'n', description: 'd', [field]: 'a'.repeat(max) })).toEqual([]);
    });

    it.each([
      ['name', 101, 'name must be at most 100 characters'],
      ['description', 501, 'description must be at most 500 characters'],
    ])('%s rejects %d code points', async (field, length, message) => {
      expect(await validate({ name: 'n', description: 'd', [field]: 'a'.repeat(length) })).toEqual([
        message,
      ]);
    });

    it.each([
      ['name', 'name must not be empty'],
      ['description', 'description must not be empty'],
    ])('%s rejects 0 code points', async (field, message) => {
      expect(await validate({ name: 'n', description: 'd', [field]: '' })).toEqual([message]);
    });

    it('accepts a 100-code-point name ending in an emoji (101 UTF-16 units)', async () => {
      const name = 'a'.repeat(99) + emoji;
      expect(name.length).toBe(101);

      expect(await validate({ name, description: 'd' })).toEqual([]);
    });

    it('rejects 101 code points even when one is a variation selector (U+FE0F)', async () => {
      const name = 'a'.repeat(100) + '\uFE0F';

      expect(await validate({ name, description: 'd' })).toEqual([
        'name must be at most 100 characters',
      ]);
    });

    it('accepts accents and emoji', async () => {
      expect(
        await validate({ name: 'Café ñandú', description: `Hola ${emoji} ¿cómo estás?` }),
      ).toEqual([]);
    });
  });

  describe('[TC-API-07] required strings, trimmed, no unknown properties', () => {
    it('trims leading and trailing whitespace before validating and storing', async () => {
      const dto: unknown = await createValidationPipe().transform(
        { name: '  POST 1 \n', description: '\t Hola ' },
        metadata,
      );

      expect(dto).toEqual({ name: 'POST 1', description: 'Hola' });
    });

    it('counts the length after trimming', async () => {
      expect(await validate({ name: ` ${'a'.repeat(100)} `, description: 'd' })).toEqual([]);
    });

    it.each([
      [{ name: '   ', description: 'd' }, ['name must not be empty']],
      [{ name: 'n', description: ' \t\n ' }, ['description must not be empty']],
      [{}, ['name is required', 'description is required']],
      [{ name: null, description: 'd' }, ['name is required']],
      [{ name: 5, description: true }, ['name must be a string', 'description must be a string']],
      [
        { name: ['a'], description: { text: 'd' } },
        ['name must be a string', 'description must be a string'],
      ],
      [{ name: 'n', description: 'd', id: 3 }, ['property id should not exist']],
      [{ name: 'a\u0000', description: 'd' }, ['name must not contain NUL characters']],
    ])('rejects %j with one message per violated rule', async (body, messages) => {
      expect(await validate(body)).toEqual(messages);
    });
  });
});

describe('trimIfString', () => {
  it('trims strings and passes anything else through for the validator to reject', () => {
    expect(trimIfString('  a  ')).toBe('a');
    expect(trimIfString(5)).toBe(5);
  });
});
