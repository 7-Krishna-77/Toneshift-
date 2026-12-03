<div align="center">

# ⚡ ToneShift
### **Shift the tone without losing your point.**

[![100% Client-Side](https://img.shields.io/badge/Runtime-100%25%20Client--Side-0ea5e9?style=for-the-badge&logo=javascript&logoColor=white)](#)
[![Zero API Keys](https://img.shields.io/badge/API%20Keys-None%20Required-10b981?style=for-the-badge&logo=shield&logoColor=white)](#)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero%20%7C%20Vanilla%20Stack-6366f1?style=for-the-badge&logo=html5&logoColor=white)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](#)

*A zero-dependency, offline-first communication assistant that transforms rough drafts into clear, domain-calibrated messages—complete with risk analysis, quick tweaks, and live JSON inspection.*

[✨ Quick Start](#-quick-start) • [🧠 How the Local Engine Works](#-how-the-local-engine-works) • [🎛️ Interactive Feature Guide](#️-interactive-feature-guide) • [⌨️ Shortcuts](#️-keyboard-shortcuts) • [📦 JSON Schema](#-json-output-schema)

</div>

---

## 🎯 Why ToneShift?

Writing sensitive emails, setting boundaries, or pushing back on scope creep often stalls because you either sound **too blunt** or **too apologetic**. Most rewriting tools require cloud APIs, leak private drafts, or add latency.

**ToneShift** runs **100% locally in your browser** using plain HTML5, CSS3, and Vanilla JavaScript (`ToneShiftEngine` + `ToneShiftApp`):
* 🔒 **Private by Design:** Drafts, reply threads, and attached screenshots never leave browser memory.
* ⚡ **Instant & Deterministic:** Zero network latency, rate limits, or token costs.
* 🧩 **Context-Aware:** Adapts framing based on your **Domain**, **Reply-To Context**, and **Screenshot metadata**.

---

## 🏗️ Modular Architecture

Even when bundled into a single portable `index.html` for instant previewing, the codebase is cleanly separated into distinct layers:

```text
ToneShift/
├── index.html       # Semantic HTML5 shell, accessible ARIA controls, and glassmorphic layout
├── styles.css       # Deep navy & tech-blue design tokens, Day/Night themes, responsive grid
├── engine.js        # ToneShiftEngine: intent parser, core-ask extractor & template synthesizer
└── app.js           # ToneShiftApp: state management, drag-and-drop validation, tweaks & JSON sync
