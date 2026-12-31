/**
 * @typedef {import('./arpaElement.types.js').ArpaElementConfigType} ArpaElementConfigType
 * @typedef {import('./arpaElement.types.js').ArpaElementContentNodeType} ArpaElementContentNodeType
 * @typedef {import('./arpaElement.types.js').TemplateContentMode} TemplateContentMode
 * @typedef {import('../arpaNode/arpaNode.types.js').ArpaNodeConfigType} ArpaNodeConfigType
 * @typedef {import('./arpaElement.types.js').TemplatesType} TemplatesType
 * @typedef {import('./arpaElement.types.js').ArpaElementTemplateType} ArpaElementTemplateType
 * @typedef {import('./arpaElement.types.js').ArpaElementListenerPayloadType} ArpaElementListenerPayloadType
 * @typedef {import('../arpaNode/arpaNode.js').default} ArpaNode
 * @typedef {import('../arpaZone/arpaZone.js').default} ArpaZone
 */
import { attrString, camelToDashed, dashedToCamel, getStringBetween, mergeObjects } from '@arpadroid/tools';
import { defineCustomElement, attr, bind, classNames, DomBatcherTool } from '@arpadroid/tools';
import { I18nTool, I18n } from '@arpadroid/i18n';
import { hasZone, sanitizeAttributes, hasContent } from './helper/arpaElement.helper.js';
import { getCallbackProp, getPropWithFallback, setProp } from './helper/arpaElementProps.helper.js';
import { hasProp, getProp, hasPropWithFallback, getArrayProp } from './helper/arpaElementProps.helper.js';
import { renderTemplate, renderChild, renderChildNode } from './helper/arpaElementTemplate.helper.js';
import { selectTemplates, spawnNode, computeBlueprint } from './helper/arpaElementTemplate.helper.js';
import { getClass } from './helper/arpaElementTemplate.helper.js';

import { applyTemplateListeners } from './helper/arpaElementTemplate.helper.js';

const { arpaElementI18n } = I18nTool;

/** @type {DomBatcherTool | undefined} */
export let BATCHER;

/**
 * Returns the singleton instance of the DomBatcherTool.
 * @returns {DomBatcherTool}
 */
export function getBatcher() {
    if (!BATCHER) {
        BATCHER = new DomBatcherTool();
    }
    return BATCHER;
}

class ArpaElement extends HTMLElement {
    //////////////////////////////
    // #region Setup
    /////////////////////////////
    /** @type {(() => unknown)[]} */
    _bindings = [];
    /** @type {number | undefined} */
    _lastRendered = undefined;
    /** @type {string | null} */
    _textContent = '';
    /** @type {TemplatesType} */
    templates = {};
    /** @type {string | (() => string)} */
    $template = '';
    /** @type {Record<string, ArpaNodeConfigType>} */
    nodesConfig = {};
    /** @type {Record<string, ArpaElementContentNodeType>} */
    nodes = {};
    /** @type {Record<string, ArpaNode>} */
    arpaNodes = {};
    /** @type {Record<string, unknown>} */
    templateVars = {};
    /** @type {Record<string, unknown>} */
    context = {};
    /** @type {HTMLElement | ArpaElement | string} */
    zoneTarget;
    /** @type {ArpaElementContentNodeType | null} */
    contentNode = null;

    /**
     * Creates a new instance of ArpaElement.
     * @param {ArpaElementConfigType} config - The configuration object for the element.
     */
    constructor(config) {
        super();
        /** @type {ArpaElementConfigType & Record<string, any>} */
        this._config = config || {};
        this._childNodes = /** @type {Node[]} */ ([]);
        /** @type {Record<string, ArpaElementListenerPayloadType>} */
        this.templateListeners = {};
        this.promise = this.getPromise();
        this._preInitialize();
        this.setConfig(config);
        this._initializeTemplates();
        this._initializeContent();
        this.$initialize();
        const { renderOnConnected } = this._config || {};
        if (!renderOnConnected) {
            this.initializeArpaElement();
        }
    }

    _preInitialize() {
        this._hasInitialized = false;
        this._hasRendered = false;
        this.isArpaElement = true;
        /** @type {(() => unknown)[]} */
        this._unsubscribes = [];
        /** @type {(() => unknown)[]} */
        this._onRenderReadyCallbacks = [];
        /** @type {Set<string> | undefined} */
        this.zonesByName = new Set();
        this.zones = new Set();
        /** @type {Record<string, unknown>} */
        this.payload = {};
        this.i18nKey = dashedToCamel(this.tagName.toLowerCase());
        this.batcher = getBatcher();
        this.$preInitialize();
    }

