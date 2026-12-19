import type { PostData, StyleVote } from '../types';
import { ALL_STYLES, getSubstylesForStyle } from './styles';

// The vote table is unique by post, voter and genre. Keep existing parent
// genres unchanged and qualify children that can belong to several parents.
export function voteKey(style: string, substyle?: string | null) {
    return substyle ? `${style} > ${substyle}` : style;
}

const choices = new Map<string, { style: string; substyle?: string }>();
for (const style of ALL_STYLES) {
    choices.set(style, { style });
    for (const substyle of getSubstylesForStyle(style)) {
        choices.set(voteKey(style, substyle), { style, substyle });
    }
}

export function matchesSuggestion(keys: string[], style: string, substyle: string | null) {
    return keys.some(key => {
        const choice = choices.get(key);
        return choice?.style === style && (!substyle || choice.substyle === substyle);
    });
}

export interface StyleBranch {
    style: string;
    substyles: string[];
}

export function groupVotes(post: Pick<PostData, 'style' | 'substyle'>, votes: StyleVote[], userId?: string) {
    const counts = new Map<string, number>();
    const userVotes = new Set<string>();
    const children = new Map<string, Set<string>>();
    children.set(post.style, new Set(post.substyle ? [post.substyle] : []));

    for (const vote of votes) {
        const choice = choices.get(vote.style);
        if (!choice || (vote.voteType === 'DECLARED') !== (vote.style === post.style)) continue;
        const { style, substyle } = choice;
        // A child keeps its parent visible even if the last parent vote is undone.
        if (!children.has(style)) children.set(style, new Set());
        if (substyle) children.get(style)!.add(substyle);
        counts.set(vote.style, (counts.get(vote.style) ?? 0) + 1);
        if (vote.userId === userId) userVotes.add(vote.style);
    }

    const count = (key: string) => counts.get(key) ?? 0;
    const suggested = [...children.keys()].filter(style => style !== post.style)
        .sort((a, b) => count(b) - count(a));
    const branches = [post.style, ...suggested].map(style => ({
        style,
        substyles: [...children.get(style)!],
    }));
    return { branches, count, userVotes };
}
