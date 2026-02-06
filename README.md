# PersonaSync AI
> **Authentic Cross-Platform Smart Auto-Replies**

PersonaSync AI is a cutting-edge Chrome Extension designed to harmonize your digital communication. It passively monitors your incoming messages, learns your unique writing style, and generates human-like suggestions across multiple messaging platforms.

---

## 🌟 Key Features

### 🧠 Personality Engine
*   **Linguistic Fingerprinting**: Analyzes sentence structure, emoji frequency, and slang usage.
*   **Behavioral Averaging**: Builds a consistent style profile from your chat history.
*   **Vector Modeling**: Uses numerical stylometry to replicate your voice accurately.

### 🎭 Humanization Layer (Anti-Detection)
*   **Typing Simulation**: Realistic delays, thinking pauses, and simulated backspaces.
*   **Probabilistic Emojis**: Automatically adds emojis that match your frequency habits.
*   **Controlled Imperfections**: Optional minor typos and relaxed casing for authentic casual chats.

### 🌐 Cross-Platform Support
*   ✅ **WhatsApp Web**
*   ✅ **Discord Web**
*   ✅ **Google Chat**
*   ✅ **Instagram DMs**

### 🔒 Privacy-First Architecture
*   **Local Processing**: All chat history and personality profiles stay in your browser's IndexedDB.
*   **No Central Server**: We don't host your data; indices stay on your device.
*   **Encrypted Export**: Securely back up your personality model locally.

---

## 🚀 Quick Start

### 📦 Installation
1.  Clone this repository.
2.  Open Chrome/Edge and navigate to `chrome://extensions/`.
3.  Enable **Developer mode**.
4.  Click **Load unpacked** and select the extension folder.

### 🔑 Configuration
1.  Pin the extension and open the popup.
2.  **AI Provider**: Connect your preferred free-tier API (Groq, Gemini, or OpenRouter).
3.  **Approval Mode**: Choose between `Auto-Send` (fast) or `Manual` (review).
4.  **Learning**: The extension will start learning as you chat naturally.

---

## 🛠️ High-Level Architecture

```mermaid
graph TD
    A[Messaging Platforms] -->|DOM Mutation| B(Message Parser)
    B --> C{Personality Engine}
    C -->|Vector Data| D[Reply Generation]
    D --> E[AI Prompt Injection]
    E --> F[Humanization Layer]
    F --> G[DOM Simulator]
    G -->|Keyboard Events| A
```

---

## ⚖️ Ethical Constraints & Risks
*   **Anti-Bot Heuristics**: Our humanization layer is designed to bypass standard automation detection.
*   **Privacy Guardrails**: Whitelisted external requests prevent data leakage.
*   **Platform Risks**: Use responsibly. Automation exists in a gray zone of platform Terms of Service.

---

## 📝 Roadmap
- [x] **Phase 1**: MVP with WhatsApp Support
- [x] **Phase 2**: Personality Vectorization Engine
- [x] **Phase 3**: Multi-Platform Support (Discord, IG, GChat)
- [x] **Phase 4**: Humanization & Anti-Detection Layer
- [ ] **Phase 5**: Mood-based Response Tuning (Coming Soon)

---

## 📄 License
For personal and educational use only. Respect the privacy of those you communicate with.

**Version**: 1.1.0  
**Engine**: PersonaSync AI Distributed Vectorizer  
**Status**: Stable / High-Fidelity
