import { NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { PostsService } from './posts.service';

const post = {
  id: 7,
  name: 'POST 1',
  description: 'Hola',
  createdAt: new Date('2026-12-18T21:00:00.000Z'),
};

function setup() {
  const prismaPost = { create: jest.fn(), findMany: jest.fn(), delete: jest.fn() };
  const service = new PostsService({ post: prismaPost } as unknown as PrismaService);
  return { prismaPost, service };
}

function knownError(code: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('failed', { code, clientVersion: '7.10.1' });
}

describe('PostsService', () => {
  it('[TC-API-02] stores only the name and description and returns the created post', async () => {
    const { prismaPost, service } = setup();
    prismaPost.create.mockResolvedValue(post);

    await expect(service.create({ name: 'POST 1', description: 'Hola' })).resolves.toBe(post);
    expect(prismaPost.create).toHaveBeenCalledWith({
      data: { name: 'POST 1', description: 'Hola' },
    });
  });

  it('[TC-API-03] lists every post newest first, ties broken by id descending, with no pagination', async () => {
    const { prismaPost, service } = setup();
    prismaPost.findMany.mockResolvedValue([post]);

    await expect(service.findAll()).resolves.toEqual([post]);
    expect(prismaPost.findMany).toHaveBeenCalledWith({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  });

  describe('remove', () => {
    it('[TC-API-04] returns the deleted post', async () => {
      const { prismaPost, service } = setup();
      prismaPost.delete.mockResolvedValue(post);

      await expect(service.remove(7)).resolves.toBe(post);
      expect(prismaPost.delete).toHaveBeenCalledWith({ where: { id: 7 } });
    });

    it('[TC-API-04] turns a missing record (P2025) into a 404', async () => {
      const { prismaPost, service } = setup();
      prismaPost.delete.mockRejectedValue(knownError('P2025'));

      await expect(service.remove(7)).rejects.toThrow(new NotFoundException('post 7 not found'));
    });

    it.each([
      ['another Prisma error', knownError('P2002')],
      ['a non-Prisma error', new Error('connection lost')],
    ])('[TC-API-04] rethrows %s unchanged', async (_label, error) => {
      const { prismaPost, service } = setup();
      prismaPost.delete.mockRejectedValue(error);

      await expect(service.remove(7)).rejects.toBe(error);
    });
  });
});
