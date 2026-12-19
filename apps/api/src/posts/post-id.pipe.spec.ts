import { BadRequestException, type ExecutionContext } from '@nestjs/common';
import { MAX_POST_ID, PostIdPipe, readRouteParam } from './post-id.pipe';

describe('PostIdPipe', () => {
  const pipe = new PostIdPipe();

  it.each([
    ['1', 1],
    ['42', 42],
    ['2147483647', MAX_POST_ID],
  ])('[TC-API-05] accepts %s as id %d', (raw, id) => {
    expect(pipe.transform(raw)).toBe(id);
  });

  it.each(['abc', '1.5', '0', '-1', '2147483648', '01', '0x10', '1e3', ' 1', '', '99999999999'])(
    '[TC-API-05] rejects %j with a 400',
    (raw) => {
      expect(() => pipe.transform(raw)).toThrow(
        new BadRequestException('id must be an integer between 1 and 2147483647'),
      );
    },
  );

  it('[TC-API-05] rejects a value that is not a raw string', () => {
    expect(() => pipe.transform(5)).toThrow(BadRequestException);
  });
});

describe('readRouteParam', () => {
  it('reads the raw route parameter from the request, untouched', () => {
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ params: { id: '01' } }) }),
    } as unknown as ExecutionContext;

    expect(readRouteParam('id', context)).toBe('01');
  });
});
