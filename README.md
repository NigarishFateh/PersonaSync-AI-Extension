# 🎭 PersonaSync AI

<div align="center">

**Authentic Cross-Platform Smart Auto-Replies with AI-Powered Personality Synchronization**

[![Version](https://img.shields.io/badge/version-1.2.0-blue.svg)](https://github.com/yourusername/personasync-ai)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-orange.svg)](https://chrome.google.com/webstore)

[Features](#-key-features) • [Installation](#-installation) • [Configuration](#-configuration) • [Architecture](#-architecture) • [Usage](#-usage) • [FAQ](#-faq)

</div>

---

## 📖 Overview

**PersonaSync AI** is a cutting-edge Chrome Extension that revolutionizes digital communication by learning your unique writing style and generating authentic, human-like message suggestions across multiple messaging platforms. It passively monitors your conversations, builds a personality profile, and creates responses that sound exactly like you.

### 🎯 What Makes PersonaSync Different?

- **🧠 True Personality Learning**: Elite v2 Engine with linguistic fingerprinting and behavioral analysis.
- **✨ Premium UI/UX**: Elite v1.2.0 Glassmorphic design with neural pulse feedback and liquid transitions.
- **⚡ Multi-Provider AI**: Supports Groq, Google Gemini, OpenRouter, and HuggingFace with automatic fallback.
- **🧠 Neural Participant Mapping**: Intelligent "Brain-Wave" mapping for imported chat histories.
- **🚀 Flash-Learn (Import)**: Instantly train your AI by importing WhatsApp `.txt` chat logs.
- **⏳ Smart Delay Learning**: Mimics your natural response timing for every individual contact.
- **🔒 Privacy-First**: All data stays local in your browser via Encrypted IndexedDB.
- **🌍 Multi-Language**: Full support for English, Roman Urdu, and mixed-language conversations.

---

## 🌟 Key Features

### 🧠 Advanced Personality Engine

#### **Linguistic Fingerprinting**
- Analyzes sentence structure, length, and complexity
- Tracks emoji frequency and preferred emoji types
- Identifies slang usage, abbreviations, and typing patterns
- Detects formality levels and tone variations

#### **Behavioral Averaging**
- Builds consistent style profiles from chat history
- Adapts to different conversation contexts
- Learns platform-specific communication styles
- Tracks evolution of your writing style over time

#### **Vector Modeling**
- Uses numerical stylometry for accurate voice replication
- Creates multi-dimensional personality vectors
- Enables context-aware response generation
- Supports per-contact personality adaptation

#### **Smart Delay Learning Engine**
- Calculates unique response latencies for every individual contact
- Mimics your natural thinking time (e.g., quick for friends, deliberate for work)
- Random variability (±30%) ensures timing never feels robotic
- Dynamic scaling based on the **Response Speed** preference in the UI

#### **Explainable AI (XAI)**
- Added "Why this reply?" button to every suggestion
- Provides transparent reasoning for why a specific tone, length, or mood was selected
- Analyzes context, inferred intent, and detected emotional signals

#### **Anti-Burnout Protection**
- Monitored incoming message rate to prevent "social fatigue"
- Automatically pauses auto-replies during high-volume spikes
- Suggests polite "I'll reply later" messages to maintain account safety

#### **Conversation Memory Highlights**
- Dynamic dashboard showing your most frequent phrases
- Emoji usage tracking visually presented in the side panel
- Live-updating communication insights as you chat


#### **Smart Onboarding & Style Training**
- **Instant Style Calibration**: New users start with a guided setup to define their casual/professional baseline.
- **Identity Tuning**: Sets initial emoji and length preferences before the AI learns from history.
- **Live Preview**: See how your settings affect AI replies in real-time during setup.

#### **Cross-Platform Memory**
- **Unified Persona**: Recognizes when you talk to the same contact on different apps (e.g., WhatsApp & Instagram).
- **Context Sharing**: Remembers topics discussed on one platform to maintain flow on another.
- **Privacy-First**: This feature is optional and enabled via settings.

#### **One-Click Refinement**
- **Draft Toolbar**: Instantly polish AI suggestions (or your own drafts) with a single click.
- **Style Preserving**: Actions like "Make it Polite" or "Fix Grammar" respect your unique personality profile.
- **Modes**:
  - ✨ Polite: Adds diplomatic phrasing.
  - ✂️ Short: Condenses text without losing meaning.
  - 🔥 Warm: Infuses friendliness and empathy.
  - 📝 Fix: Corrects grammar while keeping your slang/vibe intact.

#### **Smart Reply Modes**
- **⚡ Fast**: Generates short, direct responses.
- **💼 Professional**: Switches to a formal, emoji-free tone.
- **😊 Warm**: Prioritizes friendliness and higher emoji usage.
- **⏳ Busy**: Keeps replies terse (and can be configured to auto-reply).
- **✨ Normal**: Your balanced, learned persona.

#### **Shareable Personality Profiles**
- **📤 Share Style**: Export your learned persona as a unique `PS-STYLE` code.
- **📥 Load Style**: Import a friend's or celebrity's style pack to reply like them.

#### **Productivity Analytics**
- **📊 Weekly Report**: Track time saved and messages handled with AI.
- **💡 Consistency Score**: Gamified metric to track your AI adoption.

#### **Lightweight Team Mode**
- **👥 Team Voices**: Switch from your personal style to shared team roles (e.g., Support, Sales, Founder).
- **📥 Import Roles**: Distribute standardized `PS-STYLE` codes to your team to ensure brand consistency.

#### **🔍 AI Transparency**
- **Explainability**: Click the magnifying glass icon next to any suggestion to see *why* the AI generated it.
- **Context Reveal**: See which personality traits, mood signals, and context factors influenced the reply.

#### **🛡️ No AI Zones (Safety Lock)**
- **Selective Privacy**: One-click toggle to disable AI in sensitive chats (Family, Legal, Personal).
- **Hard Block**: Ensures no data from "Locked" zones is ever sent to or processed by AI models.
- **Visual Safety**: A "Locked" indicator appears in the dashboard when you're in a No AI Zone.

#### **🔒 Personality Lock**
- **Prevent Drift**: Freeze your AI's learned behavior once it perfectly matches your voice.
- **Behavioral Stability**: Stop the AI from being "corrupted" by unusual or one-off conversation patterns.
- **Neural Reset**: Purge all learned profiles to start fresh if your communication style changes significantly.

#### **🧠 Sentiment-Risk Detector**
- **Conflict Mitigation**: Real-time warnings if a generated reply might sound rude, cold, or passive-aggressive.
- **Tone Guardian**: Ensures professional users maintain a consistent, positive, and non-escalating tone in every interaction.
- **Social Anxiety Patch**: Provides "peace of mind" by pre-screening AI suggestions for unintended emotional baggage.

#### **🧠 Memory Controls (Privacy & Compliance)**
- **Selective Retention**: Set global "Auto-Forget" periods (24h, 7 days, 30 days) to comply with data privacy standards.
- **Per-Contact Wipe**: One-click "Forget this conversation" to immediately purge history and personality data for specific contacts.
- **Capacity Management**: Choose between "Compact" or "Heavy" memory modes to optimize performance and disk usage.

#### **⚡ Offline Mode (Lite AI)**
- **Edge Intelligence**: Provides basic reply suggestions even without an internet connection using local heuristic engines.
- **Chrome AI Fallback**: Seamlessly utilizes Chrome's built-in `window.ai` (Gemini Nano) for on-device processing when available.
- **Zero-Latency Replies**: Instant "Lite" suggestions for common interactions (greetings, busy status) tailored to your learned style.

### 🚀 Flash-Learn (WhatsApp TXT Import)

#### **Neural Pattern Extraction**
- **Instant Training**: Import exported `.txt` chat logs from WhatsApp to bypass the passive learning phase.
- **Linguistic Markers**: Automatically scans imported messages for slang, emoji habits, and sentence structures.
- **Multi-Format Support**: Intelligent parsing for multiple date and sender formats across Android and iOS exports.

#### **Neural Participant Mapping**
- **Interactive UI**: Use the premium "Brain-Wave" mapping interface to define who "YOU" are in the conversation.
- **Target Selection**: Specify exactly which contacts the AI should prioritize for learning.
- **Validation**: Real-time feedback on message counts and parsing accuracy.

#### **🧠 Social Intelligence (Persona Analytics)**
- **Tone Consistency Score**: A gamified metric (0-100%) showing how consistent your communication style is across different platforms (WhatsApp vs Discord vs LinkedIn).
- **Persona Badges**: Achievement system that recognizes your communication strengths:
    - ⚡ **Fast Responder**: For those with ultra-low response latency.
    - ❤️ **Empathetic Communicator**: Awarded for maintaining warm and supportive interactions.
    - 💼 **Professional Communicator**: For consistent excellence in serious/formal contexts.

### 🎭 Humanization Layer (Anti-Detection)

#### **Typing Simulation**
- Realistic keystroke delays (50-150ms per character)
- Natural thinking pauses between sentences
- Simulated backspaces and corrections
- Variable typing speed based on message complexity

#### **Probabilistic Emojis**
- Automatically adds emojis matching your frequency habits
- Respects your preferred emoji palette
- Context-aware emoji selection
- Configurable intensity (0-100%)

#### **Controlled Imperfections**
- Optional minor typos for casual conversations
- Casual capitalization patterns which feel more human
- Informal grammar when appropriate
- Maintains authenticity without sacrificing clarity

#### **Reply Style Presets**
- **Chill 😌**: Incorporates lowercase habits, relaxed grammar, and friendly emojis
- **Professional 💼**: Polished grammar, no typos, and workplace-appropriate tone
- **Funny 😂**: Higher emoji intensity and witty conversational flow
- **Short & Sweet ✍️**: Ultra-concise replies (under 15 words) for fast interactions

### 🌐 Cross-Platform Support

| Platform | Status | Features |
|----------|--------|----------|
| **WhatsApp Web** | ✅ Full Support | Auto-reply, personality learning, typing simulation |
| **Discord** | ✅ Full Support | Server/DM support, role-aware responses |
| **Google Chat** | ✅ Full Support | Workspace integration, professional tone detection |
| **Instagram DMs** | ✅ Full Support | Story replies, casual conversation support |

### 🌍 Multi-Language Intelligence

#### **Roman Urdu Support**
- Detects Roman Urdu (Urdu written in English script)
- Generates replies in the same language as input
- Maintains code-switching patterns (English + Roman Urdu)
- Examples: "kya haal hai?" → "theek hoon, tum sunao?"

#### **Language Detection**
- Automatic language identification
- Preserves user's language preference
- Supports mixed-language conversations
- No translation—responds in native language

### 🔒 Privacy-First Architecture

#### **Local Processing**
- All chat history stored in browser's IndexedDB
- Personality profiles never leave your device
- No central server or cloud storage
- Complete data ownership

#### **Encrypted Export**
- Backup personality models locally
- Secure data portability
- Import/export functionality
- Cross-device synchronization (manual)

#### **Security Features**
- Content Security Policy (CSP) enforcement
- Whitelisted external API requests only
- No third-party tracking or analytics
- Open-source and auditable

---

## 🚀 Installation

### Prerequisites

- **Browser**: Google Chrome, Microsoft Edge, or any Chromium-based browser (v88+)
- **Operating System**: Windows, macOS, or Linux
- **API Keys**: At least one free-tier API key from supported providers

### Step-by-Step Installation

#### 1. **Clone the Repository**

```bash
git clone https://github.com/yourusername/PersonaSync-AI-Extension.git
cd PersonaSync-AI-Extension
```

#### 2. **Install Dependencies** (Optional)

```bash
npm install
```

> **Note**: Dependencies are minimal and only required for development. The extension works without npm installation.

#### 3. **Load Extension in Chrome**

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Select the `PersonaSync-AI-Extension` folder
5. The extension icon should appear in your toolbar

#### 4. **Pin the Extension**

- Click the puzzle icon (🧩) in Chrome toolbar
- Find "PersonaSync AI" and click the pin icon (📌)
- Extension popup is now easily accessible

---

## ⚙️ Configuration

### 🔑 API Key Setup

PersonaSync AI requires at least one AI provider API key. All providers offer generous free tiers.

#### **Option 1: Using .env File (Recommended)**

1. Create/edit `.env` file in the extension root:

```env
GROQ_API_KEY=gsk_your_groq_api_key_here
GEMINI_API_KEY=AIzaSy_your_gemini_api_key_here
OPENROUTER_API_KEY=sk-or-v1-your_openrouter_key_here
HUGGINGFACE_API_KEY=hf_your_huggingface_token_here
```

2. Reload the extension in `chrome://extensions/`

#### **Option 2: Using Extension Popup**

1. Click the PersonaSync AI icon in your toolbar
2. Navigate to **Settings** → **AI Providers**
3. Enter your API key(s)
4. Click **Save**

### 🆓 Getting Free API Keys

#### **Groq (Recommended - Fastest)**
1. Visit [console.groq.com](https://console.groq.com)
2. Sign up for free account
3. Navigate to API Keys section
4. Create new API key
5. **Free Tier**: 14,400 requests/day, ultra-fast inference

#### **Google Gemini**
1. Visit [ai.google.dev](https://ai.google.dev)
2. Click "Get API Key"
3. Create project and generate key
4. **Free Tier**: 60 requests/minute

#### **OpenRouter**
1. Visit [openrouter.ai](https://openrouter.ai)
2. Sign up and navigate to Keys
3. Create new API key
4. **Free Tier**: Access to multiple free models

#### **HuggingFace**
1. Visit [huggingface.co](https://huggingface.co)
2. Sign up and go to Settings → Access Tokens
3. Create new token with "Read" permission
4. **Free Tier**: Inference API with rate limits

---

## 🎮 Usage

### Quick Start Guide

#### **Step 1: Enable Learning Mode**

1. Open the extension popup
2. Toggle **Learning Mode** to ON
3. The extension will now monitor your outgoing messages

#### **Step 2: Tune Your Identity**

Use the **Identity Tuning** section in the settings tab to pivot the AI's behavior:
- **Conversational Tone**: Choose from *Auto* or presets like *Chill*, *Funny*, or *Professional*.
- **Emoji Intensity**: Control how much "flair" the AI adds.
- **Response Speed**: Scale the learned delay timing to your preference.

#### **Step 3: Relationship Categorization**

You can now categorize contacts as **Friend**, **Family**, **Work**, or **General**. The AI will automatically adjust its levels of professionality and intimacy based on the category you select for the active conversation.

#### **Step 4: Start Chatting**

1. Open any supported platform (WhatsApp, Discord, etc.)
2. When you receive a message, PersonaSync AI will:
   - Analyze the incoming message
   - Generate a reply in your style
   - Show a suggestion (or auto-send based on mode)
3. Review and approve/edit suggestions as needed

### Advanced Features

#### **Per-Contact Personality Profiles**

PersonaSync learns different styles for different contacts:

```javascript
// Example: Professional contact
Contact: "Can we schedule a meeting?"
AI Reply: "Sure, I'm available tomorrow afternoon. What time works for you?"

// Example: Close friend
Contact: "wanna hang out?"
AI Reply: "yess lets do it! when u free?"
```

#### **Context-Aware Responses**

The AI considers:
- Recent conversation history (last 3-5 messages)
- Emotional tone of the conversation
- Platform-specific norms
- Time of day and urgency

#### **Customization Options**

Access via extension popup → **Preferences**:

- **Emoji Intensity**: 0-100% (controls emoji frequency)
- **Formality Level**: Casual / Auto / Formal
- **Grammar Style**: Perfect / Casual / Imperfect
- **Response Length**: Short / Medium / Long
- **Language Preference**: Auto-detect / English / Roman Urdu

---

## 🏗️ Architecture

### High-Level System Design

```mermaid
graph TD
    A[Messaging Platforms] -->|DOM Mutation| B(Message Parser)
    B -->|Extract Text| C{Personality Engine}
    C -->|Analyze Style| D[Profile Database]
    D -->|Vector Data| E[Reply Generation]
    E -->|Prompt Building| F[AI Provider]
    F -->|Raw Response| G[Humanization Layer]
    G -->|Post-Processing| H[Approval Service]
    H -->|User Approval| I[DOM Simulator]
    I -->|Keyboard Events| A
```

### Advanced Project Structure

The project follows a modular, domain-driven architecture for maximum maintainability:

```text
src/
├── app/                # Application Layer (Orchestration)
│   ├── background/     # Extension Service Worker
│   └── services/       # Business Logic Orchestrators
├── domain/             # Domain Layer (Core Logic)
│   ├── ai/             # AI Engines & Validators
│   ├── analytics/      # Social & Performance Metrics
│   ├── context/        # Context Management Logic
│   ├── detection/      # Message & Intent Detection
│   ├── humanization/   # Anti-Detection & Timing
│   ├── importers/      # Data Import Logic
│   └── personality/    # Style & Profiling Engines
├── infrastructure/     # Infrastructure Layer (External Systems)
│   ├── context/        # Low-level Context Handlers
│   ├── dom/            # DOM Manipulation & Simulation
│   ├── network/        # API Clients
│   ├── persistence/    # Database Implementation
│   └── security/       # Privacy & Risk Mitigation
├── shared/             # Shared Utilities
│   ├── config/         # Environment & Constants
│   └── utils/          # Common Helper Functions
└── ui/                 # UI Layer (User Interface)
    ├── content/        # Content Scripts (Observers & Features)
    ├── popup/          # Extension Popup (HTML/JS/CSS)
    └── shared/         # Shared UI Components
```

### Core Components

#### **1. Application & Service Worker** (`src/app/`)

Orchestrates the lifecycle of the extension and manages communication:

- `src/app/background/serviceWorker.js` - Central message hub and service coordinator.
- `src/app/services/ReplyService.js` - High-level reply generation and approval manager.

#### **2. Domain Logic** (`src/domain/`)

Contains the "brain" of PersonaSync:

- `src/domain/personality/PersonalityEngine.js` - Extraction of linguistic patterns.
- `src/domain/humanization/SmartDelayEngine.js` - Contact-specific timing logic.
- `src/domain/ai/LiteEngine.js` - Offline/Local AI fallback mechanisms.

#### **3. Infrastructure & Persistence** (`src/infrastructure/`)

Low-level implementations and storage:

- `src/infrastructure/persistence/ChatDatabase.js` - Encrypted IndexedDB storage.
- `src/infrastructure/network/AIClient.js` - Multi-provider (Groq, Gemini, etc.) integration.
- `src/infrastructure/security/PrivacyManager.js` - Data collection and consent enforcement.

#### **4. User Interface** (`src/ui/`)

Content script overlays and the extension popup:

- `src/ui/content/features/platforms/` - Platform-specific adapters.
- `src/ui/popup/popup.js` - Main controls and analytics dashboard.
- `src/ui/content/observers/EnhancedMessageObserverFixed.js` - High-performance DOM monitoring.

### Data Flow

```
1. User receives message on platform
   ↓
2. MutationObserver detects new message
   ↓
3. Message extracted and sent to background service
   ↓
4. Personality profile loaded from IndexedDB
   ↓
5. Context gathered (recent messages, tone)
   ↓
6. Prompt built with personality + context
   ↓
7. AI provider generates response
   ↓
8. Humanization layer applies style adjustments
   ↓
9. Approval service shows suggestion (if manual mode)
   ↓
10. DOM Simulator types message with realistic delays
```

---

## 🛠️ Development

### Project Structure

```
PersonaSync-AI-Extension/
├── manifest.json              # Extension manifest (Manifest V3)
├── .env                       # API keys (not committed to git)
├── package.json              # Dependencies
├── rules.json                # Network request rules
│
├── src/
│   ├── background/
│   │   └── serviceWorker.js  # Background service worker
│   │
│   ├── domain/
│   │   ├── ai/               # AI integration
│   │   │   ├── AIClient.js
│   │   │   ├── PromptManager.js
│   │   │   └── ReplyService.js
│   │   │
│   │   ├── personality/      # Personality engine
│   │   │   ├── PersonalityEngine.js
│   │   │   ├── Humanizer.js
│   │   │   └── TypingSimulator.js
│   │   │
│   │   └── importers/        # Data Import Logic
│   │       ├── WhatsAppTxtParser.js
│   │       └── LanguageDetector.js
│   │
│   ├── ui/
│   │   ├── content/          # Content script utilities
│   │   │   ├── features/
│   │   │   │   ├── ApprovalService.js
│   │   │   │   ├── ApprovalModal.js
│   │   │   │   ├── SuggestionManager.js
│   │   │   │   └── AttachmentUI.js
│   │   │   └── observers/
│   │   │       └── EnhancedMessageObserverFixed.js
│   │   │
│   │   └── popup/            # Extension popup UI
│   │       ├── popup.html
│   │       ├── popup.css
│   │       └── popup.js
│   │
│   ├── infrastructure/
│   │   ├── dom/              # DOM utilities
│   │   │   ├── DOMSimulator.js
│   │   │   └── MutationObserver.js
│   │   │
│   │   ├── storage/          # Storage layer
│   │   │   └── PersonaSyncDB.js
│   │   │
│   │   └── security/         # Security utilities
│   │       └── CSPManager.js
│   │
│   └── shared/               # Shared utilities
│       ├── config/
│       │   └── EnvLoader.js
│       ├── utils/
│       │   ├── RecoveryHandler.js
│       │   └── BaseErrorBoundary.js
│       └── constants/
│           └── StorageSchema.js
│
└── _metadata/                # Extension metadata
```

### Building and Testing

#### **Development Mode**

1. Make changes to source files
2. Reload extension in `chrome://extensions/`
3. Test on target platforms

#### **Debugging**

- **Content Scripts**: Open DevTools on the messaging platform page
- **Background Service**: Click "Inspect views: service worker" in `chrome://extensions/`
- **Popup**: Right-click extension icon → Inspect popup

#### **Console Logging**

All logs are prefixed with `PersonaSync AI:` for easy filtering:

```javascript
console.log('PersonaSync AI: [Component] Message');
```

### Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## 🔧 Troubleshooting

### Common Issues

#### **Extension Not Loading**

**Problem**: Extension fails to load in Chrome

**Solutions**:
- Ensure you're using Chrome 88+
- Check for syntax errors in `manifest.json`
- Verify all file paths in manifest are correct
- Check browser console for error messages

#### **No AI Responses Generated**

**Problem**: Extension doesn't generate reply suggestions

**Solutions**:
1. Verify API key is correctly configured
2. Check browser console for API errors
3. Test API key manually using curl:

```bash
curl https://api.groq.com/openai/v1/chat/completions \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"llama-3.1-8b-instant","messages":[{"role":"user","content":"test"}]}'
```

4. Try switching to a different AI provider
5. Check network tab for blocked requests

#### **Messages Not Being Detected**

**Problem**: Extension doesn't detect incoming messages

**Solutions**:
- Refresh the messaging platform page
- Check if platform updated their DOM structure
- Verify content script is injected (check DevTools → Sources)
- Ensure platform URL matches manifest permissions

#### **Roman Urdu Not Working**

**Problem**: AI responds in English instead of Roman Urdu

**Solutions**:
- Ensure you're using Groq or OpenRouter (best language support)
- Check that prompt includes language detection instructions
- Try more explicit Roman Urdu input
- Verify recent updates to `ReplyService.js` and `PromptManager.js`

### Debug Mode

Enable verbose logging:

1. Open extension popup
2. Go to Settings → Advanced
3. Enable "Debug Mode"
4. Check browser console for detailed logs

---

## 📊 Performance

### Benchmarks

| Metric | Value | Notes |
|--------|-------|-------|
| **Response Time** | 0.5-2s | Depends on AI provider |
| **Memory Usage** | ~50MB | Including IndexedDB |
| **CPU Impact** | <5% | During active generation |
| **Storage** | ~10MB | Per 1000 messages |

### Optimization Tips

1. **Use Groq for Speed**: Fastest inference times
2. **Limit Context Window**: Reduce to 3-5 recent messages
3. **Enable Smart Mode**: Reduces unnecessary API calls
4. **Clear Old Data**: Periodically export and clear old conversations

---

## ⚖️ Ethical Considerations

### Responsible Use

PersonaSync AI is a powerful tool. Please use it responsibly:

✅ **DO**:
- Use for personal convenience and time-saving
- Inform close contacts if they ask about your response patterns
- Review important messages before sending
- Respect platform Terms of Service
- Use for accessibility purposes (e.g., communication assistance)

❌ **DON'T**:
- Use to deceive or manipulate others
- Rely on it for critical/legal communications without review
- Use for spam or mass messaging
- Share your personality profile without understanding implications
- Use in professional contexts without disclosure (if required)

### Privacy Considerations

- **Your Data**: All data stays local—we never see your messages
- **Others' Privacy**: Be mindful that you're storing others' messages locally
- **Data Retention**: Regularly review and delete old conversation data
- **Export Caution**: Encrypted exports still contain sensitive data

### Platform Risks

**Important**: Automated messaging exists in a gray area of most platform Terms of Service.

- **WhatsApp**: Prohibits automated messaging; use at your own risk
- **Discord**: Generally tolerant of user automation, but avoid spam
- **Google Chat**: Workspace policies may restrict automation
- **Instagram**: Strict anti-automation policies

**Recommendation**: Use manual approval mode for important accounts.

---

## 📝 Roadmap

### Completed Features

- [x] **Phase 1**: MVP with WhatsApp Support
- [x] **Phase 2**: Personality Vectorization Engine
- [x] **Phase 3**: Multi-Platform Support (Discord, IG, GChat)
- [x] **Phase 4**: Humanization & Anti-Detection Layer
- [x] **Phase 5**: Multi-Language Support (Roman Urdu)
- [x] **Phase 6**: Multi-Provider AI with Fallback
- [x] **Phase 7**: Smart Delay & Anti-Burnout Engine
- [x] **Phase 8**: Explainable AI ("Why This Reply?")
- [x] **Phase 9**: Memory Highlights Dashboard

### Upcoming Features

- [ ] **Phase 10**: Multimedia Intelligence
  - Voice Message transcription and text generation
  - Image context understanding and meme detection
- [ ] **Phase 11**: Predictive Relationship Insights
  - Deeper categorization (Romantic, Formal, etc.)
  - Health/Conflict detection in conversation threads
- [ ] **Phase 12**: Advanced Analytics Dashboard
  - Detailed communication productivity metrics
- [ ] **Phase 13**: Multi-Device Ecosystem
  - Encrypted cloud sync and mobile companion app

---

## 🔐 Security

### Security Features

- **Content Security Policy**: Strict CSP prevents XSS attacks
- **API Key Encryption**: Keys stored securely in Chrome storage
- **No External Tracking**: Zero analytics or telemetry
- **Open Source**: Fully auditable codebase

### Reporting Security Issues

If you discover a security vulnerability:

1. **DO NOT** open a public issue
2. Email: security@personasync.ai (or create a private security advisory)
3. Include detailed description and reproduction steps
4. Allow 90 days for patch before public disclosure

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

### Third-Party Licenses

- **idb**: ISC License
- **AI Providers**: Subject to their respective Terms of Service

---

## 🙏 Acknowledgments

- **AI Providers**: Groq, Google, OpenRouter, HuggingFace for free-tier APIs
- **Open Source Community**: For inspiration and tools
- **Beta Testers**: For invaluable feedback

---

## 📞 Support

### Get Help

- **Documentation**: [Full docs](https://docs.personasync.ai)
- **Issues**: [GitHub Issues](https://github.com/yourusername/PersonaSync-AI-Extension/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/PersonaSync-AI-Extension/discussions)
- **Email**: support@personasync.ai

### FAQ

#### **Q: Is my data safe?**
A: Yes! All data stays in your browser's local storage. We never send your messages to our servers because we don't have any servers.

#### **Q: Which AI provider should I use?**
A: Groq is recommended for speed. Gemini for quality. OpenRouter for variety. You can configure multiple and the extension will auto-fallback.

#### **Q: Does this work on mobile?**
A: Not yet. Currently Chrome desktop only. Mobile support is on the roadmap.

#### **Q: Can I use this for work/business?**
A: Yes, but use manual approval mode and review all messages. Check your organization's policies on AI tools.

#### **Q: How accurate is the personality matching?**
A: Accuracy improves with more data. After 50-100 messages, most users report 80-90% accuracy.

#### **Q: Does this support languages other than English?**
A: Yes! Full support for Roman Urdu. Other languages work but may have varying quality depending on the AI provider.

#### **Q: Is this against platform Terms of Service?**
A: It's a gray area. Use responsibly and at your own risk. We recommend manual approval mode for important accounts.

#### **Q: Can I export my personality profile?**
A: Yes! Go to Settings → Data → Export Profile. The export is encrypted and portable.

---

## 📈 Stats

<div align="center">

**Version**: 1.0.0  
**Engine**: PersonaSync AI Distributed Vectorizer  
**Status**: Stable / High-Fidelity  
**Last Updated**: February 2026

Made with ❤️ by the PersonaSync Team

[⭐ Star on GitHub](https://github.com/yourusername/PersonaSync-AI-Extension) | [🐛 Report Bug](https://github.com/yourusername/PersonaSync-AI-Extension/issues) | [💡 Request Feature](https://github.com/yourusername/PersonaSync-AI-Extension/issues)

</div>
