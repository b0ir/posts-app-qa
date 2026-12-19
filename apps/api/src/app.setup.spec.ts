import type { INestApplication } from '@nestjs/common';
import { configureApp } from './app.setup';

describe('configureApp', () => {
  it('serves every route under the /api prefix', () => {
    const setGlobalPrefix = jest.fn();
    const app = { setGlobalPrefix } as unknown as INestApplication;

    configureApp(app);

    expect(setGlobalPrefix).toHaveBeenCalledWith('api');
  });
});