    $preInitialize() {
        // abstract method
    }

    $initialize() {
        // abstract method
    }

    _preInitializeContent() {}

    _initializeContent() {
        this._content = this.innerHTML;
        this._textContent = this.textContent;
        /** @type {Node[]} */
        this._childNodes = [...this.childNodes];
    }

    getPromise() {
        return new Promise((resolve, reject) => {
            this.resolvePromise = resolve;
            this.rejectPromise = reject;
        });
    }

    initializeBlueprint() {
        if (!this.blueprintInitialized) {
            computeBlueprint(this);
            this.blueprintInitialized = true;
        }
    }

    $renderBlueprint() {
        let { blueprint } = this._config;
        if (typeof blueprint === 'function') {
            blueprint = blueprint.call(this);
        }
        return (blueprint || '').trim();
    }

    /**
     * Sets the configuration for the element.
     * @param {Record<string, unknown>} [config]
     * @returns {ArpaElementConfigType}
     */
    getDefaultConfig(config = this._config || {}) {
        /** @type {ArpaElementConfigType} */
        const defaultConfig = {
            className: '',
            templateContainer: this,
            handleContent: true,
            templateTypes: ['content'],
            contentPosition: 'append',
            nodesConfig: {},
            reuseExistingNodes: true
        };
        return mergeObjects(defaultConfig, config);
    }

    // #endregion Setup

    /////////////////////
    // #region Get
    /////////////////////

    /**
     * Gets the template for the element.
     * @returns {(Element | Node)[]} The template for the element.
     */
    getChildElements() {
        return Array.from(this._childNodes || []);
    }

    getVariant() {
        return this.getProp('variant');
    }

    /**
     * Gets the current configuration of the element.
     * @returns {typeof this._config} The configuration object.
     */
    getConfig() {
        return this._config;
    }

    /**
     * Returns the content node for the element. If the element has template children, it returns the node marked with "is-content". Otherwise, it returns the element itself.
     * @returns {ArpaElementContentNodeType | null} The content node for the element.
     */
    getContentNode() {
        if (this.nodes.content) return this.nodes.content;
        for (const name in this.nodes) {
            if (!Object.prototype.hasOwnProperty.call(this.nodes, name)) continue;
            const node = this.nodes[name];
            if (node?.hasAttribute?.('is-content')) return node;
        }
        return this.querySelector(`.${getClass(this, 'content')}`);
    }

    /**
     * Returns the content node for the element. If the element has template children, it returns the node marked with "is-content". Otherwise, it returns the element itself.
     * @returns {Promise<ArpaElementContentNodeType | null>} The content node for the element.
     */
    async getContentNodeAsync() {
        let node = this.getContentNode();
        /** @todo Remove hack with setTimeout. */
        if (!node) {
            await new Promise(resolve => setTimeout(resolve, 0));
            node = this.getContentNode();
        }
        if (!node) {
            await new Promise(resolve => setTimeout(resolve, 10));
            node = this.getContentNode();
        }
        if (node?.tagName === 'ARPA-NODE') {
            const arpaNode = /** @type {ArpaNode} */ (node);
            await arpaNode?.promise;
            if (arpaNode.node) {
                return arpaNode.node;
            }
        }
        return node;
    }

    /**
     * Gets the value of a property from the element's configuration or attributes.
     * @param {string} name
     * @returns {any} The value of the property.
     */
    getProp(name) {
        const rv = getProp(this, name);
        let i18nText = '';
        if (typeof rv === 'undefined') {
            i18nText = this.i18nText(name);
        } else if (typeof rv === 'string' && rv?.startsWith('{')) {
            const propName = rv.slice(1, -1);
            i18nText = this.i18nText(propName);
        }
        if (i18nText) return i18nText;

        return rv;
    }

    /**
     * @param {string} name
     * @param {ArpaElement} fallback
     * @returns {string | undefined}
     */
    getPropWithFallback(name, fallback) {
        return getPropWithFallback(this, fallback, name);
    }

    /**
     * @param {string[]} props
     * @param {ArpaElement} fallbackElement
     */
    handlePropsWithFallback(props, fallbackElement) {
        props.forEach(prop => {
            const val = this.getPropWithFallback(prop, fallbackElement);
            val && this.setAttribute(camelToDashed(prop), val);
        });
    }

