import { currentMember, supabase } from '@/supabase/config';
import { PostData, StyleVote, User, Circle, CircleMember, SpotlightEntry } from './types';
import { getSubstylesForStyle } from './data/styles';
import { voteKey } from './data/styleVotes';

interface PostRow {
    id: string;
    user_id: string;
    user: { username: string; avatar_url: string | null } | null;
    country_name?: string;
    declared_genre: string;
    substyle?: string;
    caption?: string;
    created_at: string;
    post_images: { url: string; order_index: number; description?: string | null }[] | null;
}

const mapPost = (dbPost: PostRow): PostData => {
    const photos = [...(dbPost.post_images ?? [])].sort((a, b) => a.order_index - b.order_index);
    return {
        id: dbPost.id,
        userId: dbPost.user_id,
        username: dbPost.user?.username || 'unknown',
        avatarUrl: dbPost.user?.avatar_url ?? undefined,
        countryName: dbPost.country_name,
        images: photos.map(img => img.url),
        descriptions: photos.map(img => img.description ?? ''),
        style: dbPost.declared_genre,
        substyle: dbPost.substyle,
        caption: dbPost.caption,
        createdAt: dbPost.created_at
    };
};

export class SupabaseStore {

    async getAllPosts(): Promise<PostData[]> {
        const { data, error } = await supabase
            .from('posts')
            .select(`
                *,
                user:fg_users(username, avatar_url),
                post_images:fg_post_images(url, order_index, description)
            `)
            .order('created_at', { ascending: false })
            .overrideTypes<PostRow[], { merge: false }>();

        if (error || !data) throw new Error('Unable to load the feed.');

        return data.map(mapPost);
    }

    async getPost(id: string): Promise<PostData | null> {
        const { data, error } = await supabase
            .from('posts')
            .select(`
                *,
                user:fg_users(username, avatar_url),
                post_images:fg_post_images(url, order_index, description)
            `)
            .eq('id', id)
            .single<PostRow>();

        if (error || !data) return null;
        return mapPost(data);
    }

