import { IconButtonConfigType } from '../iconButton/iconButton.types.js';

export type DarkModeButtonConfigType = IconButtonConfigType & {
    icon?: string;
    iconLight?: string;
    lblLightMode?: string;
    lblDarkMode?: string;
};
