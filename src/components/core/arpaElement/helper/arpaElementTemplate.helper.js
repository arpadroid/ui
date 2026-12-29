/* eslint-disable no-use-before-define */
/**
 * @typedef {import('../../arpaNode/arpaNode.types.js').ArpaNodeConfigType} ArpaNodeConfigType
 * @typedef {import('../arpaElement.types.js').ArpaElementBluePrintType} ArpaElementBluePrintType
 * @typedef {import('../arpaElement.types.js').ArpaElementListenerPayloadType} ArpaElementListenerPayloadType
 * @typedef {import("../../arpaNode/arpaNode.js").default} ArpaNode
 * @typedef {import("../../arpaZone/arpaZone.js").default} ArpaZone
 * @typedef {import("../arpaElement.js").default} ArpaElement
 * @typedef {import('../arpaElement.types.js').ArpaElementNodeType} ArpaElementNodeType
 * @typedef {import('../arpaElement.types.js').ArpaElementContentNodeType} ArpaElementContentNodeType
 */

import { attr, getAttributes, listen, getAttributesWithPrefix } from '@arpadroid/tools';
import { mergeObjects, renderNode, attrString, dashedToCamel } from '@arpadroid/tools';
import { hasContent } from '../helper/arpaElement.helper.js';
import { evaluateProp } from './arpaElementProps.helper.js';

//////////////////////////////////
// #region HTML Parsing
//////////////////////////////////

/**
 * Processes a template variable.
 * @param {string} name
 * @param {unknown} value
 * @param {ArpaElement} [element] - Optional ArpaElement instance.
 * @returns {unknown} The processed value.
 */
export function processTemplateVariable(name, value, element) {
    if (!value && typeof element?.getNodeConfig === 'function') {
        const child = element?.getNodeConfig(name);
        if (child) {
            value = renderChild(element, name, child);
            if (typeof value === 'string' && value.indexOf('{') !== -1) {
                value = processTemplate(value, element, element?.getTemplateVars?.());
            }
            // if there is a node defined it takes priority over other values.
            return value;
        }
    }

    if (!value && name.endsWith('()')) {
        const methodName = dashedToCamel(name.slice(0, -2));
        // @ts-ignore
        const method = element?.[methodName];
        if (typeof method === 'function') {
            value = method.call(element);
        }
    }

    const propValue = element?.getProp(name) || '';
    if (value === element?._config[name]) {
        return propValue;
    }
    return value || propValue;
}

/**
 * Processes a template string and replaces the placeholders with the provided props.
 * @param {string} template
 * @param {ArpaElement} [element]
 * @param {Record<string, unknown>} props
 * @returns {string}
 */
export function _processTemplate(template, element, props = {}) {
    if (!template) {
        return '';
    }
    if (!template.includes('{')) {
        return template;
    }
    const result = [];
    let startIndex = 0;
    let matchIndex = 0;
    while ((matchIndex = template.indexOf('{', startIndex)) !== -1) {
        result.push(template.slice(startIndex, matchIndex));
        const endIndex = template.indexOf('}', matchIndex);
        if (endIndex === -1) {
            break;
        }
        const placeholder = template.slice(matchIndex + 1, endIndex);
        // @ts-ignore
        if (!props[placeholder] && typeof element[placeholder] === 'function') {
            result.push(`{${placeholder}}`);
            startIndex = endIndex + 1;
            continue;
        }

        const val = processTemplateVariable(placeholder, props[placeholder], element);
        result.push(val);
        startIndex = endIndex + 1;
    }
    result.push(template.slice(startIndex));
    return result.join('');
}

/**
 * Processes a template string and replaces the placeholders with the provided props.
 * @param {string} template
 * @param {ArpaElement} [element]
 * @param {Record<string, unknown>} props
 * @returns {string}
 */
export function processTemplate(template, element, props = {}) {
    template = processTemplateAttributes(template, element, props);
    return _processTemplate(template, element, props);
}

/**
 * Checks whether a character should be treated as template whitespace.
 * @param {string} value
 * @returns {boolean}
 */
function isTemplateWhitespace(value) {
    return /\s/.test(value || '');
}

