import { useLayoutEffect } from 'react';
import { useSki } from '../context';
import type { Theme } from '../theme';
import type { TalkWindow } from './keys';
import { switchScheme, type Change, type TalkState } from './talkState';

/** Whether a theme can switch, and what a window that wants to be dark or light gets. A theme with one look never changes. */
export const schemeOf = (theme: Theme, wanted: boolean) => {
  const can = Boolean(theme.dark || theme.light);
  return { can, dark: can && wanted };
};

/** Puts a look on the page. Only the one the theme doesn't start with has a class. */
export const wearScheme = (theme: Theme, dark: boolean) => {
  const { classList } = document.documentElement;
  classList.toggle('ski-dark', Boolean(theme.dark) && dark);
  classList.toggle('ski-light', Boolean(theme.light) && !dark);
};

/** Light or dark for this window, and for all that is in it. `toggle` is null when the theme has one look. */
export const useScheme = (me: TalkWindow, state: TalkState, change: (what: Change) => void): { dark: boolean; toggle: (() => void) | null } => {
  const { theme } = useSki();
  const { can, dark } = schemeOf(theme, state.dark[me]);
  useLayoutEffect(() => wearScheme(theme, dark), [theme, dark]);
  return { dark, toggle: can ? () => change(switchScheme(state, me)) : null };
};
