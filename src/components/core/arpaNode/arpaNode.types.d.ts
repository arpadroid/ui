import ArpaElement, { ArpaElementContentNodeType } from '../arpaElement/arpaElement.js';
import { ArpaElementContentType } from '../arpaElement/arpaElement.types.js';

export type ArpaNodeAttributesType = Record<string, unknown> | (() => Record<string, unknown>);

export type ArpaNodeConfigType = {
    attr?: ArpaNodeAttributesType;
    arpaElement?: ArpaElement;
    canRender?: boolean | string | ((component: unknown) => boolean | string);
    mustRender?: boolean | string;
    childNodes?: Node[];
    className?: string;
    content?: ArpaElementContentType;
    defer?: string | boolean;
    disabled?: boolean | 'string';
    hasZone?: boolean | 'false';
    id?: string;
    isContent?: boolean;
    name?: string;
    tag?: keyof HTMLElementTagNameMap | 'fragment' | string;
    zoneName?: string;
    allowDisconnectedInitialization?: boolean;
    zoneTarget?: string;
    locator?: LocatorType;
};

export type LocatorType = {
    parentNode?: Node | null;
    previousSibling?: Node | null;
    nextSibling?: Node | null;
    placeholder?: LocatorPlaceholderType;
};

export type LocatorPlaceholderType = HTMLElement & {
    placeholderElement?: ArpaElementContentNodeType;
};