    /**
     * Sets the value of a property in the element's configuration and updates the corresponding attribute.
     * @param {string} name
     * @param {any} value
     * @returns {Promise<boolean>}
     */
    setProp(name, value) {
        return setProp(this, name, value);
    }

    /**
     * Gets the value of a property from the element's configuration or attributes as an array.
     * @param {string} name
     * @returns {any[]} The value of the property.
     */
    getArrayProp(name) {
        return /** @type {any[]} */ (getArrayProp(this, name));
    }

    /**
     * Gets the values of the specified properties from the element's configuration or attributes.
     * @param {...string} names
     * @returns {Record<string, unknown>} The values of the properties.
     */
    getProperties(...names) {
        /**
         * Reduces the names to an object of property values.
         * @param {Record<string, unknown>} acc
         * @param {string} name
         * @returns {Record<string, unknown>} The object of property values.
         */
        const reduce = (acc, name) => {
            acc[name] = this.getProp(name);
            return acc;
        };
        return names.reduce(reduce, {});
    }

    /**
     * Returns the base class for the element.
     * If a name is given, it is added to the class name following BEM convention.
     * @param {string} [name]
     * @returns {string}
     */
    getClassName(name) {
        let rv = this.getProp('className') || this.getAttribute('class')?.split(' ')[0];
        if (typeof name === 'string') {
            rv += `__${name}`;
        }
        return rv;
    }

    getPayload(templateVars = this.templateVars || this.getTemplateVars()) {
        return mergeObjects(this._config, templateVars);
    }

    /**
     * Gets the i18n text for the specified key.
     * @param {string} key
     * @returns {string} The i18n text.
     */
    getText(key) {
        return I18n.getText(`${this.i18nKey}.${key}`);
    }

    /**
     * Gets a zone from a component.
     * @param {string} name
     * @returns {ArpaZone | null} The zone or null if not found.
     */
    getZone(name) {
        if (this.zones) {
            for (const zone of this.zones) {
                if (zone.getAttribute('name') === name) return zone;
            }
        }
        return null;
    }

    /**
     * Gets the variables to be used in the template rendering.
     * @returns {Record<string, unknown>} The template variables.
     */
    getTemplateVars() {
        const { templateVars = {} } = this._config;
        return (typeof templateVars === 'function' ? templateVars() : templateVars) || {};
    }

    getNodesConfig() {
        return this?.nodesConfig || {};
    }

    hasNodesConfig() {
        return Object.keys(this.nodes || {}).length > 0 || Object.keys(this.getNodesConfig()).length > 0;
    }

    // #endregion get

    //////////////////////
    // #region Has
    //////////////////////

    /**
     * Determines if the element has content for the specified property.
     * @param {string} property - The name of the property.
     * @returns {boolean} True if the element has content for the specified property; otherwise, false.
     */
    hasContent(property) {
        return hasContent(this, property);
    }

    /**
     * Determines if the element has a property with the specified name.
     * @param {string} name
     * @returns {boolean | unknown} True if the element has a property with the specified name; otherwise, false.
     */
    hasProp(name) {
        return hasProp(this, name);
    }

    /**
     * @param {string} name
     * @param {ArpaElement} fallback
     * @returns {boolean}
     */
    hasPropWithFallback(name, fallback) {
        return hasPropWithFallback(this, fallback, name);
    }

    /**
     * @param {string[]} props
     * @param {ArpaElement} fallbackElement
     */
    handleHasPropsWithFallback(props, fallbackElement) {
        props.forEach(prop => {
            const val = this.hasPropWithFallback(prop, fallbackElement);
            if (val) {
                this.setAttribute(camelToDashed(prop), this.getProp(prop) || '');
            }
        });
    }

    // #endregion Has

    ////////////////////
    // #region Set
    ////////////////////

    /**
     * Given some content in various formats, normalize it to an array of nodes.
     * @param {string | HTMLElement | NodeList | DocumentFragment | Node[]} content - The content to normalize.
     * @returns {Node[]} The normalized array of nodes.
     */
    normalizeContentNodes(content) {
        let rv = content;
        if (rv instanceof NodeList || rv instanceof HTMLCollection) {
            rv = [...rv];
        }
        if (rv instanceof DocumentFragment) {
            rv = [...rv.childNodes];
        }
        if (typeof rv === 'string') {
            const div = document.createElement('div');
            div.innerHTML = rv;
            rv = [...div.childNodes];
        } else if (rv instanceof HTMLElement) {
            rv = [rv];
        } else if (Array.isArray(rv)) {
            rv = [...rv];
        }
        return rv;
    }

