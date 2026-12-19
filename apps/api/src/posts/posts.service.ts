import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Post } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const RECORD_NOT_FOUND = 'P2025';

export type NewPost = Pick<Post, 'name' | 'description'>;

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  create(post: NewPost): Promise<Post> {
    return this.prisma.post.create({ data: { name: post.name, description: post.description } });
  }

  findAll(): Promise<Post[]> {
    return this.prisma.post.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  }

  async remove(id: number): Promise<Post> {
    try {
      return await this.prisma.post.delete({ where: { id } });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === RECORD_NOT_FOUND
      ) {
        throw new NotFoundException(`post ${String(id)} not found`);
      }
      throw error;
    }
  }
}
