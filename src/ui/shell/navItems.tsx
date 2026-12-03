/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { LucideIcon } from 'lucide-react';
import { Activity, Compass, Download, House, Library, MoreHorizontal, Settings } from 'lucide-react';
import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { useWaitingShareCount } from '@/features/library/hooks/useWaitingShareCount.ts';
import { useExtensionUpdateCount } from '@/features/browse/extensions/hooks/useExtensionUpdateCount.ts';

export const HOME_PATH = '/home';
export const ACTIVITY_PATH = '/activity';

export type ShellNavItem = {
    id: string;
    path: string;
    title: MessageDescriptor;
    Icon: LucideIcon;
    /** in the phone bottom bar (max 4 + More) */
    phone: boolean;
    /** a number shown on the item, 0 hides it */
    useBadge?: () => number;
};

const useDownloadQueueCount = () => {
    const { data } = requestManager.useGetDownloadStatus();
    return data?.downloadStatus.queue.length ?? 0;
};

export const SHELL_NAV_ITEMS: ShellNavItem[] = [
    { id: 'home', path: HOME_PATH, title: msg`Home`, Icon: House, phone: true },
    { id: 'library', path: AppRoutes.library.path(), title: msg`Library`, Icon: Library, phone: true },
    { id: 'activity', path: ACTIVITY_PATH, title: msg`Activity`, Icon: Activity, phone: true },
    {
        id: 'browse',
        path: AppRoutes.browse.path(),
        title: msg`Browse`,
        Icon: Compass,
        phone: true,
        useBadge: useExtensionUpdateCount,
    },
    {
        id: 'downloads',
        path: AppRoutes.downloads.path,
        title: msg`Downloads`,
        Icon: Download,
        phone: false,
        useBadge: useDownloadQueueCount,
    },
];

// library shares waiting for an answer are under Settings, which phones reach through More
export const SETTINGS_ITEM = {
    path: AppRoutes.settings.path,
    title: msg`Settings`,
    Icon: Settings,
    useBadge: useWaitingShareCount,
};
export const MORE_ITEM = {
    path: AppRoutes.more.path,
    title: msg`More`,
    Icon: MoreHorizontal,
    useBadge: useWaitingShareCount,
};

/** settings pages, for the command palette */
export const SETTINGS_PAGES: { path: string; title: MessageDescriptor }[] = [
    { path: AppRoutes.settings.children.appearance.path, title: msg`Appearance` },
    { path: AppRoutes.settings.children.library.path, title: msg`Library settings` },
    { path: AppRoutes.settings.children.categories.path, title: msg`Categories` },
    { path: AppRoutes.settings.children.reader.path, title: msg`Reader settings` },
    { path: AppRoutes.settings.children.download.path, title: msg`Download settings` },
    { path: AppRoutes.settings.children.images.path, title: msg`Images` },
    { path: AppRoutes.settings.children.browse.path, title: msg`Browse settings` },
    { path: AppRoutes.settings.children.tracking.path, title: msg`Tracking` },
    { path: AppRoutes.settings.children.backup.path, title: msg`Backup and restore` },
    { path: AppRoutes.settings.children.server.path, title: msg`Server` },
    { path: AppRoutes.settings.children.webui.path, title: msg`Web interface` },
    { path: AppRoutes.settings.children.device.path, title: msg`This device` },
    { path: AppRoutes.settings.children.offline.path, title: msg`Offline storage` },
    { path: AppRoutes.settings.children.history.path, title: msg`History settings` },
    { path: AppRoutes.settings.children.library.children.duplicates.path, title: msg`Duplicates in library` },
    { path: AppRoutes.settings.children.library.children.share.path, title: msg`Library sharing` },
    { path: AppRoutes.about.path, title: msg`About` },
];
