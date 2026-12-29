/**
 * @typedef {import('../../arpaNode/arpaNode.types.js').ArpaNodeConfigType} ArpaNodeConfigType
 * @typedef {import("../arpaElement.js").default} ArpaElement
 * @typedef {import("../../arpaNode/arpaNode.js").default} ArpaNode
 * @typedef {import("../../arpaZone/arpaZone.js").default} ArpaZone
 */

import {} from '@arpadroid/tools';
import { sortKeys } from '@arpadroid/tools';

const FORBIDDEN_ATTRIBUTES = ['template', 'content', 'classNames', 'className'];

////////////////////////////////
// #region Global Helpers
////////////////////////////////

/**
 * @param {unknown} el
 * @returns {boolean}
 */
export function isArpaElement(el) {
    if (!(el instanceof HTMLElement)) return false;
    if (!('isArpaElement' in el)) return false;
    return Boolean(el.isArpaElement);
}

/**
 * Returns the parent ArpaElement of the node.
 * @param {import('../arpaElement.types.js').ArpaElementContentNodeType} element
 * @returns {ArpaElement | null}
 */
export function getArpaElement(element) {
    let node = element.parentElement;
    if ('_config' in element && element._config?.arpaElement?.isArpaElement) {
        return element._config.arpaElement;
    }
    while (node) {
        if ('arpaElement' in node && node?.arpaElement) {
            return /** @type {ArpaElement} */ (node.arpaElement);
        }
        if ('renderContainerElement' in node && node.renderContainerElement) {
            return /** @type {ArpaElement} */ (node.renderContainerElement);
        }
        if (('isArpaElement' in node && node?.isArpaElement) || node?.tagName === 'ARPA-ELEMENT') {
            return /** @type {ArpaElement} */ (node);
        }
        node = node.parentElement;
    }
    return null;
}

/**
 * Returns the nearest ArpaElement that satisfies the callback.
 * @param {HTMLElement} element
 * @param {(el: ArpaElement) => boolean} callback
 * @returns {ArpaElement | void}
 */
export function getArpaElementMatch(element, callback) {
    let el = getArpaElement(element);
    while (el) {
        if (callback(el)) return el;
        if (el) {
            el = getArpaElement(el);
        }
    }
}

/**
 * Returns the nearest ArpaElement with the given tag.
 * @param {HTMLElement} element
 * @param {string} tag
 * @returns {ArpaElement | void}
 */
export function getArpaElementWithTag(element, tag) {
    return getArpaElementMatch(element, el => el.tagName.toLowerCase() === tag);
}

// #endregion Global Helpers

/////////////////////////////////////
// #region Properties & Attributes
////////////////////////////////////

/**
 * Sanitizes an element's attributes by removing any properties that should not be rendered as attributes.
 * This is necessary to prevent rendering internal configuration properties as HTML attributes, which could lead to unexpected behavior or security issues.
 * @param {Record<string, unknown>} attr
 * @param {string} key
 * @returns {Record<string, unknown> | void}
 */
export function sanitizeAttributeEffect(attr, key) {
    if (key === 'attributes' && attr[key] && typeof attr[key] === 'object') {
        const _attr = /** @type {Record<string, unknown>} */ (attr[key]);
        Object.keys(_attr).forEach(attrKey => (attr[attrKey] = _attr[attrKey]));
        delete attr[key];
        return;
    }
    if (FORBIDDEN_ATTRIBUTES.includes(key)) {
        delete attr[key];
        return;
    }
    if (Array.isArray(attr[key])) {
        if (attr[key].length === 0) {
            delete attr[key];
            return;
        }
        attr[key] = attr[key].join(', ');
    }
    if (!Array.isArray(attr[key]) && ['object', 'function'].includes(typeof attr[key])) {
        delete attr[key];
    }
}

/**
 * Returns the user configuration for the component excluding default values.
 * @param {ArpaElement} element
 * @param {Record<string, unknown>} _config
 * @returns {Record<string, unknown>}
 */
