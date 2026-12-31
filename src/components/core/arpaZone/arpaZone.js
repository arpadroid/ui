/**
 * @typedef {import('./arpaZone.types.js').ArpaZoneConfigType} ArpaZoneConfigType
 * @typedef {import('@arpadroid/tools').MethodWriteType} MethodWriteType
 * @typedef {import('../arpaNode/arpaNode.js').ArpaElementContentNodeType} ArpaElementContentNodeType
 */
import { defineCustomElement, mergeObjects } from '@arpadroid/tools';
import { getArpaElement } from '../arpaElement/helper/arpaElement.helper.js';
import { getProp } from '../arpaElement/helper/arpaElementProps.helper.js';
import { applyTemplateListeners } from '../arpaElement/helper/arpaElementTemplate.helper.js';
import ArpaElement from '../arpaElement/arpaElement.js';

export const LOST_ZONES = new Set();
/**@type {ArpaZone[]} */
export const QUEUE = [];
const DEBUG = false;

class ArpaZone extends HTMLElement {
    /**
     * Creates an instance of ArpaZone.
     * @param {ArpaZoneConfigType} config
     */
    constructor(config) {
        super();
        /** @type {ArpaElement | null} */
        this.element = null;
        this.initialized = false;
        this.promise = new Promise((resolve, reject) => {
            this.resolvePromise = resolve;
            this.rejectPromise = reject;
        }).catch(err => {
            const message = err.message || 'Failed Rendering ArpaZone:';
            const payload = err;
            delete payload.message;
            this.remove();
            console.error(message, {
                zoneName: this.getProp('name'),
                element: this.element?.tagName,
                zone: this,
                _childNodes: this._childNodes,
                childNodes: this.childNodes,
                ...payload
            });
        });

        this._initializeContent();
        this.setConfig(config);
        this._initializeElement();
        if (this.element && this._config?.allowDisconnectedInitialization) {
            this._initializeZone();
        }
    }

    _initializeContent() {
        this.fragment = /** @type {DocumentFragment & { zone: ArpaZone }} */ (
            document.createDocumentFragment()
        );
        this.fragment.zone = this;
        this.fragment.append(...this.childNodes);
        this._childNodes = [...this.fragment.childNodes];
    }

    /**
     * Sets the configuration for the ArpaZone component.
     * @param {ArpaZoneConfigType} config
     */
    setConfig(config) {
        /** @type {ArpaZoneConfigType} */
        this._config = mergeObjects(this.getDefaultConfig(), config);
    }

    /**
     * Returns the default configuration for the ArpaZone component.
     * @returns {ArpaZoneConfigType}
     */
    getDefaultConfig() {
        return {
            allowDisconnectedInitialization: true
        };
    }

    async connectedCallback() {
        if (!this.element) {
            this._initializeElement();
        }
        if (this.element && !this.initialized) {
            await this._initializeZone();
        }
    }

    async _initializeZone() {
        this._initializeElement();
        const name = this.getProp('name');
        if (!name) {
            this.reject({
                message: 'An arpa-zone must have a name attribute or configuration property defined.'
            });
            return;
        }
        if (!this.element) {
            this.reject({
                message: 'An arpa-zone must have a parent arpa-element',
                zone: this,
                name,
                element: this.element
            });
            return;
        }

        this.initialized = true;
        await this.element?.waitForArpaNodes(this.element.arpaNodes);
        await this.element.waitForNodes(this.element.nodes, { onRendered: true });
        this.onRenderReady();
    }

    async onRenderReady() {
        const name = this.getAttribute('name');
        /** @type {Element | undefined | null} */
        let zoneElement = this.selectZoneElement() || (await this.findZoneElement());
        if (zoneElement) {
            const constructor = customElements.get(zoneElement.localName);
            if (constructor && !(zoneElement instanceof constructor)) {
                customElements.upgrade(zoneElement);
            }
            'promise' in zoneElement && (await zoneElement.promise);
            const target = await this.getZoneTarget(zoneElement);
            if (target) {
                zoneElement = target;
            }
        }
        if (!zoneElement) {
            LOST_ZONES.add(name);
            DEBUG &&
                this.isConnected &&
                this.reject({
                    message: `No element found for zone "${name}".`
                });
            return;
        }
        this.zoneElement = zoneElement;
        this.apply(this.zoneElement);
    }

    _initializeElement() {
        /** @type {ArpaElement | null} */
        this.element = this.element || getArpaElement(this);
        this.element?.zonesByName?.add(this.getProp('name'));
        this.element?.zones?.add(this);
    }

    /**
     * Returns the value of a property from the element's configuration or attributes.
     * @param {string} name
     * @returns {any}
     */
    getProp(name) {
        return getProp(this, name);
    }

    async findZoneElement(element = this.element) {
        if (!(element instanceof HTMLElement)) return;
        await element?.waitForArpaNodes();
        let zoneElement = this.selectZoneElement(element);
        if (zoneElement) {
            return zoneElement;
        }
        await element?.promise;
        zoneElement = this.selectZoneElement(element);
        if (zoneElement) {
            return zoneElement;
        }
        await element?.onRendered();
        zoneElement = this.selectZoneElement(element);
        if (zoneElement) {
            return zoneElement;
        }
        return new Promise(resolve => {
            const timeout = setTimeout(() => {
                // eslint-disable-next-line no-use-before-define
                observer.disconnect();
                resolve(this.selectZoneElement(element));
            }, 1000);
            const observer = new MutationObserver(() => {
                const target = this.selectZoneElement(element);
                if (!target) return;
                clearTimeout(timeout);
                observer.disconnect();
                resolve(target);
            });
            observer.observe(element, { childList: true, subtree: true });
        });
    }

