# PersonaSync AI Extension

AI-powered persona synchronization across messaging platforms. Automatically generates contextual replies that match your unique writing style.

## 🚀 Features

- **Multi-Platform Support**: WhatsApp, Discord, Instagram, Google Chat
- **Personality Learning**: Analyzes your messaging patterns to replicate your style
- **AI-Powered Replies**: Uses local Ollama models for intelligent response generation
- **Privacy-First**: All data stays local - no external servers
- **Manual Approval Mode**: Review and edit suggestions before sending
- **Risk Mitigation**: Built-in safeguards to prevent bot detection
- **Typing Simulation**: Human-like typing patterns with realistic delays

## 📋 Prerequisites

- **Chrome/Edge Browser** (Manifest V3 compatible)
- **Free API Key** from at least one provider:
  - [Groq](https://console.groq.com) (Recommended - Fastest)
  - [Google Gemini](https://makersuite.google.com/app/apikey) (Good alternative)
  - [OpenRouter](https://openrouter.ai/keys) (Free models)
  - [Hugging Face](https://huggingface.co/settings/tokens) (Backup)

## 🛠️ Installation

### 1. Get Free API Key(s)
```bash
# Choose at least one provider:

# Groq (Recommended)
Visit: https://console.groq.com
Sign up → Create API Key → Copy

# Google Gemini
Visit: https://makersuite.google.com/app/apikey
Sign in → Create API Key → Copy

# OpenRouter
Visit: https://openrouter.ai/keys
Sign up → Create API Key → Copy
```

### 2. Install Extension
1. Clone this repository
2. Open Chrome/Edge and navigate to `chrome://extensions/`
3. Enable **Developer mode**
4. Click **Load unpacked**
5. Select the extension directory

### 3. Configure
1. Click the extension icon
2. Go to Settings → AI Providers
3. Paste your API key(s)
4. Select preferred model
5. Configure approval mode (auto-send or manual)
6. Enable platforms you want to use

## 📁 Project Structure

```
src/
├── auditing/          # Activity logging
├── background/        # Service worker
├── core/              # Business logic & AI
│   ├── ai/           # Ollama client, prompts, reply generation
│   ├── content/      # Message observation
│   └── personality/  # Behavior analysis & typing simulation
├── features/          # User-facing features
│   ├── chat/         # Chat automation
│   │   └── platforms/ # Platform-specific implementations
│   └── privacy/      # Privacy controls
├── infrastructure/    # Low-level utilities
│   ├── dom/          # DOM manipulation
│   ├── security/     # Privacy & risk mitigation
│   └── storage/      # IndexedDB wrapper
├── popup/            # Extension UI
├── shared/           # Cross-cutting utilities
└── tests/            # Test suite
```

## 🎯 How It Works

1. **Message Detection**: Monitors incoming messages on supported platforms
2. **Context Analysis**: Retrieves conversation history and analyzes emotional tone
3. **Personality Matching**: Applies your learned writing style
4. **AI Generation**: Creates contextual reply using free cloud AI (Groq/Gemini/OpenRouter)
5. **Approval** (optional): Shows suggestion for review
6. **Human Simulation**: Types response with realistic delays and patterns

## ⚙️ Configuration

### Approval Modes
- **Auto-send**: Automatically sends AI-generated replies
- **Manual**: Review and edit before sending
- **Smart**: Auto-send for simple messages, manual for complex ones

### Privacy Settings
- **Master Switch**: Enable/disable all AI features
- **Data Collection**: Control conversation history storage
- **Encryption**: Optional local encryption for stored data

### Risk Mitigation
- **Rate Limiting**: Max replies per hour/conversation
- **Random Delays**: Human-like response timing
- **Non-reply Chance**: Occasionally skip messages
- **Burst Detection**: Prevents rapid-fire responses

## 🔒 Privacy & Security

- ✅ **API Keys Stored Locally**: Never sent to PersonaSync servers
- ✅ **Direct Provider Communication**: Extension talks directly to AI providers
- ✅ **No PersonaSync Servers**: We don't run any backend servers
- ✅ **Local Storage Only**: Chat history stored in IndexedDB on your device
- ✅ **Optional Encryption**: XOR-based encryption for stored messages
- ✅ **Transparent Logging**: Full audit trail of AI actions
- ⚠️ **Cloud AI Processing**: Messages sent to chosen AI provider (Groq/Gemini/etc)
  - Choose providers you trust
  - Review provider privacy policies
  - API keys give you direct control

## 🧪 Testing

```bash
# Run regression tests
# Open Chrome DevTools Console on any supported platform
# Tests are available in src/tests/regressionTests.js
```

## 📝 Development

### Adding a New Platform

1. Create `src/features/chat/platforms/YourPlatform.js`
2. Implement platform-specific selectors and logic
3. Add platform entry to `manifest.json` content_scripts
4. Update `src/features/chat/PlatformDetector.js`

### Module Pattern

All modules use IIFE pattern for universal accessibility:

```javascript
(function () {
    'use strict';
    
    class YourService {
        // Implementation
    }
    
    const globalScope = (typeof self !== 'undefined' && 
        self.constructor.name === 'ServiceWorkerGlobalScope')
        ? self : (typeof window !== 'undefined' ? window : globalThis);
    
    if (globalScope) {
        globalScope.PersonaSyncYourService = YourService;
    }
})();
```

## 🐛 Troubleshooting

### AI Provider Connection Issues
```bash
# Verify API key is correct
1. Check for typos in API key
2. Ensure key hasn't expired
3. Try generating new key from provider

# Test API connection
1. Open extension popup
2. Check AI status indicator
3. Try test message generation
```

### Extension Not Working
1. Check browser console for errors
2. Verify at least one API key is configured
3. Ensure platform is enabled in settings
4. Check privacy master switch is ON

### Messages Not Sending
1. Verify approval mode setting
2. Check risk mitigation limits
3. Review browser console for errors
4. Ensure DOM selectors are up to date

### Rate Limit Errors
1. Add additional AI providers
2. Wait for rate limit reset (usually 24 hours)
3. Reduce message frequency
4. Consider upgrading to paid tier

## 📄 License

This project is for educational and personal use only.

## 🤝 Contributing

Contributions welcome! Please follow the established architecture patterns and coding style.

## ⚠️ Disclaimer

This extension is for personal use only. Use responsibly and in accordance with platform terms of service. The developers are not responsible for any account restrictions or bans resulting from use of this extension.

## 🔗 Links

- [Groq API](https://console.groq.com) - Fast, free LLM API
- [Google Gemini](https://makersuite.google.com) - Google's AI platform
- [OpenRouter](https://openrouter.ai) - Multi-model API aggregator
- [Hugging Face](https://huggingface.co) - Open-source AI models
- [Chrome Extensions Documentation](https://developer.chrome.com/docs/extensions/)
- [Manifest V3 Migration Guide](https://developer.chrome.com/docs/extensions/mv3/intro/)

---

**Version**: 1.0.0  
**Architecture**: Layered + Feature-based  
**Module System**: IIFE with global namespace
