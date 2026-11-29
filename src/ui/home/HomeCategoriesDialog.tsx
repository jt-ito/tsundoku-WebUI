/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useState } from 'react';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import { useLingui } from '@lingui/react/macro';
import { Button } from '@/ui/components/primitives.tsx';

export type HomeCategoryOption = { id: number; name: string; count: number };

/**
 * Which library categories Home shows: the series of an unchecked category stay off Home (the carousel, "New chapters"
 * and "Recently added"), and are still in the library. Opens by itself the first time, so nothing private is on screen
 * when the app opens, and from the button on Home after that.
 */
export const HomeCategoriesDialog = ({
    categories,
    hiddenIds,
    isFirstTime,
    onSave,
    onDismiss,
}: {
    categories: HomeCategoryOption[];
    hiddenIds: number[];
    isFirstTime: boolean;
    onSave: (hiddenIds: number[]) => void;
    /** closed without saving */
    onDismiss: () => void;
}) => {
    const { t } = useLingui();
    const [hidden, setHidden] = useState(() => new Set(hiddenIds));

    const toggle = (id: number, isShown: boolean) =>
        setHidden((current) => {
            const next = new Set(current);
            if (isShown) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });

    return (
        <Dialog open onClose={onDismiss} maxWidth="xs" fullWidth scroll="paper">
            <DialogTitle>{isFirstTime ? t`What should Home show?` : t`Categories on Home`}</DialogTitle>
            <DialogContent dividers>
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5 }}>
                    {t`Series in a category you uncheck stay off Home. They are still in your library, and you can change this any time with the button at the top of Home.`}
                </Typography>
                {categories.map((category) => (
                    <FormControlLabel
                        key={category.id}
                        sx={{ display: 'flex', mr: 0 }}
                        control={
                            <Checkbox
                                checked={!hidden.has(category.id)}
                                onChange={(event) => toggle(category.id, event.target.checked)}
                            />
                        }
                        label={`${category.name} (${category.count})`}
                    />
                ))}
            </DialogContent>
            <DialogActions>
                <Button variant="ghost" onClick={onDismiss}>
                    {isFirstTime ? t`Show everything` : t`Cancel`}
                </Button>
                <Button variant="primary" onClick={() => onSave([...hidden].sort((a, b) => a - b))}>
                    {t`Save`}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
