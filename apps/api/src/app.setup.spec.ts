import { BadRequestException, ValidationPipe, type INestApplication } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { configureApp, createValidationPipe } from './app.setup';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { CreatePostDto } from './posts/dto/create-post.dto';

describe('configureApp', () => {
  it('serves every route under /api with the validation pipe, the error filter and Swagger at /api/docs', () => {
    const setGlobalPrefix = jest.fn();
    const useGlobalPipes = jest.fn();
    const useGlobalFilters = jest.fn();
    const app = {
      setGlobalPrefix,
      useGlobalPipes,
      useGlobalFilters,
    } as unknown as INestApplication;
    const createDocument = jest.spyOn(SwaggerModule, 'createDocument').mockReturnValue({} as never);
    const setup = jest.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);

    configureApp(app);

    expect(setGlobalPrefix).toHaveBeenCalledWith('api');
    expect(useGlobalPipes).toHaveBeenCalledWith(expect.any(ValidationPipe));
    expect(useGlobalFilters).toHaveBeenCalledWith(expect.any(ApiExceptionFilter));
    expect(createDocument).toHaveBeenCalledWith(
      app,
      expect.objectContaining({
        info: expect.objectContaining({ title: 'Posts API', version: '1.0' }) as unknown,
      }),
    );
    expect(setup).toHaveBeenCalledWith('api/docs', app, {});
  });
});

describe('createValidationPipe', () => {
  const metadata = { type: 'body' as const, metatype: CreatePostDto };

  it('rejects unknown properties instead of silently dropping them', async () => {
    await expect(
      createValidationPipe().transform({ name: 'a', description: 'b', extra: 1 }, metadata),
    ).rejects.toThrow(BadRequestException);
  });

  it('hands the handler a transformed DTO instance', async () => {
    const dto: unknown = await createValidationPipe().transform(
      { name: ' a ', description: 'b' },
      metadata,
    );

    expect(dto).toBeInstanceOf(CreatePostDto);
    expect(dto).toEqual({ name: 'a', description: 'b' });
  });
});
