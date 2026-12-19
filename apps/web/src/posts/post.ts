export interface Post {
  id: number;
  name: string;
  description: string;
  createdAt: string;
}

export interface NewPost {
  name: string;
  description: string;
}
