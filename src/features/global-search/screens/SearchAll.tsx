/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { StringParam, useQueryParam } from 'use-query-params';
import { d } from 'koration';
import { useLingui } from '@lingui/react/macro';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { AppbarSearch } from '@/base/components/AppbarSearch.tsx';
import { useDebounce } from '@/base/hooks/useDebounce.ts';
import type { MangaCardProps, MangaIdInfo } from '@/features/manga/Manga.types.ts';
import { STABLE_EMPTY_ARRAY, STABLE_EMPTY_OBJECT } from '@/base/Base.constants.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { BaseMangaGrid } from '@/features/manga/components/BaseMangaGrid.tsx';
import { translateExtensionLanguage } from '@/features/extension/Extensions.utils.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import { Sources } from '@/features/source/services/Sources.ts';
import type {
    SourceDisplayNameInfo,
    SourceIdInfo,
    SourceLanguageInfo,
    SourceMetaInfo,
    SourceNameInfo,
} from '@/features/source/Source.types.ts';
import {
    createUpdateMetadataServerSettings,
    useMetadataServerSettings,
} from '@/features/settings/services/ServerSettingsMetadata.ts';
import { useAppTitleAndAction } from '@/features/navigation-bar/hooks/useAppTitleAndAction.ts';
import { getSourceMetadata } from '@/features/source/services/SourceMetadata.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import type { MetadataBrowseSettings } from '@/features/browse/Browse.types.ts';
import { SourceLanguageSelect } from '@/features/source/components/SourceLanguageSelect.tsx';
import { SearchParam } from '@/base/Base.types.ts';
import { MigrationManager } from '@/features/migration/MigrationManager.ts';
import { assertIsDefined } from '@/base/Asserts.ts';
import { ReactRouter } from '@/lib/react-router/ReactRouter.ts';
import type { RouteStateSourcesSearchAll } from '@/features/global-search/SearchAll.types.ts';
import groupBy from 'lodash/fp/groupBy';
import mapValues from 'lodash/fp/mapValues';
import type { TMigratableSource } from '@/features/migration/Migration.types.ts';
import { plural } from '@lingui/core/macro';
import { getSearchQueryCandidates } from '@/features/global-search/GlobalSearch.util.ts';
import { AlertTriangle, Check, ChevronRight, Pin } from 'lucide-react';
import { useNavBarContext } from '@/features/navigation-bar/NavbarContext.tsx';
import { SourceShelf } from '@/ui/source/SourceGrid.tsx';
import { Button as UiButton, EmptyState, Segmented } from '@/ui/components/primitives.tsx';
import sourceStyles from '@/ui/source/source.module.css';

type SourceLoadingState = { isLoading: boolean; hasResults: boolean; emptySearch: boolean; error: any };
type SourceToLoadingStateMap = Map<string, SourceLoadingState>;

const compareSourceByName = (sourceA: SourceDisplayNameInfo, sourceB: SourceDisplayNameInfo): number =>
    sourceA.displayName.localeCompare(sourceB.displayName);

const compareSourcesBySearchResult = (
    sourceA: SourceIdInfo & SourceMetaInfo,
    sourceB: SourceIdInfo & SourceMetaInfo,
    sourceToFetchedStateMap: SourceToLoadingStateMap,
): -1 | 0 | 1 => {
    const isSourceAPinned = getSourceMetadata(sourceA).isPinned;
    const isSourceBPinned = getSourceMetadata(sourceB).isPinned;

    const sourceAState = sourceToFetchedStateMap.get(sourceA.id);
    const sourceBState = sourceToFetchedStateMap.get(sourceB.id);

    const isSourceAFetched = !sourceAState?.isLoading;
    const hasSourceAError = !!sourceAState?.error;
    const isSourceASearchResultEmpty = !sourceAState?.hasResults && !hasSourceAError;

    const isSourceBFetched = !sourceBState?.isLoading;
    const hasSourceBError = !!sourceBState?.error;
    const isSourceBSearchResultEmpty = !sourceBState?.hasResults && !hasSourceBError;

    if (isSourceAFetched && !isSourceBFetched) {
        return -1;
    }
    if (!isSourceAFetched && isSourceBFetched) {
        return 1;
    }

    if (isSourceASearchResultEmpty && !isSourceBSearchResultEmpty) {
        return 1;
    }
    if (isSourceBSearchResultEmpty && !isSourceASearchResultEmpty) {
        return -1;
    }

    if (!hasSourceAError && hasSourceBError) {
        return -1;
    }
    if (hasSourceAError && !hasSourceBError) {
        return 1;
    }

    if (isSourceAPinned && !isSourceBPinned) {
        return -1;
    }
    if (!isSourceAPinned && isSourceBPinned) {
        return 1;
    }

    return 0;
};
const TRIGGER_SEARCH_THRESHOLD = d(1).seconds.inWholeMilliseconds;
// a slow or hung source must not keep its spinner (and request) running indefinitely
const SOURCE_SEARCH_TIMEOUT = d(30).seconds.inWholeMilliseconds;