export function getUserConfig(element, _config = element._config) {
    /** @type {Record<string, unknown>} */
    const config = { ..._config };
    /** @type {Record<string, unknown>} */
    const defaultConfig = element.getDefaultConfig();
    Object.keys(config).forEach(key => {
        if (
            config[key] === defaultConfig[key] ||
            (Array.isArray(defaultConfig[key]) &&
                JSON.stringify(String(config[key]).split(',')) === JSON.stringify(defaultConfig[key]))
        ) {
            delete config[key];
        }
    });
    return config;
}

/**
 * Sanitizes an element's config to be rendered as attributes.
 * @param {ArpaElement} element
 * @param {Record<string, unknown>} attributes
 * @returns {Record<string, unknown>}
 */
export function sanitizeAttributes(element, attributes) {
    const attr = getUserConfig(element, attributes);
    Object.keys(attr).forEach(key => sanitizeAttributeEffect(attr, key));
    return sortKeys(attr);
}

// #endregion Properties

/////////////////////////////////
// #region Template Rendering
///////////////////////////////

/**
 * Checks if a component has a zone registered.
 * @param {ArpaElement} component
 * @param {string} zoneName
 * @returns {boolean} Whether the zone is registered.
 */
export function hasRegisteredZone(component, zoneName) {
    return component?.getAttribute('zone-registry')?.split(',').includes(zoneName) || false;
}

/**
 * Checks if a node has a zone with a specific name.
 * @param {ArpaElement} component - An HTML node.
 * @param {string} name
 * @returns {boolean} Whether the node has the zone.
 */
export function hasZone(component, name) {
    const parent = /** @type {ArpaElement | null} */ (component.parentElement);
    return (
        hasRegisteredZone(component, name) ||
        component?.zonesByName?.has(name) ||
        parent?.zonesByName?.has(name) ||
        false
    );
}

/**
 * Checks if an element has content.
 * @param {ArpaElement} element
 * @param {string} property
 * @param {ArpaNodeConfigType} [config]
 * @returns {boolean}
 */
export function hasContent(element, property, config = {}) {
    if (config.content || config?.childNodes?.length) return true;
    if (typeof element?.getProp === 'function') {
        const rv = element?.getProp(property);
        if (typeof rv === 'string' && rv.length) {
            return true;
        }
    }
    if (hasZone(element, property)) {
        return true;
    }

    const arpaNode = element.arpaNodes?.[property];
    if (arpaNode?.hasAttribute('is-content')) {
        return Boolean(
            element._childNodes?.some(node => {
                if (
                    node instanceof HTMLElement &&
                    ['arpa-node', 'arpa-zone'].includes(node.tagName.toLocaleLowerCase())
                ) {
                    return false;
                }
                return (node.textContent?.trim()?.length || 0) > 0;
            })
        );
    }
    return false;
}

/**
 * Checks if a component can render.
 * @param {ArpaElement} element
 * @param {number} timeout
 * @returns {boolean}
 */
export function canRender(element, timeout = 200) {
    if (element._hasRendered && element?._lastRendered && element._lastRendered - Date.now() < timeout) {
        console.warn('Stopped component from rerendering too fast', element);
        return false;
    }
    element._lastRendered = Date.now();
    return true;
}

// #endregion Template Rendering

/////////////////////
// #region Zones
////////////////////

/**
 * @param {HTMLElement} element
 * @returns {ArpaZone | undefined}
 */
export function getZone(element) {
    let parent = element.parentNode;
    while (parent) {
        if ('zone' in parent && parent.zone) {
            return /** @type {ArpaZone} */ (parent.zone);
        }
        if (parent instanceof HTMLElement && parent.tagName === 'ARPA-ZONE') {
            return /** @type {ArpaZone} */ (parent);
        }
        parent = parent.parentNode;
    }
    return undefined;
}

/**
 * @param {HTMLElement} el
 * @returns {boolean}
 */
export function isWithinZone(el) {
    return Boolean(getZone(el));
}

// #endregion Zones