    /**
     * Sets the content of the element.
     * @param {string | HTMLElement | NodeList | DocumentFragment | Node[]} content - The content to set.
     * @param {{callOnContentSet?: boolean, replace?: boolean}} [options]
     * @returns {Promise<boolean>} Returns true if the content was successfully set.
     */
    async setContent(content = [], options = {}) {
        const { callOnContentSet = true, replace = true } = options;
        const childNodes = this.normalizeContentNodes(content);
        const contentNode = await this.getContentNodeAsync();
        if (!contentNode || !childNodes) return false;
        this.contentNode = contentNode;
        this._childNodes = childNodes;
        if (contentNode !== this && 'promise' in contentNode) {
            await contentNode.promise;
        }
        replace && (contentNode.innerHTML = '');
        if (callOnContentSet) {
            const rv = await this.$onContentSet();
            if (rv === false) return false;
        }
        if (
            contentNode !== this &&
            'setContent' in contentNode &&
            typeof contentNode?.setContent === 'function'
        ) {
            await contentNode.setContent(childNodes, { callOnContentSet: true, replace: true });
        } else {
            const position = this.getProp('contentPosition');
            if (position === 'prepend') {
                contentNode.prepend(...childNodes);
            } else {
                contentNode.append(...childNodes);
            }
        }

        return true;
    }

    async handleContent() {
        if (this.hasNodesConfig() && this._config.handleContent && this._childNodes?.length) {
            return this.setContent(this._childNodes, {
                callOnContentSet: false,
                replace: false
            });
        }
        return false;
    }

    /** @returns {Promise<boolean | void>} */
    async $onContentSet() {}

    /**
     * Called when a zone is placed in the element. Override this method to perform actions after a zone is placed.
     * @param {ArpaZone} _zone - The zone that was placed.
     * @param {Element | undefined} _container - The container element where the zone was placed.
     * @param {NodeList | Node[]} _children - The child nodes of the zone.
     * @returns {undefined | boolean | void} Return false to prevent the default behavior of adding the zone contents to the container.
     */
    $onZonePlaced(_zone, _container, _children) {}

    /**
     * Called when a zone is inserted into the element. Override this method to perform actions after a zone is inserted.
     * @param {ArpaZone} _zone - The zone that was inserted.
     * @param {Element | undefined} _container - The container element where the zone was inserted.
     * @param {NodeList | Node[]} _children - The child nodes of the zone.
     * @returns {Promise<undefined | boolean | void>} Return false to prevent the default behavior of adding the zone contents to the container.
     */
    async $onZoneInserted(_zone, _container, _children) {}

    // #endregion Set

    /////////////////////
    // #region Node API
    /////////////////////

    /**
     * Sets a child element.
     * @param {string} name
     * @param {ArpaNodeConfigType} [config] - The configuration object.
     */
    setNode(name, config = {}) {
        if (!name) return;
        this.setNodeConfig(name, config);
        this.spawnNode(name, config);
    }

    /**
     * Gets the configuration for a child element.
     * @returns {ArpaNodeConfigType | undefined}
     */
    getChildrenConfig() {
        return this.nodesConfig;
    }

    /**
     * Updates a child element.
     * @param {string} name
     * @param {ArpaNodeConfigType} config - The configuration object.
     * @returns {HTMLElement | Node | null}
     */
    spawnNode(name, config = {}) {
        return spawnNode(this, name, config);
    }

    /**
     * Attaches a node to the element based on the locator information in the node configuration.
     * @param {HTMLElement | Node | DocumentFragment | ArpaElement} node
     * @param {string} name
     */
    attachNode(node, name) {
        const locator = this.nodesConfig?.[name]?.locator;
        const { previousSibling, parentNode, nextSibling } = locator || {};
        if (previousSibling) {
            previousSibling.parentNode?.insertBefore(node, previousSibling.nextSibling);
        } else if (nextSibling) {
            nextSibling.parentNode?.insertBefore(node, nextSibling);
        } else if (parentNode) {
            parentNode.appendChild(node);
        } else {
            this.appendChild(node);
        }
    }