    /**
     * Returns the zone container element for this zone.
     * @param {ArpaElement | HTMLElement | null} [container]
     * @returns {import('../arpaNode/arpaNode.js').ArpaElementContentNodeType | null | undefined}
     */
    selectZoneElement(container = this.element) {
        const zoneName = this.getProp('name');
        if (container && 'nodes' in container) {
            for (const node of Object.values(container?.nodes || {})) {
                if (
                    typeof node?.getAttribute === 'function' &&
                    zoneName === node.getAttribute('zone') &&
                    (node === container || container.contains(node))
                ) {
                    return node;
                }
            }
        }

        if (container instanceof HTMLElement && 'renderContainer' in container) {
            const rc = container.renderContainer;
            const rv = rc instanceof HTMLElement && rc.querySelector(`[zone="${zoneName}"]`);
            if (rv) return rv;
        }
        /**
         * The below is risky because it relies on a querySelector which may not always return the correct element.
         */
        return container?.querySelector(`[zone="${zoneName}"]`);
    }

    /**
     * Returns the target element for the zone, which is either specified by the 'zone-target' attribute or defaults to the zone element itself.
     * @param {import('../arpaNode/arpaNode.js').ArpaElementContentNodeType} zoneElement
     * @returns {Promise<Element | null | undefined>}
     */
    async getZoneTarget(zoneElement) {
        let zoneTarget =
            zoneElement.getAttribute('zone-target') ||
            ('zoneTarget' in zoneElement && zoneElement?.zoneTarget) ||
            null;
        if ('getZoneTarget' in zoneElement && typeof zoneElement.getZoneTarget === 'function') {
            zoneTarget = await zoneElement.getZoneTarget(this, this.fragment?.childNodes);
        }
        if (typeof zoneTarget === 'string') {
            if (this.element && 'onRendered' in this.element) {
                await this.element.onRendered();
            }
            zoneTarget = zoneElement?.querySelector(zoneTarget);
        }

        const childTargetSelector = this.getAttribute('child-target');
        if (childTargetSelector) {
            await this.element?.onRendered();
            const childTarget = zoneElement.querySelector(childTargetSelector);
            if (childTarget) {
                return childTarget;
            }
        }

        return zoneTarget || zoneElement;
    }

    resolve(payload = true) {
        this.resolvePromise?.(payload);
        this.remove();
    }
    /**
     * Resolves the zone with the given payload and removes the element from the DOM.
     * @param {Record<string, unknown>} [payload]
     */
    reject(payload = {}) {
        this.rejectPromise?.(payload);
        this.remove();
    }

    /**
     * Executes the zone handling callbacks for the given zone element.
     * @param {ArpaElement | null | undefined} element
     * @param {ArpaElementContentNodeType | undefined} zoneElement
     * @returns {Promise<void | boolean>}
     */
    async executeZoneHandlingCallbacks(element = this.element, zoneElement = this.zoneElement) {
        const children = this.fragment?.childNodes || [];
        if (element?.$onZonePlaced?.(this, zoneElement, children) === false) {
            this.resolve(false);
            return false;
        }

        if (zoneElement) {
            const tag = zoneElement?.tagName.toLowerCase();
            if (!('$onZoneInserted' in zoneElement) && tag.includes('-')) {
                await element?.promise;
            }

            if (
                '$onZoneInserted' in zoneElement &&
                (await zoneElement?.$onZoneInserted?.(this, zoneElement, children)) === false
            ) {
                this.resolve(false);
                return false;
            }
        }
        return true;
    }

    /**
     * @returns {MethodWriteType}
     */
    getApplyMethod() {
        /** @type {MethodWriteType} */
        let method = 'append';
        if (this.hasAttribute('replace-content')) {
            method = 'replaceChildren';
        } else if (this.hasAttribute('prepend-content')) {
            method = 'prepend';
        }
        return method;
    }

    /**
     * @param {Element |undefined | null} zoneElement
     * @returns {Promise<void| boolean>}
     */
    async apply(zoneElement = this.zoneElement) {
        if (!zoneElement || !this.fragment?.childNodes.length) {
            this.resolve(false);
            return false;
        }
        if ((await this.executeZoneHandlingCallbacks(this.element, zoneElement)) === false) {
            return false;
        }
        const method = this.getApplyMethod();
        const arpaNodes = /** @type {HTMLElement[]} */ ([...this.fragment.querySelectorAll('arpa-node')]);
        // @ts-expect-error
        zoneElement[method]?.(this.fragment);
        // Content placed in a disconnected tree gets no connectedCallback, so its nodes would stay unrendered.
        arpaNodes.forEach(node => {
            if (!node.isConnected && 'connectedCallback' in node) {
                /** @type {() => void} */ (node.connectedCallback)();
            }
        });
        this.resolve(true);

        let owner = this.element;
        while (owner) {
            if (Object.keys(owner.templateListeners || {}).length) {
                applyTemplateListeners(owner, undefined, zoneElement);
            }
            owner = getArpaElement(owner);
        }
    }
}

defineCustomElement('arpa-zone', ArpaZone);

export default ArpaZone;
