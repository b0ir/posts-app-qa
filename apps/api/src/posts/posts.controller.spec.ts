import { CreatePostDto } from './dto/create-post.dto';
import { PostsController } from './posts.controller';
import type { PostsService } from './posts.service';

describe('PostsController', () => {
  const post = { id: 3, name: 'n', description: 'd', createdAt: new Date() };
  const service = { findAll: jest.fn(), create: jest.fn(), remove: jest.fn() };
  const controller = new PostsController(service as unknown as PostsService);

  it('delegates list, create and delete to the service and returns its result', async () => {
    service.findAll.mockResolvedValue([post]);
    service.create.mockResolvedValue(post);
    service.remove.mockResolvedValue(post);

    await expect(controller.findAll()).resolves.toEqual([post]);
    const dto = Object.assign(new CreatePostDto(), { name: 'n', description: 'd' });
    await expect(controller.create(dto)).resolves.toBe(post);
    expect(service.create).toHaveBeenCalledWith(dto);
    await expect(controller.remove(3)).resolves.toBe(post);
    expect(service.remove).toHaveBeenCalledWith(3);
  });
});
