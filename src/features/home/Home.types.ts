/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

export type MetadataHomeSettings = {
    /** series in these library categories are not shown on Home */
    homeHiddenCategories: number[];
    /** whether the user was asked (once) which categories Home shows */
    homeCategoriesChosen: boolean;
};

export type HomeMangaCategoriesQuery = {
    mangas: { nodes: { id: number; categories: { nodes: { id: number }[] } }[] };
};
export type HomeMangaCategoriesQueryVariables = { condition: { inLibrary: boolean } };
