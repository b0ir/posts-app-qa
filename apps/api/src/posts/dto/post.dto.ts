import { ApiProperty } from '@nestjs/swagger';

export class PostDto {
  @ApiProperty({ example: 12 })
  id!: number;

  @ApiProperty({ example: 'POST 1' })
  name!: string;

  @ApiProperty({ example: 'Hola, ¿cómo estás?' })
  description!: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-18T21:00:00.000Z' })
  createdAt!: Date;
}
