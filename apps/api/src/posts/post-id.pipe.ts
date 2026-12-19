import {
  BadRequestException,
  createParamDecorator,
  Injectable,
  type ExecutionContext,
  type PipeTransform,
} from '@nestjs/common';

export const MAX_POST_ID = 2147483647;
const CANONICAL_POSITIVE_INTEGER = /^[1-9]\d*$/;

export function readRouteParam(name: string, context: ExecutionContext): unknown {
  return context.switchToHttp().getRequest<{ params: Record<string, string> }>().params[name];
}

// @Param() is not used for the id: the global ValidationPipe (transform: true) coerces a
// number-typed @Param() with `+value` before any param pipe runs, which would turn "01",
// "0x10" or "1e3" into valid ids. Custom decorators are left untouched by that pipe.
export const RawParam = createParamDecorator(readRouteParam);

@Injectable()
export class PostIdPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    if (
      typeof value !== 'string' ||
      !CANONICAL_POSITIVE_INTEGER.test(value) ||
      Number(value) > MAX_POST_ID
    ) {
      throw new BadRequestException(`id must be an integer between 1 and ${String(MAX_POST_ID)}`);
    }
    return Number(value);
  }
}
