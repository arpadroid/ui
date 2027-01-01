# README - **_`@arpadroid/ui`_**

![version](https://img.shields.io/badge/version-1.1.3-lightblue)
![node version](https://img.shields.io/badge/node-%3E%3D22.22.0-lightyellow)
![npm version](https://img.shields.io/badge/npm-%3E%3D10.9.3-pink)

> **_Links:_** 🌐 [Repository](https://github.com/arpadroid/ui) | 📝 [Changelog](CHANGELOG.md) | 🐛 [Issues](https://github.com/arpadroid/ui/issues) | 📋 [Custom Elements](custom-elements.json) | 🤝 [Contributing](#contributing)

> Browser-focused web components built around a shared `ArpaElement` base class. The package provides a root ESM bundle, TypeScript declarations, named element classes, content zones, composable render nodes, CSS themes, locale assets, Material Symbols, and a custom-elements manifest.

<details class="toc">
<summary><strong>📑 Table Of Contents</strong></summary>

- [Scope](#scope)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Package Surface](#package-surface)
- [Core Model](#core-model)
- [Portal and Fragment](#portal-and-fragment)
- [Creating a Component](#creating-a-component)
- [Zones and Nodes](#zones-and-nodes)
- [Components](#components)
- [Themes and Assets](#themes-and-assets)
- [Internationalization](#internationalization)
- [TypeScript](#typescript)
- [Side Effects](#side-effects)
- [Browser Requirements](#browser-requirements)
- [Development](#development)
- [Contributing](#contributing)
- [License](#license)

</details>

## Scope

`@arpadroid/ui` is the low-level UI package in the Arpadroid ecosystem. It owns:

- `ArpaElement`, the shared custom-element base class and lifecycle
- `ArpaNode`, for named nodes created from component configuration or templates
- `ArpaZone`, for moving author-provided content into named render targets
- `ArpaPortal` and `ArpaFragment`, for alternate content placement and fragment rendering
- Core controls and primitives: buttons, dialogs, pager, image, icon, tooltip, drop area, progress indicators, truncation, and combo input
- Default, dark, and mobile CSS bundles
- English and Spanish locale assets used by the included components

This package is not a framework adapter, virtual DOM, server-rendering package, or CSS utility library. It runs directly on browser custom-element APIs. It also has no CLI.

## Requirements

Runtime consumers need:

- A modern browser with `HTMLElement`, `customElements`, `MutationObserver`, `DocumentFragment`, and the standard DOM APIs
- `@arpadroid/i18n` `^1.1.0`
- `@arpadroid/tools` `^1.1.0`

Package installation and development are supported with Node.js 22.22 or newer and npm 10.9.3 or newer.

`material-symbols` is a runtime dependency. Icon CSS is available both from that dependency and from the copy shipped under this package's `dist/material-symbols/` directory.

## Installation

```bash
npm install @arpadroid/ui @arpadroid/i18n@^1.1.0 @arpadroid/tools@^1.1.0
```

## Quick Start

Import the root entry once. It registers the package's custom elements and initializes the i18n singleton.

```javascript
import '@arpadroid/ui';
```

Load the default theme and icon font CSS:

```html
<link rel="stylesheet" href="/node_modules/@arpadroid/ui/dist/themes/default/default.min.css" />
<link rel="stylesheet" href="/node_modules/@arpadroid/ui/dist/material-symbols/outlined.css" />
```

Then use the registered elements declaratively:

```html
<arpa-button icon="settings" variant="primary">Settings</arpa-button>

<arpa-dialog open title="Confirm action">
    <arpa-zone name="content">Confirm the change?</arpa-zone>
    <arpa-zone name="actions">
        <arpa-button variant="secondary">Cancel</arpa-button>
        <arpa-button variant="primary">Confirm</arpa-button>
    </arpa-zone>
</arpa-dialog>
```

The root entry also exports the JavaScript classes:

```javascript
import { ArpaElement, Button, Dialog } from '@arpadroid/ui';

customElements.whenDefined('arpa-button').then(() => {
    const button = document.querySelector('arpa-button');
    console.log(button instanceof Button); // true
});

console.log(ArpaElement.name);
console.log(Dialog.name);
```

For applications that do not use a bundler, the published bundle can be loaded directly from the package directory:

```html
<script type="module" src="/node_modules/@arpadroid/ui/dist/arpadroid-ui.js"></script>
```

## Package Surface

| Entry or asset                              | Purpose                                                          |
| ------------------------------------------- | ---------------------------------------------------------------- |
| `@arpadroid/ui`                             | Registers the public elements and exports classes and helpers    |
| `@arpadroid/ui/arpadroid.config`            | Arpadroid build configuration for tools that consume UI projects |
| `dist/@types/types.compiled.d.ts`           | TypeScript entry selected by the package `exports` map           |
| `custom-elements.json`                      | Custom Elements Manifest for editor and tooling integrations     |
| `dist/themes/default/default.min.css`       | Default theme, including component styles                        |
| `dist/themes/dark/dark.min.css`             | Dark theme additions                                             |
| `dist/themes/mobile/mobile.min.css`         | Mobile theme additions                                           |
| `dist/i18n/en.json` and `dist/i18n/es.json` | Component locale assets                                          |
| `dist/material-symbols/`                    | Material Symbols CSS and font files                              |

The package is ESM-only (`"type": "module"`). It intentionally has no CommonJS entry and no command-line interface.

The root also exports property, rendering, sanitization, zone, and template helpers. Use named imports from `@arpadroid/ui` instead of importing internal `src/` paths.

## Core Model

### ArpaElement

`ArpaElement` is a browser `HTMLElement` subclass. It provides:

- Configuration merging and camel-case/dashed attribute access
- A render lifecycle for initialization, template rendering, node creation, and completion
- Original-child-content capture and reinsertion
- Named node registration and dynamic node spawning
- Zone discovery and author-content placement
- Method binding and callback resolution
- I18n helper methods
- DOM batching through the shared `DomBatcherTool`
- Promise-based readiness through `promise`, `onNodesReady()`, `onRendered()`, and `waitFor...` methods

Common overridable hooks include:

- `getDefaultConfig(config)`
- `$preInitialize()`
- `$initialize()`
- `$initializeProperties()`
- `$initializeNodes()`
- `$renderTemplate()`
- `$onConnected()`
- `$onAttributeChanged(name, oldValue, newValue)`
- `$onContentSet()`
- `$onZonePlaced(zone, container, children)`
- `$onRendered()`
- `$canRender()`
- `$onDestroy()`

Component configuration defaults are merged with constructor configuration and exposed through `getConfig()`. Runtime attributes are read by `getProp()` and `hasProp()` and take precedence where implemented by those helpers. Attribute names use dashed form for camel-case configuration names.

### ArpaNode

`<arpa-node>` is a template-time declaration. It captures its author children, registers a named node with its nearest `ArpaElement`, renders the configured tag, and replaces itself with the rendered node.

A node configuration can define:

- `name`
- `tag`
- `attr`
- `zoneName`
- `canRender`
- `childNodes`
- `defer`
- `hasZone`

Rendered nodes are available from the parent element through `getNode(name)`. Components can create or update configured nodes with `setNode()`, `spawnNode()`, and `editNode()`.

### ArpaZone

`<arpa-zone name="...">` marks author-provided content for a named zone target. The zone waits for its parent `ArpaElement` to create its nodes, finds a node or descendant with the matching `zone` attribute, and moves the captured children into that target before removing itself.

A zone must have a `name`. Zone targeting can be refined with `zone-target` on the target node or `child-target` on the `<arpa-zone>`.

### Templates

Templates can be supplied through the component configuration or as `<template>` children with a `template-type`. Supported template modes include `content`, `add`, `prepend`, `append`, `list-item`, and `view`.

The template helpers export the lower-level operations used by the base class, including `renderTemplate`, `processTemplate`, `applyTemplate`, and `spawnNode`.

## Portal and Fragment

### ArpaFragment

`ArpaFragment` is registered as `<arpa-frag>` and extends `ArpaNode`. It uses the special node tag `fragment`, so it does not add a wrapper element around the node's rendered children.

Use it when an `ArpaElement` needs to emit several siblings from a named node while preserving the usual node lifecycle, configuration, and zone behavior:

```html
<status-panel>
    <arpa-frag name="details">
        <p>First detail</p>
        <p>Second detail</p>
    </arpa-frag>
</status-panel>
```

The `name` is still required by the inherited node behavior. `ArpaFragment` registers its resulting fragment nodes with the nearest `ArpaElement` just like `ArpaNode`.

### ArpaPortal

`ArpaPortal` is registered as `<arpa-portal>`. It provides responsive DOM relocation without cloning the source elements.

```html
<div class="desktop-toolbar" portal="responsive-actions">
    <arpa-button>Export</arpa-button>
    <arpa-button>Share</arpa-button>
</div>

<arpa-portal name="responsive-actions" max-width="720">
    <template>
        <div class="mobile-toolbar-header">Actions</div>
    </template>
</arpa-portal>
```

The portal uses the following attributes:

| Attribute   | Behavior                                                                  |
| ----------- | ------------------------------------------------------------------------- |
| `name`      | Selects all document elements whose `portal` attribute has the same value |
| `min-width` | Activates the portal at or above the numeric viewport width               |
| `max-width` | Activates the portal at or below the numeric viewport width               |

At least one of `min-width` or `max-width` is required. They are combined into one `matchMedia` query. When the query matches, the portal:

1. Creates a hidden `.portal-placeholder` immediately after each matching source element on first initialization.
2. Moves the source elements, its direct children, and its `<template>` contents into `<arpa-portal>`.
3. Reapplies the parent `ArpaElement` template listeners to the relocated content.
4. Emits `connect` with the moved `elements` and `childNodes`.

When the query stops matching, the portal emits `disconnect`, restores each source element before its placeholder, and removes its portal-only direct children from the current DOM. The original element objects are preserved, including their state and event listeners.

The portal resolves its parent `ArpaElement` directly or through a containing `ArpaZone`, waits for that element's readiness before moving content, and removes the media-query listener when disconnected.

## Creating a Component

Use `@arpadroid/tools` to register an element and override the base hooks rather than reimplementing the lifecycle.

```javascript
import { ArpaElement } from '@arpadroid/ui';
import { defineCustomElement } from '@arpadroid/tools';

class StatusPanel extends ArpaElement {
    getDefaultConfig() {
        return super.getDefaultConfig({
            className: 'statusPanel'
        });
    }

    getTemplateVars() {
        return {
            title: this.getProp('title') || 'Status'
        };
    }

    $renderTemplate() {
        return String.raw`
            <header class="statusPanel__title">{title}</header>
            <arpa-node name="content"></arpa-node>
            <arpa-node name="actions"></arpa-node>
        `;
    }
}

defineCustomElement('status-panel', StatusPanel);
```

```html
<status-panel title="Release status">
    <arpa-zone name="content">
        <p>Checks passed.</p>
    </arpa-zone>
    <arpa-zone name="actions">
        <arpa-button>Details</arpa-button>
    </arpa-zone>
</status-panel>
```

## Zones and Nodes

Nodes and zones solve separate problems:

- Nodes declare the component-owned structure that is created during rendering.
- Zones are temporary author-side containers that route supplied children into those nodes.
- The parent `ArpaElement` keeps the resulting rendered nodes in `nodes` and their configuration in `nodesConfig`.
- Both nodes and zones await component readiness; authors do not need to manually schedule content placement around `connectedCallback()`.

If a named target is not present, the zone remains unresolved and can be observed through the exported `LOST_ZONES` implementation only by importing internal module code. Consumer applications should keep zone names aligned with component templates and nodes.

## Components

Importing the root entry registers these public element tags:

| Export             | Custom element      | Role                                    |
| ------------------ | ------------------- | --------------------------------------- |
| `ArpaElement`      | `arpa-element`      | Shared base element and generic element |
| `ArpaNode`         | `arpa-node`         | Named render node declaration           |
| `ArpaZone`         | `arpa-zone`         | Author-content projection               |
| `ArpaFragment`     | `arpa-frag`         | Fragment helper                         |
| `ArpaPortal`       | `arpa-portal`       | Alternate content container             |
| `Button`           | `arpa-button`       | Standard action button                  |
| `IconButton`       | `icon-button`       | Compact icon action                     |
| `DarkModeButton`   | `dark-mode-button`  | Dark-mode control                       |
| `Icon`             | `arpa-icon`         | Material Symbol renderer                |
| `Image`            | `arpa-image`        | Responsive/lazy image component         |
| `TruncateText`     | `truncate-text`     | Expandable or constrained text          |
| `Tooltip`          | `arpa-tooltip`      | Tooltip content                         |
| `DropArea`         | `drop-area`         | Drag-and-drop/file target               |
| `Pager`            | `arpa-pager`        | Pagination controls                     |
| `Dialog`           | `arpa-dialog`       | Base dialog                             |
| `Dialogs`          | `arpa-dialogs`      | Dialog collection/manager               |
| `ConfirmDialog`    | `confirm-dialog`    | Confirmation dialog                     |
| `DeleteDialog`     | `delete-dialog`     | Delete confirmation dialog              |
| `CircularSpinner`  | `circular-spinner`  | Indeterminate circular indicator        |
| `CircularProgress` | `circular-progress` | Circular progress indicator             |
| `LinearProgress`   | `linear-progress`   | Linear progress indicator               |

`InputCombo` is also exported as a JavaScript class. It is not registered as a standalone custom element by this package.

Component-specific configuration types are exported from the root declarations where declared. The custom-elements manifest is the authoritative tooling-oriented inventory of attributes, methods, events, and slots.

## Themes and Assets

The package publishes three generated CSS bundles:

```html
<link rel="stylesheet" href="/node_modules/@arpadroid/ui/dist/themes/default/default.min.css" />
<link rel="stylesheet" href="/node_modules/@arpadroid/ui/dist/themes/dark/dark.min.css" />
<link rel="stylesheet" href="/node_modules/@arpadroid/ui/dist/themes/mobile/mobile.min.css" />
```

Load the default bundle first. Dark and mobile are additional generated theme bundles. Theme source is organized under `src/themes/` by configuration, variables, element styles, utilities, and fonts.

Component style files use the component's folder and the generated theme name, for example `button.default.css`. CSS generation is owned by the Arpadroid build system, so consumers should load generated `dist/themes/` files rather than importing source CSS.

Material Symbols can be loaded from the copied package assets or directly from the runtime dependency:

```html
<link rel="stylesheet" href="/node_modules/@arpadroid/ui/dist/material-symbols/outlined.css" />
```

Rounded and sharp font variants are included as `rounded.css` and `sharp.css` under the same directory.

## Internationalization

The root bundle calls `I18n.getInstance()` from `@arpadroid/i18n`. Components can use the base helpers:

```javascript
const text = element.i18nText('labels.save');
const markup = element.i18n('labels.save', { name: 'Project' });
```

`i18nText()` returns translated text through the component's `i18nKey` base. `i18n()` returns `<i18n-text>` markup when a translation exists and first honors a matching component attribute or config value.

Use `@arpadroid/i18n` to configure locale paths, available locales, and initialization. The UI package publishes `dist/i18n/en.json` and `dist/i18n/es.json`; loading them remains an application configuration concern.

## TypeScript

The package's `exports` map selects `dist/@types/types.compiled.d.ts` for TypeScript consumers.

```typescript
import { ArpaElement, Button, Dialog, ArpaElementConfigType, ButtonConfigType } from '@arpadroid/ui';

const config: ArpaElementConfigType = {
    className: 'statusPanel',
    renderOnConnected: true
};

class StatusPanel extends ArpaElement {
    getDefaultConfig(): ArpaElementConfigType {
        return super.getDefaultConfig(config);
    }
}

const button = document.querySelector('arpa-button') as Button;
const buttonConfig: ButtonConfigType = { variant: 'primary', icon: 'settings' };
const dialog = new Dialog();
```

Use an application module resolution mode that understands package `exports` (`NodeNext` or `Bundler`) and include DOM libraries.

## Side Effects

Importing `@arpadroid/ui` is not side-effect free. The root import initializes `@arpadroid/i18n` and loads component modules that register their custom elements. `sideEffects` is therefore intentionally `true`, and bundlers should preserve the root import even when only the registration behavior is desired.

```javascript
import '@arpadroid/ui';
```

After registration, use the standard Custom Elements API when timing matters:

```javascript
await customElements.whenDefined('arpa-dialog');
```

## Browser Requirements

The runtime uses browser APIs including custom elements, templates, DOM fragments, shadow-free DOM queries, observers, and `HTMLElement` construction. It does not provide polyfills. Server-side code should not import the root browser bundle without a compatible DOM environment.

The current components are intended for evergreen desktop and mobile browsers. The package does not declare a generated browserslist compatibility matrix.

## Development

```bash
npm ci
npm run clean
npm run build
npm run check:types
npm run lint
npm test
```

Other useful commands:

```bash
npm run dev       # watch build and Storybook
npm run watch     # watch build
npm run test:jest # Jest only
npm run build:manifest
```

`prepublishOnly` runs the release build, type, lint, and test gates against the installed package environment. Generated publication content is in `dist/`; tests, stories, and fixtures should not be included in the tarball.

The `@arpadroid/module` entry in this repository is a local development dependency. It is not a runtime or peer dependency of the published UI package.

## Contributing

Open an [issue](https://github.com/arpadroid/ui/issues/new) describing the proposed behavior before submitting a pull request. Bug reports are welcome at the same location.

## License

MIT License - see [LICENSE](LICENSE) for details.
