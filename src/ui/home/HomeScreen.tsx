/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { CSSProperties, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import { AlertTriangle, BookOpen, ChevronLeft, ChevronRight, Compass, Play, SlidersHorizontal } from 'lucide-react';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { GET_MANGA_CATEGORY_IDS, GET_MANGAS_LIBRARY } from '@/lib/graphql/manga/MangaQuery.ts';
import { GET_CATEGORIES_LIBRARY } from '@/lib/graphql/category/CategoryQuery.ts';
import type {
    GetCategoriesLibraryQuery,
    GetCategoriesLibraryQueryVariables,
    GetMangasLibraryQuery,
    GetMangasLibraryQueryVariables,
} from '@/lib/graphql/generated/graphql.ts';
import type { HomeMangaCategoriesQuery, HomeMangaCategoriesQueryVariables } from '@/features/home/Home.types.ts';
import {
    createUpdateMetadataServerSettings,
    useMetadataServerSettings,
} from '@/features/settings/services/ServerSettingsMetadata.ts';
import { useAppAction } from '@/features/navigation-bar/hooks/useAppAction.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { Mangas } from '@/features/manga/services/Mangas.ts';
import { Chapters } from '@/features/chapter/services/Chapters.ts';
import { epochToDate } from '@/base/utils/DateHelper.ts';
import { useAppTitle } from '@/features/navigation-bar/hooks/useAppTitle.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { CoverImage } from '@/ui/components/CoverImage.tsx';
import { Button, cx, EmptyState, IconButton, Pill, Skeleton } from '@/ui/components/primitives.tsx';
import { HomeCategoriesDialog } from '@/ui/home/HomeCategoriesDialog.tsx';
import { ACTIVITY_PATH } from '@/ui/shell/navItems.tsx';
import s from '@/ui/home/home.module.css';

type LibraryManga = GetMangasLibraryQuery['mangas']['nodes'][number];
type ChapterRef = { sourceOrder: number; chapterNumber: number; name: string; isRead: boolean; lastPageRead?: number };

const readerPath = (mangaId: number, chapter: ChapterRef) =>
    `${AppRoutes.manga.path(mangaId)}/chapter/${chapter.sourceOrder}`;

/** the chapter "Continue" opens: the one read last if unfinished, else the first unread */
const nextChapterOf = (manga: LibraryManga): ChapterRef | null => {
    if (manga.lastReadChapter && !manga.lastReadChapter.isRead) {
        return manga.lastReadChapter;
    }
    return manga.firstUnreadChapter ?? null;
};

// when you last read any page of it: the chapter touched last counts, also when it was not finished
const lastReadAt = (manga: LibraryManga) =>
    Math.max(Number(manga.lastReadChapter?.lastReadAt ?? 0), Number(manga.latestReadChapter?.lastReadAt ?? 0));

const useChapterLabel = () => {
    const { t } = useLingui();
    return (chapter: ChapterRef) =>
        chapter.chapterNumber >= 0 ? t`Chapter ${chapter.chapterNumber.toLocaleString()}` : chapter.name;
};

/* ------------------------------------------------------------------- hero */

/** how many of the series being read the carousel at the top shows */
const CAROUSEL_SIZE = 5;
/** time on each slide, and how long the carousel stays put after someone used it */
const AUTOPLAY_MS = 7000;
const AUTOPLAY_HOLD_MS = 15000;

const UpNext = ({
    manga,
    position,
    isCopy = false,
}: {
    manga: LibraryManga;
    position?: string;
    /** the copy of the first slide after the last one, which only the carousel's wrap-around uses */
    isCopy?: boolean;
}) => {
    const { t } = useLingui();
    const chapterLabel = useChapterLabel();
    const chapter = nextChapterOf(manga);
    if (!chapter) {
        return null;
    }
    const total = manga.chapters.totalCount;
    const read = Math.max(0, total - manga.unreadCount);
    const isResuming = !chapter.isRead && !!chapter.lastPageRead;
    const cover = Mangas.getThumbnailUrl(manga);

    return (
        <div
            className={s.hero}
            role={position ? 'group' : undefined}
            aria-roledescription={position ? 'slide' : undefined}
            aria-label={position}
            aria-hidden={isCopy || undefined}
            inert={isCopy || undefined}
        >
            <Link to={AppRoutes.manga.path(manga.id)} className={s.heroCover} tabIndex={-1} aria-hidden>
                <CoverImage src={cover} alt="" />
            </Link>
            <div className={s.heroBody}>
                <h2 className={s.heroTitle}>
                    <Link to={AppRoutes.manga.path(manga.id)}>{manga.title}</Link>
                </h2>
                <p className={s.heroChapter}>
                    {chapterLabel(chapter)}
                    {isResuming && <span className={s.heroPage}>{t`page ${chapter.lastPageRead! + 1}`}</span>}
                </p>
                {chapter.chapterNumber >= 0 &&
                    chapter.name &&
                    !chapter.name.includes(String(chapter.chapterNumber)) && (
                        <p className={s.heroChapterName}>{chapter.name}</p>
                    )}
                {total > 0 && (
                    <div className={s.progress}>
                        <div
                            className={s.progressTrack}
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={total}
                            aria-valuenow={read}
                            aria-label={t`Chapters read`}
                        >
                            <div
                                className={s.progressFill}
                                style={{ '--p': `${(read / total) * 100}%` } as CSSProperties}
                            />
                        </div>
                        <span className={s.progressText}>
                            {plural(manga.unreadCount, { one: '# chapter left', other: '# chapters left' })}
                        </span>
                    </div>
                )}
                <div className={s.heroActions}>
                    <Button variant="primary" size="lg" asChild>
                        <Link
                            to={readerPath(manga.id, chapter)}
                            state={Chapters.getReaderOpenChapterLocationState(chapter)}
                        >
                            <Play aria-hidden className={s.playIcon} />
                            {isResuming ? t`Resume` : t`Read`}
                        </Link>
                    </Button>
                    <Button variant="ghost" size="lg" asChild>
                        <Link to={AppRoutes.manga.path(manga.id)}>{t`Series details`}</Link>
                    </Button>
                </div>
            </div>
        </div>
    );
};

/**
 * The series being read, one per slide. Plain CSS scroll snapping does the sliding (it is native, so it follows the
 * finger and costs no script while moving); the script only keeps the dots in step and handles the buttons.
 */
const UpNextCarousel = ({
    items,
    totalCount,
    isExpanded,
    allId,
    onToggleAll,
}: {
    items: LibraryManga[];
    /** everything in progress, of which the carousel shows the first few */
    totalCount: number;
    isExpanded: boolean;
    /** id of the list "View all" shows */
    allId: string;
    onToggleAll: () => void;
}) => {
    const { t } = useLingui();
    const trackRef = useRef<HTMLDivElement>(null);
    const frame = useRef(0);
    const [index, setIndex] = useState(0);

    const goTo = useCallback((target: number) => {
        const track = trackRef.current;
        if (track) {
            track.scrollTo({ left: target * track.clientWidth, behavior: 'smooth' });
        }
    }, []);

    const count = items.length;

    // After the last slide comes a copy of the first one (see below): sliding onto it looks like going on forwards,
    // and once it is in place the track jumps to the real first slide, which looks the same.
    const onScroll = useCallback(() => {
        if (frame.current) {
            return;
        }
        frame.current = requestAnimationFrame(() => {
            frame.current = 0;
            const track = trackRef.current;
            if (!track) {
                return;
            }
            setIndex(Math.round(track.scrollLeft / track.clientWidth) % count);
            if (track.scrollLeft >= count * track.clientWidth - 1) {
                track.scrollTo({ left: 0, behavior: 'instant' });
            }
        });
    }, [count]);

    useEffect(() => () => cancelAnimationFrame(frame.current), []);

    const indexRef = useRef(0);
    indexRef.current = index;
    const frameRef = useRef<HTMLElement>(null);

    // Slow auto-advance. It waits while the pointer or focus is on the carousel, for a while after anyone touched,
    // scrolled or pressed a key in it, while the tab is hidden or the carousel is off screen, and is off entirely for
    // people who ask for reduced motion.
    useEffect(() => {
        const el = frameRef.current;
        if (!el || count < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return undefined;
        }

        let hovered = false;
        let focused = false;
        let holdUntil = 0;
        const hold = () => {
            holdUntil = Date.now() + AUTOPLAY_HOLD_MS;
        };
        const on = (type: string, handler: () => void) => el.addEventListener(type, handler, { passive: true });
        on('pointerenter', () => {
            hovered = true;
        });
        on('pointerleave', () => {
            hovered = false;
            hold();
        });
        on('focusin', () => {
            focused = true;
        });
        on('focusout', () => {
            focused = false;
        });
        ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach((type) => on(type, hold));

        const timer = window.setInterval(() => {
            const { top, bottom } = el.getBoundingClientRect();
            const isOnScreen = bottom > 0 && top < window.innerHeight;
            if (document.hidden || hovered || focused || Date.now() < holdUntil || !isOnScreen) {
                return;
            }
            goTo(indexRef.current + 1);
        }, AUTOPLAY_MS);
        return () => window.clearInterval(timer);
    }, [count, goTo]);

    return (
        <section
            ref={frameRef}
            className={s.heroFrame}
            aria-roledescription="carousel"
            aria-label={t`Continue reading`}
        >
            <div ref={trackRef} className={s.heroTrack} onScroll={count > 1 ? onScroll : undefined}>
                {items.map((manga, i) => (
                    <UpNext key={manga.id} manga={manga} position={count > 1 ? t`${i + 1} of ${count}` : undefined} />
                ))}
                {count > 1 && <UpNext manga={items[0]} isCopy />}
            </div>
            {count > 1 && (
                <div className={s.heroNav}>
                    <div className={s.heroDots}>
                        {items.map((manga, i) => (
                            <button
                                key={manga.id}
                                type="button"
                                className={cx(s.heroDot, i === index && s.heroDotActive)}
                                aria-label={t`Show ${manga.title}`}
                                aria-current={i === index}
                                onClick={() => goTo(i)}
                            />
                        ))}
                    </div>
                    <div className={s.heroArrows}>
                        {totalCount > count && (
                            <button
                                type="button"
                                className={s.viewAll}
                                aria-expanded={isExpanded}
                                aria-controls={allId}
                                onClick={onToggleAll}
                            >
                                {isExpanded ? t`Show less` : t`View all ${totalCount}`}
                            </button>
                        )}
                        <div className={s.heroArrowButtons}>
                            <IconButton
                                label={t`Previous`}
                                tooltip={false}
                                disabled={index === 0}
                                onClick={() => goTo(index - 1)}
                            >
                                <ChevronLeft />
                            </IconButton>
                            <IconButton label={t`Next`} tooltip={false} onClick={() => goTo(index + 1)}>
                                <ChevronRight />
                            </IconButton>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
};

/* ------------------------------------------------------------------ shelf */

const Section = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
    <section className={s.section}>
        <header className={s.sectionHeader}>
            <h2 className={s.sectionTitle}>{title}</h2>
            {action}
        </header>
        {children}
    </section>
);

const ShelfItem = ({
    manga,
    caption,
    progress,
    openReader = false,
}: {
    manga: LibraryManga;
    caption?: string;
    progress?: number;
    /** go straight to the next chapter instead of the series page */
    openReader?: boolean;
}) => {
    const chapter = openReader ? nextChapterOf(manga) : null;
    const to = chapter ? readerPath(manga.id, chapter) : AppRoutes.manga.path(manga.id);
    return (
        <li className={s.shelfItem}>
            <Link
                to={to}
                state={chapter ? Chapters.getReaderOpenChapterLocationState(chapter) : undefined}
                className={s.shelfLink}
            >
                <span className={s.shelfCover}>
                    <CoverImage src={Mangas.getThumbnailUrl(manga)} alt="" />
                    {progress !== undefined && (
                        <span className={s.shelfProgress} style={{ '--p': `${progress * 100}%` } as CSSProperties} />
                    )}
                </span>
                <span className={s.shelfTitle}>{manga.title}</span>
                {caption && <span className={s.shelfCaption}>{caption}</span>}
            </Link>
        </li>
    );
};

/** A row of covers that scrolls sideways: by swiping or the wheel, and with arrows (mouse devices) that appear when there is more in that direction. */
const Shelf = ({ children, label }: { children: ReactNode; label: string }) => {
    const { t } = useLingui();
    const listRef = useRef<HTMLUListElement>(null);
    const [canScroll, setCanScroll] = useState({ back: false, forward: false });

    const update = useCallback(() => {
        const list = listRef.current;
        if (!list) {
            return;
        }
        const back = list.scrollLeft > 1;
        const forward = list.scrollLeft + list.clientWidth < list.scrollWidth - 1;
        setCanScroll((current) => (current.back === back && current.forward === forward ? current : { back, forward }));
    }, []);

    // after every render (the row may have got longer) and while it scrolls or the window changes size
    useEffect(update);
    useEffect(() => {
        const list = listRef.current;
        if (!list) {
            return undefined;
        }
        list.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        return () => {
            list.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
        };
    }, [update]);

    // Scrolls by most of the width, but ends exactly on the edge of a cover: a plain scrollBy stops between two covers,
    // and the row's scroll snapping then pulls it back, so a press looked like it did nothing.
    const scrollBy = (direction: 1 | -1) => {
        const list = listRef.current;
        if (!list) {
            return;
        }
        const listLeft = list.getBoundingClientRect().left;
        const inset = parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0;
        const starts = Array.from(
            list.children,
            (item) => item.getBoundingClientRect().left - listLeft + list.scrollLeft - inset,
        );
        const wanted = list.scrollLeft + direction * list.clientWidth * 0.8;
        const candidates =
            direction === 1
                ? starts.filter((start) => start > list.scrollLeft + 1 && start <= wanted)
                : starts.filter((start) => start < list.scrollLeft - 1 && start >= wanted);
        const target = direction === 1 ? candidates.at(-1) : candidates.at(0);
        const left =
            target ??
            // the last stretch: to the very end (or start), when no cover edge lies within a screen's reach
            (direction === 1 ? list.scrollWidth - list.clientWidth : 0);
        list.scrollTo({ left, behavior: 'smooth' });
    };

    return (
        <div className={s.shelfWrap}>
            {canScroll.back && (
                <IconButton
                    label={t`Scroll left`}
                    tooltip={false}
                    className={cx(s.shelfArrow, s.shelfArrowBack)}
                    onClick={() => scrollBy(-1)}
                >
                    <ChevronLeft />
                </IconButton>
            )}
            <ul ref={listRef} className={s.shelf} aria-label={label}>
                {children}
            </ul>
            {canScroll.forward && (
                <IconButton
                    label={t`Scroll right`}
                    tooltip={false}
                    className={cx(s.shelfArrow, s.shelfArrowForward)}
                    onClick={() => scrollBy(1)}
                >
                    <ChevronRight />
                </IconButton>
            )}
        </div>
    );
};

/* ------------------------------------------------------------ new chapters */

const NewChapters = ({ hiddenMangaIds }: { hiddenMangaIds: ReadonlySet<number> }) => {
    const { t } = useLingui();
    const chapterLabel = useChapterLabel();
    const { data, loading } = requestManager.useGetRecentlyUpdatedChapters(undefined, {
        fetchPolicy: 'cache-and-network',
    });

    const groups = useMemo(() => {
        const byManga = new Map<number, NonNullable<typeof data>['chapters']['nodes']>();
        (data?.chapters.nodes ?? []).forEach((chapter) => {
            if (chapter.isRead || hiddenMangaIds.has(chapter.mangaId)) {
                return;
            }
            const list = byManga.get(chapter.mangaId) ?? [];
            list.push(chapter);
            byManga.set(chapter.mangaId, list);
        });
        return [...byManga.values()].slice(0, 8);
    }, [data, hiddenMangaIds]);

    if (loading && !groups.length) {
        return (
            <div className={s.updates}>
                {Array.from({ length: 4 }, (_, i) => (
                    <Skeleton key={i} style={{ height: 64 }} />
                ))}
            </div>
        );
    }
    if (!groups.length) {
        return <p className={s.quiet}>{t`You're caught up. New chapters from your library show up here.`}</p>;
    }

    return (
        <ul className={s.updates}>
            {groups.map((chapters) => {
                const [latest] = chapters;
                const oldest = chapters[chapters.length - 1];
                const { manga } = latest;
                return (
                    <li key={manga.id}>
                        <Link
                            to={readerPath(manga.id, oldest)}
                            state={Chapters.getReaderOpenChapterLocationState(oldest)}
                            className={s.updateRow}
                        >
                            <CoverImage src={Mangas.getThumbnailUrl(manga)} alt="" className={s.updateCover} />
                            <span className={s.updateBody}>
                                <span className={s.updateTitle}>{manga.title}</span>
                                <span className={s.updateChapter}>
                                    {chapters.length > 1
                                        ? t`${chapterLabel(oldest)} to ${chapterLabel(latest)}`
                                        : chapterLabel(latest)}
                                </span>
                            </span>
                            <span className={s.updateMeta}>
                                <Pill tone="accent" className="tsu-num">
                                    {plural(chapters.length, { one: '# new', other: '# new' })}
                                </Pill>
                                <time
                                    className={s.updateTime}
                                    dateTime={epochToDate(Number(latest.fetchedAt)).toISOString()}
                                >
                                    {epochToDate(Number(latest.fetchedAt)).fromNow()}
                                </time>
                            </span>
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
};

/* ----------------------------------------------------------------- screen */

export function HomeScreen() {
    const { t } = useLingui();
    const chapterLabel = useChapterLabel();
    useAppTitle(t`Home`);
    const [showAll, setShowAll] = useState(false);
    const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
    const settingsRequest = useMetadataServerSettings();
    const { homeHiddenCategories, homeCategoriesChosen } = settingsRequest.settings;
    const updateSettings = createUpdateMetadataServerSettings();
    const categoriesRequest = requestManager.useGetCategories<
        GetCategoriesLibraryQuery,
        GetCategoriesLibraryQueryVariables
    >(GET_CATEGORIES_LIBRARY);
    const memberships = requestManager.useGetMangas<HomeMangaCategoriesQuery, HomeMangaCategoriesQueryVariables>(
        GET_MANGA_CATEGORY_IDS,
        { condition: { inLibrary: true } },
        { skip: homeHiddenCategories.length === 0, fetchPolicy: 'cache-and-network' },
    );

    const { data, loading, error, refetch } = requestManager.useGetMangas<
        GetMangasLibraryQuery,
        GetMangasLibraryQueryVariables
    >(GET_MANGAS_LIBRARY, { condition: { inLibrary: true } }, { fetchPolicy: 'cache-and-network' });
    const allLibrary = data?.mangas.nodes;

    // the series that are in a category the user turned off; a series in no category is in the Default one (id 0)
    const hiddenMangaIds = useMemo(() => {
        const hiddenCategories = new Set(homeHiddenCategories);
        const ids = new Set<number>();
        (memberships.data?.mangas.nodes ?? []).forEach((manga) => {
            const categoryIds = manga.categories.nodes.map(({ id }) => id);
            if ((categoryIds.length ? categoryIds : [0]).some((id) => hiddenCategories.has(id))) {
                ids.add(manga.id);
            }
        });
        return ids;
    }, [homeHiddenCategories, memberships.data]);
    const library = useMemo(
        () => (hiddenMangaIds.size ? allLibrary?.filter((manga) => !hiddenMangaIds.has(manga.id)) : allLibrary),
        [allLibrary, hiddenMangaIds],
    );

    const categoryOptions = useMemo(
        () =>
            (categoriesRequest.data?.categories.nodes ?? [])
                // an empty Default category is not offered, as the library does not show it either
                .filter((category) => category.id !== 0 || category.mangas.totalCount > 0)
                .map((category) => ({ id: category.id, name: category.name, count: category.mangas.totalCount })),
        [categoriesRequest.data],
    );
    // the question comes once, and only when there is something to choose between
    const isFirstTime =
        !settingsRequest.loading &&
        !!settingsRequest.request.data &&
        !homeCategoriesChosen &&
        categoryOptions.some((category) => category.id !== 0);
    const isDialogOpen = isFirstTime || isCategoriesOpen;
    const closeDialog = () => {
        setIsCategoriesOpen(false);
        if (!homeCategoriesChosen) {
            updateSettings('homeCategoriesChosen', true);
        }
    };
    const saveCategories = (hidden: number[]) => {
        updateSettings('homeHiddenCategories', hidden);
        closeDialog();
    };

    useAppAction(
        categoryOptions.length ? (
            <IconButton label={t`Choose what Home shows`} onClick={() => setIsCategoriesOpen(true)}>
                <SlidersHorizontal />
            </IconButton>
        ) : null,
        [categoryOptions.length, t],
    );

    const inProgress = useMemo(
        () =>
            (library ?? [])
                .filter((manga) => lastReadAt(manga) > 0 && !!nextChapterOf(manga))
                .sort((a, b) => lastReadAt(b) - lastReadAt(a)),
        [library],
    );
    const recentlyAdded = useMemo(
        () => [...(library ?? [])].sort((a, b) => Number(b.inLibraryAt ?? 0) - Number(a.inLibraryAt ?? 0)).slice(0, 16),
        [library],
    );

    if (error && !library) {
        return (
            <EmptyState
                icon={<AlertTriangle />}
                title={t`Could not load your library`}
                actions={
                    <Button variant="primary" onClick={() => refetch().catch(defaultPromiseErrorHandler('Home'))}>
                        {t`Try again`}
                    </Button>
                }
            >
                {error.message}
            </EmptyState>
        );
    }

    if ((loading && !library) || (homeHiddenCategories.length > 0 && !memberships.data)) {
        return (
            <div className={s.page} aria-busy>
                <div className={s.heroFrame}>
                    <div className={s.hero}>
                        <Skeleton className={s.heroCover} style={{ aspectRatio: '2 / 3' }} />
                        <div className={s.heroBody}>
                            <Skeleton style={{ height: 14, width: 80 }} />
                            <Skeleton style={{ height: 36, width: '60%', marginTop: 12 }} />
                            <Skeleton style={{ height: 20, width: 140, marginTop: 12 }} />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (!allLibrary?.length) {
        return (
            <EmptyState
                icon={<BookOpen />}
                title={t`Nothing on your pile yet`}
                actions={
                    <Button variant="primary" asChild>
                        <Link to={AppRoutes.browse.path()}>
                            <Compass aria-hidden />
                            {t`Browse sources`}
                        </Link>
                    </Button>
                }
            >
                {t`Add a series from a source. What you're reading and new chapters appear here.`}
            </EmptyState>
        );
    }

    const carousel = inProgress.slice(0, CAROUSEL_SIZE);

    return (
        <div className={s.page}>
            {isDialogOpen && (
                <HomeCategoriesDialog
                    categories={categoryOptions}
                    hiddenIds={homeHiddenCategories}
                    isFirstTime={isFirstTime}
                    onSave={saveCategories}
                    onDismiss={closeDialog}
                />
            )}
            {carousel.length > 0 && (
                <Section
                    title={t`Continue reading`}
                    action={
                        <Link to={`${ACTIVITY_PATH}?tab=read`} className={s.sectionLink}>
                            {t`History`}
                        </Link>
                    }
                >
                    <UpNextCarousel
                        items={carousel}
                        totalCount={inProgress.length}
                        isExpanded={showAll}
                        allId="continue-reading-all"
                        onToggleAll={() => setShowAll((value) => !value)}
                    />
                    {showAll && (
                        <div id="continue-reading-all" className={s.allInProgress}>
                            <Shelf label={t`Everything you are reading`}>
                                {inProgress.map((manga) => {
                                    const next = nextChapterOf(manga)!;
                                    const total = manga.chapters.totalCount;
                                    return (
                                        <ShelfItem
                                            key={manga.id}
                                            manga={manga}
                                            caption={chapterLabel(next)}
                                            progress={total ? (total - manga.unreadCount) / total : undefined}
                                            openReader
                                        />
                                    );
                                })}
                            </Shelf>
                        </div>
                    )}
                </Section>
            )}

            <Section
                title={t`New chapters`}
                action={
                    <Link to={ACTIVITY_PATH} className={s.sectionLink}>
                        {t`All updates`}
                    </Link>
                }
            >
                <NewChapters hiddenMangaIds={hiddenMangaIds} />
            </Section>

            <Section
                title={t`Recently added`}
                action={
                    <Link to={AppRoutes.library.path()} className={s.sectionLink}>
                        {t`Library`}
                    </Link>
                }
            >
                <Shelf label={t`Recently added`}>
                    {recentlyAdded.map((manga) => (
                        <ShelfItem
                            key={manga.id}
                            manga={manga}
                            caption={
                                manga.unreadCount
                                    ? plural(manga.unreadCount, { one: '# unread', other: '# unread' })
                                    : undefined
                            }
                        />
                    ))}
                </Shelf>
            </Section>
        </div>
    );
}
