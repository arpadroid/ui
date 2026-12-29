import { ArpaNodeConfigType, LocatorType } from '../arpaNode/arpaNode.types.js';
import ArpaElement, { ArpaNode } from './arpaElement.js';

export type ArpaElementConfigType = {
    attributeList?: string[]; // Attributes that must be printed if they exist in config
    attributes?: Record<string, string>;
    blueprint?: ArpaElementBluePrintType;
    className?: string;
    classNames?: (string | (() => string))[];
    content?: ArpaElementContentType;
    contentPosition?: 'prepend' | 'append' | 'top' | 'replace' | 'bottom';
    eventHandlerSelector?: string;
    fastRender?: boolean;
    handleContent?: boolean;
    nodesConfig?: Record<string, ArpaNodeConfigType> | undefined;
    renderOnConnected?: boolean;
    reuseExistingNodes?: boolean;
    template?: ArpaElementBluePrintType;
    templateContainer?: HTMLElement | string;
    templates?: TemplatesType;
    templateTypes?: TemplateContentMode[];
    templateVars?: Record<string, unknown> | (() => Record<string, unknown>);
    variant?: string;
    preprocessTemplate?: (template: string) => string;
};

export type ArpaElementBluePrintType = string | (() => string);

export type ArpaElementContentNodeType = (ArpaElement | HTMLElement | ArpaNode | Element) & {
    locator?: LocatorType;
};

export type ArpaElementNodeType = ArpaElementContentNodeType | Node | DocumentFragment;

export type TemplateContentMode = 'add' | 'content' | 'prepend' | 'append' | 'list-item' | 'view';

export type TemplatesType = Record<TemplateContentMode, HTMLTemplateElement> | Record<string, never>;

export type TemplateContainerConfigType = Element | string | (() => Element);

export type ArpaElementTemplateType = HTMLTemplateElement & {
    _container?: TemplateContainerConfigType;
};

export type SetTemplateConfigType = {
    container?: TemplateContainerConfigType;
    type?: TemplateContentMode;
};

export type ApplyTemplateConfigType = {
    container?: TemplateContainerConfigType;
    applyAttributes?: boolean;
    templateMode?: TemplateContentMode;
};

export type ArpaElementContentType =
    | string
    | HTMLElement
    | HTMLCollection
    | (() => string | HTMLElement | HTMLCollection);

export type ArpaElementAttributesType = Record<string, unknown> | (() => Record<string, unknown>);

export type ArpaElementListenerPayloadType = {
    fn: (event: Event) => void | null;
    attr: string;
    value: string;
};
