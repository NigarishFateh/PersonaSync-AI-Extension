# Permission Justification for PersonaSync AI

Chrome Web Store reviews require a clear explanation for every permission requested in the `manifest.json`.

## 1. `storage`
**Justification:** Required to save user preferences, such as preferred AI models, tone settings, and operational modes (manual vs. auto-send). This ensures a consistent user experience when the extension or browser is restarted.

## 2. `unlimitedStorage`
**Justification:** The extension builds a complex local model of the user's communication style (the "Digital Twin"). This model includes historical frequency of phrases, length preferences, and stylistic traits. This data can grow beyond the standard 5MB storage limit, necessitating `unlimitedStorage` to prevent data loss or model corruption.

## 3. Host Permissions (`https://*.whatsapp.com/*`, `https://*.discord.com/*`, etc.)
**Justification:** PersonaSync AI functions as a content script that integrates directly into the UI of messaging platforms. We require these permissions to:
1.  Read incoming messages to provide context to the AI.
2.  Analyze sent messages (locally) to learn the user's style.
3.  Inject the "Syncing" UI and suggested replies into the chat input fields.
Access is limited strictly to the platforms the user intends to use for persona synchronization.

## 4. `web_accessible_resources`
**Justification:** Used to load auxiliary scripts (like the MutationObserver) and CSS themes (like the Discord-specific layout fixes) into the context of the messaging web page. This is necessary for the extension's UI to render and function correctly within the host site's DOM.
