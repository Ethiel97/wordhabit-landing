<script setup lang="ts">
import type {WordChallengeResult} from "#server/api/challenges/[id].get";
import type {SharedWordResult} from "#server/api/words/[id].get";

const route = useRoute();
const {t, setLocale} = useI18n();
const {trackChallengeViewed, trackChallengeAnswered, trackChallengeForwarded} = useAnalytics();

const motionClasses = {
    up: 'animate-sw-up opacity-0 motion-reduce:animate-none motion-reduce:opacity-100',
    d1: '[animation-delay:0.06s]',
    d2: '[animation-delay:0.14s]',
    d3: '[animation-delay:0.22s]',
} as const;

const id = String(route.params.id);

function queryValue(key: string): string {
    const value = route.query[key];
    const first = Array.isArray(value) ? value[0] : value;
    return typeof first === 'string' ? first.trim() : '';
}

const lang = ['en', 'fr', 'es', 'de'].includes(queryValue('lang').toLowerCase())
    ? queryValue('lang').toLowerCase()
    : '';
if (lang) {
    await setLocale(lang as 'en' | 'fr' | 'es' | 'de');
}

// The link carries the name and this page is public: only a plausible
// first name is ever displayed.
const sender = /^\p{L}[\p{L} '-]{0,23}$/u.test(queryValue('from')) ? queryValue('from') : '';

const {data: challengeData} = await useAsyncData<{ success: boolean; data: WordChallengeResult } | null>(
    `word-challenge-${id}-${lang}`,
    () => $fetch(`/api/challenges/${id}`, {query: lang ? {lang} : {}}),
    {default: () => null},
);
const challenge = computed(() => challengeData.value?.data ?? null);

if (!challenge.value) {
    await navigateTo(`/words/${id}`, {redirectCode: 302});
}

const {data: wordData} = await useAsyncData<{ success: boolean; data: SharedWordResult | null }>(
    `shared-word-${id}`,
    () => $fetch(`/api/words/${id}`),
    {default: () => ({success: false, data: null})},
);
const word = computed(() => wordData.value?.data ?? null);

const picked = ref<number | null>(null);
const answered = computed(() => picked.value !== null);
const correctIndex = computed(() => challenge.value?.question.correctIndex ?? -1);
const gotIt = computed(() => picked.value === correctIndex.value);

function pick(index: number) {
    if (answered.value) {
        return;
    }
    picked.value = index;
    trackChallengeAnswered(id, index === correctIndex.value);
}

function optionClass(index: number) {
    if (!answered.value) {
        return 'border-white/25 bg-white/12 hover:bg-white/20 active:scale-[0.99]';
    }
    if (index === correctIndex.value) {
        return 'border-white bg-white text-green-700';
    }
    if (index === picked.value) {
        return 'border-white/35 bg-black/25 text-white/80 line-through decoration-white/60';
    }
    return 'border-white/15 bg-white/6 text-white/60';
}

const forwardText = computed(() => {
    const url = new URL(`https://wordhabit.app/challenge/${id}`);
    if (lang) {
        url.searchParams.set('lang', lang);
    }
    url.searchParams.set('utm_source', 'challenge');
    url.searchParams.set('utm_medium', 'share');
    url.searchParams.set('utm_campaign', 'word_challenge');
    return t('challenge.forwardText', {term: challenge.value?.term ?? '', link: url.toString()});
});

async function forward() {
    if (navigator.share) {
        try {
            await navigator.share({text: forwardText.value});
        } catch (error) {
            if ((error as DOMException)?.name === 'AbortError') {
                return;
            }
            throw error;
        }
    } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(forwardText.value)}`, '_blank', 'noopener');
    }
    trackChallengeForwarded(id);
}

onMounted(() => {
    if (challenge.value) {
        trackChallengeViewed(id, sender !== '');
    }
});

const termTitleStyle = computed(() => {
    const segments = challenge.value?.term.trim().split(/[\s-]+/u).filter(Boolean) ?? [];
    const longest = Math.max(1, ...segments.map(segment => Array.from(segment).length));
    return {
        '--challenge-longest-segment': longest,
        fontSize: 'clamp(24px, min(14vw, calc(150cqw / var(--challenge-longest-segment))), 88px)',
    };
});

if (challenge.value) {
    const title = sender ? t('challenge.eyebrowFrom', {name: sender}) : t('challenge.eyebrow');
    const languageCode = word.value?.targetLanguage?.toLowerCase();
    useSeoMeta({
        title: `${title} · Wordhabit`,
        description: challenge.value.question.prompt,
        ogTitle: title,
        ogDescription: challenge.value.question.prompt,
        ogType: 'website',
        ogSiteName: 'Wordhabit',
        twitterCard: 'summary_large_image',
        twitterTitle: title,
        twitterDescription: challenge.value.question.prompt,
        robots: 'noindex',
    });
    defineOgImage('SharedWordTakumi', {
        term: challenge.value.term,
        pos: '',
        definition: t('challenge.ogTeaser'),
        eyebrow: t('challenge.ogEyebrow'),
        cta: t('challenge.ogCta'),
        language: languageCode ? t(`sharedWord.languages.${languageCode}`) : '',
    }, {width: 1200, height: 630, alt: t('sharedWord.ogAlt', {term: challenge.value.term})});
}
</script>

<template>
  <div v-if="challenge">
    <section
        class="relative overflow-hidden rounded-b-[36px] bg-[radial-gradient(120%_90%_at_15%_0%,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0)_45%),linear-gradient(150deg,var(--color-green)_0%,var(--color-green-600)_62%,var(--color-green-700)_100%)] px-6 pb-14 text-white max-[560px]:px-[18px]"
    >
      <div class="pointer-events-none absolute inset-0 bg-[url('/grain.svg')] opacity-5"/>

      <header :class="[motionClasses.up, 'relative flex justify-center pt-[26px]']">
        <AppLogo
            to="/"
            class="gap-2.5 [&>div]:h-[34px] [&>div]:w-[34px] [&>div]:rounded-[9px] [&>div]:bg-white [&>div]:shadow-[0_2px_8px_rgba(15,27,18,0.15)] [&>div>span]:text-[17px] [&>div>span]:text-green-600 [&>span]:text-xl [&>span]:tracking-[-0.02em] [&>span]:text-white"
        />
      </header>

      <div class="relative mx-auto max-w-[620px] pt-[clamp(32px,7vw,56px)] [container-type:inline-size]">
        <div :class="[motionClasses.up, 'flex items-center gap-2.5']">
          <SharedWordMascot :size="34" :label="t('sharedWord.aria.mascot')"/>
          <span class="rounded-full border border-white/22 bg-white/16 px-[13px] py-[5px] text-[14px] font-bold">
            {{ sender ? t('challenge.eyebrowFrom', {name: sender}) : t('challenge.eyebrow') }}
          </span>
        </div>

        <h1
            :class="[motionClasses.up, motionClasses.d1, 'mt-6 text-balance font-display leading-[0.92] font-extrabold tracking-[-0.035em] [overflow-wrap:normal] [word-break:normal]']"
            :style="termTitleStyle"
        >
          {{ challenge.term }}
        </h1>
        <p v-if="word?.pronunciation" :class="[motionClasses.up, motionClasses.d1, 'mt-3 text-[15px] font-semibold text-white/85']">
          {{ word.pronunciation }}
        </p>

        <h2 :class="[motionClasses.up, motionClasses.d2, 'mt-8 text-[clamp(18px,4.8vw,22px)] font-bold leading-[1.35]']">
          {{ challenge.question.prompt }}
        </h2>

        <ul :class="[motionClasses.up, motionClasses.d3, 'mt-4 flex flex-col gap-2.5']" :aria-label="t('challenge.optionsAria')">
          <li v-for="(option, index) in challenge.question.options" :key="option">
            <button
                type="button"
                :disabled="answered"
                :aria-pressed="picked === index"
                class="w-full rounded-2xl border px-[17px] py-3.5 text-left text-[15.5px] leading-[1.5] font-semibold transition"
                :class="optionClass(index)"
                @click="pick(index)"
            >
              {{ option }}
            </button>
          </li>
        </ul>

        <div v-if="answered" class="mt-6" aria-live="polite">
          <p class="text-[17px] font-extrabold">
            {{ gotIt ? t('challenge.right') : t('challenge.wrong') }}
          </p>
          <div
              v-if="word?.example?.sentence"
              class="mt-3 rounded-2xl border border-white/17 bg-white/13 px-[17px] py-3.5 text-[15.5px] leading-[1.6] text-white/94 italic"
          >
            “{{ word.example.sentence }}”
          </div>
        </div>
      </div>
    </section>

    <main class="mx-auto max-w-[600px] px-6 pb-[84px]">
      <section class="mt-14 text-center">
        <h2 class="text-balance font-display text-[clamp(28px,7.5vw,40px)] font-extrabold leading-[0.98] tracking-[-0.03em]">
          {{ t('challenge.ctaTitle') }}
        </h2>
        <p class="mt-3.5 text-[15.5px] leading-[1.6] text-muted">{{ t('sharedWord.subtitle') }}</p>

        <div class="mt-7">
          <StoreBadges context="challenge" center :word-id="challenge.wordId"/>
        </div>
        <div class="mt-5 text-xs font-bold tracking-[0.08em] text-muted-2 uppercase">{{ t('sharedWord.free') }}</div>

        <button
            type="button"
            class="mt-8 inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-3 text-sm font-bold text-ink shadow-sm transition hover:shadow-md"
            @click="forward"
        >
          {{ t('challenge.forward') }}
        </button>
      </section>
    </main>

    <AppFooter store-credits/>
  </div>
</template>
