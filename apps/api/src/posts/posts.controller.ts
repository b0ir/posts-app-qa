import { Body, Controller, Delete, Get, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorBodyDto } from '../common/error-body';
import type { Post as PostRecord } from '../generated/prisma/client';
import { CreatePostDto } from './dto/create-post.dto';
import { PostDto } from './dto/post.dto';
import { MAX_POST_ID, PostIdPipe, RawParam } from './post-id.pipe';
import { PostsService } from './posts.service';

@ApiTags('posts')
@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Get()
  @ApiOkResponse({ type: [PostDto], description: 'All posts, newest first' })
  findAll(): Promise<PostRecord[]> {
    return this.postsService.findAll();
  }

  @Post()
  @ApiCreatedResponse({ type: PostDto, description: 'The created post' })
  @ApiBadRequestResponse({ type: ErrorBodyDto })
  create(@Body() dto: CreatePostDto): Promise<PostRecord> {
    return this.postsService.create(dto);
  }

  @Delete(':id')
  @ApiParam({ name: 'id', schema: { type: 'integer', minimum: 1, maximum: MAX_POST_ID } })
  @ApiOkResponse({ type: PostDto, description: 'The deleted post' })
  @ApiBadRequestResponse({ type: ErrorBodyDto })
  @ApiNotFoundResponse({ type: ErrorBodyDto })
  remove(@RawParam('id', PostIdPipe) id: number): Promise<PostRecord> {
    return this.postsService.remove(id);
  }
}
