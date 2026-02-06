# AI Provider Migration Guide

## Overview
PersonaSync AI has been upgraded to support **multiple free-tier hosted LLM APIs** instead of local Ollama models.

## Supported Providers

### ⭐ Primary Providers (Free Tier)

1. **Groq** (Recommended - Fastest)
   - Models: LLaMA 3.1, Mixtral
   - Speed: Very Fast
   - Free API Key: https://console.groq.com

2. **Google Gemini** (Good Alternative)
   - Models: Gemini 1.5 Flash, Gemini 1.5 Pro
   - Speed: Fast
   - Free API Key: https://makersuite.google.com/app/apikey

3. **OpenRouter** (Best for Free Models)
   - Models: LLaMA 3.1 (free), Mistral 7B (free)
   - Speed: Medium
   - Free API Key: https://openrouter.ai/keys

4. **Hugging Face** (Backup)
   - Models: Mistral, LLaMA 2
   - Speed: Slow
   - Free API Key: https://huggingface.co/settings/tokens

## New Architecture

```
Chrome Extension
       ↓
AIClient (Multi-Provider)
       ↓
┌──────────┬──────────┬──────────┬──────────┐
│   Groq   │  Gemini  │OpenRouter│Hugging F │
└──────────┴──────────┴──────────┴──────────┘
```

## Key Features

### ✅ Automatic Fallback
If primary provider fails, automatically tries next provider

### ✅ Provider Rotation
Distribute requests across providers to maximize free tier

### ✅ Smart Model Selection
Each provider offers different models with speed/quality tradeoffs

## Setup Instructions

### 1. Get API Keys

**Groq (Recommended First)**
```
1. Visit https://console.groq.com
2. Sign up (free)
3. Create API key
4. Copy key
```

**Google Gemini**
```
1. Visit https://makersuite.google.com/app/apikey
2. Sign in with Google
3. Create API key
4. Copy key
```

**OpenRouter**
```
1. Visit https://openrouter.ai/keys
2. Sign up (free)
3. Create API key
4. Copy key
```

### 2. Configure Extension

```
1. Click PersonaSync AI extension icon
2. Go to Settings tab
3. Click "Configure AI Providers"
4. Paste API keys for each provider
5. Select provider priority order
6. Save settings
```

### 3. Select Model

```
1. Open extension popup
2. Select model from dropdown
   - Format: "Provider: Model (speed)"
   - Example: "Groq: llama-3.1-8b-instant (very-fast)"
3. Test with sample message
```

## Migration from Ollama

### Old Setup (Ollama)
```javascript
// Required local Ollama installation
// Models run on user's machine
// No API keys needed
// Limited by local resources
```

### New Setup (Multi-Provider)
```javascript
// No local installation
// Models run on provider servers
// Free API keys required
// Unlimited by local resources
```

## File Changes

### New Files
- `src/core/ai/AIClient.js` - Multi-provider AI client

### Removed Files
- `src/core/ai/OllamaClient.js` - Old Ollama-only client

### Updated Files
- `src/popup/popup.html` - Load AIClient instead of OllamaClient
- `src/popup/popup.js` - Use AIClient API
- `src/core/ai/ReplyService.js` - Call AIClient methods

## API Usage & Limits

### Free Tier Limits (Approximate)

| Provider | Requests/Day | Tokens/Request | Speed |
|----------|--------------|----------------|-------|
| **Groq** | ~14,400 | 60 | Very Fast |
| **Gemini** | ~1,500 | 60 | Fast |
| **OpenRouter** | ~200 | 60 | Medium |
| **Hugging Face** | ~1,000 | 60 | Slow |

### Smart Usage Strategy

1. **Primary**: Groq (fastest, highest limit)
2. **Fallback**: Gemini (good speed, decent limit)
3. **Backup**: OpenRouter (free models)
4. **Emergency**: Hugging Face (when others exhausted)

## Cost Optimization

### Token Reduction
- Keep prompts concise
- Limit context window
- Use shorter models when possible

### Request Batching
- Group similar requests
- Cache common responses
- Avoid redundant calls

### Provider Rotation
- Distribute load across providers
- Monitor usage per provider
- Switch when approaching limits

## Troubleshooting

### "No API Keys" Error
```
Solution: Add at least one API key in settings
```

### "All providers failed" Error
```
Possible causes:
1. All API keys invalid/expired
2. All providers rate-limited
3. Network connectivity issue

Solution:
1. Verify API keys are correct
2. Wait for rate limit reset
3. Check internet connection
```

### Slow Response Times
```
Solution: Switch to faster provider (Groq or Gemini)
```

### Rate Limit Exceeded
```
Solution: 
1. Add more providers
2. Reduce reply frequency
3. Wait for limit reset (usually 24 hours)
```

## Best Practices

### For MVP/Testing
- Use Groq as primary
- Add Gemini as fallback
- Test with low message volume

### For Production
- Configure all 4 providers
- Implement usage tracking
- Monitor rate limits
- Consider paid tier for high volume

### For Privacy
- API keys stored locally only
- No data sent to PersonaSync servers
- Direct provider communication
- Encrypted local storage

## Future Enhancements

- [ ] Usage analytics dashboard
- [ ] Automatic provider rotation
- [ ] Cost tracking per provider
- [ ] Custom provider support
- [ ] Paid tier integration

---

**Migration Date**: February 6, 2026  
**Status**: ✅ Ready for Implementation  
**Breaking Changes**: Yes (requires API keys)
