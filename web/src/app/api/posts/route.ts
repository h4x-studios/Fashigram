import { ALL_STYLES, getSubstylesForStyle } from '@/app/data/styles';
import { origin, snapEnabled, privateHeaders, sharedClient } from '@/supabase/shared';

type Photo = { url: string; path: string; description?: string };
function isPhoto(value: unknown): value is Photo {
    return !!value && typeof value === 'object' &&
        'url' in value && typeof value.url === 'string' && !!value.url &&
        'path' in value && typeof value.path === 'string' && !!value.path &&
        (!('description' in value) || (typeof value.description === 'string' && value.description.length <= 240));
}

export async function POST(request: Request) {
    const fail = (status: number) => new Response(null, { status, headers: privateHeaders });
    if (request.headers.get('origin') !== origin) return fail(403);
    const body = await request.text();
    if (body.length > 65536) return fail(413);

    let payload;
    try {
        payload = JSON.parse(body);
    } catch {
        return fail(400);
    }
    if (!payload || typeof payload.key !== 'string' ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(payload.key) ||
        !ALL_STYLES.includes(payload.style) ||
        (payload.substyle != null && !getSubstylesForStyle(payload.style).includes(payload.substyle)) ||
        typeof payload.country !== 'string' ||
        typeof payload.caption !== 'string' || !Array.isArray(payload.images) ||
        payload.images.length < 1 || payload.images.length > 3 || !payload.images.every(isPhoto)) {
        return fail(400);
    }

    // The database resolves the author from the scoped session and validates the
    // public URL and storage path of every image under the existing row policies.
    if (payload.credits && !snapEnabled) return fail(404);
    const client = await sharedClient();
    const { data, error } = await client.rpc(payload.credits ? 'fg_publish_look' : 'fg_publish_post', {
        ...(payload.credits ? {p_credits: payload.credits} : {}),
        p_key: payload.key,
        p_style: payload.style,
        p_substyle: payload.substyle ?? null,
        p_country: payload.country,
        p_caption: payload.caption,
        p_images: payload.images.map(({ url, path, description }: Photo) => ({ url, path, description }))
    });
    if (error?.code === '42501') return fail(403);
    if (error?.code === '23505') return fail(409);
    if (error || typeof data !== 'string') return fail(503);
    return Response.json({ id: data }, { headers: privateHeaders });
}
