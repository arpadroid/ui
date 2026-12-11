/**
 * @typedef {import('../arpaNode/arpaNode.types').LocatorPlaceholderType} LocatorPlaceholderType
 * @typedef {import('./arpaPortal.types').ArpaPortalConfigType} ArpaPortalConfigType
 * @typedef {import('../arpaNode/arpaNode.types').LocatorType} LocatorType
 * @typedef {import('../arpaElement/arpaElement.types').ArpaElementContentNodeType} ArpaElementContentNodeType
 */
import { defineCustomElement, mergeObjects } from '@arpadroid/tools';
import { getProp } from '../arpaElement/helper/arpaElementProps.helper';
import { getArpaElement } from '../arpaElement/helper/arpaElement.helper';
import { applyTemplateListeners } from '../arpaElement/helper/arpaElementTemplate.helper';

export class ArpaPortal extends HTMLElement {
    /** @type {Node[]} */
    _childNodes = [];

    /** @param {ArpaPortalConfigType} config */
    constructor(config) {
        super();
        this.onBreakpointChange = this.onBreakpointChange.bind(this);
        this.setConfig(config);
        this._initializeContent();
    }

    _initializeContent() {
        this.template = this.querySelector('template');
        this.template?.remove();
        this.fragment = document.createDocumentFragment();
        this._childNodes = [...this.childNodes];
        this.fragment.append(...this._childNodes);
    }

    /**
     * @param {ArpaPortalConfigType} config
     */
    setConfig(config) {
        /** @type {ArpaPortalConfigType} */
        this._config = mergeObjects(this.getDefaultConfig(), config);
    }

    /**
     * Returns the value of a property from the element's configuration or attributes.
     * @param {string} name
     * @returns {any}
     */
    getProp(name) {
        return getProp(this, name);
    }

    getDefaultConfig() {
        return {};
    }

    connectedCallback() {
        this.minWidth = Number(getProp(this, 'minWidth'));
        this.maxWidth = Number(getProp(this, 'maxWidth'));
        const query = this.buildQuery(this.minWidth, this.maxWidth);
        this.mql = window.matchMedia(query);
        this.mql.addEventListener('change', this.onBreakpointChange);
        this.onBreakpointChange({ matches: this.mql.matches });
    }

    /**
     * Builds a media query string based on min and max width.
     * @param {number} minWidth
     * @param {number} maxWidth
     * @returns {string}
     */
    buildQuery(minWidth, maxWidth) {
        const parts = [];
        if (minWidth) parts.push(`(min-width: ${minWidth}px)`);
        if (maxWidth) parts.push(`(max-width: ${maxWidth}px)`);
        return parts.join(' and ') || 'all';
    }

    /**
     * @param {ArpaElementContentNodeType} element
     * @returns {LocatorPlaceholderType}
     */
    createPlaceholder(element) {
        /** @type {LocatorPlaceholderType} */
        const node = document.createElement('span');
        node.style.display = 'none';
        node.placeholderElement = element;
        node.classList.add('portal-placeholder');
        return node;
    }

    /**
     * @returns {ArpaElementContentNodeType[]}
     */
    initializePortalElements() {
        const name = this.getProp('name');
        const selector = `[portal="${name}"]`;
        const elements = /** @type {ArpaElementContentNodeType[]} */ (
            Array.from(document.querySelectorAll(selector))
        );
        elements.forEach(el => {
            if (!el?.locator?.placeholder) {
                const placeholder = this.createPlaceholder(el);
                el.locator = { placeholder };
                el.after(placeholder);
            }
        });
        return elements;
    }

    /** @param {MediaQueryListEvent | { matches: boolean }} event */
    onBreakpointChange(event) {
        const isMatch = event.matches;
        if (!this.elements) {
            this.elements = this.initializePortalElements();
        }
        if (!this.elements?.length && !this.template && !this._childNodes?.length) {
            return;
        }
        if (isMatch) {
            this.addContent(this.elements);
        } else {
            this.removeContent(this.elements);
        }
    }

    /**
     * Adds elements to the portal.
     * @param {ArpaElementContentNodeType[]} elements
     */
    addContent(elements) {
        if (this.template && !this.templateInitialized) {
            const tplChildren = Array.from(this.template.content.childNodes);
            this._childNodes = [...tplChildren, ...this._childNodes];
            this.templateInitialized = true;
        }
        this.append(...this._childNodes);
        this.append(...elements);
        const element = getArpaElement(this);
        element && applyTemplateListeners?.(element, undefined, this);
    }

    /**
     * @param {ArpaElementContentNodeType[]} elements
     */
    async removeContent(elements) {
        await this.restoreElements(elements);
        this._childNodes.forEach(child => child.parentNode?.removeChild(child));
    }

    /**
     * @param {ArpaElementContentNodeType[]} elements
     */
    async restoreElements(elements) {
        await new Promise(resolve => setTimeout(resolve, 0));
        elements.forEach(el => {
            if (!el.locator || el.parentNode !== this) return;
            const { placeholder } = el.locator || {};
            placeholder?.before(el);
        });
    }

    disconnectedCallback() {
        this.mql?.removeEventListener('change', this.onBreakpointChange);
    }
}

defineCustomElement('arpa-portal', ArpaPortal);

export default ArpaPortal;
