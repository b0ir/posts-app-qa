import { codePointLength, PostTextConstraint, postTextViolation } from './post-text.validator';

describe('codePointLength', () => {
  it('counts Unicode code points, not UTF-16 units', () => {
    expect(codePointLength('abc')).toBe(3);
    expect(codePointLength('😀')).toBe(1);
    expect(codePointLength('a\uFE0F')).toBe(2);
    expect(codePointLength('')).toBe(0);
  });
});

describe('postTextViolation', () => {
  it.each([
    [undefined, 'name is required'],
    [null, 'name is required'],
    [7, 'name must be a string'],
    ['', 'name must not be empty'],
    ['a\u0000b', 'name must not contain NUL characters'],
    ['abcd', 'name must be at most 3 characters'],
  ])('reports %j as %j', (value, message) => {
    expect(postTextViolation(value, 'name', 3)).toBe(message);
  });

  it.each(['a', 'abc', '😀😀😀'])('accepts %j up to the limit', (value) => {
    expect(postTextViolation(value, 'name', 3)).toBeUndefined();
  });
});

describe('PostTextConstraint', () => {
  const args = (value: unknown) => ({
    value,
    property: 'name',
    constraints: [3],
    object: {},
    targetName: 'Dto',
  });

  it('reports the violation as its message', () => {
    const constraint = new PostTextConstraint();

    expect(constraint.validate('abcd', args('abcd'))).toBe(false);
    expect(constraint.defaultMessage(args('abcd'))).toBe('name must be at most 3 characters');
    expect(constraint.validate('abc', args('abc'))).toBe(true);
    expect(constraint.defaultMessage(args('abc'))).toBe('');
  });
});