const SourceSearchPreview = React.memo(
    ({
        source,
        onSearchRequestFinished,
        searchString,
        emptyQuery,
        mode,
        shouldShowOnlySourcesWithResults,
        onMigrateSelect,
        mangaId,
        libraryMangaCount,
    }: {
        source: SourceIdInfo & SourceDisplayNameInfo & SourceNameInfo & SourceLanguageInfo;
        onSearchRequestFinished: (source: SourceIdInfo, state: SourceLoadingState) => void;
        searchString: string | null | undefined;
        emptyQuery: boolean;
        mangaId?: MangaIdInfo['id'];
        libraryMangaCount?: number;
    } & Pick<MangaCardProps, 'mode' | 'onMigrateSelect'> &
        Pick<MetadataBrowseSettings, 'shouldShowOnlySourcesWithResults'>) => {
        const { t } = useLingui();

        const { id, name, lang } = source;

        const currentAbortRequest = useRef<(reason: any) => void>(() => {});

        // Aborting the previous request belongs in an effect, not inline during render —
        // render must stay free of side effects. Doing this synchronously in the render
        // body risked a stale abort ref racing the new request's own loading-state
        // updates (most visible under React 19, which can invoke render more than once
        // per commit), which could leave a source's spinner stuck indefinitely.
        useEffect(
            () => () =>
                currentAbortRequest.current(new Error(`SourceSearchPreview(${id}, ${name}): search string changed`)),
            [searchString, id, name],
        );

        // Sources match the query on their own terms (e.g. some only find a manga by its shorter title, without the
        // subtitle), so if nothing is found, simplified versions of the query are tried one after another.
        const queryCandidates = useMemo(() => getSearchQueryCandidates(searchString), [searchString]);
        const [fallbackQueryState, setFallbackQueryState] = useState<{
            forQuery: typeof searchString;
            index: number;
        }>();
        const candidateIndex =
            fallbackQueryState && fallbackQueryState.forQuery === searchString ? fallbackQueryState.index : 0;
        const activeQuery = queryCandidates[candidateIndex] ?? searchString ?? '';
        const hasNextCandidate = candidateIndex < queryCandidates.length - 1;

        const [refetch, results] = requestManager.useSourceSearch(id, activeQuery, undefined, 1, {
            skipRequest: !searchString,
            addAbortSignal: true,
        });

        const { data: searchResult, isLoading, error, abortRequest } = results[0]!;
        currentAbortRequest.current = abortRequest;

        // aborting resolves the request with an error, which turns the spinner into the retryable error state
        useEffect(() => {
            if (!searchString || !isLoading) {
                return undefined;
            }

            const timeout = setTimeout(
                () => currentAbortRequest.current(new Error(`Search timed out after ${SOURCE_SEARCH_TIMEOUT / 1000}s`)),
                SOURCE_SEARCH_TIMEOUT,
            );
            return () => clearTimeout(timeout);
        }, [searchString, activeQuery, isLoading]);

        const tmpMangas = searchResult?.fetchSourceManga?.mangas ?? STABLE_EMPTY_ARRAY;
        const mangas = tmpMangas.filter((manga) => manga.id !== mangaId);
        const isNothingFoundForQuery = !error && !isLoading && !mangas.length;
        // while there is another query to try, the source is still being searched
        const isSearching = isLoading || (isNothingFoundForQuery && hasNextCandidate);
        const noMangasFound = isNothingFoundForQuery && !hasNextCandidate;

        useEffect(() => {
            if (isNothingFoundForQuery && hasNextCandidate) {
                setFallbackQueryState({ forQuery: searchString, index: candidateIndex + 1 });
            }
        }, [isNothingFoundForQuery, hasNextCandidate, searchString, candidateIndex]);

        useEffect(() => {
            onSearchRequestFinished(source, {
                isLoading: isSearching,
                hasResults: !noMangasFound,
                emptySearch: !searchString,
                error,
            });
        }, [isSearching, noMangasFound, searchString, error]);

        let errorMessage: string | undefined;
        if (error) {
            errorMessage = t`Could not search source`;
        } else if (noMangasFound) {
            errorMessage = t`No manga found`;
        }

        if ((!isSearching && !searchString) || emptyQuery) {
            return null;
        }

        if (shouldShowOnlySourcesWithResults && (noMangasFound || error)) {
            return null;
        }

        const isMigrateSelect = mode === 'migrate.select.single' || mode === 'migrate.select.bulk';
        return (
            <section className={sourceStyles.preview}>
                <Link
                    to={AppRoutes.sources.children.browse.path(id, activeQuery)}
                    state={AppRoutes.sources.children.browse.state({ mode, mangaId })}
                    className={sourceStyles.previewHeader}
                >
                    <span className={sourceStyles.previewTitle}>
                        <span className={sourceStyles.previewName}>{name}</span>
                        <span className={sourceStyles.previewMeta}>
                            {translateExtensionLanguage(lang)}
                            {!!libraryMangaCount &&
                                `, ${plural(libraryMangaCount, {
                                    one: '# entry in library',
                                    other: '# entries in library',
                                })}`}
                        </span>
                        {!!searchString && activeQuery !== searchString && !!mangas.length && (
                            <span className={sourceStyles.previewNote}>
                                {t`No exact match, showing results for "${activeQuery}"`}
                            </span>
                        )}
                    </span>
                    <ChevronRight className={sourceStyles.previewArrow} aria-label={t`Show more`} />
                </Link>
                {errorMessage && (
                    <div className={sourceStyles.previewMessage} data-error={error ? '' : undefined}>
                        <span>
                            {errorMessage}
                            {error ? `: ${getErrorMessage(error)}` : ''}
                        </span>
                        {error && (
                            <UiButton
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                    refetch(1).catch(
                                        defaultPromiseErrorHandler(`SourceSearchPreview(${source.id})::refetch`),
                                    )
                                }
                            >
                                {t`Try again`}
                            </UiButton>
                        )}
                    </div>
                )}
                {!errorMessage && !isMigrateSelect && (
                    <SourceShelf mangas={mangas} isLoading={isSearching} mode={mode} label={name} />
                )}
                {!errorMessage && isMigrateSelect && (
                    <BaseMangaGrid
                        key={activeQuery}
                        gridWrapperProps={{ sx: { px: 0 } }}
                        mangas={mangas}
                        isLoading={isSearching}
                        hasNextPage={false}
                        loadMore={() => undefined}
                        horizontal
                        noFaces
                        inLibraryIndicator
                        mode={mode}
                        onMigrateSelect={onMigrateSelect}
                    />
                )}
            </section>
        );
    },
);

