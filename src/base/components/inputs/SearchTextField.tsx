/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { TextFieldProps } from '@mui/material/TextField';
import TextField from '@mui/material/TextField';
import type { IconButtonProps } from '@mui/material/IconButton';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import { X } from 'lucide-react';

export const SearchTextField = ({
    onCancel,
    cancelButtonProps,
    ...textFieldProps
}: TextFieldProps & { onCancel: () => void; cancelButtonProps?: IconButtonProps }) => (
    <TextField
        {...textFieldProps}
        slotProps={{
            ...textFieldProps.slotProps,
            input: {
                ...textFieldProps.slotProps?.input,
                sx: {
                    color: 'inherit',
                },
                // @ts-expect-error - "endAdornment" does not exist mimimi - fuck off
                endAdornment: textFieldProps.slotProps?.input?.endAdornment ?? (
                    <InputAdornment position="end">
                        <IconButton
                            size="small"
                            aria-label="Clear search"
                            {...cancelButtonProps}
                            onClick={() => onCancel()}
                        >
                            <X aria-hidden size={16} />
                        </IconButton>
                    </InputAdornment>
                ),
            },
        }}
    />
);
