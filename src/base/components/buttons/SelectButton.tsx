/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { StackProps } from '@mui/material/Stack';
import Stack from '@mui/material/Stack';
import type { ButtonProps } from '@mui/material/Button';
import Button from '@mui/material/Button';
import { useLingui } from '@lingui/react/macro';
import { CustomTooltip } from '@/base/components/CustomTooltip.tsx';
import { Superscript } from '@/base/components/texts/Superscript.tsx';
import type { ValueToDisplayData } from '@/base/Base.types.ts';
import type { ReactNode, RefObject } from 'react';
import { useCallback, useState } from 'react';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import { assertIsDefined } from '@/base/Asserts.ts';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { useElementSize } from '@mantine/hooks';
import { MUIUtil } from '@/lib/mui/MUI.util.ts';
import type { Theme } from '@mui/material/styles';

/**
 * A segmented control: the options sit in one soft track and the selected one is a raised, filled pill. Only colors
 * from the theme are used, so it follows the user's theme (light/dark and accent).
 */
// the segmented control of the new UI (src/ui/components/primitives.module.css .segmented): a recessed track, the
// chosen option raised on it in neutral colors; the accent stays for what is actually active elsewhere
const segmentedSx = (theme: Theme) => ({
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px',
    padding: '4px',
    width: 'fit-content',
    maxWidth: '100%',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border)',
    backgroundColor: 'var(--bg-subtle)',
    '& .MuiButton-root': {
        minHeight: 30,
        minWidth: 0,
        padding: '3px 12px',
        borderRadius: 'calc(var(--radius-md) - 2px)',
        border: '1px solid transparent',
        fontWeight: 500,
        fontSize: 'var(--text-sm)',
        textTransform: 'none',
        boxShadow: 'none',
        transition:
            'background-color 120ms var(--ease-out), color 120ms var(--ease-out), transform 120ms var(--ease-out)',
        '&:active': { transform: 'scale(0.97)' },
        '& .MuiButton-startIcon': { marginRight: '6px' },
        '& .MuiSvgIcon-root': { fontSize: 18 },
    },
    // phones: an even two column grid, a last odd option takes the whole row
    [theme.breakpoints.down('md')]: {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        width: '100%',
        '& .MuiButton-root': { justifyContent: 'center', lineHeight: 1.2, minHeight: 36 },
        '& > :last-child:nth-child(odd)': { gridColumn: '1 / -1' },
    },
    '& .MuiButton-outlined': {
        color: 'var(--text-muted)',
        backgroundColor: 'transparent',
        borderColor: 'var(--border-strong)',
        '&:hover': {
            backgroundColor: 'var(--surface-hover)',
            color: 'var(--text)',
            borderColor: 'var(--accent-border)',
        },
    },
    '& .MuiButton-contained': {
        color: 'var(--text)',
        backgroundColor: 'var(--surface-raised)',
        // the chosen one has the accent outline, so it still stands out among outlined options
        borderColor: 'var(--accent-border)',
        boxShadow: 'var(--shadow-sm)',
        '& .MuiSvgIcon-root': { color: 'var(--accent-text)' },
        '&:hover': { backgroundColor: 'var(--surface-raised)', boxShadow: 'var(--shadow-sm)' },
    },
});

export interface SelectButtonBaseProps<Value extends string | number, MultiValue extends Value | Value[] = Value> {
    value: MultiValue;
    defaultValue?: Value;
    values: Value[];
    setValue: (value: MultiValue) => void;
    valueToDisplayData: ValueToDisplayData<Value>;
    isCollapsible?: MultiValue extends Value[] ? never : boolean;
    tooltip?: MultiValue extends Value[] ? never : ReactNode;
    defaultIcon?: MultiValue extends Value[] ? never : ReactNode;
}

export interface SelectButtonDefaultableProps<
    Value extends string | number,
    MultiValue extends Value | Value[] = Value,
> extends OptionalProperty<SelectButtonBaseProps<Value, MultiValue>, 'value'> {
    isDefaultable?: boolean;
    onDefault?: () => void;
}

export type SelectButtonProps<Value extends string | number, MultiValue extends Value | Value[] = Value> =
    | (SelectButtonBaseProps<Value, MultiValue> & PropertiesNever<SelectButtonDefaultableProps<Value, MultiValue>>)
    | SelectButtonDefaultableProps<Value, MultiValue>;

