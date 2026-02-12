# Elite v1.2.0 - Quick Reference Card

## 🎨 Color Quick Reference

```css
/* Primary Actions */
--primary-600: #4F46E5
--secondary-600: #8B5CF6

/* Backgrounds */
--glass-bg: rgba(255, 255, 255, 0.7)
--neutral-50: #F8FAFC

/* Text */
--neutral-900: #0F172A  /* Headings */
--neutral-700: #334155  /* Body */
--neutral-600: #475569  /* Secondary */

/* Status */
--success-600: #059669
--error-600: #DC2626
--warning-600: #D97706
```

---

## 🧩 Common Patterns

### Card
```html
<div class="section-card">
  <h2 class="section-title">Title</h2>
  <!-- content -->
</div>
```

### Button
```html
<button class="action-btn primary">Click Me</button>
<button class="action-btn secondary">Cancel</button>
```

### Toggle
```html
<label class="switch">
  <input type="checkbox" checked>
  <span class="slider"></span>
</label>
```

### Slider
```html
<input type="range" class="premium-range" min="0" max="100" value="50">
```

### Pill
```html
<div class="pill-container">
  <div class="phrase-pill">Tag</div>
</div>
```

---

## 🎯 Spacing Scale

```
4px   → var(--space-1)
8px   → var(--space-2)
12px  → var(--space-3)
16px  → var(--space-4)
20px  → var(--space-5)
24px  → var(--space-6)
32px  → var(--space-8)
```

---

## 📐 Border Radius

```
6px    → var(--radius-sm)
8px    → var(--radius-md)
12px   → var(--radius-lg)
16px   → var(--radius-xl)
9999px → var(--radius-full)
```

---

## 🌑 Shadows

```css
--shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05)
--shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1)
--shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1)
--shadow-xl: 0 20px 25px -5px rgba(0, 0, 0, 0.1)
```

---

## ✨ Common Animations

```css
/* Fade In */
animation: fadeIn 0.4s ease;

/* Hover Lift */
transform: translateY(-2px);
box-shadow: 0 6px 24px rgba(79, 70, 229, 0.4);

/* Scale */
transform: scale(1.1);

/* Breathe */
animation: breathe 2s ease-in-out infinite;
```

---

## 🎭 Gradient Patterns

```css
/* Primary Gradient */
background: linear-gradient(135deg, var(--primary-600), var(--secondary-600));

/* Text Gradient */
background: linear-gradient(135deg, var(--neutral-900), var(--primary-600));
-webkit-background-clip: text;
background-clip: text;
-webkit-text-fill-color: transparent;

/* Pulse Gradient */
background: linear-gradient(90deg, 
  var(--primary-600) 0%, 
  var(--secondary-600) 50%, 
  var(--primary-600) 100%);
background-size: 200% 100%;
animation: pulse-flow 3s ease-in-out infinite;
```

---

## 🎨 Glassmorphism Template

```css
.glass-element {
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  border-radius: 16px;
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}
```

---

## 📱 Grid Layouts

```css
/* Stats Grid (3 columns) */
.status-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

/* Platform Grid (4 columns) */
.platforms-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

/* Mode Grid (5 columns) */
.modes-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
}
```

---

## 🎯 Typography Scale

```css
h1: 28px, weight 800
h2: 24px, weight 700
h3: 15px, weight 700
body: 14px, weight 400-600
small: 12px, weight 600
tiny: 10-11px, weight 600-700
```

---

## ⚡ Transition Timing

```css
/* Standard */
transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);

/* Fast */
transition: all 0.2s ease;

/* Slow */
transition: all 0.5s cubic-bezier(0.4, 0, 0.2, 1);
```

---

## 🎪 Hover State Template

```css
.element {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.element:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}
```

---

## 🔍 Focus State Template

```css
.input:focus {
  outline: none;
  border-color: var(--primary-600);
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
}
```

---

## 📋 Checklist for New Components

- [ ] Use CSS variables for colors
- [ ] Apply glassmorphism where appropriate
- [ ] Add hover states with lift effect
- [ ] Include focus states for accessibility
- [ ] Use cubic-bezier for transitions
- [ ] Apply appropriate border radius
- [ ] Add box-shadow for depth
- [ ] Test on different backgrounds
- [ ] Ensure responsive behavior
- [ ] Verify contrast ratios

---

## 🚀 Quick Start

1. **Import the stylesheet**
   ```html
   <link rel="stylesheet" href="popup.css">
   ```

2. **Add background blobs**
   ```html
   <div class="bg-blobs">
     <div class="blob blob-1"></div>
     <div class="blob blob-2"></div>
     <div class="blob blob-3"></div>
   </div>
   ```

3. **Wrap in container**
   ```html
   <div class="extension-container">
     <!-- Your content -->
   </div>
   ```

4. **Use components**
   - Cards: `.section-card`
   - Buttons: `.action-btn.primary`
   - Forms: `.form-select`, `.premium-range`
   - Pills: `.phrase-pill`

---

**Version**: 1.2.0 Elite  
**Design System**: Glassmorphic Premium