export const SearchAll = ({
    migrationDestinationSourceIds,
}: {
    migrationDestinationSourceIds?: SourceIdInfo['id'][];
}) => {
    const { t } = useLingui();
    const navigate = useNavigate();
    const { state } = useLocation<RouteStateSourcesSearchAll>();
    const { appBarHeight } = useNavBarContext();

    const { mangaId } = useParams<{ mangaId?: string }>() ?? STABLE_EMPTY_OBJECT;
    const [query] = useQueryParam(SearchParam.QUERY, StringParam);
    const searchString = useDebounce(query, TRIGGER_SEARCH_THRESHOLD);

    const { languages: shownLangs, setLanguages: setShownLangs } = Sources.useLanguages();
    const {
        settings: { showNsfw, shouldShowOnlySourcesWithResults },
    } = useMetadataServerSettings();

    const migratableSourcesRequest = Sources.useGetMigratableSources();
    const { data, loading, error, refetch } = requestManager.useGetSourceList();
    const tmpSources = data?.sources.nodes ?? STABLE_EMPTY_ARRAY;
    const sources = useMemo(
        () =>
            tmpSources.filter(
                (source) => !migrationDestinationSourceIds || migrationDestinationSourceIds.includes(source.id),
            ),
        [tmpSources, migrationDestinationSourceIds],
    );

    const [sourceToLoadingStateMap, setSourceToLoadingStateMap] = useState<SourceToLoadingStateMap>(new Map());
    const debouncedSourceToLoadingStateMap = useDebounce(sourceToLoadingStateMap, 500);

    const sourceLanguages = useMemo(() => Sources.getLanguages(sources, { excludeLocalSource: true }), [sources]);

    const hasPinnedSources = useMemo(() => !!Sources.filter(sources, { pinned: true }).length, [sources]);

    const migratableSourceBySourceId = useMemo(
        () => mapValues((items: TMigratableSource[]) => items[0], groupBy('id', migratableSourcesRequest.sources)),
        [migratableSourcesRequest.sources],
    );
    const {
        title = t`Global Search`,
        shouldShowOnlyPinnedSources = hasPinnedSources,
        mode = 'source',
    } = state ?? STABLE_EMPTY_OBJECT;
    const isMigrateMode = ['migrate.select.single', 'migrate.select.bulk'].includes(mode);

    const filteredSources = useMemo(
        () =>
            Sources.filter(sources, {
                isNsfw: showNsfw ? undefined : false,
                languages: shownLangs,
                keepLocalSource: true,
                pinned: shouldShowOnlyPinnedSources ? true : undefined,
                enabled: true,
            }),
        [sources, shownLangs, shouldShowOnlyPinnedSources],
    );
    const sourcesSortedByName = useMemo(() => [...filteredSources].toSorted(compareSourceByName), [filteredSources]);
    const sourcesSortedByResult = useMemo(
        () =>
            [...sourcesSortedByName].sort((sourceA, sourceB) =>
                compareSourcesBySearchResult(sourceA, sourceB, debouncedSourceToLoadingStateMap),
            ),
        [sourcesSortedByName, debouncedSourceToLoadingStateMap],
    );

    // only sources that were actually searched are counted, e.g. no skipped ones due to an empty query
    const searchSummary = useMemo(() => {
        const finishedStates = sourcesSortedByResult
            .map((source) => sourceToLoadingStateMap.get(source.id))
            .filter((loadingState): loadingState is SourceLoadingState => !!loadingState && !loadingState.emptySearch)
            .filter((loadingState) => !loadingState.isLoading);

        return {
            total: sourcesSortedByResult.length,
            done: finishedStates.length,
            withResults: finishedStates.filter((loadingState) => !loadingState.error && loadingState.hasResults).length,
            failed: finishedStates.filter((loadingState) => !!loadingState.error).length,
        };
    }, [sourcesSortedByResult, sourceToLoadingStateMap]);

    const updateSourceLoadingState = useCallback(
        ({ id }: SourceIdInfo, loadState: SourceLoadingState) => {
            setSourceToLoadingStateMap((currentMap) => {
                const mapCopy = new Map(currentMap);
                mapCopy.set(id, loadState);
                return mapCopy;
            });
        },
        [setSourceToLoadingStateMap],
    );

    const updateMetadataSettings = createUpdateMetadataServerSettings<'shouldShowOnlySourcesWithResults'>((e) =>
        makeToast(t`Failed to save changes`, 'error', getErrorMessage(e)),
    );

    useAppTitleAndAction(
        title,
        <>
            <AppbarSearch searchHistoryKey="globalSearch" isClosable={false} />
            <SourceLanguageSelect
                selectedLanguages={shownLangs}
                setSelectedLanguages={setShownLangs}
                languages={sourceLanguages}
                sources={sources}
            />
        </>,
        [shownLangs, setShownLangs, sourceLanguages, sources],
    );

    if (loading) {
        return (
            <div className={sourceStyles.searchPage}>
                <SourceShelf mangas={[]} isLoading label={t`Loading`} />
            </div>
        );
    }

    if (error) {
        return (
            <EmptyState
                icon={<AlertTriangle />}
                title={t`Could not load the sources`}
                actions={
                    <UiButton
                        variant="primary"
                        onClick={() => refetch().catch(defaultPromiseErrorHandler('SearchAll::refetch'))}
                    >
                        {t`Try again`}
                    </UiButton>
                }
            >
                {getErrorMessage(error)}
            </EmptyState>
        );
    }

    return (
        <div className={sourceStyles.searchPage}>
            <div className={sourceStyles.searchBar} style={{ top: appBarHeight }}>
                {hasPinnedSources && (
                    <Segmented<string>
                        label={t`Sources to search`}
                        value={shouldShowOnlyPinnedSources ? 'pinned' : 'all'}
                        onChange={(value) =>
                            navigate(
                                { pathname: '', search: query ? `query=${query}` : '' },
                                {
                                    replace: true,
                                    state: {
                                        ...state,
                                        ...AppRoutes.sources.children.searchAll.state({
                                            shouldShowOnlyPinnedSources: value === 'pinned',
                                        }),
                                    },
                                },
                            )
                        }
                        options={[
                            { value: 'pinned', label: t`Pinned`, icon: <Pin /> },
                            { value: 'all', label: t`All` },
                        ]}
                    />
                )}
                <button
                    type="button"
                    className={sourceStyles.toggle}
                    aria-pressed={shouldShowOnlySourcesWithResults}
                    onClick={() =>
                        updateMetadataSettings('shouldShowOnlySourcesWithResults', !shouldShowOnlySourcesWithResults)
                    }
                >
                    {shouldShowOnlySourcesWithResults && <Check aria-hidden />}
                    {t`Only with results`}
                </button>
                {!!query && !!searchSummary.total && (
                    <span className={sourceStyles.summary} role="status">
                        {searchSummary.done < searchSummary.total
                            ? t`${searchSummary.done} of ${searchSummary.total} sources searched`
                            : plural(searchSummary.withResults, {
                                  one: `# of ${searchSummary.total} sources has results`,
                                  other: `# of ${searchSummary.total} sources have results`,
                              })}
                        {!!searchSummary.failed && (
                            <span className={sourceStyles.summaryFailed}>
                                {', '}
                                {plural(searchSummary.failed, { one: '# failed', other: '# failed' })}
                            </span>
                        )}
                    </span>
                )}
            </div>
            <div>
                {sourcesSortedByResult.map((source) => (
                    <SourceSearchPreview
                        key={source.id}
                        source={source}
                        onSearchRequestFinished={updateSourceLoadingState}
                        searchString={searchString}
                        emptyQuery={!query}
                        mode={mode}
                        shouldShowOnlySourcesWithResults={shouldShowOnlySourcesWithResults}
                        onMigrateSelect={
                            isMigrateMode
                                ? (match) => {
                                      assertIsDefined(mangaId);
                                      MigrationManager.selectManualMatch(Number(mangaId), {
                                          ...match,
                                          sourceTitle: Sources.getFromCache(match.sourceId)?.displayName,
                                          latestChapterNumber: undefined,
                                      });
                                      ReactRouter.navigate(AppRoutes.migrate.path);
                                  }
                                : undefined
                        }
                        libraryMangaCount={migratableSourceBySourceId[source.id]?.mangaCount}
                        mangaId={mangaId ? Number(mangaId) : undefined}
                    />
                ))}
            </div>
        </div>
    );
};
