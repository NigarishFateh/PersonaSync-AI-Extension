# PersonaSync AI: Bot Logic & Message Flow Documentation

This document outlines the end-to-end technical flow (the "flo") of the PersonaSync AI bot, from detecting a message on a platform like WhatsApp or Discord to generating and delivering a personality-aligned reply.

---

## 🏗️ High-Level Architecture
The bot operates using a **Distributed Intelligence Model**, splitting work between the browser **Content Script** (DOM interaction) and the **Background/Service Worker** (AI orchestration and personality logic).

---

## 🔄 The Execution Flow ("Flo")

### 1. Detection Phase (The Observer)
*   **Component**: `EnhancedMessageObserverFixed.js`
*   **Mechanism**: A persistent observer runs in the context of the chat page.
*   **Action**: 
    - Uses `MutationObserver` to watch for new DOM elements.
    - Employs a **Polling Fallback** (every 2000ms) to ensure messages aren't missed during background tab activity.
    - Filters nodes using platform-specific CSS selectors (e.g., `[role="row"]` for Google Chat, `div.message-in` for WhatsApp).
    - **Fingerprinting**: Each message is hashed to prevent duplicate processing.

### 2. Coordination Phase (The Core)
*   **Component**: `PersonaSyncCore.js`
*   **Action**:
    - Acts as the central hub.
    - Receives raw message events from the observer.
    - Triggers the **Initialization Sequence** if not already running (Core, Storage, Personality, Reply).

### 3. Context & Intelligence Phase
*   **Components**: `PersonalityEngine.js`, `ReplyService.js`
*   **Action**:
    - **Baseline Extraction**: Retrieves the user's "Global Personality Profile" (average sentence length, emoji frequency, formality).
    - **Contact Analysis**: Retrieves contact-specific traits (how the user speaks to *this specific* person).
    - **Mood Detection**: Analyzes the last 10 messages to determine if the conversation is "Positive", "Tense", "Formal", etc.
    - **Intent Detection**: Identifies if the incoming message is a "Greeting", "Question", or "Urgent Request".

### 4. Prompt Engineering Phase
*   **Component**: `PromptManager.js`
*   **Action**:
    - **Injection-Safe Prompting**: Wraps user data in XML-like tags (`<incoming_message>`).
    - **Constraint Injection**: Adds strict rules for the AI (e.g., "Use Roman Urdu if detected", "Match emoji intensity at 60%").
    - **Safety Layers**: Applies "Guardrails" based on the user's security level (Loose, Standard, Strict).

### 5. Generation Phase (The AI Client)
*   **Component**: `AIClient.js`
*   **Action**:
    - Connects to the LLM (Groq, Gemini, or OpenRouter).
    - Sends the structured prompt.
    - **Fallbacks**: If the primary AI fails, it switches to a "Lite" model or a context-aware template to ensure a response is always ready.

### 6. Post-Processing & Humanization
*   **Component**: `HumanizationEngine.js`, `SmartDelayEngine.js`
*   **Action**:
    - **Humanization**: Adjusts the AI output to match the user's specific punctuation habits (e.g., lowercase-only, heavy ellipsis usage).
    - **Smart Delay**: Calculates a realistic "Typing Time" based on message length and the user's historic response speed.
    - **Risk Check**: Scans the reply for "Sentiment Risks" (e.g., accidental rudeness or hallucinations).

### 7. Delivery Phase (The Presentation)
*   **Component**: `AttachmentUI.js`, `DOMInjector.js`
*   **Action**:
    - **Approval Workflow**:
        - **Manual Mode**: Injects a sleek preview bubble above the chat input. The user can "Send", "Regenerate", or "Edit".
        - **Auto-Send Mode**: Simulates natural typing patterns and sends the message automatically after the humanized delay.
    - **UI Feedback**: Displays the AI's confidence score and a brief explanation of *why* this specific reply was chosen.

---

## 🛠️ Data Flow Diagram (Mental Map)
1.  **DOM Mutation** → 2. **Observer** → 3. **Background Message** → 4. **Context Retrieval** → 5. **AI Generation** → 6. **Humanization** → 7. **DOM Injection**

---

## 🛡️ Key Safeguards
*   **Context Window Management**: Truncates history to prevent "Token Overflow" and high API costs.
*   **PII Scrubbing**: Automatically hides sensitive info (emails, phones) from the AI provider.
*   **Sanitization**: Prevents "Prompt Injection" attacks where a sender might try to hijack the AI.