/**
 * Parses an attribute whose value may be a single template placeholder.
 * @param {string} template
 * @param {number} lastIndex
 * @param {number} equalsIndex
 * @returns {{ attrName: string, nextIndex: number, propName: string, spacing: string, spacingStart: number } | null}
 * @todo - This is an AI solution, must be reviewed accordingly.
 */
function getTemplateAttributeMatch(template, lastIndex, equalsIndex) {
    let valueStart = equalsIndex + 1;
    while (isTemplateWhitespace(template[valueStart] || '')) {
        valueStart += 1;
    }

    const quote = template[valueStart];
    if ((quote !== '"' && quote !== "'") || template[valueStart + 1] !== '{') {
        return null;
    }

    const placeholderEnd = template.indexOf('}', valueStart + 2);
    if (placeholderEnd === -1 || template[placeholderEnd + 1] !== quote) {
        return null;
    }

    let attrEnd = equalsIndex - 1;
    while (attrEnd >= lastIndex && isTemplateWhitespace(template[attrEnd] || '')) {
        attrEnd -= 1;
    }

    let attrStart = attrEnd;
    while (attrStart >= lastIndex && !/\s|<|>|\//.test(template[attrStart] || '')) {
        attrStart -= 1;
    }
    attrStart += 1;
    if (attrStart > attrEnd) {
        return null;
    }

    let spacingStart = attrStart;
    while (spacingStart > lastIndex && isTemplateWhitespace(template[spacingStart - 1] || '')) {
        spacingStart -= 1;
    }

    return {
        attrName: template.slice(attrStart, attrEnd + 1),
        nextIndex: placeholderEnd + 2,
        propName: template.slice(valueStart + 2, placeholderEnd),
        spacing: template.slice(spacingStart, attrStart),
        spacingStart
    };
}

/**
 * Processes a template attribute token.
 * @param {string} template
 * @param {ArpaElement} [element]
 * @param {Record<string, unknown>} props
 * @returns {string}
 */
export function processTemplateAttributes(template, element, props = {}) {
    if (!template) {
        return '';
    }
    if (typeof template === 'string' && !template.includes('=')) {
        return template;
    }

    const result = [];
    let lastIndex = 0;
    let searchIndex = 0;

    while (
        (searchIndex = 'function' === typeof template.indexOf ? template.indexOf('=', searchIndex) : -1) !==
        -1
    ) {
        const match = getTemplateAttributeMatch(template, lastIndex, searchIndex);
        if (!match) {
            searchIndex += 1;
            continue;
        }
        const value = processTemplateVariable(match.propName, props[match.propName], element);
        const renderedAttribute = attrString({ [match.attrName]: value });
        if (element && !value && (match.attrName.startsWith('on-') || match.attrName.startsWith('$on-'))) {
            result.push(template.slice(lastIndex, match.nextIndex));
            registerTemplateEventListener(element, match.attrName, match.propName);
            lastIndex = match.nextIndex;
            searchIndex = lastIndex;
            continue;
        }
        result.push(template.slice(lastIndex, match.spacingStart));
        renderedAttribute && result.push(`${match.spacing}${renderedAttribute}`);

        lastIndex = match.nextIndex;
        searchIndex = lastIndex;
    }

    template.slice && result.push(template.slice(lastIndex));
    return result.join('');
}

// #endregion Parsing

////////////////////////
// #region Listeners
///////////////////////

/**
 * @param {ArpaElement} element
 * @param {string} attr
 * @param {string} value
 * @returns {ArpaElementListenerPayloadType | null | undefined}
 */
export function registerTemplateEventListener(element, attr, value) {
    const fnName = /** @type {keyof ArpaElement} */ (dashedToCamel(value));
    const fn = element?.[fnName];
    if (typeof fn !== 'function') return null;
    const cacheKey = `${attr}:${value}`;
    if (element.templateListeners && typeof element?.templateListeners?.[cacheKey] === 'undefined') {
        const bound = /** @type {(event: Event) => void | null} */ (fn.bind(element));
        element.templateListeners[cacheKey] = {
            fn: bound,
            attr,
            value
        };
    }
    return element?.templateListeners?.[cacheKey];
}

/**
 * @param {ArpaElement} element
 * @param {ArpaElementListenerPayloadType[]} [listeners]
 * @param {Element} [container]
 */
