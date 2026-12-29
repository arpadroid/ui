/**
 * @typedef {import('../../arpaNode/arpaNode.types.js').ArpaNodeConfigType} ArpaNodeConfigType
 * @typedef {import("../arpaElement.js").default} ArpaElement
 * @typedef {import("../../arpaPortal/arpaPortal.js").default} ArpaPortal
 * @typedef {import("../../arpaNode/arpaNode.js").default} ArpaNode
 * @typedef {import("../../arpaZone/arpaZone.js").default} ArpaZone
 */
import { camelToDashed, dashedToCamel, getStringBetween } from '@arpadroid/tools';
import { getArpaElement } from './arpaElement.helper.js';

/**
 * Checks if an element has a property as an attribute or defined in the configuration.
 * @param {ArpaElement} element
 * @param {string} name
 * @param {Record<string, unknown>} [config]
 * @returns {unknown | undefined}
 */
export function hasProp(element, name, config = element._config) {
    name = camelToDashed(name);
    const attrVal = element.getAttribute(name);
    if (attrVal === 'false') {
        return false;
    }
    if (element.hasAttribute(name)) {
        return true;
    }
    if (typeof config[dashedToCamel(name)] !== 'undefined') {
        return config[dashedToCamel(name)];
    }
    const payload = element?.getPayload?.() || {};
    if (typeof payload[dashedToCamel(name)] !== 'undefined') {
        return payload[dashedToCamel(name)];
    }
}
/**
 * Normalizes a prop value, e.g., trims strings.
 * @param {unknown} value
 * @returns {string | undefined}
 */
export function normalizePropValue(value) {
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (typeof value === 'string') return value.trim();
    if (Array.isArray(value)) return value.join(',');
    return undefined;
}

/**
 * Returns a component property's value, either from attributes or config.
 * @param {ArpaElement | ArpaNode | ArpaZone | ArpaPortal} element
 * @param {string} name
 * @param {Record<string, unknown>} [config]
 * @returns {string | unknown}
 */
export function getProp(
    element,
    name,
    config = /** @type {Record<string, unknown>} */ (element._config ?? {})
) {
    const configName = dashedToCamel(name);
    let rv;
    rv =
        element.getAttribute(camelToDashed(name)) ||
        config[configName] ||
        ('payload' in element && element.payload?.[configName]);
    if (rv === 'undefined') {
        rv = undefined;
    }
    return typeof rv === 'string' ? rv.trim() : rv;
}

/**
 * @param {ArpaElement} element
 * @param {ArpaElement} fallbackElement
 * @param {string} prop
 * @returns {string | undefined}
 */
export function getPropWithFallback(element, fallbackElement, prop) {
    const attrName = camelToDashed(prop);
    const propName = /** @type {keyof typeof element._config} */ (dashedToCamel(prop));
    const fallbackConfig = /** @type {Record<string, unknown> | undefined} */ (fallbackElement?._config);
    const config = element._config;
    return normalizePropValue(
        element.getAttribute(attrName) ??
            element.payload?.[prop] ??
            fallbackElement?.getAttribute(attrName) ??
            config?.[propName] ??
            fallbackConfig?.[String(propName)]
    );
}

/**
 * @param {ArpaElement} element
 * @param {ArpaElement} fallbackElement
 * @param {string} prop
 * @returns {boolean}
 */
export function hasPropWithFallback(element, fallbackElement, prop) {
    const attrName = camelToDashed(prop);
    const propName = /** @type {keyof typeof element._config} */ (dashedToCamel(prop));
    const fallbackConfig = /** @type {Record<string, unknown> | undefined} */ (fallbackElement?._config);
    const config = element._config;
    return Boolean(
        element.hasAttribute(attrName) ||
        element.payload?.[prop] ||
        fallbackElement?.hasAttribute(attrName) ||
        config?.[propName] ||
        fallbackConfig?.[String(propName)]
    );
}

