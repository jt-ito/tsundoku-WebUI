/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';
import { StringParam, useQueryParam } from 'use-query-params';
import dayjs from 'dayjs';
import { useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import { AlertTriangle, History as HistoryIcon, Sparkles } from 'lucide-react';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { Mangas } from '@/features/manga/services/Mangas.ts';
import { Chapters } from '@/features/chapter/services/Chapters.ts';
import { epochToDate } from '@/base/utils/DateHelper.ts';
import { useAppTitle } from '@/features/navigation-bar/hooks/useAppTitle.ts';
import { useAppAction } from '@/features/navigation-bar/hooks/useAppAction.ts';
import { useMetadataServerSettings } from '@/features/settings/services/ServerSettingsMetadata.ts';
import { UpdateChecker } from '@/features/updates/components/UpdateChecker.tsx';
import { SyncButton } from '@/features/sync/components/SyncButton.tsx';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import { CoverImage } from '@/ui/components/CoverImage.tsx';
import { Button, cx, EmptyState, Pill, Segmented, Skeleton } from '@/ui/components/primitives.tsx';
import s from '@/ui/activity/activity.module.css';

type Tab = 'new' | 'read';

type ChapterLike = {
    id: number;
    mangaId: number;
    sourceOrder: number;
    chapterNumber: number;
    name: string;
    isRead: boolean;
    lastPageRead: number;
    fetchedAt: string;
    lastReadAt: string;
    manga: { id: number; title: string; thumbnailUrl?: string | null; thumbnailUrlLastFetched?: string | null };
};

type Entry =
    | { kind: 'day'; key: string; label: string }
    | { kind: 'item'; key: string; chapters: ChapterLike[]; time: number };

const useDayLabel = () => {
    const { t } = useLingui();
    return (time: dayjs.Dayjs) => {
        const today = dayjs();
        if (time.isSame(today, 'day')) {
            return t`Today`;
        }
        if (time.isSame(today.subtract(1, 'day'), 'day')) {
            return t`Yesterday`;
        }
        return time.toDate().toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: time.isSame(today, 'year') ? undefined : 'numeric',
        });
    };
};

/** day headers + one item per series and day (new chapters) or per series (history) */
const useEntries = (chapters: ChapterLike[], tab: Tab): Entry[] => {
    const dayLabel = useDayLabel();
    return useMemo(() => {
        const timeOf = (chapter: ChapterLike) => Number(tab === 'new' ? chapter.fetchedAt : chapter.lastReadAt);
        const entries: Entry[] = [];
        const seenSeries = new Set<number>();
        let currentDay = '';
        let currentItems = new Map<number, ChapterLike[]>();

        const flush = () => {
            currentItems.forEach((list, mangaId) =>
                entries.push({ kind: 'item', key: `${currentDay}-${mangaId}`, chapters: list, time: timeOf(list[0]) }),
            );
            currentItems = new Map();
        };

        chapters.forEach((chapter) => {
            const time = epochToDate(timeOf(chapter));
            const day = time.format('YYYY-MM-DD');
            if (tab === 'read') {
                // history: each series once, at the time it was read last
                if (seenSeries.has(chapter.mangaId)) {
                    return;
                }
                seenSeries.add(chapter.mangaId);
            }
            if (day !== currentDay) {
                flush();
                currentDay = day;
                entries.push({ kind: 'day', key: `day-${day}`, label: dayLabel(time) });
            }
            const list = currentItems.get(chapter.mangaId) ?? [];
            list.push(chapter);
            currentItems.set(chapter.mangaId, list);
        });
        flush();
        return entries;
    }, [chapters, tab]);
};

const chapterName = (t: ReturnType<typeof useLingui>['t'], chapter: ChapterLike) =>
    chapter.chapterNumber >= 0 ? t`Chapter ${chapter.chapterNumber.toLocaleString()}` : chapter.name;