    /**
     * Edits a node element, spawns it if not connected.
     * @param {string} name
     * @param {ArpaNodeConfigType} [config]
     * @returns {Promise<HTMLElement | Node | null>}
     */
    async editNode(name, config = {}) {
        if (!name) return null;
        this.setNodeConfig(name, mergeObjects(this.getNodeConfig(name) || {}, config));
        const node = /** @type {HTMLElement} */ (this.spawnNode(name, config));
        if (node && !node?.isConnected) {
            await this.batcher?.writeFn(node, () => {
                this.attachNode(node, name);
            });
            applyTemplateListeners(this);
        }
        return node;
    }

    nodesConfigInitialized = false;

    /**
     * Returns the configuration for a node element.
     * @param {string} nodeName
     * @returns { ArpaNodeConfigType | undefined}
     */
    getNodeConfig(nodeName) {
        return this.nodesConfig?.[nodeName];
    }

    /**
     * Returns the node element with the specified name.
     * @param {string} name
     * @returns {HTMLElement | null}
     */
    getNode(name = '') {
        return /** @type {HTMLElement | null} */ (this.nodes?.[name] || null);
    }

    /**
     * Sets the configuration for a child element.
     * @param {string} nodeName
     * @param {ArpaNodeConfigType} config
     */
    setNodeConfig(nodeName, config = {}) {
        this.nodesConfig[nodeName] = config;
    }

    /**
     * Sets the configuration for a child element.
     * @param {string} nodeName
     * @param {ArpaNodeConfigType} config
     */
    addNodeConfig(nodeName, config = {}) {
        this.nodesConfig[nodeName] = mergeObjects(this.nodesConfig[nodeName] || {}, config);
    }
    // #endregion Node API

    /////////////////////
    // #region Utils
    /////////////////////

    /**
     * Computes the aria-label for the element based on its properties.
     * @param {string | unknown} content
     * @returns {string}
     */
    resolveAriaLabel(content) {
        let label = /** @type {string} */ (content);
        if (typeof content === 'string') {
            if (content.startsWith('<i18n-text ')) {
                const key = getStringBetween(content, 'key="', '"');
                if (key) {
                    const text = I18n.getText(key);
                    text && (label = text);
                }
            }
        }
        label = String(label);
        const rv = getStringBetween(label, '>', '<') || label;
        return rv?.includes('<i18n-text ') ? '' : rv;
    }

    /**
     * Calls a callback function defined in the element's properties.
     * @param {string} callbackName - The name of the callback property to call.
     * @param {...any} args - The arguments to pass to the callback function.
     */
    callCallback(callbackName, ...args) {
        const cb = /** @type {((...args: any[]) => void) | undefined} */ (
            getCallbackProp(this, callbackName)
        );
        if (typeof cb === 'function') {
            cb.apply(this, args);
        }
    }

    /**
     * Applies the specified attributes to the element after sanitizing them.
     * @param {Record<string, unknown>} attributes - The attributes to apply.
     * @returns {string}
     */
    renderAttributes(attributes = this._config) {
        return attrString(sanitizeAttributes(this, attributes));
    }

    // #endregion Utils

    ////////////////////
    // #region API
    ////////////////////

    /**
     * Binds methods to the element. Each parameter is a string representing the name of the method to bind.
     * @param {string[]} args - The arguments to bind.
     */
    bind(...args) {
        bind(this, ...args);
    }

    /**
     * Returns a i18n component for the specified key.
     * @param {string} key - The key for the i18n component.
     * @param {Record<string, string>} [replacements]
     * @param {Record<string, string>} [attributes]
     * @param {string} [base] - The base key for the i18n component.
     * @returns {string} The i18n component.
     */
    i18n(key, replacements = {}, attributes = {}, base = this.i18nKey) {
        return String(arpaElementI18n(this, key, replacements, attributes, base));
    }

    /**
     * Returns the i18n text for the specified key.
     * @param {string} key
     * @param {Record<string, string>} [replacements]
     * @param {string} [base]
     * @returns {string}
     */
    i18nText(key, replacements = {}, base = this.i18nKey) {
        return I18n.getText(`${base}.${key}`, replacements);
    }

    /**
     * Sets the configuration for the element.
     * @param {ArpaElementConfigType & Record<string, unknown>} [config]
     */
    setConfig(config = {}) {
        const defaultConfig = this.getDefaultConfig();
        this._config = mergeObjects(defaultConfig, config);
        this.syncNodesConfig();
    }

