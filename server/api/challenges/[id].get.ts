import {Endpoint} from "#server/endpoint";

export interface WordChallengeQuestion {
    kind: string;
    prompt: string;
    options: string[];
    correctIndex: number;
}

export interface WordChallengeResult {
    wordId: string;
    term: string;
    question: WordChallengeQuestion;
}

const ID_SHAPE = /^[A-Za-z0-9-]{20,40}$/;
const LANGUAGES = ['en', 'fr', 'es', 'de'];

function languageOf(event: Parameters<typeof getQuery>[0]): string | null {
    const lang = getQuery(event).lang;
    const value = typeof lang === 'string' ? lang.toLowerCase() : '';
    return LANGUAGES.includes(value) ? value : null;
}

export default defineCachedEventHandler(async (event) => {
    const id = getRouterParam(event, 'id') ?? '';
    if (!ID_SHAPE.test(id)) {
        throw createError({statusCode: 404, message: 'Challenge not found'});
    }

    const language = languageOf(event);
    const config = useRuntimeConfig();
    const result = await $fetch<{ data: WordChallengeResult }>(
        `${config.apiUrl}${Endpoint.wordChallenge(id)}`,
        {query: language ? {language: language.toUpperCase()} : {}},
    ).catch((error: { statusCode?: number }) => {
        if (error?.statusCode === 404) {
            throw createError({statusCode: 404, message: 'Challenge not found'});
        }
        console.error('Error fetching word challenge:', error);
        throw createError({statusCode: 502, message: 'Failed to fetch challenge'});
    });

    return {
        success: true,
        data: result.data,
    };
}, {
    // One upstream hit per word and language per day, however far a link
    // travels; every friend of the same link also sees the same options.
    maxAge: 86400,
    swr: true,
    getKey: (event) => `word-challenge-${getRouterParam(event, 'id')}-${languageOf(event) ?? 'any'}`,
});