export async function applyTemplateListeners(element, listeners, container = element) {
    await element.onRendered({ patient: true });
    if (element.innerHTML.trim() === '') return;
    listeners = listeners || Object.values(element.templateListeners);
    const selector = listeners
        .map(({ attr, value }) => `[${CSS.escape(attr)}="{${CSS.escape(value)}}"]`)
        .join(', ');

    if (!selector) return;

    container.querySelectorAll(selector).forEach(el => {
        listeners
            .filter(listener => el.getAttribute(listener.attr) === `{${listener.value}}`)
            .forEach(async listener => {
                const children = [el];
                await processTemplateListenerHandler(el, children);
                applyTemplateListener(element, listener, children);
            });
    });
}

/**
 * @param {ArpaElementContentNodeType} child
 * @param {ArpaElementContentNodeType[]} children
 */
export async function processTemplateListenerHandler(child, children) {
    const eventHandlerSelector = 'getProp' in child && child.getProp('eventHandlerSelector');
    if (eventHandlerSelector) {
        'promise' in child && (await child?.promise);
        const selected = Array.from(child.querySelectorAll(eventHandlerSelector));
        selected.length && children.push(...selected);
        children.splice(children.indexOf(child), 1);
    }
}

/**
 * Applies an event listener for a template attribute.
 * @param {ArpaElement | undefined} element
 * @param {ArpaElementListenerPayloadType} listener
 * @param {ArpaElementContentNodeType[]} handlers
 */
export async function applyTemplateListener(element, listener, handlers) {
    const { attr, fn } = listener;
    if (!element || typeof fn !== 'function') return;
    if (!handlers.length) return;
    if (attr.startsWith('on-')) {
        const eventName = attr.replace('on-', '').replace(/-/g, '');
        listen(handlers, eventName, fn);
    } else if (attr.startsWith('$on-')) {
        const eventName = attr.replace('$on-', '').replace(/-/g, '');
        handlers.forEach(handler => {
            if ('on' in handler && typeof handler.on === 'function') {
                handler.on(eventName, fn);
            }
        });
    }
}

// #endregion Listeners

//////////////////////////////
// #region Children
//////////////////////////////

/**
 * Computes the class name for a child element.
 * @param {ArpaElement} element - The component to check.
 * @param {string} name
 * @returns {string}
 */
export function getClass(element, name) {
    let className = '';
    const baseClass = element?.getClassName() || '';
    baseClass && (className += `${baseClass}__`);
    className += dashedToCamel(name);
    return className;
}

/**
 * Gets the default configuration for a child element.
 * @param {ArpaElement} element - The component to check.
 * @param {string} name
 * @returns {ArpaNodeConfigType}
 */
export function getDefaultNodeConfig(element, name) {
    const classOverride = element?._config?.nodesConfig?.[name]?.className;
    return mergeObjects(
        {
            tag: 'div',
            hasZone: true,
            zoneName: name,
            propName: name,
            className: classOverride || getClass(element, name)
        },
        element?.getNodeConfig(name) || {}
    );
}

/**
 * Renders a child element.
 * @param {ArpaElement} element - The component to check.
 * @param {string} name
 * @param {ArpaNodeConfigType} [config]
 * @param {Record<string, boolean | string>} [attributes]
 * @returns {boolean | string}
 */
export function canRenderNode(element, name, config = {}, attributes = {}) {
    const mustRender = config?.mustRender || attributes.mustRender;
    if (mustRender) return true;

    const { canRender = true } = config;
    const { canRender: attrCanRender = true } = attributes;

    if (Boolean(attrCanRender) === false || Boolean(canRender) === false) {
        return false;
    }
    if (typeof canRender === 'function') {
        return canRender(element);
    }

    let canRenderStr = (typeof attrCanRender === 'string' && attrCanRender) || '';
    if (canRenderStr === 'false') return false;
    if (canRenderStr === 'true') return true;

    !canRenderStr && typeof canRender === 'string' && (canRenderStr = canRender);

    if (canRenderStr && typeof element?.hasProp === 'function') {
        return evaluateProp(element, canRenderStr);
    }

    if (config.isContent || attributes.isContent || config?.childNodes?.length) {
        return true;
    }
    return hasContent(element, name, config);
}

