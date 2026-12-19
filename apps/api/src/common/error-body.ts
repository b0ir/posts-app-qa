import { ApiProperty } from '@nestjs/swagger';

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string[];
}

export class ErrorBodyDto implements ErrorBody {
  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({ example: 'Bad Request' })
  error!: string;

  @ApiProperty({ type: [String], example: ['name must be at most 100 characters'] })
  message!: string[];
}
