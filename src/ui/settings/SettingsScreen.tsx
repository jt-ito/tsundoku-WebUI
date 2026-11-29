/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { LucideIcon } from 'lucide-react';
import {
    BookOpen,
    ChevronRight,
    Compass,
    DatabaseBackup,
    Download,
    HardDrive,
    History,
    Image,
    Info,
    LayoutGrid,
    MonitorSmartphone,
    Palette,
    RefreshCw,
    Server,
    Tags,
    AppWindow,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLingui } from '@lingui/react/macro';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { useAppTitle } from '@/features/navigation-bar/hooks/useAppTitle.ts';
import { useThemeMode } from '@/ui/theme/useThemeMode.ts';
import s from '@/ui/settings/settings.module.css';

type Entry = { path: string; title: string; description: string; Icon: LucideIcon };

/** the settings, grouped by what you're trying to do rather than one long list */
export function SettingsScreen() {
    const { t } = useLingui();
    const { resolved } = useThemeMode();
    useAppTitle(t`Settings`);

    const groups: { title: string; entries: Entry[] }[] = [
        {
            title: t`Reading`,
            entries: [
                {
                    path: AppRoutes.settings.children.appearance.path,
                    title: t`Appearance`,
                    description:
                        resolved === 'dark' ? t`Theme, accent color, dark mode` : t`Theme, accent color, light mode`,
                    Icon: Palette,
                },
                {
                    path: AppRoutes.settings.children.reader.path,
                    title: t`Reader`,
                    description: t`Reading mode, direction, page scale, tap zones`,
                    Icon: BookOpen,
                },
                {
                    path: AppRoutes.settings.children.library.path,
                    title: t`Library`,
                    description: t`Updates, badges, categories, duplicates, sharing`,
                    Icon: LayoutGrid,
                },
                {
                    path: AppRoutes.settings.children.categories.path,
                    title: t`Categories`,
                    description: t`Create, rename and reorder`,
                    Icon: Tags,
                },
                {
                    path: AppRoutes.settings.children.history.path,
                    title: t`History`,
                    description: t`Show or hide reading history`,
                    Icon: History,
                },
            ],
        },
        {
            title: t`Content`,
            entries: [
                {
                    path: AppRoutes.settings.children.browse.path,
                    title: t`Browse`,
                    description: t`Extension stores, adult content, source languages`,
                    Icon: Compass,
                },
                {
                    path: AppRoutes.settings.children.tracking.path,
                    title: t`Tracking`,
                    description: t`MyAnimeList, AniList and other trackers`,
                    Icon: RefreshCw,
                },
                {
                    path: AppRoutes.settings.children.download.path,
                    title: t`Downloads`,
                    description: t`Where and how chapters are downloaded`,
                    Icon: Download,
                },
                {
                    path: AppRoutes.settings.children.images.path,
                    title: t`Images`,
                    description: t`Conversion and processing of pages`,
                    Icon: Image,
                },
                {
                    path: AppRoutes.settings.children.offline.path,
                    title: t`Offline storage`,
                    description: t`Chapters saved on this device`,
                    Icon: HardDrive,
                },
            ],
        },
        {
            title: t`System`,
            entries: [
                {
                    path: AppRoutes.settings.children.backup.path,
                    title: t`Backup and restore`,
                    description: t`Back up your library and settings`,
                    Icon: DatabaseBackup,
                },
                {
                    path: AppRoutes.settings.children.device.path,
                    title: t`This device`,
                    description: t`Settings that apply to this browser only`,
                    Icon: MonitorSmartphone,
                },
                {
                    path: AppRoutes.settings.children.webui.path,
                    title: t`Web interface`,
                    description: t`Language, update channel, interface options`,
                    Icon: AppWindow,
                },
                {
                    path: AppRoutes.settings.children.server.path,
                    title: t`Server`,
                    description: t`Network, accounts, FlareSolverr, cache`,
                    Icon: Server,
                },
                {
                    path: AppRoutes.about.path,
                    title: t`About`,
                    description: t`Version, updates and debug info`,
                    Icon: Info,
                },
            ],
        },
    ];

    return (
        <div className={s.page}>
            {groups.map((group) => (
                <section key={group.title} className={s.group} aria-labelledby={`settings-${group.title}`}>
                    <h2 id={`settings-${group.title}`} className={s.groupTitle}>
                        {group.title}
                    </h2>
                    <ul className={s.list}>
                        {group.entries.map(({ path, title, description, Icon }) => (
                            <li key={path}>
                                <Link to={path} className={s.entry}>
                                    <span className={s.icon}>
                                        <Icon aria-hidden />
                                    </span>
                                    <span className={s.text}>
                                        <span className={s.title}>{title}</span>
                                        <span className={s.description}>{description}</span>
                                    </span>
                                    <ChevronRight className={s.chevron} aria-hidden />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}