/**
 * Renders a child element.
 * @param {ArpaElement} element
 * @param {string} name
 * @param {ArpaNodeConfigType} [config]
 * @param {Record<string, string | boolean>} [attributes]
 * @returns {string}
 */
export function renderChild(element, name, config = {}, attributes = {}) {
    const defaults = getDefaultNodeConfig(element, name);
    config = mergeObjects(defaults, config);
    const canRender = canRenderNode(element, name, config, attributes);

    if (canRender) {
        typeof config.attr === 'function' && (config.attr = config.attr());
        const attr = getNodeAttributes(element, name, config, attributes);
        const { tag } = config;
        const isFragment = tag === 'fragment';
        let content = isFragment ? '' : `<${tag} ${attrString(attr)}>`;
        content += getNodeContent(element, name, config);
        content += isFragment ? '' : `</${tag}>`;
        return content;
    }
    return '';
}

/**
 * Gets the attributes for a child element.
 * @param {ArpaElement} element
 * @param {string} name
 * @param {ArpaNodeConfigType} [config] - The configuration object.
 * @param {Record<string, unknown>} [attributes] - Additional attributes to add to the element.
 * @returns {Record<string, string>}
 */
export function getNodeAttributes(element, name, config = {}, attributes = {}) {
    const { id, hasZone, zoneName, isContent = false } = config;
    !attributes.isContent && (attributes.isContent = isContent);
    const attr = mergeObjects(config.attr || {}, attributes);

    id && (attr.id = id);
    const className = attr.className || config.className;

    className && (attr.class = `${attr.class || ''} ${className}`.trim());

    attr.canRender && delete attr.canRender;
    hasZone && (attr.zone = zoneName);
    for (const key in attr) {
        if (!attr[key]) continue;
        if (typeof attr[key] === 'function') {
            attr[key] = attr[key](element);
        }
        if (typeof attr[key] === 'string') {
            if (key.startsWith('on') || key.startsWith('$on')) continue;
            attr[key] = processTemplate(attr[key], element, element?.templateVars);
        }
    }

    return attr;
}

/**
 * Gets the content for a child element.
 * @param {ArpaElement} element - The component to check.
 * @param {string} name
 * @param {ArpaNodeConfigType} [config] - The configuration object.
 * @returns {string}
 */
export function getNodeContent(element, name = 'content', config = {}) {
    let content = config.content || (name && element?.getProp(name)) || '';
    typeof content === 'function' && (content = content());
    const rv = processTemplate(
        /** @type {string} **/ (content),
        element,
        element?.getPayload(element?.templateVars)
    );

    return rv;
}

/**
 * Sets the content for a child element.
 * @param {ArpaElement} node
 * @param {string} content
 */
export function setNodeContent(node, content) {
    if (typeof content !== 'string') return;
    if (typeof node?.setContent === 'function') {
        node.setContent(content);
    } else if (node.contentNode instanceof HTMLElement) {
        node.contentNode.innerHTML = content;
    } else {
        node.innerHTML = content;
    }
}

/**
 * Renders a node.
 * @param {ArpaElement} element
 * @param {string} name
 * @param {ArpaNodeConfigType} [options]
 * @param {Record<string, string | boolean>} [attributes]
 * @returns {HTMLElement | Node | null} The rendered node.
 */
export function renderChildNode(element, name, options, attributes = {}) {
    const { mustRender = true } = options || {};
    const opt = { ...options, mustRender };
    const node = renderNode(renderChild(element, name, opt, attributes));
    if (node instanceof HTMLElement) {
        element.nodes[name] = node;
    }
    return node;
}

/**
 * Updates or creates a child element with the specified configuration.
 * @param {ArpaElement} element
 * @param {string} name
 * @param {ArpaNodeConfigType} config
 * @returns {ArpaElementContentNodeType | null}
 */
