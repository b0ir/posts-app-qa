import {
  registerDecorator,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';

// Length is counted in Unicode code points, as Postgres varchar(n) does. class-validator's
// @Length is not used: validator.js also discounts U+FE0E/U+FE0F, so a value one code point
// over the column limit would pass validation and then fail in the database.
export function codePointLength(value: string): number {
  // eslint-disable-next-line @typescript-eslint/no-misused-spread -- code points are the unit on purpose (see above)
  return [...value].length;
}

export function postTextViolation(
  value: unknown,
  property: string,
  maxLength: number,
): string | undefined {
  if (value === undefined || value === null) {
    return `${property} is required`;
  }
  if (typeof value !== 'string') {
    return `${property} must be a string`;
  }
  if (value.length === 0) {
    return `${property} must not be empty`;
  }
  // PostgreSQL text types cannot store U+0000; without this rule the insert fails with a 500.
  if (value.includes('\u0000')) {
    return `${property} must not contain NUL characters`;
  }
  if (codePointLength(value) > maxLength) {
    return `${property} must be at most ${String(maxLength)} characters`;
  }
  return undefined;
}

@ValidatorConstraint({ name: 'postText' })
export class PostTextConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    return postTextViolation(value, args.property, args.constraints[0] as number) === undefined;
  }

  defaultMessage(args: ValidationArguments): string {
    return postTextViolation(args.value, args.property, args.constraints[0] as number) ?? '';
  }
}

export function IsPostText(maxLength: number): PropertyDecorator {
  return (target, propertyName) => {
    registerDecorator({
      target: target.constructor,
      propertyName: String(propertyName),
      constraints: [maxLength],
      validator: PostTextConstraint,
    });
  };
}
