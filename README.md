<div align="center">

<img src="public/Logo.jpg" width="120" height="120" alt="Portfolio Logo" />

# Kadari Arjun Reddy Portfolio

My portfolio site: the AI products I've built, how they work, and what I measured.

<p>

![Next.js](https://img.shields.io/badge/Next.js-black?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-purple?style=for-the-badge&logo=framer)
![MIT License](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)

</p>

<p>
<a href="https://arjun-portfolio-tawny.vercel.app/">🌐 Live Website</a> •
<a href="https://www.linkedin.com/in/arjunreddykadari">LinkedIn</a> •
<a href="mailto:arjunreddykadari89@gmail.com">Email</a>
</p>

</div>

---

# About

I build AI apps that show their sources, so the site works the same way. Numbers link to where they
came from, every skill is tagged with the project it was used in, and each project has a page that
covers the problem, the design, the results, and what it doesn't do yet.

---

# Features

- An intro that answers "who is arjun reddy?" token by token, with citations. It plays once, and it
  runs in CSS, so nobody waits for JavaScript
- A page for each project at `/en/work/<project>`, with design decisions, results, and limits
- The same question asked by two people in EnterpriseIQ, using results recorded from the live demo
- A skills list you can filter by the project or job where each one was used
- An AI assistant that answers questions about my work
- Three.js hyperspace hero, light and dark themes, and reduced-motion support
- Link previews, sitemap, and structured data for search engines

All of the text lives in `contents/en.json` and `dictionaries/en.json`.

---

# AI Assistant

The chat assistant at `/api/chat` answers visitor questions about my projects, stack, and experience.

It runs in two modes:

- **With `ANTHROPIC_API_KEY` set**, questions go to Claude, grounded in a knowledge base built from
  `contents/en.json` so answers stay factual.
- **Without a key**, a keyword-matched responder in `lib/portfolio-knowledge.ts` answers from the
  same content. No setup, no cost, no dead input box.

To enable the Claude-backed mode, add `ANTHROPIC_API_KEY` to your Vercel project environment
variables (or a local `.env.local`) and redeploy. See `.env.example`.

---

# Tech Stack

### Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS

### Animation

- Framer Motion
- Three.js
- Lenis

### Deployment

- Vercel. Set `NEXT_PUBLIC_SITE_URL` when the domain changes, so link previews and the sitemap follow.

---

# Live Demo

🌐 **https://arjun-portfolio-tawny.vercel.app/**

---

<div align="center">

Built by **Kadari Arjun Reddy**

</div>