export function spawnNode(element, name, config) {
    let node = /** @type {ArpaElementContentNodeType} */ (element.nodes[name]);

    if (node instanceof HTMLElement) {
        if (typeof config.attr === 'object') {
            attr(node, config.attr);
        }
        if (typeof config.content !== 'undefined') {
            // @ts-ignore
            setNodeContent(node, getNodeContent(element, name, config));
        }
        return node;
    }
    const nodeConfig = element.getNodeConfig(name) || {};
    const conf = mergeObjects(nodeConfig, config);

    const renderedNode = renderChildNode(element, name, conf);
    if (renderedNode) {
        element.nodes[name] = /** @type {HTMLElement} */ (renderedNode);
        node = /** @type {ArpaElementContentNodeType} */ (renderedNode);
    }
    return node;
}

// #endregion Children

////////////////////////////////
// #region Templates
////////////////////////////////
/**
 * Returns the template selector.
 * @param {ArpaElement} element
 * @returns {string | undefined}
 */
export function getTemplatesSelector(element) {
    const templateTypes = element.getArrayProp('template-types');
    if (!templateTypes?.length) return;
    return templateTypes.map(type => `:scope > template[template-type="${type}"]`).join(', ');
}

/**
 * Selects the templates for the element.
 * @param {ArpaElement} element
 * @param {string} [templateSelector]
 * @returns {HTMLTemplateElement[]}
 */
export function selectTemplates(element, templateSelector = getTemplatesSelector(element)) {
    return (templateSelector && Array.from(element.querySelectorAll(templateSelector))) || [];
}

/**
 * Gets the attributes from the template.
 * @param {HTMLTemplateElement} template
 * @param {string} [prefix]
 * @returns {Record<string, string | boolean | number>} The attributes from the template.
 */
export function getTemplateAttributes(template, prefix = '') {
    if (prefix) {
        return getAttributesWithPrefix(template, prefix);
    }
    const attr = getAttributes(template, { convertFalseToBoolean: false });
    delete attr['template-type'];
    delete attr['template-mode'];
    delete attr['template-container'];
    return attr;
}

/**
 * Applies the template attributes to the element.
 * @param {ArpaElement} element
 * @param {HTMLTemplateElement} template
 * @param {Record<string, unknown>} [_payload]
 * @param {string} [attributePrefix]
 */
export async function applyTemplateAttributes(element, template, _payload = {}, attributePrefix = '') {
    const payload = { ...(element.templateVars || {}), ..._payload };
    const attributes = getTemplateAttributes(template, attributePrefix);
    for (const key in attributes) {
        if (typeof attributes[key] === 'string' && !key.startsWith('on')) {
            attributes[key] = processTemplate(attributes[key], element, payload);
        }
    }

    attr(element, attributes);
}

/**
 * Handles defer for a node.
 * @param {ArpaElement} arpaElement
 * @param {ArpaNode} arpaNode
 * @param {(payload: { arpaNode: ArpaNode, name: string }) => any | string} deferFn
 * @param {string} name
 * @returns {Promise<boolean>}
 */
export async function handleDefer(arpaElement, arpaNode, deferFn, name) {
    await new Promise(resolve => requestAnimationFrame(resolve));
    let rv = undefined;
    if (typeof deferFn === 'string') {
        const candidate = arpaElement[/** @type {keyof ArpaElement} */ (deferFn)];
        if (typeof candidate !== 'function') return true;
        deferFn = /** @type {(payload: { arpaNode: ArpaNode, name: string }) => any} */ (candidate);
    }

    if (typeof deferFn === 'function') {
        deferFn = deferFn.bind(arpaElement);
        await new Promise(resolve => setTimeout(resolve, 0));
        rv = await deferFn({ arpaNode, name });
    }
    return typeof rv !== 'undefined' ? rv : true;
}

/**
 * Returns the configuration for the nodes defined in the template.
 * @param {ArpaElement} element
 * @param {string} [blueprint]
 */
