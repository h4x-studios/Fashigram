import type { PostData } from './types';

export function profilePath(username: string) {
    return '/profile/' + encodeURIComponent(username);
}

export function postPath({ username, id }: Pick<PostData, 'username' | 'id'>) {
    return '/' + encodeURIComponent(username) + '/post/' + encodeURIComponent(id);
}

export function isPostPath(pathname: string) {
    return /^\/(?:[^/]+\/)?post\/[^/]+\/?$/.test(pathname);
}
