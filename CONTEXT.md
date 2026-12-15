# Portfolio

This context is the personal portfolio website for Fikri Muhammad Abdillah. It presents a selected professional identity, work, and a path for prospective collaborators or employers to make contact. The site is a set of documents at their own URLs; the Opening is the only full-viewport moment, and it is a door into the rest.

## Language

**Portfolio Site**:
The personal website that presents Fikri Muhammad Abdillah through an Opening, a small set of Document Pages, and a Contact Path.
_Avoid_: Personal site, profile website


**Technical Collaborator**:
A peer engineering contributor assessing whether to collaborate through visible technical judgment, craft, and relevant work.
_Avoid_: Recruiter, client

**Technical Profile**:
The capability-led account of Fikri Muhammad Abdillah's technical work, presented on About as the Evidence Ledger. It argues from public material and states each record's limits instead of asserting proficiency.
_Avoid_: Skills list, stack list

**Source Profiles**:
The public accounts the Evidence Ledger cites — public repositories, the LinkedIn profile, and CTFtime — reconciled so each record's claim is traceable.
_Avoid_: Reference links, profile links

**Evidence Record**:
One row of the Evidence Ledger: a capability, its observed evidence, a qualification of what that evidence does not establish, and source links. The sources sit outside the disclosure panel so they stay reachable while it is closed.
_Avoid_: Skill, claim, bullet

**Evidence Ledger**:
About's six-record evidence list, reached through the "Evidence & public sources" disclosure. The first record is open, the records share an exclusive disclosure group, and the whole ledger is native HTML that works without JavaScript.
_Avoid_: Skills table, résumé

**Experimental Showcase**:
A Portfolio Site whose visual system and interaction design visibly demonstrate front-end craft, not merely support the content.
_Avoid_: Decorative portfolio, standard template

**Contact Path**:
The direct outbound route from About to Fikri Muhammad Abdillah's GitHub, LinkedIn, and email. It is a text-first list of ordinary links, not a form.
_Avoid_: Contact form, lead capture

**Visual Impact First**:
A design preference that prioritizes the Experimental Showcase's high-fidelity visual and interactive experience when trade-offs arise.
_Avoid_: Progressive enhancement first

**Opening**:
The home route: a full-viewport dark stage whose subject is the FLAB Mark. The mark is a real button, and only it opens the site: clicking it, or activating it from the keyboard, breaks it into a star cloud, lifts the surface from the opening's dark to the site's paper, and hands over to About. Scrolling and swiping are not gestures here — the held page has nowhere to scroll, so they leave the door shut. When the sculpture cannot run, a static Opening Entry stands in for the mark.
_Avoid_: Hero, landing page, intro

**FLAB Mark**:
The filled `flab` glyph used as the site's mark: the Opening's button face, the Site Rail's home link, and the geometry the sculpture samples its particle targets from.
_Avoid_: Logo, wordmark

**Opening Entry**:
The plain "Open the portfolio" link to About that stands in for the mark when the sculpture cannot run. It is hidden while `html.motion` is present and shown when it is absent — the reduced-motion and no-JavaScript case — or after the two-second fallback if page motion never initializes.
_Avoid_: Fallback button, skip link

**Opening Hold**:
The pre-paint lock that keeps the Opening from scrolling while the mark is unopened. It is applied only when JavaScript runs and motion is allowed; without JavaScript, or under reduced motion, the page is never held.
_Avoid_: Scroll lock, gate

**Loading Screen**:
The Opening's decorative prelude: a star-built `flab` mark that covers the server-rendered SVG until the sculpture's first frame. It never takes the pointer and removes itself without JavaScript, under reduced motion, on a deep link, when the sculpture reports ready, or after a timeout.
_Avoid_: Splash screen, spinner

**Document Page**:
A non-opening route — About, Work, Challenges, or Writing — served at its own URL and rendered as one measured column beside the Site Rail. Each Document Page owns its title, canonical URL, and one visible `h1`.
_Avoid_: Section, panel

**Site Rail**:
The left column shared by every Document Page: the mark as a home link, the four route links with `aria-current` on the current route, and the owner/copyright foot. It is sticky on wide screens and becomes a top bar on narrow ones.
_Avoid_: Fixed header, menu bar, toolbar

**Work Index**:
The `/work/` route: the three public repositories — WordyChain, JMC, and harness-agentic-sdlc — each with a kind label, a short narrative, and a source link.
_Avoid_: Project grid, case studies, project gallery

**Challenge Set**:
The `/challenges/` route: the twenty-two authored CTF challenges across eight events, grouped by event with category and difficulty. The `ctf-challenges` repository is the citation, so the page names the work rather than restating each writeup.
_Avoid_: CTF portfolio, writeup list

**Security-Learning Archive**:
The public cybersecurity repository cited as learning material, spanning cryptography, forensics, reverse engineering, binary exploitation, and smart-contract security. It is explicitly not professional security work or a certification.
_Avoid_: Security experience, security portfolio

**Writeup**:
A published account of solving a challenge, presented at `/writing/[slug]/` by its event, result, and contribution. The site holds the structure and each challenge's approach; the full post with screenshots and listings stays on Medium.
_Avoid_: Blog post, article, note

**Writing Index**:
The `/writing/` route: the latest Writeup as a feature — date, event, title, deck, result, and contribution — followed by an "Inside" list of its Challenge Chapters.
_Avoid_: Blog index, article list

**Challenge Chapter**:
One challenge's anchored section inside a Writeup, carrying its points, deck, approach, figures, and a link to the full Medium post. The Writing Index lists the same chapters as indexed links to their anchors.
_Avoid_: Sub-post, separate article

**Reading Progress**:
The thin line at the top of a Writeup that tracks the article's position in the document. It is decorative, marked `aria-hidden`, and has no transition to remove under reduced motion.
_Avoid_: Progress bar, scroll indicator

**Page Reveal**:
The entrance motion for content lists — Writing Index chapters and a Writeup's Challenge Chapters — which settles each target once it enters the viewport. It exists only when the `.motion` class is present; reduced motion and no-JS render every target in its final state.
_Avoid_: Scroll animation, entrance effect

**Reduced-Motion Alternate**:
The presentation under `prefers-reduced-motion: reduce`: the sculpture is not hydrated, no canvas or Opening Hold is created, the Opening Entry is visible, the Loading Screen removes itself, Page Reveal is absent, and disclosures change state instantly. Content, links, and focus behavior are unchanged.
_Avoid_: Full-motion fallback

**Prototype Route**:
An isolated, `noindex` route — `/constellation/` and `/monolith/` — used to evaluate a visual direction outside the Portfolio Site's navigation. It is not a Document Page and is not part of the shipped route map.
_Avoid_: Experimental page, draft page
