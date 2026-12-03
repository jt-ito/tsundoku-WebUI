/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';
import Dialog from '@mui/material/Dialog';
import { useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import {
    AlertTriangle,
    ArrowDownNarrowWide,
    ArrowUpNarrowWide,
    BookmarkCheck,
    Check,
    ExternalLink,
    Globe,
    Heart,
    Minus,
    Play,
    RefreshCw,
    Search,
} from 'lucide-react';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import type {
    GetChaptersMangaQuery,
    GetChaptersMangaQueryVariables,
    GetMangaScreenQuery,
    GetTrackersSettingsQuery,
} from '@/lib/graphql/generated/graphql.ts';
import { GET_MANGA_SCREEN } from '@/lib/graphql/manga/MangaQuery.ts';
import { GET_CHAPTERS_MANGA } from '@/lib/graphql/chapter/ChapterQuery.ts';
import { GET_TRACKERS_SETTINGS } from '@/lib/graphql/tracker/TrackerQuery.ts';
import { useRefreshManga } from '@/features/manga/hooks/useRefreshManga.ts';
import { useManageMangaLibraryState } from '@/features/manga/hooks/useManageMangaLibraryState.tsx';
import { MangaToolbarMenu } from '@/features/manga/components/MangaToolbarMenu.tsx';
import { Mangas } from '@/features/manga/services/Mangas.ts';
import { useGetMangaMetadata } from '@/features/manga/services/MangaMetadata.ts';
import { MANGA_STATUS_TO_TRANSLATION } from '@/features/manga/Manga.constants.ts';
import type { MangaLocationState } from '@/features/manga/Manga.types.ts';
import { Chapters } from '@/features/chapter/services/Chapters.ts';
import {
    filterAndSortChapters,
    updateChapterListOptions,
    useChapterListOptions,
} from '@/features/chapter/utils/ChapterList.util.tsx';
import { ChaptersToolbarMenu } from '@/features/chapter/components/ChaptersToolbarMenu.tsx';
import { ChapterActionMenuItems } from '@/features/chapter/components/actions/ChapterActionMenuItems.tsx';
import { SelectionFAB } from '@/base/collection/components/SelectionFAB.tsx';
import { useSelectableCollection } from '@/base/collection/hooks/useSelectableCollection.ts';
import { TrackManga } from '@/features/tracker/components/TrackManga.tsx';
import { Trackers } from '@/features/tracker/services/Trackers.ts';
import { Sources } from '@/features/source/services/Sources.ts';
import { SourceContentType } from '@/features/source/Source.types.ts';
import { BrowseTab } from '@/features/browse/Browse.types.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { useAppTitle } from '@/features/navigation-bar/hooks/useAppTitle.ts';
import { useAppAction } from '@/features/navigation-bar/hooks/useAppAction.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { getDateString } from '@/base/utils/DateHelper.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { STABLE_EMPTY_ARRAY, STABLE_EMPTY_OBJECT } from '@/base/Base.constants.ts';
import { ReactRouter } from '@/lib/react-router/ReactRouter.ts';
import { CoverImage } from '@/ui/components/CoverImage.tsx';
import { Button, cx, EmptyState, IconButton, Pill, Skeleton } from '@/ui/components/primitives.tsx';
import { useGenreLinks } from '@/ui/series/useGenreLinks.ts';
import type { SeriesChapter } from '@/ui/series/ChapterRow.tsx';
import { ChapterRow } from '@/ui/series/ChapterRow.tsx';
import s from '@/ui/series/series.module.css';

type Manga = GetMangaScreenQuery['manga'];
type TriState = boolean | null | undefined;

const nextTriState = (value: TriState) => {
    if (value === true) {
        return false;
    }
    if (value === false) {
        return undefined;
    }
    return true;
};
const triStateOf = (value: TriState) => {
    if (value === true) {
        return 'include';
    }
    if (value === false) {
        return 'exclude';
    }
    return 'off';
};

/* ----------------------------------------------------------------- header */

const TrackButton = ({ manga }: { manga: Manga }) => {
    const { t } = useLingui();
    const [isOpen, setIsOpen] = useState(false);
    const trackerList = requestManager.useGetTrackerList<GetTrackersSettingsQuery>(GET_TRACKERS_SETTINGS);
    const trackers = trackerList.data?.trackers.nodes ?? STABLE_EMPTY_ARRAY;
    const inUse = Trackers.getLoggedIn(Trackers.getTrackers(manga.trackRecords.nodes, trackers));
    const loggedIn = Trackers.getLoggedIn(trackers);

    return (
        <>
            <Button
                variant={inUse.length ? 'soft' : 'secondary'}
                disabled={trackerList.loading || !!trackerList.error}
                onClick={() => {
                    if (!loggedIn.length) {
                        ReactRouter.navigate(AppRoutes.settings.children.tracking.path);
                        return;
                    }
                    setIsOpen(true);
                }}
            >
                {inUse.length ? <BookmarkCheck aria-hidden /> : <RefreshCw aria-hidden />}
                {inUse.length ? plural(inUse.length, { one: '# tracker', other: '# trackers' }) : t`Track`}
            </Button>
            {isOpen && (
                <Dialog open onClose={() => setIsOpen(false)} maxWidth="md" fullWidth scroll="paper">
                    <TrackManga manga={manga} />
                </Dialog>
            )}
        </>
    );
};

const SeriesHeader = ({
    manga,
    mode,
    continueChapter,
    isStarted,
    headerRef,
}: {
    manga: Manga;
    mode: MangaLocationState['mode'];
    continueChapter: SeriesChapter | null;
    isStarted: boolean;
    headerRef: React.Ref<HTMLElement>;
}) => {
    const { t } = useLingui();
    const { updateLibraryState, isInLibrary } = useManageMangaLibraryState(manga);
    const { notes } = useGetMangaMetadata(manga);
    const genreLinks = useGenreLinks(manga.genre, manga.sourceId, mode);
    const [isExpanded, setIsExpanded] = useState(false);
    const authors = Mangas.getAuthors(manga) ?? [];
    const artists = (Mangas.getArtists(manga) ?? []).filter((artist) => !authors.includes(artist));
    const creators = [...authors, ...artists];
    const sourceName = (() => {
        if (!manga.source) {
            return null;
        }
        if (Sources.isLocalSource(manga.source)) {
            return t`Local source`;
        }
        return manga.source.displayName ?? manga.source.id;
    })();
    const description = manga.description?.trim();
    const latestUpload = Number(manga.latestUploadedChapter?.uploadDate);
    const lastChecked = Number(manga.lastFetchedAt);
    const chapterName =
        continueChapter &&
        (continueChapter.chapterNumber >= 0
            ? t`Chapter ${continueChapter.chapterNumber.toLocaleString()}`
            : continueChapter.name);
    const isResuming = !!continueChapter && !continueChapter.isRead && continueChapter.lastPageRead > 0;

    return (
        <header ref={headerRef} className={s.header}>
            <div className={s.headerTop}>
                <div className={s.cover}>
                    <CoverImage src={Mangas.getThumbnailUrl(manga)} alt={t`Cover of ${manga.title}`} />
                </div>
                <div className={s.identity}>
                    <h1 className={s.title}>{manga.title}</h1>
                    {creators.length > 0 && (
                        <p className={s.creators}>
                            {creators.map((name, i) => (
                                <span key={name}>
                                    {i > 0 && ', '}
                                    <Link to={AppRoutes.library.path(undefined, name)} className={s.inlineLink}>
                                        {name}
                                    </Link>
                                </span>
                            ))}
                        </p>
                    )}
                    <div className={s.facts}>
                        <Pill tone="neutral">{t(MANGA_STATUS_TO_TRANSLATION[manga.status])}</Pill>
                        {manga.source && sourceName && (
                            <Link
                                className={s.sourceLink}
                                to={AppRoutes.sources.children.browse.path(manga.source.id)}
                                state={AppRoutes.sources.children.browse.state({
                                    contentType: SourceContentType.POPULAR,
                                    clearCache: true,
                                })}
                            >
                                {sourceName}
                            </Link>
                        )}
                    </div>
                    {(latestUpload > 0 || lastChecked > 0) && (
                        <p className={s.dates}>
                            {latestUpload > 0 && <span>{t`Latest chapter ${getDateString(latestUpload)}`}</span>}
                            {lastChecked > 0 && <span>{t`Checked ${getDateString(lastChecked * 1000, true)}`}</span>}
                        </p>
                    )}
                </div>
            </div>

            {!manga.source && (
                <div className={s.warning} role="status">
                    <AlertTriangle aria-hidden />
                    <span>
                        {t`The source of this series isn't installed. Chapters can't be fetched until you install its extension or migrate the series.`}
                    </span>
                    <Link to={AppRoutes.browse.path(BrowseTab.EXTENSIONS)}>{t`Extensions`}</Link>
                </div>
            )}

            <div className={s.primaryActions}>
                {continueChapter ? (
                    <Button variant="primary" size="lg" asChild className={s.continue}>
                        <Link
                            to={`${AppRoutes.manga.path(manga.id)}/chapter/${continueChapter.sourceOrder}`}
                            state={Chapters.getReaderOpenChapterLocationState(continueChapter)}
                        >
                            <Play aria-hidden className={s.playIcon} />
                            <span className={s.continueText}>
                                {isStarted ? t`Continue` : t`Start reading`}
                                <span className={s.continueChapter}>
                                    {chapterName}
                                    {isResuming && t`, page ${continueChapter.lastPageRead + 1}`}
                                </span>
                            </span>
                        </Link>
                    </Button>
                ) : (
                    manga.chapters.totalCount > 0 && (
                        <p className={s.caughtUp}>
                            <Check aria-hidden />
                            {t`All read`}
                        </p>
                    )
                )}
                <div className={s.secondaryActions}>
                    <Button variant={isInLibrary ? 'soft' : 'secondary'} onClick={updateLibraryState}>
                        <Heart aria-hidden className={cx(isInLibrary && s.heartOn)} />
                        {isInLibrary ? t`In library` : t`Add to library`}
                    </Button>
                    <TrackButton manga={manga} />
                    <IconButton
                        variant="secondary"
                        label={t`Open in WebView`}
                        disabled={!manga.realUrl}
                        onClick={() =>
                            manga.realUrl && window.open(requestManager.getWebviewUrl(manga.realUrl), '_blank')
                        }
                    >
                        <Globe />
                    </IconButton>
                    <IconButton
                        variant="secondary"
                        label={t`Open on the website`}
                        disabled={!manga.realUrl}
                        onClick={() => manga.realUrl && window.open(manga.realUrl, '_blank', 'noreferrer')}
                    >
                        <ExternalLink />
                    </IconButton>
                </div>
            </div>

            {(!!description || !!notes.trim()) && (
                <div className={s.about}>
                    {!!notes.trim() && <p className={s.notes}>{notes}</p>}
                    {description && (
                        <>
                            <p className={cx(s.description, !isExpanded && s.clamped)}>{description}</p>
                            {description.length > 240 && (
                                <button
                                    type="button"
                                    className={s.moreLess}
                                    aria-expanded={isExpanded}
                                    onClick={() => setIsExpanded(!isExpanded)}
                                >
                                    {isExpanded ? t`Show less` : t`Show more`}
                                </button>
                            )}
                        </>
                    )}
                </div>
            )}

            {genreLinks.length > 0 && (
                <ul className={s.genres} aria-label={t`Genres`}>
                    {genreLinks.map(({ genre, to, state }) => (
                        <li key={genre}>
                            <Link to={to} state={state} className={s.genre}>
                                {genre}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </header>
    );
};

/* --------------------------------------------------------------- chapters */

const ChapterSection = ({ manga, continueChapterId }: { manga: Manga; continueChapterId?: number }) => {
    const { t } = useLingui();
    const options = useChapterListOptions(manga);
    const updateOption = updateChapterListOptions(manga, (e) =>
        makeToast(t`Could not save the chapter filter`, 'error', getErrorMessage(e)),
    );
    const { data, loading, error, refetch } = requestManager.useGetMangaChapters<
        GetChaptersMangaQuery,
        GetChaptersMangaQueryVariables
    >(GET_CHAPTERS_MANGA, manga.id);
    const chapters = data?.chapters.nodes ?? STABLE_EMPTY_ARRAY;
    const visible = useMemo(() => filterAndSortChapters(chapters, options), [chapters, options]);
    const visibleIds = useMemo(() => Chapters.getIds(visible), [visible]);
    const [jumpTo, setJumpTo] = useState('');
    const listRef = useRef<React.ComponentRef<typeof Virtuoso>>(null);

    const uniqueCount = useMemo(() => Chapters.getUniqueCount(visible), [visible]);
    const missingCount = useMemo(() => Chapters.getMissingCount(visible), [visible]);
    const hasChapterZero = visible.some(({ chapterNumber }) => chapterNumber === 0);
    const decimalCount = useMemo(() => Chapters.getDecimalCount(visible), [visible]);

    const selection = useSelectableCollection(visibleIds.length, { itemIds: visibleIds, currentKey: 'default' });
    const isSelectMode = selection.selectedItemIds.length > 0;
    const selectedChapters = useMemo(
        () => visible.filter((chapter) => selection.selectedItemIds.includes(chapter.id)),
        [visible, selection.selectedItemIds],
    );
    const selectedSet = useMemo(() => new Set(selection.selectedItemIds), [selection.selectedItemIds]);
    const onSelect = useCallback(
        (id: number, selected: boolean, selectRange?: boolean) =>
            selection.handleSelection(id, selected, { selectRange }),
        [selection.handleSelection],
    );

    const markPreviousRead = useCallback(
        (chapter: SeriesChapter) => {
            const previous = chapters.filter((other) => other.sourceOrder < chapter.sourceOrder && !other.isRead);
            if (!previous.length) {
                return;
            }
            Chapters.performAction('mark_as_read', Chapters.getIds(previous), {
                wasManuallyMarkedAsRead: true,
                chapters: previous,
                trackProgressMangaId: manga.id,
            }).catch((e) => makeToast(t`Could not mark the chapters as read`, 'error', getErrorMessage(e)));
        },
        [chapters, manga.id, t],
    );

    const jumpToChapter = () => {
        const wanted = Number(jumpTo);
        if (jumpTo.trim() === '' || Number.isNaN(wanted) || !visible.length) {
            return;
        }
        const index = visible.reduce(
            (best, chapter, i) =>
                Math.abs(chapter.chapterNumber - wanted) < Math.abs(visible[best].chapterNumber - wanted) ? i : best,
            0,
        );
        listRef.current?.scrollToIndex({ index, align: 'center', behavior: 'smooth' });
    };

    const filters: { key: 'unread' | 'downloaded' | 'bookmarked'; label: string }[] = [
        { key: 'unread', label: t`Unread` },
        { key: 'downloaded', label: t`Downloaded` },
        { key: 'bookmarked', label: t`Bookmarked` },
    ];
    const countNote = [
        hasChapterZero && t`plus chapter 0`,
        decimalCount > 0 &&
            plural(decimalCount, { one: 'including # decimal chapter', other: 'including # decimal chapters' }),
    ].filter(Boolean);

    let body;
    if (loading && !chapters.length) {
        body = (
            <div className={s.rowsSkeleton}>
                {Array.from({ length: 10 }, (_, i) => (
                    <Skeleton key={i} style={{ height: 52 }} />
                ))}
            </div>
        );
    } else if (error) {
        body = (
            <EmptyState
                icon={<AlertTriangle />}
                title={t`Could not load the chapters`}
                actions={
                    <Button
                        variant="primary"
                        onClick={() => refetch().catch(defaultPromiseErrorHandler('Series::chapters'))}
                    >
                        {t`Try again`}
                    </Button>
                }
            >
                {getErrorMessage(error)}
            </EmptyState>
        );
    } else if (!chapters.length) {
        body = <p className={s.quiet}>{t`No chapters yet. Refresh the series to look for chapters on the source.`}</p>;
    } else if (!visible.length) {
        body = <p className={s.quiet}>{t`No chapters match the filters.`}</p>;
    } else {
        body = (
            <Virtuoso
                ref={listRef}
                useWindowScroll
                data={visible}
                increaseViewportBy={600}
                computeItemKey={(_, chapter) => chapter.id}
                itemContent={(_, chapter) => (
                    <ChapterRow
                        chapter={chapter}
                        mangaId={manga.id}
                        showChapterNumber={options.showChapterNumber}
                        isSelected={selectedSet.has(chapter.id)}
                        isSelectMode={isSelectMode}
                        onSelect={onSelect}
                        onMarkPreviousRead={markPreviousRead}
                    />
                )}
            />
        );
    }

    return (
        <section className={s.chapters} aria-labelledby="chapters-heading">
            <div className={s.chaptersHeader}>
                <div className={s.chapterCount}>
                    <h2 id="chapters-heading" className={s.chaptersTitle}>
                        {plural(uniqueCount, { one: '# chapter', other: '# chapters' })}
                    </h2>
                    {countNote.length > 0 && <span className={s.countNote}>{countNote.join(', ')}</span>}
                    {missingCount > 0 && (
                        <span className={s.missing}>
                            {plural(missingCount, { one: '# missing', other: '# missing' })}
                        </span>
                    )}
                </div>
                <div className={s.chapterTools}>
                    {visible.length > 30 && (
                        // a form, so the keyboard's own go / check key submits it (phone keyboards do not send an Enter
                        // key event for a number field), and the magnifier is the button for everyone else
                        <form
                            className={s.jump}
                            onSubmit={(event) => {
                                event.preventDefault();
                                jumpToChapter();
                                // closes the keyboard, which would cover the list it scrolled
                                (event.currentTarget.elements.namedItem('chapter') as HTMLInputElement | null)?.blur();
                            }}
                        >
                            <input
                                name="chapter"
                                type="number"
                                inputMode="decimal"
                                enterKeyHint="go"
                                placeholder={t`Go to`}
                                aria-label={t`Go to chapter number`}
                                value={jumpTo}
                                onChange={(e) => setJumpTo(e.target.value)}
                            />
                            <button type="submit" className={s.jumpButton} aria-label={t`Go to this chapter`}>
                                <Search aria-hidden />
                            </button>
                        </form>
                    )}
                    <IconButton
                        label={options.reverse ? t`Oldest first` : t`Newest first`}
                        onClick={() => updateOption('reverse', !options.reverse)}
                    >
                        {options.reverse ? <ArrowUpNarrowWide /> : <ArrowDownNarrowWide />}
                    </IconButton>
                    <span className={s.legacyTools}>
                        <ChaptersToolbarMenu
                            mangaId={manga.id}
                            options={options}
                            updateOption={updateOption}
                            chapters={visible}
                            scanlators={Chapters.getScanlators(chapters)}
                            includedScanlators={options.includedScanlators}
                            excludedScanlators={options.excludedScanlators}
                        />
                    </span>
                </div>
            </div>
            <div className={s.chapterFilters} role="toolbar" aria-label={t`Filter chapters`}>
                {filters.map(({ key, label }) => {
                    const value = options[key] as TriState;
                    const state = triStateOf(value);
                    return (
                        <button
                            key={key}
                            type="button"
                            className={s.chip}
                            data-state={state}
                            aria-pressed={state === 'off' ? false : state === 'include' || 'mixed'}
                            onClick={() => updateOption(key, nextTriState(value) as never)}
                        >
                            {state === 'include' && <Check aria-hidden />}
                            {state === 'exclude' && <Minus aria-hidden />}
                            {label}
                        </button>
                    );
                })}
                {isSelectMode && (
                    <span className={s.selectionTools}>
                        <Button size="sm" variant="ghost" onClick={() => selection.handleSelectAll(true, visibleIds)}>
                            {t`Select all`}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => selection.clearSelection()}>
                            {t`Cancel`}
                        </Button>
                    </span>
                )}
            </div>
            <div className={s.rows} data-continue={continueChapterId}>
                {body}
            </div>
            {isSelectMode && (
                <SelectionFAB title={plural(selectedChapters.length, { one: '# chapter', other: '# chapters' })}>
                    {(handleClose) => (
                        <ChapterActionMenuItems
                            selectedChapters={selectedChapters}
                            onClose={() => {
                                selection.clearSelection();
                                handleClose();
                            }}
                        />
                    )}
                </SelectionFAB>
            )}
        </section>
    );
};

/* ----------------------------------------------------------------- screen */

export function SeriesScreen() {
    const { t } = useLingui();
    const { id } = useParams<{ id: string }>();
    const { mode } = (useLocation().state as MangaLocationState | null) ?? STABLE_EMPTY_OBJECT;
    const autofetched = useRef(false);
    const headerRef = useRef<HTMLElement>(null);
    const [isHeaderVisible, setIsHeaderVisible] = useState(true);

    const { data, error: mangaError } = requestManager.useGetManga<GetMangaScreenQuery>(GET_MANGA_SCREEN, id!);
    const manga = data?.manga;
    const [refresh, { loading: refreshing, error: refreshError }] = useRefreshManga(id!);
    const error = mangaError ?? refreshError;

    const { data: chaptersData } = requestManager.useGetMangaChapters<
        GetChaptersMangaQuery,
        GetChaptersMangaQueryVariables
    >(GET_CHAPTERS_MANGA, id!);

    // a series opened for the first time (e.g. from a source) has no details or chapters yet
    useEffect(() => {
        if (manga && !autofetched.current && !manga.initialized) {
            autofetched.current = true;
            refresh();
        }
    }, [manga]);

    // the top bar shows the title once the big one has scrolled away
    useEffect(() => {
        const element = headerRef.current;
        if (!element) {
            return () => {};
        }
        const observer = new IntersectionObserver(([entry]) => setIsHeaderVisible(entry.isIntersecting), {
            rootMargin: '-80px 0px 0px 0px',
        });
        observer.observe(element.querySelector('h1') ?? element);
        return () => observer.disconnect();
    }, [manga?.id]);

    // reading was started: continue where it stopped (the chapter read last if unfinished, else the next unread
    // after it); otherwise the first unread chapter, so finishing chapter 457 doesn't jump back to 1
    const chapters = chaptersData?.chapters.nodes ?? STABLE_EMPTY_ARRAY;
    const lastRead = manga?.lastReadChapter;
    const isStarted = !!lastRead && Number(lastRead.lastReadAt) > 0;
    const continueChapter = useMemo(() => {
        if (!manga) {
            return null;
        }
        const byId = (chapterId?: number) => chapters.find((chapter) => chapter.id === chapterId) ?? null;
        if (isStarted && lastRead && !lastRead.isRead) {
            return byId(lastRead.id);
        }
        if (isStarted && lastRead) {
            const next = chapters
                .filter((chapter) => !chapter.isRead && chapter.chapterNumber > lastRead.chapterNumber)
                .reduce<SeriesChapter | null>(
                    (best, chapter) => (!best || chapter.chapterNumber < best.chapterNumber ? chapter : best),
                    null,
                );
            if (next) {
                return next;
            }
        }
        return byId(manga.firstUnreadChapter?.id);
    }, [manga, chapters, isStarted, lastRead]);

    useAppTitle(isHeaderVisible ? '' : (manga?.title ?? ''), manga?.title ?? t`Series`, [
        isHeaderVisible,
        manga?.title,
    ]);
    useAppAction(
        manga ? (
            <>
                <IconButton label={t`Look for new chapters`} onClick={() => refresh()} disabled={refreshing}>
                    <RefreshCw className={cx(refreshing && s.spin)} />
                </IconButton>
                <MangaToolbarMenu manga={manga} onRefresh={refresh} refreshing={refreshing} />
            </>
        ) : null,
        [manga, refreshing, refresh],
    );

    useEffect(() => {
        if (refreshError) {
            makeToast(t`Could not refresh the series`, 'error', getErrorMessage(refreshError));
        }
    }, [refreshError]);

    if (error && !manga) {
        return (
            <EmptyState icon={<AlertTriangle />} title={t`Could not load this series`}>
                {getErrorMessage(error)}
            </EmptyState>
        );
    }

    // not "loading": a refetch reports that too, and the page must stay while it runs
    if (!manga) {
        return (
            <div className={s.page} aria-busy>
                <div className={s.header}>
                    <div className={s.headerTop}>
                        <Skeleton className={s.cover} style={{ aspectRatio: '2 / 3' }} />
                        <div className={s.identity}>
                            <Skeleton style={{ height: 32, width: '80%' }} />
                            <Skeleton style={{ height: 16, width: '40%', marginTop: 12 }} />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={s.page}>
            <SeriesHeader
                manga={manga}
                mode={mode}
                continueChapter={continueChapter}
                isStarted={isStarted}
                headerRef={headerRef}
            />
            <ChapterSection manga={manga} continueChapterId={continueChapter?.id} />
        </div>
    );
}
