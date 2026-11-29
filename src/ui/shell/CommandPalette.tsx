/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import Fuse from 'fuse.js';
import { useLingui } from '@lingui/react/macro';
import { CornerDownLeft, Globe, Moon, RefreshCw, Search, Settings, Sun } from 'lucide-react';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { GET_MANGAS_LIBRARY } from '@/lib/graphql/manga/MangaQuery.ts';
import type { GetMangasLibraryQuery, GetMangasLibraryQueryVariables } from '@/lib/graphql/generated/graphql.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { Mangas } from '@/features/manga/services/Mangas.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { CoverImage } from '@/ui/components/CoverImage.tsx';
import { cx } from '@/ui/components/primitives.tsx';
import { useThemeMode } from '@/ui/theme/useThemeMode.ts';
import { SETTINGS_PAGES, SHELL_NAV_ITEMS } from '@/ui/shell/navItems.tsx';
import s from '@/ui/shell/palette.module.css';

/* ---------------------------------------------------------------- context */

const PaletteContext = createContext<{ open: () => void }>({ open: () => {} });
export const useCommandPalette = () => useContext(PaletteContext);

type Command = {
    id: string;
    group: string;
    label: string;
    hint?: string;
    icon?: ReactNode;
    keywords?: string;
    run: () => void;
};

const MAX_SERIES = 8;

/* ---------------------------------------------------------------- palette */

const PaletteBody = ({ onClose }: { onClose: () => void }) => {
    const { t } = useLingui();
    const navigate = useNavigate();
    const { resolved, toggle } = useThemeMode();
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const listRef = useRef<HTMLDivElement>(null);
    const listId = useId();

    const { data } = requestManager.useGetMangas<GetMangasLibraryQuery, GetMangasLibraryQueryVariables>(
        GET_MANGAS_LIBRARY,
        { condition: { inLibrary: true } },
        { fetchPolicy: 'cache-first' },
    );
    const library = data?.mangas.nodes;
    const fuse = useMemo(
        () => new Fuse(library ?? [], { keys: ['title', 'author', 'artist'], threshold: 0.35, ignoreLocation: true }),
        [library],
    );

    const go = useCallback(
        (path: string) => () => {
            navigate(path);
            onClose();
        },
        [navigate, onClose],
    );

    const staticCommands: Command[] = useMemo(
        () => [
            ...SHELL_NAV_ITEMS.map(({ id, path, title, Icon }) => ({
                id: `nav-${id}`,
                group: t`Go to`,
                label: t(title),
                icon: <Icon />,
                run: go(path),
            })),
            ...SETTINGS_PAGES.map(({ path, title }) => ({
                id: `settings-${path}`,
                group: t`Settings`,
                label: t(title),
                icon: <Settings />,
                keywords: 'settings preferences',
                run: go(path),
            })),
            {
                id: 'action-theme',
                group: t`Actions`,
                label: resolved === 'dark' ? t`Switch to light theme` : t`Switch to dark theme`,
                icon: resolved === 'dark' ? <Sun /> : <Moon />,
                keywords: 'theme dark light mode appearance',
                run: () => {
                    toggle();
                    onClose();
                },
            },
            {
                id: 'action-update',
                group: t`Actions`,
                label: t`Check the library for new chapters`,
                icon: <RefreshCw />,
                keywords: 'update refresh fetch',
                run: () => {
                    requestManager
                        .startGlobalUpdate()
                        .response.then(() => makeToast(t`Checking the library for new chapters`, 'info'))
                        .catch(defaultPromiseErrorHandler('CommandPalette::update'));
                    onClose();
                },
            },
        ],
        [t, go, resolved, toggle, onClose],
    );

    const commands = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) {
            return staticCommands.filter((command) => command.group !== t`Settings`);
        }
        const series: Command[] = fuse.search(q, { limit: MAX_SERIES }).map(({ item }) => ({
            id: `series-${item.id}`,
            group: t`Library`,
            label: item.title,
            hint: item.author ?? undefined,
            icon: <CoverImage src={Mangas.getThumbnailUrl(item)} alt="" className={s.cover} />,
            run: go(AppRoutes.manga.path(item.id)),
        }));
        const matching = staticCommands.filter((command) =>
            `${command.label} ${command.keywords ?? ''}`.toLowerCase().includes(q),
        );
        const sourceSearch: Command = {
            id: 'search-sources',
            group: t`Sources`,
            label: t`Search all sources for "${query.trim()}"`,
            icon: <Globe />,
            run: go(AppRoutes.sources.children.searchAll.path(query.trim())),
        };
        return [...series, ...matching, sourceSearch];
    }, [query, staticCommands, fuse, go, t]);

    useEffect(() => setActive(0), [query]);
    useEffect(() => {
        listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
    }, [active]);

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((i) => Math.min(i + 1, commands.length - 1));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
        } else if (event.key === 'Enter') {
            event.preventDefault();
            commands[active]?.run();
        }
    };

    let lastGroup = '';
    return (
        <>
            <div className={s.inputRow}>
                <Search aria-hidden />
                {/* Radix focuses the first field when the dialog opens */}
                <input
                    className={s.input}
                    placeholder={t`Search your library, sources, settings…`}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={onKeyDown}
                    role="combobox"
                    aria-expanded
                    aria-controls={listId}
                    aria-activedescendant={commands[active] ? `${listId}-${active}` : undefined}
                    aria-label={t`Search`}
                />
                <kbd className={s.kbd}>Esc</kbd>
            </div>
            <div ref={listRef} id={listId} className={s.list} role="listbox" aria-label={t`Results`}>
                {commands.map((command, index) => {
                    const header = command.group !== lastGroup ? command.group : null;
                    lastGroup = command.group;
                    return (
                        <div key={command.id} role="presentation">
                            {header && <div className={s.group}>{header}</div>}
                            {/* keyboard: the search field drives the options (combobox, aria-activedescendant) */}
                            {/* oxlint-disable-next-line click-events-have-key-events */}
                            <div
                                id={`${listId}-${index}`}
                                data-index={index}
                                role="option"
                                aria-selected={index === active}
                                className={cx(s.item, index === active && s.itemActive)}
                                onMouseMove={() => setActive(index)}
                                onClick={command.run}
                            >
                                <span className={s.icon}>{command.icon}</span>
                                <span className={s.label}>{command.label}</span>
                                {command.hint && <span className={s.hint}>{command.hint}</span>}
                                {index === active && <CornerDownLeft className={s.enter} aria-hidden />}
                            </div>
                        </div>
                    );
                })}
            </div>
        </>
    );
};

export const CommandPaletteProvider = ({ children }: { children: ReactNode }) => {
    const { t } = useLingui();
    const [isOpen, setIsOpen] = useState(false);
    const close = useCallback(() => setIsOpen(false), []);
    const value = useMemo(() => ({ open: () => setIsOpen(true) }), []);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setIsOpen((open) => !open);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    return (
        <PaletteContext.Provider value={value}>
            {children}
            <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
                <Dialog.Portal>
                    <Dialog.Overlay className={s.overlay} />
                    <Dialog.Content className={s.panel} aria-describedby={undefined}>
                        <Dialog.Title className="tsu-visually-hidden">{t`Search`}</Dialog.Title>
                        {isOpen && <PaletteBody onClose={close} />}
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </PaletteContext.Provider>
    );
};
