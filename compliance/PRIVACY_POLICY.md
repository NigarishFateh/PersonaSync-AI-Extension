# Privacy Policy for PersonaSync AI

**Effective Date:** February 18, 2026

## 1. Introduction
PersonaSync AI ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, and safeguard your information when you use our Chrome Extension.

## 2. Data Collection and Usage
PersonaSync AI is designed with a "Local-First" philosophy. Most of your data stays on your device.

### 2.1 Personality Analysis Data
- **What we collect:** The extension analyzes your sent messages on supported platforms (WhatsApp, Discord, Google Chat, Instagram) to create a local "Digital Twin" profile.
- **How we use it:** This data is used solely to generate reply suggestions that match your communication style.
- **Storage:** This data is stored locally on your device using Chrome's `storage.local` and `unlimitedStorage` APIs. It is NOT uploaded to our servers.

### 2.2 AI Generation
- **What we collect:** To generate replies, the extension sends the current conversation context (recent messages) to the AI provider you have configured (e.g., Groq, Google Gemini, OpenRouter).
- **How we use it:** The AI provider processes this text to generate a suggested reply.
- **Data Retention:** We do not store your conversation history on our servers. Your data is subject to the privacy policies of the AI provider you choose to use.

### 2.3 Settings and Preferences
- **What we collect:** Your configuration (e.g., tone preference, API keys, enabled platforms).
- **How we use it:** To provide a customized experience across your devices.
- **Storage:** These settings are stored in Chrome's `storage.sync` (encrypted by Google) and `storage.local`.

## 3. Data Protection
- **No Third-Party Selling:** We never sell, rent, or trade your personal data to third parties.
- **Encryption:** We encourage users to use secure, private API keys. The extension never hardcodes your keys.

## 4. User Control
- **Data Deletion:** You can clear all learned personality data and settings directly from the extension's Dashboard.
- **Disabling Analysis:** You can disable data collection for specific chats or platforms at any time.

## 5. Permissions
The extension requires the following permissions:
- `storage`: To save your preferences.
- `unlimitedStorage`: To store the locally learned personality model.
- `host_permissions`: To interact with messaging platforms (WhatsApp, Discord, etc.) as requested by the user.

## 6. Contact Us
If you have any questions about this Privacy Policy, please contact us at privacy@personasync.ai.
