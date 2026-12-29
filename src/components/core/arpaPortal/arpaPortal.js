/**
 * @typedef {import('../arpaNode/arpaNode.types.js').LocatorPlaceholderType} LocatorPlaceholderType
 * @typedef {import('./arpaPortal.types.js').ArpaPortalConfigType} ArpaPortalConfigType
 * @typedef {import('../arpaNode/arpaNode.types.js').LocatorType} LocatorType
 * @typedef {import('../arpaElement/arpaElement.types.js').ArpaElementContentNodeType} ArpaElementContentNodeType
 */
import { defineCustomElement, mergeObjects } from '@arpadroid/tools';
import { observerMixin, dummySignal, dummyListener } from '@arpadroid/tools';
import { getProp } from '../arpaElement/helper/arpaElementProps.helper.js';
import { getArpaElement, getZone } from '../arpaElement/helper/arpaElement.helper.js';
import { applyTemplateListeners } from '../arpaElement/helper/arpaElementTemplate.helper.js';

export class ArpaPortal extends HTMLElement {
    /** @param {ArpaPortalConfigType} config */
    constructor(config) {
        super();
        /** @type {Node[]} */
        this._childNodes = [];
        this.onBreakpointChange = this.onBreakpointChange.bind(this);
        this.setConfig(config);
        this.on = dummyListener;
        this.signal = dummySignal;
        observerMixin(this);
        this._initializeContent();
        this._initializePortal();
    }

    /**
     * @param {ArpaPortalConfigType} config
     */
    setConfig(config) {
        /** @type {ArpaPortalConfigType} */
        this._config = mergeObjects(this.getDefaultConfig(), config);
    }

    getDefaultConfig() {
        return {};
    }

    /**
     * @param {string} name
     * @returns {unknown}
     */
    getProp(name) {
        return getProp(this, name);
    }

    getElement() {
        let element = getArpaElement(this);
        if (!element) {
            const zone = getZone(this);
            if (zone) {
                element = getArpaElement(zone);
            }
        }
        return element;
    }

    _initializeContent() {
        this.template = this.querySelector('template');
        this.template?.remove();
        this.fragment = document.createDocumentFragment();
        this._childNodes = [...this.childNodes];
        this.fragment.append(...this._childNodes);
    }

    async _initializePortal() {
        if (this.initialized) return;
        this.minWidth = Number(getProp(this, 'minWidth'));
        this.maxWidth = Number(getProp(this, 'maxWidth'));
        if (!this.minWidth && !this.maxWidth) return;
        const query = this.buildQuery(this.minWidth, this.maxWidth);
        this.mql = window.matchMedia(query);
        this.onBreakpointChange();
        this.initialized = true;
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

    connectedCallback() {
        this.mql?.addEventListener('change', this.onBreakpointChange);
    }

    disconnectedCallback() {
        this.mql?.removeEventListener('change', this.onBreakpointChange);
    }

    /** @param {MediaQueryListEvent | { matches?: boolean }} event */
    async onBreakpointChange(event = { matches: this.mql?.matches }) {
        const isMatch = event.matches;
        this.elements = this.initializePortalElements();
        this.element = await this.getElement();

        if (isMatch && !this.elements.length) {
            await this.element?.promise;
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
     * Adds elements to the portal.
     * @param {ArpaElementContentNodeType[]} elements
     */
    async addContent(elements) {
        if (this.template && !this.templateInitialized) {
            const tplChildren = Array.from(this.template.content.childNodes);
            this._childNodes = [...tplChildren, ...this._childNodes];
            this.templateInitialized = true;
        }
        this.append(...this._childNodes);
        this.append(...elements);
        this.element && applyTemplateListeners?.(this.element, undefined, this);

        await this.element?.onRendered?.({ patient: true });
        await this.element?.promise;

        this.signal('connect', {
            elements,
            childNodes: [...this._childNodes]
        });
    }

    /**
     * @param {ArpaElementContentNodeType[]} elements
     */
    async removeContent(elements) {
        this.signal('disconnect', {
            elements,
            childNodes: [...this._childNodes]
        });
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
}

defineCustomElement('arpa-portal', ArpaPortal);

export default ArpaPortal;