const SelectButtonBase = <Value extends string | number, MultiValue extends Value | Value[] = Value>({
    ref,
    value,
    values,
    defaultValue,
    setValue,
    valueToDisplayData,
    isDefaultable,
    onDefault,
    slotProps,
}: SelectButtonProps<Value, MultiValue> & {
    ref?: RefObject<HTMLDivElement>;
    slotProps?: {
        stack?: StackProps;
        defaultButton?: ButtonProps & { hideText?: boolean };
        button?: ButtonProps & { hideText?: boolean; tooltip?: (isDefault: boolean, title: string) => ReactNode };
    };
}) => {
    const { t } = useLingui();

    return (
        <Stack {...slotProps?.stack} ref={ref} sx={MUIUtil.mergeSx(segmentedSx, slotProps?.stack?.sx)}>
            {isDefaultable && (
                <CustomTooltip title={slotProps?.defaultButton?.hideText ? t`Default` : null}>
                    <Button
                        onClick={onDefault}
                        variant={value === undefined ? 'contained' : 'outlined'}
                        {...slotProps?.defaultButton}
                        startIcon={!slotProps?.defaultButton?.hideText && slotProps?.defaultButton?.startIcon}
                        endIcon={!slotProps?.defaultButton?.hideText && slotProps?.defaultButton?.endIcon}
                    >
                        {!slotProps?.defaultButton?.hideText
                            ? t`Default`
                            : (slotProps?.defaultButton?.startIcon ?? slotProps?.defaultButton?.endIcon)}
                    </Button>
                </CustomTooltip>
            )}
            {values.map((displayValue) => {
                const isDefault = value === undefined && displayValue === defaultValue;
                const isMultiSelect = Array.isArray(value);
                const isSelected = isMultiSelect ? value.includes(displayValue) : displayValue === value;

                const newValue = (() => {
                    if (value === undefined) {
                        return isMultiSelect ? [displayValue] : displayValue;
                    }

                    if (isMultiSelect) {
                        return isSelected ? value.filter((v) => v !== displayValue) : [...value, displayValue];
                    }

                    return displayValue;
                })() as MultiValue;

                const text =
                    typeof valueToDisplayData[displayValue].title === 'string'
                        ? valueToDisplayData[displayValue].title
                        : t(valueToDisplayData[displayValue].title);

                return (
                    <CustomTooltip
                        key={displayValue}
                        title={slotProps?.button?.tooltip?.(isDefault, text) ?? (isDefault ? t`Active setting` : '')}
                    >
                        <Button
                            variant={isSelected ? 'contained' : 'outlined'}
                            startIcon={!slotProps?.button?.hideText && valueToDisplayData[displayValue].icon}
                            {...slotProps?.button}
                            onClick={() => setValue(newValue)}
                        >
                            {(() => {
                                if (slotProps?.button?.hideText) {
                                    return isDefault ? (
                                        <Superscript superscript="*" text={valueToDisplayData[displayValue].icon} />
                                    ) : (
                                        valueToDisplayData[displayValue].icon
                                    );
                                }

                                return isDefault ? <Superscript superscript="*" text={text} /> : text;
                            })()}
                        </Button>
                    </CustomTooltip>
                );
            })}
        </Stack>
    );
};

const SelectButtonCollapsible = <Value extends string | number, MultiValue extends Value | Value[] = Value>(
    props: SelectButtonProps<Value, MultiValue>,
) => {
    const { tooltip, value, valueToDisplayData, defaultValue, onDefault, setValue, defaultIcon } = props;

    const { t } = useLingui();
    const { ref, height } = useElementSize();

    const [isExpanded, setIsExpanded] = useState(false);

    const finalOnDefault = useCallback(() => {
        setIsExpanded(false);
        onDefault?.();
    }, [onDefault]);

    const finalSetValue = useCallback(
        (...args: Parameters<typeof setValue>) => {
            setIsExpanded(false);
            setValue(...args);
        },
        [setValue],
    );

    if (!isExpanded) {
        return (
            <Button
                ref={ref}
                onClick={() => setIsExpanded(true)}
                variant="outlined"
                size="large"
                startIcon={defaultIcon}
                sx={{
                    justifyContent: 'start',
                    textTransform: 'unset',
                    flexGrow: 1,
                    minHeight: 52,
                    px: 1.5,
                    gap: 0.5,
                    borderRadius: 'var(--radius-lg)',
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface-raised)',
                    color: 'var(--text)',
                    textAlign: 'start',
                    '& .MuiButton-startIcon': { color: 'var(--text-muted)', mr: 1 },
                    '&:hover': { backgroundColor: 'var(--surface-hover)', borderColor: 'var(--border-strong)' },
                }}
            >
                <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.25, minWidth: 0 }}>
                    {tooltip && (
                        <span style={{ color: 'var(--text-faint)', fontSize: 'var(--text-xs)', fontWeight: 500 }}>
                            {tooltip}
                        </span>
                    )}
                    <span style={{ fontWeight: 500 }}>
                        {(() => {
                            const isDefault = value === undefined && defaultValue !== undefined;
                            if (!isDefault) {
                                assertIsDefined(value);
                                const { title } = valueToDisplayData[value as Value];
                                return typeof title === 'string' ? title : t(title);
                            }
                            const { title } = valueToDisplayData[defaultValue];
                            return (
                                <>
                                    {typeof title === 'string' ? title : t(title)}
                                    <span
                                        style={{ color: 'var(--text-faint)', fontWeight: 400, marginLeft: 6 }}
                                    >{t`default`}</span>
                                </>
                            );
                        })()}
                    </span>
                </span>
            </Button>
        );
    }

    return (
        <ClickAwayListener onClickAway={() => setIsExpanded(false)}>
            <SelectButtonBase
                {...props}
                onDefault={finalOnDefault}
                setValue={finalSetValue}
                slotProps={{
                    stack: {
                        sx: {
                            flexGrow: 1,
                            width: '100%',
                        },
                    },
                    defaultButton: {
                        hideText: true,
                        startIcon: <RestartAltIcon />,
                        size: 'large',
                        sx: {
                            flexGrow: 1,
                            height,
                            minWidth: 'unset',
                            px: '10px',
                        },
                    },
                    button: {
                        hideText: true,
                        tooltip: (isDefault, title) => (isDefault ? t`Active setting (${title})` : title),
                        size: 'large',
                        sx: {
                            flexGrow: 1,
                            height,
                            minWidth: 'unset',
                            px: '10px',
                        },
                    },
                }}
            />
        </ClickAwayListener>
    );
};

export const SelectButton = <Value extends string | number, MultiValue extends Value | Value[] = Value>(
    props: SelectButtonProps<Value, MultiValue>,
) => {
    const { isCollapsible } = props;

    if (isCollapsible) {
        return <SelectButtonCollapsible {...props} />;
    }

    return <SelectButtonBase {...props} />;
};