/**
 * Returns the value of a property from the element's configuration or attributes as an array.
 * @param {ArpaElement | ArpaNode} element
 * @param {string} name
 * @param {Record<string, unknown>} [config]
 * @returns {any[] | unknown}
 */
export function getArrayProp(element, name, config = element._config) {
    const value = getProp(element, name, config);
    if (typeof value === 'string') {
        return value.split(',').map(item => item.trim());
    }

    if (!Array.isArray(value)) {
        return [value].filter(item => item !== undefined && item !== null);
    }
    return value;
}

/**
 * Gets a callback property of a component defined as a string starting with ':'.
 * @param {ArpaElement} element
 * @param {string} propertyName
 * @returns {(() => void) | undefined}
 */
export function getCallbackProp(element, propertyName) {
    const val = getProp(element, propertyName);
    if (typeof val === 'string' && val?.[0] === ':') {
        const methodName = val.slice(1);
        const parentComponent = getArpaElement(/** @type {ArpaElement} */ (element.parentNode));
        // @ts-ignore
        const method = parentComponent?.[methodName];
        return method?.bind(parentComponent);
    }
}

/**
 * Processes a condition string for template rendering. It supports negation with '!' and method calls with '()'.
 * @param {ArpaElement} element
 * @param {string} condition
 * @returns {boolean}
 */
export function evaluatePropToken(element, condition) {
    const isNegation = condition.startsWith('!');
    const propName = isNegation ? condition.slice(1) : condition;
    // Handle method call
    if (propName.endsWith(')')) {
        const $params = getStringBetween(condition, '(', ')');
        /** @type {unknown[]} */
        let params = [];
        if ($params) {
            params = $params.split(',').map(param => {
                if (param.startsWith("'")) return param.slice(1, -1);
                return Number(param);
            });
        }
        const methodName = propName.slice(0, propName.indexOf('('));
        // @ts-ignore
        const method = /** @type {(...args: unknown[]) => boolean} */ (element[methodName]);
        if (typeof method === 'function') {
            return isNegation ? Boolean(!method.call(element)) : Boolean(method.call(element, ...params));
        }
        return false;
    }

    const hasProp = Boolean(element.hasProp(propName) || element.hasContent(propName));
    return isNegation ? Boolean(!hasProp) : Boolean(hasProp);
}

/**
 * Evaluates a boolean expression string containing multiple condition tokens joined by '||' and '&&' operators.
 * @param {ArpaElement} element
 * @param {string} expression
 * @returns {boolean}
 */
export function evaluateProp(element, expression) {
    return expression
        .split('||')
        .some(andGroup => andGroup.split('&&').every(token => evaluatePropToken(element, token.trim())));
}
/**
 * Returns a component property's value, either from attributes or config.
 * @param {ArpaElement} element
 * @param {string} name
 * @param {unknown} value
 */
export function setAttribute(element, name, value) {
    name = dashedToCamel(name);
    if (typeof value === 'string' || typeof value === 'number') {
        element.setAttribute(camelToDashed(name), String(value));
    } else if (typeof value === 'boolean') {
        if (value) {
            element.setAttribute(camelToDashed(name), '');
        } else {
            element.removeAttribute(camelToDashed(name));
        }
    } else if (Array.isArray(value)) {
        element.setAttribute(camelToDashed(name), value.join(','));
    } else if (value == null) {
        element.removeAttribute(camelToDashed(name));
    }
}

/**
 * Returns a component property's value, either from attributes or config.
 * @param {ArpaElement} element
 * @param {string} name
 * @param {import('../arpaElement.types.js').ArpaElementContentType} value
 * @returns {Promise<boolean>}
 */
export async function setProp(element, name, value) {
    name = dashedToCamel(name);
    element.setConfig({ [name]: value });
    setAttribute(element, name, value);
    element?.promise && (await element.promise);
    const nodeConfig = element.getNodeConfig(name);
    if (value && nodeConfig) {
        element.editNode(name, { content: value });
    }
    return true;
}
