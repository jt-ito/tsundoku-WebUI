/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { ButtonHTMLAttributes, ComponentPropsWithoutRef, ReactNode, Ref } from 'react';
import { cloneElement, isValidElement, useEffect, useRef, useState } from 'react';
import { Slot } from '@radix-ui/react-slot';
import * as RadixTooltip from '@radix-ui/react-tooltip';
import * as RadixMenu from '@radix-ui/react-dropdown-menu';
import * as RadixToggleGroup from '@radix-ui/react-toggle-group';
import s from '@/ui/components/primitives.module.css';

export const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ');

/* ----------------------------------------------------------------- tooltip */

export const TooltipProvider = ({ children }: { children: ReactNode }) => (
    <RadixTooltip.Provider delayDuration={400} skipDelayDuration={200} disableHoverableContent>
        {children}
    </RadixTooltip.Provider>
);

export const Tooltip = ({
    content,
    shortcut,
    side = 'bottom',
    children,
}: {
    content: ReactNode;
    shortcut?: string;
    side?: RadixTooltip.TooltipContentProps['side'];
    children: ReactNode;
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);

    // Radix closes on pointerleave, which a disabled button never sends (and a trigger that re-renders under the
    // pointer can miss): while open, follow the pointer ourselves and close as soon as it isn't over the trigger.
    // Scrolling, clicking or leaving the window close it too.
    useEffect(() => {
        if (!isOpen) {
            return () => {};
        }
        const close = () => setIsOpen(false);
        const onPointerMove = (event: PointerEvent) => {
            const trigger = triggerRef.current;
            if (!trigger || !trigger.isConnected) {
                close();
                return;
            }
            const rect = trigger.getBoundingClientRect();
            const isOver =
                event.clientX >= rect.left &&
                event.clientX <= rect.right &&
                event.clientY >= rect.top &&
                event.clientY <= rect.bottom;
            if (!isOver && document.activeElement !== trigger) {
                close();
            }
        };
        document.addEventListener('pointermove', onPointerMove, { passive: true });
        document.addEventListener('pointerdown', close, true);
        window.addEventListener('scroll', close, { passive: true, capture: true });
        window.addEventListener('blur', close);
        return () => {
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerdown', close, true);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('blur', close);
        };
    }, [isOpen]);

    return (
        <RadixTooltip.Root open={isOpen} onOpenChange={setIsOpen}>
            <RadixTooltip.Trigger asChild ref={triggerRef}>
                {children}
            </RadixTooltip.Trigger>
            <RadixTooltip.Portal>
                <RadixTooltip.Content className={s.tooltip} side={side} sideOffset={6} collisionPadding={8}>
                    {content}
                    {shortcut && <span className={s.kbd}>{shortcut}</span>}
                </RadixTooltip.Content>
            </RadixTooltip.Portal>
        </RadixTooltip.Root>
    );
};

/* ------------------------------------------------------------------ button */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'soft' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    /** render the child element (e.g. a router <Link>) with the button styles */
    asChild?: boolean;
    ref?: Ref<HTMLButtonElement>;
};

export const Button = ({ variant = 'secondary', size = 'md', asChild, className, ...props }: ButtonProps) => {
    const Component = asChild ? Slot : 'button';
    return (
        <Component
            type={asChild ? undefined : 'button'}
            className={cx(s.button, s[variant], size !== 'md' && s[size], className)}
            {...props}
        />
    );
};

export type IconButtonProps = Omit<ButtonProps, 'aria-label'> & {
    /** required: icon buttons have no visible text */
    label: string;
    /** shows `label` as a tooltip */
    tooltip?: boolean;
    shortcut?: string;
};

export const IconButton = ({
    label,
    tooltip = true,
    shortcut,
    variant = 'ghost',
    className,
    ...props
}: IconButtonProps) => {
    const button = <Button aria-label={label} variant={variant} className={cx(s.iconButton, className)} {...props} />;
    if (!tooltip) {
        return button;
    }
    return (
        <Tooltip content={label} shortcut={shortcut}>
            {button}
        </Tooltip>
    );
};

/* -------------------------------------------------------------------- menu */

export const Menu = RadixMenu.Root;
export const MenuTrigger = RadixMenu.Trigger;
export const MenuGroup = RadixMenu.Group;
export const MenuRadioGroup = RadixMenu.RadioGroup;

