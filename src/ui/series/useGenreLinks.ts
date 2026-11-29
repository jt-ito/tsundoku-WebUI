/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useMemo } from 'react';
import uniq from 'lodash/fp/uniq';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { GET_SOURCE_BROWSE } from '@/lib/graphql/source/SourceQuery.ts';
import type { GetSourceBrowseQuery, GetSourceBrowseQueryVariables } from '@/lib/graphql/generated/graphql.ts';
import { SourceContentType } from '@/features/source/Source.types.ts';
import { findFilterForTag } from '@/features/source/services/SourceFilterSearch.ts';
import { useReloadIncompleteSourceFilters } from '@/features/source/hooks/useReloadIncompleteSourceFilters.ts';
import type { MangaLocationState } from '@/features/manga/Manga.types.ts';

export type GenreLink = { genre: string; to: string; state?: unknown };

/**
 * Where each genre chip leads (same behaviour as the previous series page): a genre that is a filter of the series'
 * source opens the source searched with that filter; otherwise the genre is searched as text in the source, or in the
 * library when the source can't be opened (e.g. its extension was removed).
 */
export const useGenreLinks = (
    genres: string[],
    sourceId: string | undefined,
    mode: MangaLocationState['mode'],
): GenreLink[] => {
    const canSearchSource = sourceId !== undefined && (mode === 'source' || mode === 'default' || mode === undefined);
    const { data, error, refetch } = requestManager.useGetSource<GetSourceBrowseQuery, GetSourceBrowseQueryVariables>(
        GET_SOURCE_BROWSE,
        sourceId ?? '',
        { skip: !canSearchSource },
    );
    const isSourceSearch = canSearchSource && !error;
    const filters = data?.source.filters;
    // some extensions have only a part of their filters at first, the genres come a moment later
    useReloadIncompleteSourceFilters(isSourceSearch ? filters : undefined, refetch);

    return useMemo(
        () =>
            uniq(genres.filter(Boolean)).map((genre) => {
                const filter = filters ? findFilterForTag(filters, genre) : undefined;
                if (filter && sourceId !== undefined) {
                    return {
                        genre,
                        to: AppRoutes.sources.children.browse.path(sourceId),
                        state: AppRoutes.sources.children.browse.state({
                            contentType: SourceContentType.SEARCH,
                            filters: [filter],
                        }),
                    };
                }
                if (isSourceSearch && sourceId !== undefined) {
                    return { genre, to: AppRoutes.sources.children.browse.path(sourceId, genre) };
                }
                return { genre, to: AppRoutes.library.path(undefined, genre) };
            }),
        [genres, filters, sourceId, isSourceSearch],
    );
};
