import PostDetailClient from "../../../post/PostDetailClient";

export default async function PostPage({ params }: { params: Promise<{ username: string; id: string }> }) {
    const { id, username } = await params;
    return <PostDetailClient key={id} id={id} username={username} />;
}