export const MenuContent = ({ className, ...props }: ComponentPropsWithoutRef<typeof RadixMenu.Content>) => (
    <RadixMenu.Portal>
        <RadixMenu.Content
            className={cx(s.menu, className)}
            sideOffset={6}
            collisionPadding={8}
            align="end"
            {...props}
        />
    </RadixMenu.Portal>
);

type MenuItemProps = ComponentPropsWithoutRef<typeof RadixMenu.Item> & {
    icon?: ReactNode;
    end?: ReactNode;
    danger?: boolean;
};

export const MenuItem = ({ icon, end, danger, children, className, asChild, ...props }: MenuItemProps) => {
    const content = (inner: ReactNode) => (
        <>
            {icon}
            {inner}
            {end !== undefined && <span className={s.menuItemEnd}>{end}</span>}
        </>
    );
    // asChild (e.g. a router <Link>): the icon and end go inside that one child, Radix's Slot accepts a single element
    if (asChild && isValidElement<{ children?: ReactNode }>(children)) {
        return (
            <RadixMenu.Item asChild className={cx(s.menuItem, className)} data-danger={danger || undefined} {...props}>
                {cloneElement(children, undefined, content(children.props.children))}
            </RadixMenu.Item>
        );
    }
    return (
        <RadixMenu.Item className={cx(s.menuItem, className)} data-danger={danger || undefined} {...props}>
            {content(children)}
        </RadixMenu.Item>
    );
};

export const MenuRadioItem = ({
    icon,
    children,
    className,
    ...props
}: ComponentPropsWithoutRef<typeof RadixMenu.RadioItem> & { icon?: ReactNode }) => (
    <RadixMenu.RadioItem className={cx(s.menuItem, className)} {...props}>
        {icon}
        {children}
        <RadixMenu.ItemIndicator className={s.menuItemEnd}>●</RadixMenu.ItemIndicator>
    </RadixMenu.RadioItem>
);

export const MenuLabel = ({ children }: { children: ReactNode }) => (
    <RadixMenu.Label className={s.menuLabel}>{children}</RadixMenu.Label>
);

export const MenuSeparator = () => <RadixMenu.Separator className={s.menuSeparator} />;

/* --------------------------------------------------------------- segmented */

export type SegmentedOption<T extends string> = { value: T; label: ReactNode; icon?: ReactNode; ariaLabel?: string };

export const Segmented = <T extends string>({
    value,
    onChange,
    options,
    label,
    className,
}: {
    value: T;
    onChange: (value: T) => void;
    options: SegmentedOption<T>[];
    /** accessible name of the group */
    label: string;
    className?: string;
}) => (
    <RadixToggleGroup.Root
        type="single"
        aria-label={label}
        className={cx(s.segmented, className)}
        value={value}
        onValueChange={(next) => next && onChange(next as T)}
    >
        {options.map((option) => (
            <RadixToggleGroup.Item
                key={option.value}
                value={option.value}
                className={s.segment}
                aria-label={option.ariaLabel}
            >
                {option.icon}
                {option.label}
            </RadixToggleGroup.Item>
        ))}
    </RadixToggleGroup.Root>
);

/* -------------------------------------------------------------------- pill */

type PillTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'onImage';

const PILL_TONE: Record<PillTone, string> = {
    neutral: s.pillNeutral,
    accent: s.pillAccent,
    success: s.pillSuccess,
    warning: s.pillWarning,
    danger: s.pillDanger,
    onImage: s.pillOnImage,
};

export const Pill = ({
    tone = 'neutral',
    mono,
    className,
    ...props
}: ComponentPropsWithoutRef<'span'> & { tone?: PillTone; mono?: boolean }) => (
    <span className={cx(s.pill, PILL_TONE[tone], mono && 'tsu-mono', className)} {...props} />
);

/* ---------------------------------------------------------------- skeleton */

export const Skeleton = ({ className, ...props }: ComponentPropsWithoutRef<'div'>) => (
    <div aria-hidden className={cx(s.skeleton, className)} {...props} />
);

/* ------------------------------------------------------------------- empty */

export const EmptyState = ({
    icon,
    title,
    children,
    actions,
}: {
    icon?: ReactNode;
    title: ReactNode;
    children?: ReactNode;
    actions?: ReactNode;
}) => (
    <div className={s.empty} role="status">
        {icon && <div className={s.emptyIcon}>{icon}</div>}
        <h2 className={s.emptyTitle}>{title}</h2>
        {children && <p className={s.emptyText}>{children}</p>}
        {actions && <div className={s.emptyActions}>{actions}</div>}
    </div>
);