    /**
     * Adds child nodes to the element.
     * @param {Node[]} nodes - The child nodes to add.
     */
    addChildNodes(nodes = []) {
        this._childNodes = [...(this._childNodes || []), ...nodes];
    }

    addConfig(config = {}) {
        this._config = mergeObjects(this._config, config);
        this.syncNodesConfig();
    }

    syncNodesConfig() {
        this.nodesConfig = mergeObjects(this.nodesConfig, this._config.nodesConfig || {});
    }

    /**
     * Deletes the property with the specified name.
     * @param {string} name
     * @returns {void}
     */
    deleteProperty(name) {
        const property = /** @type {keyof typeof this._config} */ (dashedToCamel(name));
        delete this._config[property];
        this.removeAttribute(name);
    }

    /**
     * Deletes the properties with the specified names.
     * @param {...string} names - The names of the properties to delete.
     */
    deleteProperties(...names) {
        names.forEach(name => this.deleteProperty(name));
    }

    // #endregion API

    ///////////////////////////
    // #region Templates
    //////////////////////////

    /**
     * @returns {void | boolean}
     */
    _initializeTemplates() {
        const templates = selectTemplates(this);
        templates.forEach(template => {
            const type = /** @type {TemplateContentMode | null} */ (template.getAttribute('template-type'));
            type && (this.templates[type] = template);
            template.isConnected && template.remove();
        });
    }

    // #endregion Templates

    // #endregion

    ////////////////////////
    // #region Lifecycle
    ////////////////////////

    async connectedCallback() {
        const { renderOnConnected } = this._config;
        if (renderOnConnected) {
            await this.initializeArpaElement();
        }
        await this.waitForArpaNodes();
        await this.$onConnected();
    }

    async initializeTemplateListeners() {
        applyTemplateListeners(this);
    }

    disconnectedCallback() {
        if (!this.isConnected) {
            this._unsubscribes?.forEach(unsubscribe => typeof unsubscribe === 'function' && unsubscribe());
            this._unsubscribes = [];
            this.$onDestroy();
        }
    }

    hasZone(name = '') {
        return hasZone(this, name);
    }

    $onDestroy() {}

    /**
     * Called when an attribute of the element changes.
     * @param {string} att - The name of the attribute that changed.
     * @param {string} oldValue
     * @param {string} newValue
     */
    attributeChangedCallback(att, oldValue, newValue) {
        this.update();
        this.$onAttributeChanged(att, oldValue, newValue);
    }

    $onInitialized() {
        // abstract method
    }

    async $onConnected() {
        return true;
    }

    /**
     * Called when an attribute of the element changes.
     * @param {string} att - The name of the attribute that changed.
     * @param {string} oldValue - The previous value of the attribute.
     * @param {string} newValue
     */
    // eslint-disable-next-line no-unused-vars
    $onAttributeChanged(att, oldValue, newValue) {
        // abstract method
    }

    update() {
        // abstract method
    }

    /**
     * Waits for all specified nodes to be ready.
     * @param {Record<string, ArpaNode>} $arpaNodes
     * @param {{ waitForDeferred?: boolean }} config
     * @returns {Promise<boolean>}
     */
    async waitForArpaNodes($arpaNodes = this.arpaNodes, config = {}) {
        const arpaNodes = Object.values($arpaNodes);
        if (arpaNodes.length === 0) return true;
        /** @type {Promise<any>[]} */
        const promises = [];
        const { waitForDeferred = false } = config;
        arpaNodes.forEach(node => {
            if (!waitForDeferred && this.isRendering && node.hasAttribute('defer')) {
                return;
            }
            promises.push(node.promise);
        });
        await Promise.allSettled(promises);
        return true;
    }

    /**
     * Waits for all specified zones to be ready.
     * @param {Set<ArpaZone> | ArpaZone[]} $zones
     * @returns {Promise<boolean>}
     */
    async waitForZones($zones = this.zones || new Set()) {
        const promises = Array.from($zones).map(zone => zone.promise);
        if (promises.length === 0) return true;
        await Promise.allSettled(promises);
        return true;
    }