export function computeBlueprint(element, blueprint) {
    blueprint = String(blueprint || element.$renderBlueprint() || '');
    if (!blueprint.toLowerCase().includes('arpa-node')) return;

    const tpl = document.createElement('template');
    tpl.innerHTML = blueprint;
    /** @type {ArpaNode[]} */
    const arpaNodes = Array.from(tpl.content.querySelectorAll('arpa-node') || []);
    const arpaNodeAttrNames = [
        'can-render',
        'class-name',
        'must-render',
        'has-zone',
        'id',
        'name',
        'tag',
        'zone-name',
        'zone-target'
    ];
    arpaNodes.forEach(node => {
        const name = node.getAttribute('name');
        if (!name) return;
        const attr = getAttributes(node);
        element.arpaNodes[name] = node;
        /** @type {ArpaNodeConfigType} */
        const cnf = {
            attr: {},
            content: node.innerHTML
        };
        Object.keys(attr).forEach(key => {
            if (arpaNodeAttrNames.includes(key)) {
                // @ts-ignore
                cnf[dashedToCamel(key)] = attr[key];
            } else {
                // @ts-ignore
                cnf.attr[key] = attr[key];
            }
        });

        const nodeConfig = mergeObjects(element.getNodeConfig(name), cnf);
        element.setNodeConfig(name, nodeConfig);
    });
}

/**
 * Dedupe nodes in the template for the given component.
 * @param {HTMLTemplateElement} template
 * @returns {string | undefined} The deduped template if replacements were made, otherwise undefined.
 */
export function dedupeNodes(template) {
    /** @type {ArpaNode[]} */
    const arpaNodes = Array.from(template.content.querySelectorAll('arpa-node') || []);
    /** @type {Record<string, ArpaNode>} */
    const seen = {};
    let hasReplacement = false;
    arpaNodes.forEach(node => {
        const name = node.getAttribute('name');
        if (!name) return;
        if (seen[name]) {
            seen[name].replaceWith(node);
            hasReplacement = true;
        }
        seen[name] = node;
    });
    if (hasReplacement) {
        return template.innerHTML?.trim() || '';
    }
}

/**
 * Renders the template for the element.
 * @param {ArpaElement} component
 * @param {string | null} [_template]
 * @param {Record<string, unknown>} [vars]
 * @returns {string}
 */
export function renderTemplate(component, _template, vars = component.getTemplateVars()) {
    component.initializeBlueprint();
    const tplNode = component.templates?.content;
    const templateContent = tplNode?.innerHTML?.trim() || '';
    const templateMode = tplNode?.getAttribute('template-mode') || 'content';
    let template = _template || templateContent || component?.$renderTemplate() || '';
    if (templateMode === 'append') {
        template = _template || `${templateContent}${component?.$renderTemplate() || ''}` || '';
    }

    for (const tplVar of Object.keys(vars)) {
        if (typeof vars[tplVar] === 'function') {
            vars[tplVar] = vars[tplVar](component);
        }
        if (typeof vars[tplVar] === 'string') {
            vars[tplVar] = processTemplate(vars[tplVar], component, vars);
        }
    }
    const result = template && processTemplate(template, component, vars);
    let rv = typeof result === 'string' ? result : '';
    // Skip the extra HTML parse unless the markup contains zones or nodes to register/dedupe.
    const lowerRv = rv.toLowerCase();
    if (lowerRv.includes('arpa-zone') || lowerRv.includes('arpa-node')) {
        const tpl = document.createElement('template');
        tpl.innerHTML = rv;
        const templateZones = tpl.content.querySelectorAll('arpa-zone');
        templateZones.forEach(zone => {
            const name = zone.getAttribute('name');
            if (name) {
                component.zonesByName?.add(name);
                component.zones?.add(zone);
            }
        });
        const deduped = dedupeNodes(tpl);
        if (deduped) {
            rv = deduped;
        }
    }
    return rv;
}

/**
 * Sets the template for the element.
 * @template {ArpaElement} T
 * @param {T} element
 * @param {import('../arpaElement.types.js').ArpaElementTemplateType} template
 * @param {import('../arpaElement.types.js').ApplyTemplateConfigType} [payload]
 */
export async function applyTemplate(element, template, payload = {}) {
    if (template instanceof HTMLTemplateElement) {
        const zones = template.content.querySelectorAll('arpa-zone');
        zones.forEach(zone => {
            const name = zone.getAttribute('name');
            name && element.zonesByName?.add(name);
        });
        applyTemplateAttributes(element, template, payload);
        // const templateMode = template?.getAttribute('template-mode') || 'content';
        element.initializeBlueprint();
        element.templates.content = template;
    }
}

// #endregion Templates
