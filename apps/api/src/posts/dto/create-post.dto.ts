import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsPostText } from '../../common/post-text.validator';

export const NAME_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 500;

export function trimIfString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreatePostDto {
  @ApiProperty({
    minLength: 1,
    maxLength: NAME_MAX_LENGTH,
    example: 'POST 1',
    description: 'Trimmed before validation',
  })
  @Transform(({ value }) => trimIfString(value))
  @IsPostText(NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: DESCRIPTION_MAX_LENGTH,
    example: 'Hola, ¿cómo estás?',
    description: 'Trimmed before validation',
  })
  @Transform(({ value }) => trimIfString(value))
  @IsPostText(DESCRIPTION_MAX_LENGTH)
  description!: string;
}