    /**
     * Waits for all specified nodes to be ready.
     * @param {Record<string, ArpaElementContentNodeType>} [$nodes]
     * @param {{ onRendered?: boolean }} config
     * @returns {Promise<boolean>}
     */
    async waitForNodes($nodes = this.nodes, config = {}) {
        const { onRendered = true } = config;
        /** @type {ArpaElementContentNodeType[]} */
        const nodes = Object.values($nodes);
        for (const node of nodes) {
            if (onRendered && 'onRendered' in node && typeof node?.onRendered === 'function') {
                await node.onRendered();
            } else {
                const { promise } = this.batcher?.writes.get(node) || {};
                promise instanceof Promise && (await promise);
            }
        }
        return true;
    }

    async onNodesReady() {
        await this.waitForArpaNodes();
        await this.waitForNodes(this.nodes);
        return true;
    }

    // #endregion

    ////////////////////////
    // #region Render
    ///////////////////////

    async initializeArpaElement() {
        if (!this._hasInitialized) {
            this._hasInitialized = await this.$initializeProperties();
            if (this._hasInitialized) {
                this.$onInitialized();
            }
        }
        if (this._hasInitialized && !this._hasRendered) {
            await this._render();
        }
        return true;
    }

    async $initializeProperties() {
        return true;
    }

    async $initializeNodes() {
        return true;
    }

    async _render() {
        if (this.$canRender() === false) {
            return;
        }
        this.isRendering = true;
        this._preRender();
        await this.$preRender();

        this._addClassNames();
        this._printAttributes();

        await this.render();
        if (this._isReRender) {
            this._pruneDetachedNodes();
        }

        this._initializeNodes();
        await this.$initializeNodes();
        await this.handleContent();

        this._onRenderReadyCallbacks?.forEach(callback => typeof callback === 'function' && callback());
        this._onRenderReadyCallbacks = [];
        await this.$resolveRender();
        await this.$onComplete();
        this.initializeTemplateListeners();

        this.resolvePromise?.(true);

        this.isRendering = false;
        this._hasRendered = true;
        return true;
    }

    _preRender() {
        // abstract method
    }

    async $preRender() {
        return true;
    }

    _addClassNames() {
        const _classes = /** @type {string[]} */ (getArrayProp(this, 'classNames')) || [];
        const classes = classNames(this.getProp('className'), _classes, this.getAttribute('class'));
        this.setAttribute('class', classes);
    }

    _printAttributes() {
        const { attributeList = [], attributes: configAttr = {} } = this._config;
        /** @type {Record<string, unknown>} */
        const attributes = { ...configAttr };
        const config = /** @type {Record<string, unknown>} */ (this._config);
        attributeList.forEach(
            /** @param {string} attrName */ attrName => {
                if (!this.hasAttribute(attrName) && typeof config[attrName] !== 'undefined') {
                    attributes[camelToDashed(attrName)] = config[attrName];
                }
            }
        );
        if (Object.keys(attributes).length > 0) {
            attr(this, attributes);
        }
    }

    /** @type {string} */
    preRendered = '';

    /**
     * @param {string} [template] - The template to render.
     * @returns {Promise<boolean>} - Returns true when rendering is complete.
     */
    async render(template = '') {
        const { fastRender } = this._config;
        const content = this.preRendered || this.renderTemplate(template);
        if (fastRender) {
            await this._innerHTML(content);
            return true;
        }
        this.replaceChildren();
        if (!this.renderContainer) {
            this.renderContainer = /** @type {HTMLDivElement & {renderContainerElement: ArpaElement}} */ (
                document.createElement('div')
            );
        }
        this.renderContainer.renderContainerElement = this;
        this.renderContainer.innerHTML = content;

        await this.waitForArpaNodes();
        await this.waitForNodes();
        await this.batcher?.append(this, this.renderContainer.childNodes, {
            batchSize: 120
        });

        return true;
    }

    /**
     * Drops node references left over from a previous render so zones and lookups do not target detached nodes.
     */
    _pruneDetachedNodes() {
        for (const [name, node] of Object.entries(this.nodes)) {
            if (node !== this && !this.contains(node)) {
                delete this.nodes[name];
            }
        }
    }

    _initializeNodes() {
        for (const arpaNodeKey in this.arpaNodes) {
            if (!Object.prototype.hasOwnProperty.call(this.arpaNodes, arpaNodeKey)) continue;
            const arpaNode = this.arpaNodes[arpaNodeKey];
            const name = arpaNode.getAttribute('name');
            if (!name) continue;
            /** @type {HTMLElement | null} */
            const node = this.querySelector(`.${getClass(this, name)}`);
            node && (this.nodes[name] = node);
        }
    }