const ActivityRow = ({ chapters, tab, time }: { chapters: ChapterLike[]; tab: Tab; time: number }) => {
    const { t } = useLingui();
    const [latest] = chapters;
    const { manga } = latest;
    const unread = chapters.filter((chapter) => !chapter.isRead);
    // new chapters: open the oldest unread of the batch; history: resume the chapter read last
    const target = tab === 'new' ? (unread[unread.length - 1] ?? latest) : latest;
    const isAllRead = tab === 'new' && unread.length === 0;

    let detail: string;
    if (tab === 'read') {
        detail =
            !latest.isRead && latest.lastPageRead > 0
                ? t`${chapterName(t, latest)}, page ${latest.lastPageRead + 1}`
                : chapterName(t, latest);
    } else if (chapters.length > 1) {
        detail = t`${chapterName(t, chapters[chapters.length - 1])} to ${chapterName(t, latest)}`;
    } else {
        detail = chapterName(t, latest);
    }

    return (
        <div className={cx(s.row, isAllRead && s.rowRead)}>
            <Link
                to={`${AppRoutes.manga.path(manga.id)}/chapter/${target.sourceOrder}`}
                state={Chapters.getReaderOpenChapterLocationState(target)}
                className={s.rowLink}
            >
                <CoverImage src={Mangas.getThumbnailUrl(manga)} alt="" className={s.cover} />
                <span className={s.body}>
                    <span className={s.title}>{manga.title}</span>
                    <span className={s.detail}>{detail}</span>
                </span>
                <span className={s.meta}>
                    {tab === 'new' && unread.length > 0 && (
                        <Pill tone="accent" className="tsu-num">
                            {plural(unread.length, { one: '# new', other: '# new' })}
                        </Pill>
                    )}
                    <time className={s.time} dateTime={epochToDate(time).toISOString()}>
                        {epochToDate(time)
                            .toDate()
                            .toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                    </time>
                </span>
            </Link>
            <Link to={AppRoutes.manga.path(manga.id)} className={s.seriesLink}>
                {t`Series`}
            </Link>
        </div>
    );
};

const ActivityList = ({ tab }: { tab: Tab }) => {
    const { t } = useLingui();
    const updates = requestManager.useGetRecentlyUpdatedChapters(undefined, {
        fetchPolicy: 'cache-and-network',
        skip: tab !== 'new',
    });
    const history = requestManager.useGetRecentlyReadChapters(undefined, {
        fetchPolicy: 'cache-and-network',
        skip: tab !== 'read',
    });
    const request = tab === 'new' ? updates : history;
    const chapters = (request.data?.chapters.nodes ?? []) as unknown as ChapterLike[];
    const hasNextPage = !!request.data?.chapters.pageInfo.hasNextPage;
    const [isFetchingMore, setIsFetchingMore] = useState(false);
    const entries = useEntries(chapters, tab);

    const loadMore = useCallback(() => {
        if (!hasNextPage || isFetchingMore) {
            return;
        }
        setIsFetchingMore(true);
        request
            .fetchMore({ variables: { offset: chapters.length } })
            .catch(defaultPromiseErrorHandler('Activity::fetchMore'))
            .finally(() => setIsFetchingMore(false));
    }, [hasNextPage, isFetchingMore, chapters.length, request.fetchMore]);

    if (request.loading && !chapters.length) {
        return (
            <div className={s.skeleton} aria-busy>
                {Array.from({ length: 8 }, (_, i) => (
                    <Skeleton key={i} style={{ height: 64 }} />
                ))}
            </div>
        );
    }
    if (request.error && !chapters.length) {
        return (
            <EmptyState
                icon={<AlertTriangle />}
                title={tab === 'new' ? t`Could not load new chapters` : t`Could not load your history`}
                actions={
                    <Button
                        variant="primary"
                        onClick={() => request.refetch().catch(defaultPromiseErrorHandler('Activity'))}
                    >
                        {t`Try again`}
                    </Button>
                }
            >
                {getErrorMessage(request.error)}
            </EmptyState>
        );
    }
    if (!chapters.length) {
        return tab === 'new' ? (
            <EmptyState icon={<Sparkles />} title={t`No new chapters yet`}>
                {t`Check your library for new chapters with the refresh button above. Series that get new chapters show up here.`}
            </EmptyState>
        ) : (
            <EmptyState icon={<HistoryIcon />} title={t`Nothing read yet`}>
                {t`Chapters you read show up here, so you can pick them up again.`}
            </EmptyState>
        );
    }

    return (
        <Virtuoso
            useWindowScroll
            data={entries}
            increaseViewportBy={800}
            endReached={loadMore}
            computeItemKey={(_, entry) => entry.key}
            itemContent={(_, entry) =>
                entry.kind === 'day' ? (
                    <h2 className={s.day}>{entry.label}</h2>
                ) : (
                    <ActivityRow chapters={entry.chapters} tab={tab} time={entry.time} />
                )
            }
            components={{
                Footer: () =>
                    isFetchingMore ? (
                        <div className={s.skeleton}>
                            <Skeleton style={{ height: 64 }} />
                        </div>
                    ) : null,
            }}
        />
    );
};

export function ActivityScreen() {
    const { t } = useLingui();
    const {
        settings: { hideHistory },
    } = useMetadataServerSettings();
    const [tabParam, setTabParam] = useQueryParam('tab', StringParam);
    const tab: Tab = tabParam === 'read' && !hideHistory ? 'read' : 'new';

    useAppTitle(t`Activity`);
    useAppAction(
        tab === 'new' ? (
            <>
                <SyncButton />
                <UpdateChecker />
            </>
        ) : null,
        [tab],
    );

    return (
        <div className={s.page}>
            {!hideHistory && (
                <div className={s.switch}>
                    <Segmented<Tab>
                        label={t`Activity`}
                        value={tab}
                        onChange={(value) => setTabParam(value === 'new' ? undefined : value, 'replaceIn')}
                        options={[
                            { value: 'new', label: t`New chapters`, icon: <Sparkles /> },
                            { value: 'read', label: t`History`, icon: <HistoryIcon /> },
                        ]}
                    />
                </div>
            )}
            <ActivityList key={tab} tab={tab} />
        </div>
    );
}