    async savePost(post: PostData & { credits?: import('./credits/model').Credits }): Promise<string> {
        const response = await fetch('/api/posts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                key: post.id,
                credits: post.credits,
                style: post.style,
                substyle: post.substyle,
                caption: post.caption ?? '',
                country: post.countryName || 'Everywhere',
                images: post.images.map((url, index) => ({ url, path: post.imagePaths?.[index], description: post.descriptions?.[index]?.trim() || undefined }))
            })
        });
        if (!response.ok && post.credits && [403,409].includes(response.status)) throw new Error('credits');
        if (!response.ok) throw new Error('Unable to publish this look.');
        const result = await response.json();
        if (typeof result?.id !== 'string') throw new Error('Missing post ID.');
        return result.id;
    }

    async deletePost(id: string): Promise<boolean> {
        const user = await currentMember();
        if (!user) return false;

        const { error } = await supabase
            .from('posts')
            .delete()
            .match({ id, user_id: user.id });

        return !error;
    }

    // PROFILE METHODS
    async getUser(username: string): Promise<User | null> {
        const { data, error } = await supabase.from('users').select('*').eq('username', username).single();
        if (error) return null;
        return {
            id: data.id,
            username: data.username,
            avatarUrl: data.avatar_url,
            bio: data.bio
        };
    }

    async getPostsByUsername(username: string): Promise<PostData[]> {
        // inner join on users to filter by username
        const { data, error } = await supabase
            .from('posts')
            .select(`
                *,
                user:fg_users!inner(username, avatar_url),
                post_images:fg_post_images(url, order_index, description)
            `)
            .eq('user.username', username)
            .order('created_at', { ascending: false })
            .overrideTypes<PostRow[], { merge: false }>();

        if (error) return [];
        return data.map(mapPost);
    }

    // VOTES
    async getPostIdsWithSuggestedSubstyles(style: string, substyle: string | null): Promise<Set<string>> {
        const children = substyle ? [substyle] : getSubstylesForStyle(style);
        const postIds = new Set<string>();
        if (!children.length) return postIds;

        const keys = children.map(child => voteKey(style, child));
        const pageSize = 500;
        let after: string | undefined;
        for (;;) {
            const query = supabase.from('post_genre_votes')
                .select('id,post_id')
                .eq('vote_type', 'SUGGESTED')
                .in('genre', keys)
                .order('id')
                .limit(pageSize);
            const { data, error } = await (after ? query.gt('id', after) : query)
                .overrideTypes<{ id: string; post_id: string }[], { merge: false }>();
            if (error || !data) throw new Error('Unable to load suggested substyles.');
            for (const row of data) postIds.add(row.post_id);
            if (data.length < pageSize) return postIds;
            after = data[data.length - 1].id;
        }
    }

    async getVotesForPost(postId: string): Promise<StyleVote[]> {
        const { data, error } = await supabase
            .from('post_genre_votes')
            .select('*')
            .eq('post_id', postId);

        if (error) throw new Error('Unable to load votes.');
        return data.map(v => ({
            postId: v.post_id,
            style: v.genre,
            userId: v.user_id,
            voteType: v.vote_type,
            createdAt: v.created_at
        }));
    }

    async addVote(vote: StyleVote): Promise<boolean> {
        const { error } = await supabase
            .from('post_genre_votes')
            .insert({
                post_id: vote.postId,
                user_id: vote.userId,
                genre: vote.style,
                vote_type: vote.voteType
            });
        return !error;
    }

    async removeVote(postId: string, style: string, userId: string): Promise<boolean> {
        const { error } = await supabase
            .from('post_genre_votes')
            .delete()
            .match({ post_id: postId, genre: style, user_id: userId });
        return !error;
    }

    async getVoteCountForStyle(postId: string, style: string): Promise<number> {
        const { count, error } = await supabase
            .from('post_genre_votes')
            .select('*', { count: 'exact', head: true })
            .match({ post_id: postId, genre: style, vote_type: 'DECLARED' });
        if (error || count === null) throw new Error('Unable to rank the feed.');
        return count;
    }

    async hasUserVotedForStyle(postId: string, style: string, userId: string): Promise<boolean> {
        const { count } = await supabase
            .from('post_genre_votes')
            .select('*', { count: 'exact', head: true })
            .match({ post_id: postId, genre: style, user_id: userId });
        return (count || 0) > 0;
    }

    async getSuggestedStylesForPost(postId: string, declaredStyle: string): Promise<string[]> {
        const votes = await this.getVotesForPost(postId);
        const suggestionsMap: Record<string, number> = {};
        votes.forEach(v => {
            if (v.voteType === 'SUGGESTED' && v.style !== declaredStyle) {
                suggestionsMap[v.style] = (suggestionsMap[v.style] || 0) + 1;
            }
        });
        return Object.keys(suggestionsMap).sort((a, b) => suggestionsMap[b] - suggestionsMap[a]);
    }

    // Circles Implementation
    async getCircleMemberships(userId: string, circleId?: string, activeOnly = false) {
        const query = supabase
            .from('circle_members')
            .select('role, status, circles:fg_circles(*)')
            .eq('user_id', userId);
        if (circleId) query.eq('circle_id', circleId);
        if (activeOnly) query.eq('status', 'ACTIVE');
        const { data, error } = await query.overrideTypes<
            Array<Pick<CircleMember, 'role' | 'status'> & { circles: Circle | null }>,
            { merge: false }
        >();

        if (error) throw error;
        return data.flatMap(({ circles, role, status }) =>
            circles ? [{ circle: circles, role, status }] : []
        );
    }

    async getCirclesForUser(userId: string): Promise<Circle[]> {
        const memberships = await this.getCircleMemberships(userId, undefined, true);
        return memberships.map(({ circle }) => circle);
    }

    async acceptCircleInvite(circleId: string, userId: string): Promise<boolean> {
        const { data, error } = await supabase
            .from('circle_members')
            .update({ status: 'ACTIVE', joined_at: new Date().toISOString() })
            .match({ circle_id: circleId, user_id: userId, role: 'MEMBER', status: 'INVITED' })
            .select('circle_id');
        return !error && data?.length === 1 && data[0].circle_id === circleId;
    }

    async createCircle(name: string, description: string | undefined, ownerUserId: string): Promise<Circle> {
        const { data: circle, error } = await supabase
            .from('circles')
            .insert({ name, description, owner_user_id: ownerUserId })
            .select()
            .single();
        if (error) throw error;

        // Preserve the new ID so retrying a failed membership write cannot create a second circle.
        try {
            await this.addCircleOwner(circle.id, ownerUserId);
        } catch {
            throw new CircleSetupError(circle.id);
        }
        return circle;
    }

    async addCircleOwner(circleId: string, ownerUserId: string): Promise<void> {
        const { error } = await supabase.from('circle_members').insert({
            circle_id: circleId,
            user_id: ownerUserId,
            role: 'OWNER',
            status: 'ACTIVE',
            invited_by_user_id: ownerUserId,
            joined_at: new Date().toISOString()
        });
        if (!error) return;
        if (error.code === '23505' && await this.isCircleMember(circleId, ownerUserId)) return;
        throw error;
    }

    async getCircle(circleId: string): Promise<Circle | null> {
        const { data, error } = await supabase
            .from('circles')
            .select('*')
            .eq('id', circleId)
            .single();

        if (error) return null;
        return data;
    }

    async updateCircle(circleId: string, name: string, description: string | undefined): Promise<boolean> {
        const user = await currentMember();
        if (!user) return false;

        const { data, error } = await supabase
            .from('circles')
            .update({ name, description, updated_at: new Date().toISOString() })
            .match({ id: circleId, owner_user_id: user.id })
            .select('id');

        return !error && data?.length === 1 && data[0].id === circleId;
    }

    async deleteCircle(circleId: string, ownerId: string): Promise<boolean> {
        const { data, error } = await supabase.from('circles')
            .delete()
            .match({ id: circleId, owner_user_id: ownerId })
            .select('id');
        return !error && data?.length === 1 && data[0].id === circleId;
    }

    async getCircleMembers(circleId: string, status: 'ACTIVE' | 'INVITED' = 'ACTIVE'): Promise<CircleMember[]> {
        const { data, error } = await supabase
            .from('circle_members')
            .select('*')
            .eq('circle_id', circleId)
            .eq('status', status);
        if (error) throw error;
        return data;
    }

    async isCircleMember(circleId: string, userId: string): Promise<boolean> {
        const { count } = await supabase
            .from('circle_members')
            .select('*', { count: 'exact', head: true })
            .match({ circle_id: circleId, user_id: userId, status: 'ACTIVE' });
        return (count || 0) > 0;
    }

    async inviteToCircle(circleId: string, username: string, invitedByUserId: string): Promise<boolean> {
        const user = await this.getUser(username);
        if (!user || user.id === invitedByUserId) return false;

        const { error } = await supabase
            .from('circle_members')
            .insert({
                circle_id: circleId,
                user_id: user.id,
                role: 'MEMBER',
                status: 'INVITED',
                invited_by_user_id: invitedByUserId
            });

        return !error;
    }

    async addToSpotlight(postId: string, circleId: string, userId: string): Promise<boolean> {
        const { data, error } = await supabase
            .from('spotlight_entries')
            .insert({ post_id: postId, circle_id: circleId, added_by_user_id: userId })
            .select('circle_id');
        return !error && data?.length === 1 && data[0].circle_id === circleId;
    }

    async removeFromSpotlight(postId: string, circleId: string): Promise<boolean> {
        const { data, error } = await supabase
            .from('spotlight_entries')
            .delete()
            .match({ post_id: postId, circle_id: circleId })
            .select('circle_id');
        return !error && data?.length === 1 && data[0].circle_id === circleId;
    }

    async getPostSpotlights(postId: string): Promise<Pick<SpotlightEntry, 'circle_id' | 'added_by_user_id'>[]> {
        const { data, error } = await supabase
            .from('spotlight_entries')
            .select('circle_id, added_by_user_id')
            .eq('post_id', postId);
        if (error) throw error;
        return data;
    }

    async getCirclesWithPostInSpotlight(postId: string): Promise<string[]> {
        return (await this.getPostSpotlights(postId)).map(item => item.circle_id);
    }

    async getSpotlightPostsForCircle(circleId: string): Promise<PostData[]> {
        const { data, error } = await supabase
            .from('spotlight_entries')
            .select(`
                posts:fg_posts(
                    *,
                    user:fg_users(username, avatar_url),
                    post_images:fg_post_images(url, order_index, description)
                )
            `)
            .eq('circle_id', circleId)
            .order('added_at', { ascending: false })
            .overrideTypes<Array<{ posts: PostRow | null }>, { merge: false }>();
        if (error) throw error;

        // Author and image order always come from the original post, never its curator.
        return data.flatMap(({ posts }) => posts ? [mapPost(posts)] : []);
    }
}

export class CircleSetupError extends Error {
    constructor(readonly circleId: string) {
        super('Circle created. Retry joining it as the owner.');
    }
}

export const supabaseStore = new SupabaseStore();