    /**
     * Resolves the render process.
     * @returns {Promise<boolean | unknown>}
     */
    async $resolveRender() {
        return true;
    }

    async $onComplete() {
        // abstract method
        return true;
    }

    /**
     * Called after render.
     * @param {{ waitForNodesRendered?: boolean, waitForZones?: boolean, patient?: boolean }} [options]
     * @returns {Promise<boolean>}
     */
    async onRendered(options) {
        let { waitForZones = false } = options || {};
        const { patient = false, waitForNodesRendered = true } = options || {};
        if (patient) {
            waitForZones = true;
        }
        await this.promise;
        if (patient) {
            await this.waitForArpaNodes(this.arpaNodes, { waitForDeferred: true });
        }
        await this.waitForNodes(this.nodes, { onRendered: waitForNodesRendered });
        if (waitForZones) {
            await this.waitForZones();
        }
        await this.$onRendered();
        return true;
    }

    $onRendered() {
        // abstract method called after the element has been rendered
    }

    /**
     * Called when the element is ready to render.
     * @param {() => unknown} callback
     */
    onRenderReady(callback) {
        this._hasRendered ? callback() : this._onRenderReadyCallbacks?.push(callback);
    }

    /**
     * @param {string} name
     * @param {ArpaNodeConfigType} [options]
     * @param {Record<string, string | boolean>} [attributes]
     * @returns {string}
     */
    renderChild(name, options, attributes = {}) {
        return renderChild(this, name, options, attributes);
    }

    /**
     * @param {string} name
     * @param {ArpaNodeConfigType} [options]
     * @param {Record<string, string | boolean>} [attributes]
     * @returns {HTMLElement | Node | null} The rendered node.
     */
    renderNode(name, options, attributes = {}) {
        return renderChildNode(this, name, options, attributes);
    }

    /**
     * @param {string} [template]
     * @param {Record<string, unknown>} [vars]
     * @returns {string}
     */
    renderTemplate(template = '', vars = this.getTemplateVars()) {
        this.templateVars = vars;
        const rv = renderTemplate(this, template, vars);
        const { preprocessTemplate } = this._config;
        if (typeof preprocessTemplate === 'function') {
            return preprocessTemplate(rv);
        }
        return rv;
    }

    $renderTemplate() {
        return this.$renderDefaultTemplate();
    }

    $renderDefaultTemplate() {
        let { template = this.$template } = this._config;
        if (typeof template === 'function') {
            template = template.call(this);
        }
        if (typeof template !== 'string' && this.nodesConfig) {
            template = '';
            for (const key of Object.keys(this.nodesConfig)) {
                template += `{${key}}`;
            }
        }
        return template;
    }

    async reRender() {
        this._hasRendered = false;
        this._isReRender = true;
        this._initializeTemplates();
        this.promise = this.getPromise();
        return await this._render();
    }

    /**
     * @returns {boolean | void}
     */
    $canRender() {
        // abstract method
    }

    // #endregion

    ////////////////////////////////////
    // #region Batcher Utilities
    ///////////////////////////////////

    /**
     * Batches a remove attribute operation for the element.
     * @param {string} attr
     * @returns {Promise<void | boolean> | undefined}
     */
    _removeAttribute(attr) {
        return this.batcher?.removeAttribute(this, attr);
    }

    /**
     * Batches an innerHTML operation for the element.
     * @param {string} html
     * @param {{batchSize?: number, timeout?: number}} [config]
     * @returns {Promise<void | boolean> | undefined}
     */
    _innerHTML(html, config) {
        return this.batcher?.innerHTML(this, html, config);
    }

    /**
     * Appends nodes to the element.
     * @param {HTMLElement[] | NodeList} nodes
     * @param {{batchSize?: number}} [config]
     * @returns {Promise<void | boolean> | undefined}
     */
    _append(nodes, config) {
        return this.batcher?.append(this, nodes, config);
    }

    /**
     * Sets an attribute for the element.
     * @param {string} attr
     * @param {string} value
     * @returns {Promise<void | boolean> | undefined}
     */
    _setAttribute(attr, value) {
        return this.batcher?.setAttribute(this, attr, value);
    }
}

defineCustomElement('arpa-element', ArpaElement);

export default ArpaElement;
