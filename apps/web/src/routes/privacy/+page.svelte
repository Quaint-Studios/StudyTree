<script lang="ts">
  import { resolve } from '$app/paths';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';

  const TOC_ITEMS = [
    { id: 'at-a-glance', label: 'At a glance' },
    { id: 'section-1', label: '1. Who operates StudyTree' },
    { id: 'section-2', label: '2. What StudyTree does not do' },
    { id: 'section-3', label: '3. Information we collect and how we use it' },
    { id: 'section-4', label: '4. Cookies, browser storage, and cookieless analytics' },
    { id: 'section-5', label: '5. Service providers and infrastructure' },
    { id: 'section-6', label: '6. Children\u2019s and youth privacy' },
    { id: 'section-7', label: '7. Data retention and deletion policy' },
    { id: 'section-8', label: '8. Lawful bases and international data transfers (EEA and UK)' },
    { id: 'section-9', label: '9. Your privacy rights' },
    { id: 'section-10', label: '10. Security' },
    { id: 'section-11', label: '11. Legal disclosures' },
    { id: 'section-12', label: '12. Changes to this Privacy Policy and future features' },
    { id: 'section-13', label: '13. Contact us' },
  ] as const;
</script>

<SeoHead
  title="Privacy Policy | StudyTree"
  description="How StudyTree collects, minimizes, retains, and protects learner, parent, and child data with zero ads and zero data selling."
  path="/privacy"
  robots="index, follow"
  image={OG_IMAGES.general}
/>

<article class="legal-doc" aria-labelledby="privacy-heading">
  <header class="legal-header">
    <h1 id="privacy-heading" class="legal-title">Privacy Policy</h1>
    <div class="legal-dates">
      <span>Effective date: December 14, 2026</span>
      <span class="legal-dates__sep" aria-hidden="true">|</span>
      <span>Last updated: December 16, 2026</span>
    </div>
    <p class="legal-intro">
      StudyTree&trade; (<a href={resolve('/')} class="legal-link">studytree.org</a>) is a free
      interactive learning platform operated by Quaint Studios LLC. We collect only the personal
      information needed to run the service, show no advertising, and never sell learner data. This
      Privacy Policy explains what information StudyTree collects, how it is stored and deleted,
      which infrastructure providers help host the site, how we protect children and teenagers, and
      how you can access, export, or erase your information.
    </p>
  </header>

  <nav class="legal-toc" aria-label="Table of contents">
    <h2 class="legal-toc__title">Contents</h2>
    <ol class="legal-toc__list">
      {#each TOC_ITEMS as item (item.id)}
        <li>
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
          <a href={`#${item.id}`} class="legal-toc__link">{item.label}</a>
        </li>
      {/each}
    </ol>
  </nav>

  <section id="at-a-glance" class="legal-section" aria-labelledby="heading-at-a-glance">
    <h2 id="heading-at-a-glance">At a glance</h2>
    <div class="table-scroll" role="region" aria-label="Privacy policy summary table">
      <table class="legal-table legal-table--summary">
        <thead>
          <tr>
            <th scope="col">Topic</th>
            <th scope="col">How StudyTree works</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Operator</th>
            <td>
              Quaint Studios LLC, a for-profit Florida LLC (5004 E Fowler Ave, Ste C #349, Tampa, FL
              33617, United States). StudyTree is not currently a 501(c)(3) nonprofit.
            </td>
          </tr>
          <tr>
            <th scope="row">Cost, ads, and data sales</th>
            <td>
              Free to use. StudyTree runs no ads or ad trackers, performs no behavioral profiling,
              does not sell or share personal data for advertising, processes no payments, and
              offers no user-to-user messaging or public user uploads.
            </td>
          </tr>
          <tr>
            <th scope="row">AI training</th>
            <td>
              We never use your account details, child learning profiles, lesson progress, feedback
              messages, or emails to train or fine-tune artificial intelligence models, and we do
              not send learner data to external AI APIs.
            </td>
          </tr>
          <tr>
            <th scope="row">Guest learning (all ages)</th>
            <td>
              Anyone, including children under 13, can open and practice lessons without an account.
              Guest lesson rounds stay strictly in temporary browser memory and disappear when you
              reload or leave the page.
            </td>
          </tr>
          <tr>
            <th scope="row">Registered accounts and cloud progress</th>
            <td>
              Optional free accounts (for adults 18 and older, and eligible teens ages 13 to 17
              subject to local digital consent ages in the EEA) store your display name, email,
              salted password hash, roles, age band, last sign-in time, Learn hub layout, and
              cloud-synced lesson completion summaries in an isolated per-user learning database.
              Adults 18 and older (outside active child mode) may also start a private plain-text
              feedback thread with StudyTree administrators.
            </td>
          </tr>
          <tr>
            <th scope="row">Parent-managed child learning profiles</th>
            <td>
              Verified adult parents (18 and older) may complete verifiable parental consent to
              create up to 6 under-13 child learning profiles (non-email nickname, preset botanical
              icon and color, and cloud-synced lesson completion summaries) inside the
              parent&rsquo;s isolated database, with instant review, export, and deletion controls.
            </td>
          </tr>
          <tr>
            <th scope="row">Transactional email</th>
            <td>
              Automated emails (no-reply@notify.studytree.org) handle verification, password resets,
              account deletion confirmations, parental consent notices, and opt-in adult feedback
              confirmation and reply notifications through Self-Hosted Plunk (Germany, EU) and
              Amazon SES (US East), with no marketing messages, no open or click tracking pixels, no
              echoed feedback text, and no emails sent to children.
            </td>
          </tr>
          <tr>
            <th scope="row">Analytics</th>
            <td>
              Self-hosted, cookie-free Plausible Community Edition hosted in Germany (EU) by Quaint
              Studios LLC. Blocked completely for accounts under 18, accounts with a missing or
              unreadable age band, active child learning profiles, Stage 1 child-directed lessons
              (including the
              <a href={resolve('/learn/math/subitizing')} class="legal-link">
                Stage 1 Subitizing lesson
              </a>), and all account, family, feedback, authentication, export, and administrative
              pages.
            </td>
          </tr>
          <tr>
            <th scope="row">Deletion and export</th>
            <td>
              Export a JSON copy of your account or child profile data or permanently delete child
              profiles or your full account through
              <a href={resolve('/account')} class="legal-link">Account Settings</a> and
              <a href={resolve('/family')} class="legal-link">Family Settings</a>, or contact
              <!-- eslint-disable svelte/no-navigation-without-resolve -->
              <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
              or
              <a href="tel:+18137733339" class="legal-link">+1 (813) 773-3339</a>.
              <!-- eslint-enable svelte/no-navigation-without-resolve -->
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <section id="section-1" class="legal-section" aria-labelledby="heading-section-1">
    <h2 id="heading-section-1">1. Who operates StudyTree</h2>
    <p>
      StudyTree is operated by Quaint Studios LLC, a Florida limited liability company (<!-- eslint-disable-next-line svelte/no-navigation-without-resolve --><a
        href="https://quaintstudios.com"
        target="_blank"
        rel="noopener"
        class="legal-link"
      >
        quaintstudios.com
      </a>). No third-party operator collects personal information from children on studytree.org;
      only infrastructure service providers acting strictly under Quaint Studios LLC&rsquo;s
      instructions process operational or stored data as listed in Section 5.
    </p>
    <ul>
      <li>
        Mailing address: Quaint Studios LLC, 5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United
        States
      </li>
      <li>
        Privacy requests, parental inquiries, child data removal, and security reports:
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
      </li>
      <li>
        Dedicated business voicemail for privacy and parental inquiries:
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="tel:+18137733339" class="legal-link">+1 (813) 773-3339</a>
      </li>
      <li>
        General inquiries, account help, and legal notices:
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:contact@studytree.org" class="legal-link">contact@studytree.org</a>
      </li>
      <li>Automated transactional email sender: no-reply@notify.studytree.org</li>
    </ul>
    <p>
      Quaint Studios LLC is a for-profit limited liability company and is not a 501(c)(3) tax-exempt
      nonprofit organization. If StudyTree ever transfers stewardship to a separate nonprofit entity
      in the future, we will give at least 30 days&rsquo; advance notice on studytree.org and by
      email to registered account holders, update this Privacy Policy, and give you a clear window
      to export or delete your data before any transfer takes place.
    </p>
  </section>

  <section id="section-2" class="legal-section" aria-labelledby="heading-section-2">
    <h2 id="heading-section-2">2. What StudyTree does not do</h2>
    <ul>
      <li>
        No advertising or behavioral profiling: StudyTree displays no third-party ads, embeds no
        tracking pixels or cross-site beacons, and builds no advertising profiles.
      </li>
      <li>
        No selling or sharing personal data: We never sell personal information or share it for
        cross-context behavioral advertising.
      </li>
      <li>
        No AI training on user or learner data: Quaint Studios LLC will not use your account
        details, child learning profiles, lesson progress, preferences, feedback messages, or email
        correspondence to train, fine-tune, or evaluate artificial intelligence or machine learning
        models, will not authorize any service provider to do so, and does not send learner data to
        third-party runtime AI APIs.
      </li>
      <li>
        No social feeds or public uploads: studytree.org includes no user-to-user chat, comments,
        public learner profiles, public leaderboards, or public user-generated uploads.
      </li>
      <li>
        No payment processing, social login, or precise geolocation: We do not collect payment
        cards, billing addresses, third-party OAuth tokens (such as Google or Apple login), GPS
        location, biometrics, dates of birth, or profile photos.
      </li>
      <li>
        No marketing or promotional emails: Automated emails from StudyTree are strictly
        transactional. We do not send promotional newsletters or marketing messages, and we never
        collect child email addresses or email children under 13.
      </li>
    </ul>
  </section>

  <section id="section-3" class="legal-section" aria-labelledby="heading-section-3">
    <h2 id="heading-section-3">3. Information we collect and how we use it</h2>
    <p>
      You never have to provide personal information to browse StudyTree or practice lessons as a
      guest. Creating an optional account requires only an email address, a display name, a
      password, and an age band.
    </p>

    <h3>Anonymous visitors and guest learners</h3>
    <p>
      Anyone can browse studytree.org and practice interactive lessons without creating an account.
    </p>
    <p>
      On our
      <a href={resolve('/learn/math/subitizing')} class="legal-link">Stage 1 Subitizing lesson</a>,
      guest learning runs strictly inside temporary browser memory. Every round, answer, peek count,
      response time, and diagnostic check stays on your device, makes no progress-sync network
      requests, writes no cookies or <code>localStorage</code> entries, and disappears when you reload
      or leave the page.
    </p>
    <p>
      When your browser requests any page or static asset (such as images from
      assets.studytree.org), standard internet routing passes your IP address and HTTP headers
      transiently through Cloudflare&rsquo;s edge network. Cloudflare operational logs retain brief
      request and sanitized error metadata for up to 3 days strictly to keep the site available,
      debug errors, and defend against abuse (consistent with COPPA Support for Internal Operations,
      16 CFR &sect;&sect; 312.5(c)(7) and 312.4(d)(3)). Application code minimizes error logs down
      to short non-identifying error names and codes so emails, tokens, database parameters, and IP
      addresses are never logged by StudyTree, and StudyTree never uses operational logs to profile
      visitors, advertise, or contact anyone.
    </p>
    <p>
      All web fonts (Outfit and Plus Jakarta Sans) are self-hosted on StudyTree infrastructure. Your
      browser never contacts Google Fonts or any external font CDN.
    </p>

    <h3>Registered accounts</h3>
    <p>
      Creating an account is optional. To limit blast radius and make account deletion clean,
      StudyTree separates core account records (used for authentication, roles, security, parental
      consent verification, and optional adult feedback threads) from an isolated per-user learning
      database created exclusively for your account.
    </p>
    <p>In our core account records (hosted in the United States), we store:</p>
    <ul>
      <li>
        Account identity: Your chosen display name (1 to 80 characters; a nickname is fine and we do
        not ask for a full legal name), email address, email verification status, an internal
        account ID, and account creation and update timestamps. We do not collect dates of birth,
        phone numbers, or profile photos.
      </li>
      <li>
        Sign-in sessions: A random signed session token and expiration timestamps so you stay signed
        in across page loads (7 days, refreshing every 24 hours while active). StudyTree disables IP
        address and User-Agent storage globally on all session records.
      </li>
      <li>
        Password credentials: Your industry-standard salted password hash for email-and-password
        authentication. StudyTree does not use social or third-party OAuth login providers.
      </li>
      <li>
        Password-reset tokens: Short-lived (1-hour) password-reset token records linked only to your
        internal account ID rather than your email address. Email address verification uses
        stateless 1-hour signed tokens rather than stored database rows.
      </li>
      <li>
        Account roles and security audit records: Your assigned roles (Learner, optional adult-only
        Parent and Instructor roles, and staff-assigned Reviewer, Moderator, or Admin roles) along
        with a security audit record for each role grant or revocation containing the timestamp,
        role, action, target account ID, copied target email and display name, actor label (such as
        an administrator&rsquo;s email for staff role changes), optional administrative note (up to
        240 characters), and independent target and actor redaction markers. Selecting the
        Instructor role today records an optional early educator preference; no classroom roster
        workspace is active yet. Authorized StudyTree administrators can view registered account
        summaries and role audit records on administrative pages strictly to manage permissions and
        protect account security.
      </li>
      <li>
        Last sign-in activity: Your most recent sign-in timestamp, updated on signup and login
        strictly to enforce our 24-month inactive-account deletion schedule.
      </li>
      <li>
        Anti-abuse rate limits: Short-lived request counters (15 seconds to 24 hours) keyed strictly
        by non-reversible cryptographic digests that rotate daily for IP-based limits. No raw IP
        addresses, email addresses, or user IDs are stored in rate-limit records.
      </li>
      <li>
        Parental consent verification: For verified adult parents who enable child learning
        profiles, stores only the parent&rsquo;s account ID, consent status (pending or active),
        notice version, a cryptographic hash of a pending 72-hour verification token (cleared
        immediately upon confirmation), confirmation timestamp, and delayed follow-up notice
        timestamps (eligible 12 hours after confirmation and sent automatically on the next daily
        cycle, typically 12 to 36 hours later). No child names, child IDs, child progress, or raw
        verification tokens are stored in core account records.
      </li>
      <li>
        Adult feedback threads and messages: Available strictly to signed-in adults (18 and older)
        and disabled unconditionally whenever a parent-managed child learning profile is active. If
        you voluntarily start a private 1-to-1 feedback thread with StudyTree administrators, we
        store your plain-text messages, topic, any occasional plain-text administrator replies,
        thread status and activity timestamps, and your optional email reply-notification preference
        (off by default; requires a verified email address), paired with stateless signed turn-off
        links so you can stop email alerts without signing in. Feedback threads accept plain text
        only (no file uploads, no user-to-user chat, and no public visibility). Authorized StudyTree
        administrators can view and reply to submitted threads inside administrative tools. Please
        do not include children&rsquo;s full names, birth dates, schools, passwords, or sensitive
        medical or financial information in free-text feedback.
      </li>
    </ul>

    <p>In your isolated per-user learning database (hosted in the United States), we store:</p>
    <ul>
      <li>
        Learner profile: Your selected age band (adult 18 and older, or eligible teen ages 13 to 17)
        and your Learn hub layout preference (default, compact, or browse). Your age band is read
        strictly on the server to enforce youth privacy protections, adult-only role boundaries, and
        analytics blocking; it is never sent to analytics.
      </li>
      <li>
        Cloud-synced lesson progress: Compact lesson completion summaries synced across your devices
        for your own account and, where authorized, for each parent-managed child learning profile
        under its opaque profile ID. Each record stores only the lesson ID, completion status
        (completed or mastered), number of completed sessions, compact best and latest mastery
        progress levels, last practice mode (flash or steady), and completion timestamps. StudyTree
        does not store raw per-round response times or individual attempt logs in the database.
      </li>
      <li>
        Parent-managed child learning profiles: Created only by a verified adult parent after
        completing verifiable parental consent (up to 6 child profiles per parent account). Each
        profile stores an opaque random child ID, a parent-chosen non-email nickname (1 to 32
        characters; email-like strings are rejected), a preset botanical avatar icon and palette
        color (no photo uploads), an under-13 age classification, and timestamps.
      </li>
      <li>
        Household safety settings: Your chosen child-mode exit lock (account password by default, or
        configurable to a server-signed multiplication check or unlocked one-click switching) and
        whether switching directly between sibling profiles without parent unlock is allowed
        (disabled by default).
      </li>
    </ul>

    <h3>Transactional emails and human correspondence</h3>
    <p>
      StudyTree sends automated transactional and requested service emails exclusively from
      no-reply@notify.studytree.org for six core account and safety events &mdash; email address
      verification, password reset, permanent account deletion confirmation, parental consent Direct
      Notice and verification, a delayed parental consent confirmatory follow-up (eligible 12 hours
      after confirmation and sent automatically on the next daily cycle, typically 12 to 36 hours
      later), and confirmation when a new child learning profile is added &mdash; plus two strictly
      optional adult feedback notifications if you opt in on a verified adult account: a
      confirmation when you enable feedback email notifications, and an alert when a StudyTree
      administrator replies to your thread. Feedback notification emails never echo your message
      text or administrator reply text (they notify you to sign in to view your thread) and can be
      turned off anytime in one click in-app or via the link in the email. Every transactional email
      disables open and click tracking pixels, contains no promotional content (16 CFR &sect;
      316.3), and includes Quaint Studios LLC&rsquo;s Tampa postal address.
    </p>
    <p>
      If you email any human mailbox at @studytree.org (<!-- eslint-disable svelte/no-navigation-without-resolve --><a
        href="mailto:privacy@studytree.org"
        class="legal-link"
      >
        privacy@studytree.org
      </a>,
      <a href="mailto:contact@studytree.org" class="legal-link">contact@studytree.org</a>,
      <a href="mailto:press@studytree.org" class="legal-link">press@studytree.org</a>, or
      <a href="mailto:kris@studytree.org" class="legal-link">
        kris@studytree.org
      </a><!-- eslint-enable svelte/no-navigation-without-resolve -->), we receive your email
      address and message contents through our email host (MXroute) solely to read and respond to
      your inquiry.
    </p>
  </section>

  <section id="section-4" class="legal-section" aria-labelledby="heading-section-4">
    <h2 id="heading-section-4">4. Cookies, browser storage, and cookieless analytics</h2>
    <p>
      StudyTree uses only strictly necessary authentication and child-mode cookies plus functional
      interface preference storage. We do not use advertising cookies, third-party analytics
      cookies, <code>sessionStorage</code>, or <code>IndexedDB</code>.
    </p>

    <div class="table-scroll" role="region" aria-label="Cookies and browser storage table">
      <table class="legal-table">
        <thead>
          <tr>
            <th scope="col">Storage type</th>
            <th scope="col">Exact name</th>
            <th scope="col">Purpose and values</th>
            <th scope="col">Duration</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Cookie (strictly necessary)</td>
            <td>
              <code>better-auth.session_token</code> (or
              <code>__Secure-better-auth.session_token</code> on HTTPS)
            </td>
            <td>
              Signed <code>HttpOnly</code>, <code>SameSite=Lax</code>, <code>Secure</code> (on
              HTTPS), <code>Path=/</code> authentication session bearer token for signed-in accounts.
            </td>
            <td>
              7 days (refreshes every 24 hours while active); cleared on sign-out and account
              deletion.
            </td>
          </tr>
          <tr>
            <td>Cookie (strictly necessary)</td>
            <td><code>st_active_profile</code></td>
            <td>
              <code>HttpOnly</code>, <code>SameSite=Lax</code>, <code>Secure</code> (on HTTPS),
              <code>Path=/</code> cookie holding a session-bound signed pointer to an active child learning
              profile. Keeps child mode enforced on the server, unconditionally blocks adult-only feedback
              pages, and keeps analytics disabled for that browser session.
            </td>
            <td>
              Up to 7 days (cryptographically bound to the current session); invalidated immediately
              on sign-out or session expiry, and cleared when exiting child mode, revoking consent,
              or deleting an account.
            </td>
          </tr>
          <tr>
            <td>Cookie (functional)</td>
            <td><code>st_theme</code></td>
            <td>
              Non-<code>HttpOnly</code>, <code>SameSite=Lax</code>, <code>Secure</code> (on HTTPS),
              <code>Path=/</code> cookie saving your chosen color theme (&ldquo;light&rdquo; or &ldquo;dark&rdquo;)
              for server-side rendering without flashing.
            </td>
            <td>1 year; cleared immediately when set back to &ldquo;system.&rdquo;</td>
          </tr>
          <tr>
            <td>Cookie (functional)</td>
            <td><code>st_learn_layout</code></td>
            <td>
              Non-<code>HttpOnly</code>, <code>SameSite=Lax</code>, <code>Secure</code> (on HTTPS),
              <code>Path=/</code> cookie saving your Learn hub layout (&ldquo;default,&rdquo; &ldquo;compact,&rdquo;
              or &ldquo;browse&rdquo;).
            </td>
            <td>1 year.</td>
          </tr>
          <tr>
            <td>Browser <code>localStorage</code></td>
            <td><code>st_theme</code></td>
            <td>
              Mirrors &ldquo;light&rdquo; or &ldquo;dark&rdquo; locally to prevent flash of unstyled
              content on page load.
            </td>
            <td>Until set to &ldquo;system&rdquo; (removed) or cleared in your browser.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h3>Self-hosted cookieless analytics (Plausible Community Edition)</h3>
    <p>
      To see which public pages are helpful and catch broken links without tracking individuals,
      Quaint Studios LLC runs its own self-hosted instance of Plausible Community Edition at
      plausible.quaintstudios.com, hosted on OVHcloud servers in Germany (EU).
    </p>
    <p>
      Our Plausible setup uses no cookies, stores no <code>localStorage</code> identifiers, rotates its
      daily visitor hash salt every 24 hours, disables automatic pageview capture so we strip every query
      string and URL fragment before sending a view, and restricts custom events to a small, fixed allowlist
      of non-identifying interface interactions (such as interactive preview usage, theme or layout switches,
      press-kit downloads, outbound link clicks, and adult signup role-group totals).
    </p>
    <p>
      No Plausible script loads and no pageviews or events are ever sent in any of the following
      cases:
    </p>
    <ul>
      <li>Any signed-in minor account (under 18).</li>
      <li>Any signed-in account with a missing or unreadable age band (fail-closed protection).</li>
      <li>
        Any active or locked child learning profile, even on an adult parent&rsquo;s signed-in
        device.
      </li>
      <li>
        Every visitor (including anonymous guests) on Stage 1 child-directed lessons (including the
        <a href={resolve('/learn/math/subitizing')} class="legal-link">Stage 1 Subitizing lesson</a>
        overview and practice pages and all future Stage 1 lessons). Note: if an unauthenticated visitor
        or adult account in self mode visits or clicks a lesson card on the public
        <a href={resolve('/')} class="legal-link">home page</a>,
        <a href={resolve('/learn')} class="legal-link">Learn hub</a>, or
        <a href={resolve('/learn/math')} class="legal-link">Mathematics subject hub</a>, an
        aggregate page view or lesson-launch click may be counted on the hub page before entering
        the zero-analytics Stage 1 lesson pages.
      </li>
      <li>
        Every visitor on account, family, feedback, authentication, export, and administrative pages
        (including <a href={resolve('/account')} class="legal-link">Account Settings</a>,
        <a href={resolve('/family')} class="legal-link">Family Settings</a>, and the adult feedback
        inbox and notification turn-off page). Public
        <a href={resolve('/login')} class="legal-link">sign-in</a> and
        <a href={resolve('/signup')} class="legal-link">sign-up</a> pages remain outside this blocked
        list for unauthenticated visitors while remaining blocked for signed-in minors and child profiles.
      </li>
    </ul>
  </section>

  <section id="section-5" class="legal-section" aria-labelledby="heading-section-5">
    <h2 id="heading-section-5">5. Service providers and infrastructure</h2>
    <p>
      We rely on a small set of infrastructure service providers to host studytree.org and deliver
      transactional email. Each provider processes data strictly to supply its infrastructure
      service to Quaint Studios LLC.
    </p>

    <div class="table-scroll" role="region" aria-label="Service providers and infrastructure table">
      <table class="legal-table">
        <thead>
          <tr>
            <th scope="col">Provider</th>
            <th scope="col">Role</th>
            <th scope="col">Data handled</th>
            <th scope="col">Hosting location and safeguards</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Cloudflare, Inc.</td>
            <td>
              Global edge DNS, Cloudflare Workers web and scheduled-retention runtime, Cloudflare R2
              static media (assets.studytree.org), and 3-day operational logs
            </td>
            <td>
              Transient HTTP routing metadata, static brand/press assets, and 3-day operational logs
              with minimized application error codes (used strictly for availability, debugging, and
              abuse prevention).
            </td>
            <td>
              Global edge / United States. Cloudflare Customer DPA (v6.4, incorporated into terms),
              EU&ndash;US Data Privacy Framework (DPF), UK Extension, Swiss DPF, EU Standard
              Contractual Clauses (SCCs), and UK International Data Transfer Addendum.
            </td>
          </tr>
          <tr>
            <td>Turso (Supabase, Inc.)</td>
            <td>
              Managed database hosting for core account records and isolated per-user learning
              databases
            </td>
            <td>
              Account identity, salted password hashes, sessions (no IP/UA), roles, role audit
              records, hashed rate-limit counters, parental consent verification state, optional
              adult feedback threads, plain-text messages, and feedback notification preferences;
              isolated per-user age band, layout preferences, child learning profiles, household
              lock settings, and lesson completion summaries.
            </td>
            <td>
              United States (US East). Governing Turso/Supabase Data Processing Addendum
              incorporating EU SCCs and UK Addendum; TLS encryption in transit and AES-256
              encryption at rest; up to 10 days rolling point-in-time recovery (PITR) backups and up
              to 5 days dropped-database recovery buffer; provider system logs per standard provider
              lifecycle.
            </td>
          </tr>
          <tr>
            <td>OVHcloud (OVH US LLC)</td>
            <td>
              Virtual private server hosting Quaint Studios LLC&rsquo;s self-hosted Plausible CE and
              Self-Hosted Plunk transactional email gateway
            </td>
            <td>
              Cookieless, non-PII aggregate metrics from permitted public/adult pages (Plausible
              CE); recipient email, display name (or child nickname in the parent-only
              child-profile-added confirmation email), and transactional or opt-in adult feedback
              alert payloads (without echoing feedback message contents) with short operational
              delivery metadata (Self-Hosted Plunk).
            </td>
            <td>
              Germany (European Union datacenter), contracted under OVH US LLC. OVHcloud US DPA
              (incorporated into terms, including EU SCCs and UK Addendum for any restricted
              transfers or remote administration/support).
            </td>
          </tr>
          <tr>
            <td>Amazon Web Services, Inc. (AWS SES)</td>
            <td>
              Transactional SMTP/API email relay behind Self-Hosted Plunk on notify.studytree.org
            </td>
            <td>
              Recipient email address, display name (or child nickname in the parent-only
              profile-added confirmation), and transactional or opt-in adult feedback alert bodies
              (without echoing feedback message contents; open and click tracking disabled).
            </td>
            <td>
              United States (US East). AWS GDPR DPA (incorporated via AWS Service Terms),
              EU&ndash;US DPF, UK Extension, and EU SCCs.
            </td>
          </tr>
          <tr>
            <td>MXroute</td>
            <td>
              Email hosting strictly for voluntary human @studytree.org mailboxes (privacy@,
              contact@, press@, kris@)
            </td>
            <td>
              Voluntary emails sent to or from human StudyTree addresses. Never used for automated
              learner or child transactional email flows.
            </td>
            <td>
              United States. MXroute does not offer or sign a GDPR DPA; user-initiated
              correspondence from EEA/UK residents is handled as necessary to respond to your
              inquiry or account request (GDPR Art. 49(1)(b)).
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p>
      Public source code and curriculum links: studytree.org includes optional outbound links to our
      public open-source repository on GitHub (<!-- eslint-disable-next-line svelte/no-navigation-without-resolve --><a
        href={OPEN_SOURCE_REPO_URL}
        target="_blank"
        rel="noopener"
        class="legal-link"
      >
        github.com/Quaint-Studios/StudyTree
      </a>). Clicking those links takes you to GitHub under GitHub&rsquo;s own privacy statement.
      GitHub is not a StudyTree subprocessor and receives no learner or account data from
      studytree.org.
    </p>
    <p>
      StudyTree does not use marketing email platforms, payment processors, advertising networks,
      social login providers, or external runtime AI APIs.
    </p>
  </section>

  <section id="section-6" class="legal-section" aria-labelledby="heading-section-6">
    <h2 id="heading-section-6">6. Children&rsquo;s and youth privacy</h2>

    <aside class="legal-callout" aria-label="Summary for young learners and families">
      <p>
        <strong>Summary for young learners and families:</strong> You do not need an account to practice
        lessons on StudyTree. We do not show ads, we do not track you across the internet, we do not let
        strangers message you, and we do not collect personal details on guest lessons. If you are under
        13, you can practice freely as a guest, or your parent can set up a parent-managed learning profile
        for you so your progress stays saved across devices. When you use a parent-managed profile, your
        parent can see and manage your progress, and analytics stay completely off.
      </p>
    </aside>

    <p>
      StudyTree is built for learners of all ages, and privacy protections tighten automatically for
      children and teenagers.
    </p>

    <h3>Children under 13 (US COPPA)</h3>
    <p>
      Children under 13 can practice all StudyTree lessons without creating an account. On Stage 1
      child-directed lessons (such as the
      <a href={resolve('/learn/math/subitizing')} class="legal-link">Stage 1 Subitizing lesson</a>),
      guest practice runs strictly in browser memory with no lesson cookies, no
      <code>localStorage</code> writes, no analytics, and no visitor IP storage in StudyTree databases.
      Transient Cloudflare edge routing and 3-day operational logs operate solely for internal operations
      (site security, uptime, and error debugging under 16 CFR &sect;&sect; 312.5(c)(7) and 312.4(d)(3))
      and are never used to profile, advertise to, or contact any individual.
    </p>
    <p>
      StudyTree does not allow children under 13 to create standalone accounts. If someone selects
      under 13 on our <a href={resolve('/signup')} class="legal-link">sign-up page</a>, account
      creation stops without storing any entered details, and the screen guides children to free
      guest lessons and guides parents to create an adult account first.
    </p>

    <h3>Parent-managed child learning profiles and Verifiable Parental Consent</h3>
    <p>
      An adult parent or legal guardian (18 or older) with a verified email address and the Parent
      role may choose to enable parent-managed under-13 child learning profiles in
      <a href={resolve('/family')} class="legal-link">Family Settings</a>. Before any child profile
      can be created, StudyTree follows the FTC COPPA Direct Notice and Email-Plus Verifiable
      Parental Consent process (16 CFR &sect;&sect; 312.4(b) and 312.5(b)(2)):
    </p>
    <ol>
      <li>
        Direct Notice and verification request: The parent reviews our Direct Notice in
        <a href={resolve('/family')} class="legal-link">Family Settings</a> and requests a consent verification
        email sent to their verified email address. StudyTree stores only a cryptographic hash of the
        single-use verification token. The verification link expires strictly at 72 hours; if unconfirmed,
        our automated daily retention job deletes the expired pending consent record automatically (within
        72 to 96 hours from request).
      </li>
      <li>
        Parent confirmation and delayed follow-up (&ldquo;Email-Plus&rdquo;): Opening the
        verification link and submitting consent activates child profile creation and immediately
        clears the token hash. The delayed confirmatory follow-up email becomes eligible 12 hours
        after confirmation and is sent automatically on the next daily cycle (typically 12 to 36
        hours after confirmation), explaining what was authorized and how the parent can review,
        export, delete, or revoke consent at any time.
      </li>
      <li>
        Strictly internal educational use: Child learning profile data is used exclusively inside
        StudyTree to display a child&rsquo;s nickname and avatar and sync lesson completion across
        devices. Child profiles cannot make any information publicly available, cannot communicate
        with other users, never load analytics, and are never disclosed to third parties for
        advertising, profiling, or AI training.
      </li>
      <li>
        Minimal data collected: A parent may create up to 6 child profiles inside their isolated
        learning database. Each child profile stores only an opaque random ID, a parent-chosen
        non-email nickname (email addresses are blocked), a preset botanical icon and color, an
        under-13 classification, and compact lesson completion summaries. StudyTree never collects a
        child&rsquo;s email address, birth date, full name, photo, or location, and never requires a
        child to disclose more personal information than reasonably necessary to save lesson
        progress (16 CFR &sect; 312.7).
      </li>
      <li>
        Household safety controls, multi-device switching, and child-facing notice: Profile
        switching is scoped per browser session so a parent can keep one device in parent mode while
        a child practices on another device (or switch profiles across devices). Switching into a
        child profile sets a session-bound <code>HttpOnly</code> cookie (<code>
          st_active_profile
        </code>) and disables analytics globally for that session regardless of lock mode. By
        default, exiting child mode requires the parent&rsquo;s account password (and
        sibling-to-sibling switching is off by default), and while an exit lock (password or
        optional server-signed multiplication check) is enabled, the server locks access to account,
        family, export, and administrative pages (failing closed if settings cannot be read). Those
        server-side route locks for account, family, export, and administrative pages are turned off
        only if the parent explicitly switches the household exit lock to unlocked one-click
        switching; adult-only feedback pages always remain unconditionally blocked whenever a child
        learning profile is active, regardless of your exit-lock setting. While a child profile is
        active, StudyTree shows a clear, child-friendly indicator on the
        <a href={resolve('/learn')} class="legal-link">Learn hub</a> and at lesson completion explaining
        that a parent or guardian can view and manage their progress (aligned with UK Age Appropriate
        Design Code Standard 11).
      </li>
    </ol>

    <h3>Parental rights (16 CFR &sect; 312.6) and incidental under-13 removal</h3>
    <p>
      A parent or legal guardian has full control over their child&rsquo;s information at any time
      without friction or fees:
    </p>
    <ul>
      <li>
        Review and export: View each child profile&rsquo;s stored nickname and lesson progress in
        <a href={resolve('/family')} class="legal-link">Family Settings</a> and download a machine-readable
        JSON copy of any child profile&rsquo;s data.
      </li>
      <li>
        Delete one child or revoke all consent: Permanently delete any individual child profile and
        all of its progress immediately in
        <a href={resolve('/family')} class="legal-link">Family Settings</a>, or revoke parental
        consent (with password confirmation) to permanently delete all child profiles and all child
        progress across the household while keeping or separately deleting the parent&rsquo;s own
        account.
      </li>
      <li>
        Contact us directly: Email
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
        or leave a voicemail at
        <a href="tel:+18137733339" class="legal-link">+1 (813) 773-3339</a>
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
        (Quaint Studios LLC, 5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United States) to review,
        refuse further collection of, or delete a child&rsquo;s information, or to report that a child
        under 13 created a standalone account by entering an inaccurate age band. For incidental under-13
        reports, we immediately disable account access and analytics, use minimal verification that collects
        no additional child personal information, complete permanent erasure within 72 hours (and always
        within 7 business days), and delete verification correspondence within 30 days once closed. If
        unsolicited personal information about a child under 13 is accidentally included in a feedback
        message (or submitted by a child under 13), we promptly redact or permanently delete it upon discovery
        or request within the same 72-hour (and always within 7 business days) timeframe.
      </li>
    </ul>

    <h3>Teens ages 13 to 17 (US State Youth Laws, UK AADC, and EU GDPR-K)</h3>
    <p>Every teen account (ages 13 to 17) receives our highest privacy defaults automatically:</p>
    <ul>
      <li>Analytics stay permanently disabled.</li>
      <li>
        There are no ads, no behavioral profiling, no precise geolocation, no data sales, no social
        feeds, no marketing emails, and no manipulative streak guilt or dark patterns (in line with
        Colorado SB 24-041, the Connecticut Data Privacy Act, the UK Age Appropriate Design Code,
        and California default-privacy standards).
      </li>
      <li>
        Teen accounts cannot self-assign Parent or Instructor roles, cannot open
        <a href={resolve('/family')} class="legal-link">Family Settings</a> child-profile tools,
        cannot access the adult-only feedback inbox, and store no IP addresses or User-Agent strings
        on session records.
        <a href={resolve('/account')} class="legal-link">Account Settings</a> shows read-only privacy
        protection status and how to request an age-band correction.
      </li>
      <li>
        Parent or guardian review of Terms: Because minors under 18 generally have limited legal
        capacity to form binding contracts, an adult parent or legal guardian (18 or older) must
        review and accept our
        <a href={resolve('/terms')} class="legal-link">Terms of Service</a> on behalf of any eligible
        teen using a registered account.
      </li>
    </ul>
    <p>
      European Economic Area digital consent ages (GDPR Article 8): Inside the EEA, the legal age to
      consent independently to online services varies by country between 13 and 16 (for example, 16
      in Germany, Ireland, and the Netherlands; 15 in France; 14 in Spain, Italy, and Austria; 13 in
      Sweden, Denmark, Poland, and the United Kingdom). Learners in the EEA below their
      country&rsquo;s digital consent age are not eligible to create an independent account and can
      practice all StudyTree lessons freely as anonymous guests without an account.
    </p>
  </section>

  <section id="section-7" class="legal-section" aria-labelledby="heading-section-7">
    <h2 id="heading-section-7">7. Data retention and deletion policy (16 CFR &sect; 312.10)</h2>
    <p>
      We do not retain personal information indefinitely, and we never retain children&rsquo;s
      personal information indefinitely. StudyTree enforces concrete per-category retention
      schedules backed by instant self-service deletion controls and an automated daily retention
      job.
    </p>

    <div class="table-scroll" role="region" aria-label="Data retention and deletion schedule table">
      <table class="legal-table">
        <thead>
          <tr>
            <th scope="col">Data category</th>
            <th scope="col">Purpose of collection and business need for retention</th>
            <th scope="col">Exact retention period</th>
            <th scope="col">Deletion and purge mechanism</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              Core account records (account identity, credentials, roles, and last sign-in activity)
            </td>
            <td>
              Account authentication, role authorization, isolated database routing, and dormancy
              tracking.
            </td>
            <td>
              Active account lifetime; erased automatically after
              <strong>24 months (730 days)</strong> without sign-in (<strong>
                730 to 731 days
              </strong>), with a narrow operational safeguard exempting the sole active
              administrator account from automated dormancy erasure to prevent lockout.
            </td>
            <td>
              Instant self-service deletion in
              <a href={resolve('/account')} class="legal-link">Account Settings</a> (with
              confirmation email), emailed request via
              <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
              <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>,
              or our automated daily retention job (permanent removal of core account records,
              including any feedback threads, plus atomic drop of the isolated learning database).
            </td>
          </tr>
          <tr>
            <td>Sign-in sessions</td>
            <td>Maintain signed-in browser sessions (no IP or User-Agent stored).</td>
            <td>
              7 days active (24-hour rolling refresh); expired sessions are kept for 7 days
              post-expiry and purged automatically (<strong>7 to 8 days after expiration</strong>).
            </td>
            <td>
              Cleared on sign-out or account deletion; expired sessions purged by our automated
              daily retention job.
            </td>
          </tr>
          <tr>
            <td>Password-reset tokens</td>
            <td>Single-use password-reset tokens linked only to internal account ID.</td>
            <td>
              1 hour active; expired tokens are kept for 24 hours post-expiry and purged
              automatically (<strong>24 to 48 hours after expiration</strong>).
            </td>
            <td>Consumed on reset or purged by our automated daily retention job.</td>
          </tr>
          <tr>
            <td>Anti-abuse rate limits</td>
            <td>
              Anti-abuse throttling using non-reversible cryptographic digests (daily rotation for
              IP buckets).
            </td>
            <td>
              15 seconds to 24 hours active window; expired counters are purged automatically (<strong>
                within 24 hours after window expiration
              </strong>).
            </td>
            <td>
              Purged automatically by our automated daily retention job once the rate-limit window
              ends.
            </td>
          </tr>
          <tr>
            <td>Role security audit records</td>
            <td>Security audit trail of role grants and revocations.</td>
            <td>
              Personal identifiers (target email, target display name, administrator email labels,
              and optional notes) are scrubbed automatically after <strong>365 days</strong>
              (<strong>365 to 366 days</strong>); non-identifying role-event timestamps remain for
              audit integrity.
            </td>
            <td>
              Target and actor identifiers scrubbed independently and immediately on account
              erasure, and automatically after 365 days by our automated daily retention job.
            </td>
          </tr>
          <tr>
            <td>Parental consent verification</td>
            <td>
              Track adult parent verifiable consent status and delayed Email-Plus follow-up delivery
              (no child PII).
            </td>
            <td>
              Verification link expires strictly at <strong>72 hours</strong>; expired unconfirmed
              requests are purged automatically (<strong>within 72 to 96 hours</strong> from request).
              Active consent records stay only while child profiles remain authorized.
            </td>
            <td>
              Unconfirmed expired records purged by our automated daily retention job; active
              records deleted immediately upon consent revocation or account erasure.
            </td>
          </tr>
          <tr>
            <td>Adult feedback threads, plain-text messages, and notification preferences</td>
            <td>
              Receive voluntary adult product feedback, allow occasional StudyTree administrator
              replies, and honor opt-in reply email alerts.
            </td>
            <td>
              Up to <strong>12 months (365 days)</strong> after the last message in the thread (<strong>
                365 to 366 days
              </strong>), except threads explicitly preserved for critical product, safety, or legal
              follow-up, or shorter if you delete your account earlier. Any unsolicited personal
              information about a child under 13 is redacted or deleted promptly upon discovery or
              request (within <strong>72 hours</strong>, and always within
              <strong>7 business days</strong>).
            </td>
            <td>
              Deleted immediately when you delete your account in
              <a href={resolve('/account')} class="legal-link">Account Settings</a> (regardless of
              any preservation hold); purged automatically by our daily retention job after 365 days
              of thread inactivity or 24-month account dormancy, or redacted and removed upon
              request via
              <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
              <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>.
            </td>
          </tr>
          <tr>
            <td>
              Isolated per-user learning database (learner profile, lesson progress, and household
              safety settings)
            </td>
            <td>
              Store account holder&rsquo;s server-only age band, layout preference, household safety
              lock, and cloud-synced lesson completion summaries inside an isolated database.
            </td>
            <td>
              Active account lifetime; erased automatically after
              <strong>24 months (730 days)</strong> without sign-in (<strong>
                730 to 731 days
              </strong>).
            </td>
            <td>
              Entire isolated database dropped atomically upon account deletion or 24-month dormancy
              erasure.
            </td>
          </tr>
          <tr>
            <td>Parent-managed child learning profiles and child lesson progress</td>
            <td>
              Store parent-authorized child nickname, preset avatar, and child lesson completion
              summaries inside the parent&rsquo;s isolated database.
            </td>
            <td>
              Only while parent consent remains active and the child profile is kept; erased
              automatically after <strong>24 months (730 days)</strong> of parent account inactivity
              (<strong>730 to 731 days</strong>).
            </td>
            <td>
              Deleted immediately when a parent deletes a single child profile in
              <a href={resolve('/family')} class="legal-link">Family Settings</a>, revokes consent
              in <a href={resolve('/family')} class="legal-link">Family Settings</a> (deleting all
              child profiles and child progress), deletes the parent account, or contacts
              <!-- eslint-disable svelte/no-navigation-without-resolve -->
              <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
              or
              <a href="tel:+18137733339" class="legal-link">+1 (813) 773-3339</a>.
              <!-- eslint-enable svelte/no-navigation-without-resolve -->
            </td>
          </tr>
          <tr>
            <td>
              Turso (Supabase, Inc.) encrypted backups, recovery buffer, and provider system logs
            </td>
            <td>
              Provider disaster recovery, accidental-drop protection, and infrastructure security
              logging.
            </td>
            <td>
              Up to <strong>10 days</strong> rolling point-in-time recovery (PITR) backups and up to
              <strong>5 days</strong> dropped-database recovery buffer after database deletion;
              provider system logs per standard provider lifecycle (up to
              <strong>365 days</strong> maximum under standard Supabase DPA terms where applicable).
            </td>
            <td>
              Expire automatically under provider lifecycle rules. StudyTree never restores deleted
              accounts or deleted child profiles from backups or provider logs.
            </td>
          </tr>
          <tr>
            <td>Cloudflare operational logs</td>
            <td>
              Edge availability, error debugging, and abuse prevention (16 CFR &sect; 312.5(c)(7)
              SIO).
            </td>
            <td><strong>3 days</strong> rolling.</td>
            <td>Expire automatically; contain no application-emitted PII.</td>
          </tr>
          <tr>
            <td>Self-Hosted Plausible CE (OVHcloud Germany)</td>
            <td>Aggregate, cookieless public/adult page statistics.</td>
            <td>
              Visitor hash salt rotates every <strong>24 hours</strong>; only aggregate non-PII
              counts remain.
            </td>
            <td>Automatic 24-hour salt rotation inside Plausible CE.</td>
          </tr>
          <tr>
            <td>Self-Hosted Plunk (OVHcloud Germany) and AWS SES (US East)</td>
            <td>Transactional email delivery, bounce handling, and abuse prevention.</td>
            <td>Short rolling operational delivery metadata only; no marketing lists.</td>
            <td>
              Automatic operational log rotation; no tracking pixels or stored subscriber lists.
            </td>
          </tr>
          <tr>
            <td>MXroute human support mailboxes</td>
            <td>Respond to voluntary user, parent, press, or legal inquiries.</td>
            <td>
              At most <strong>24 months</strong> after a thread closes; incidental child PII or
              verification proof deleted within <strong>30 days</strong> after closing the request.
            </td>
            <td>Scheduled mailbox cleanup and manual deletion upon request resolution.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p>
      Emailed deletion and JSON data-export requests sent to
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
      are completed within 30 days (our internal target is 14 days; incidental under-13 deletion reports
      follow the 72-hour / 7-business-day SLA in Section 6).
    </p>
  </section>

  <section id="section-8" class="legal-section" aria-labelledby="heading-section-8">
    <h2 id="heading-section-8">8. Lawful bases and international data transfers (EEA and UK)</h2>
    <p>
      If you live in the European Economic Area or the United Kingdom, we rely on the following
      lawful bases under GDPR Article 6:
    </p>
    <ul>
      <li>
        Performance of a contract (Art. 6(1)(b)): Creating and operating your requested adult
        account (or teen account for an eligible learner who meets their country&rsquo;s digital
        consent age and whose parent or guardian has reviewed and accepted our Terms), managing
        sign-in sessions, syncing your lesson completion summaries, saving your Learn hub layout,
        sending account verification and password-reset emails, operating the optional adult
        feedback inbox when you initiate a thread, and responding to account support requests.
      </li>
      <li>
        Consent and parental authorization (Art. 6(1)(a) and Art. 8): Processing parent-managed
        child learning profiles upon a parent or guardian&rsquo;s verifiable parental consent in
        <a href={resolve('/family')} class="legal-link">Family Settings</a> (which may be withdrawn
        at any time in
        <a href={resolve('/family')} class="legal-link">Family Settings</a> or via
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>,
        triggering immediate deletion of child profiles and child progress). We also rely on your
        opt-in consent (Art. 6(1)(a)) to send optional feedback confirmation and administrator-reply
        email notifications to your verified adult email address; you may withdraw that consent at
        any time in one click inside the feedback inbox or via the link in any notification email
        without affecting your access to StudyTree.
      </li>
      <li>
        Legal obligation (Art. 6(1)(c)): Storing your age band to enforce statutory youth-privacy
        restrictions and analytics blocking, maintaining parental consent verification records while
        active, fulfilling verified data-subject rights requests, complying with binding legal
        orders, and issuing required security breach notifications.
      </li>
      <li>
        Legitimate interests (Art. 6(1)(f)): Protecting studytree.org against abuse and network
        attacks (Cloudflare edge security and distributed abuse throttling), maintaining a
        365-day-scrubbed role security audit log, reading and triaging voluntary adult product
        feedback to improve StudyTree, answering general non-account emails sent to @studytree.org,
        and gathering cookieless, non-PII aggregate page statistics via self-hosted Plausible CE on
        our Germany (EU) server on permitted public and adult pages.
      </li>
    </ul>
    <p>
      Because Quaint Studios LLC operates from the United States, database records stored in Turso
      (US East), transactional email relays through AWS SES (US East), and voluntary human
      correspondence in MXroute (US) are processed in the United States, while Cloudflare processes
      HTTP requests across its global edge network. Self-hosted Plausible CE and Self-Hosted Plunk
      run on a Germany (EU) virtual private server contracted through OVH US LLC, where Plausible CE
      stores only cookieless aggregate counts and Self-Hosted Plunk relays outbound transactional
      emails to AWS SES (US East).
    </p>
    <p>
      Where personal data is transferred outside the EEA or UK (including remote US administration
      or vendor support access under OVHcloud&rsquo;s US contract), we rely on per-vendor
      safeguards: Cloudflare&rsquo;s EU&ndash;US Data Privacy Framework certification (with UK
      Extension and Swiss DPF) plus EU SCCs and UK Addendum; our governing Turso/Supabase DPA
      incorporating EU SCCs and UK Addendum; OVHcloud&rsquo;s US DPA incorporating EU SCCs and UK
      Addendum; AWS&rsquo;s GDPR DPA incorporating EU&ndash;US DPF, UK Extension, and EU SCCs for
      AWS SES; and GDPR Art. 49(1)(b) for voluntary user-initiated email correspondence sent to
      MXroute mailboxes. You may request a summary or copy of applicable transfer safeguards by
      emailing
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>.
    </p>
  </section>

  <section id="section-9" class="legal-section" aria-labelledby="heading-section-9">
    <h2 id="heading-section-9">9. Your privacy rights</h2>
    <p>
      No matter where you live, you can view your stored account data, download a machine-readable
      JSON export, update eligible preferences, or permanently delete child profiles or your entire
      account directly in
      <a href={resolve('/account')} class="legal-link">Account Settings</a> and
      <a href={resolve('/family')} class="legal-link">Family Settings</a>. To correct your display
      name, email address, or an inaccurately entered age band, email
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>. We will
      never penalize you or block access to free guest lessons for exercising a privacy right.
    </p>

    <h3>
      United States privacy rights (including California, Colorado, Connecticut, Texas, and Florida)
    </h3>
    <ul>
      <li>
        Do Not Track (DNT), Global Privacy Control (GPC), and third-party tracking: Under
        California&rsquo;s Online Privacy Protection Act (CalOPPA, Cal. Bus. &amp; Prof. Code &sect;
        22575) and state opt-out laws, we disclose how StudyTree handles browser privacy signals and
        third-party collection. StudyTree does not allow third parties to collect personal
        information about your online activities over time and across different websites when you
        use studytree.org. Because we never sell personal information, never share it for
        cross-context behavioral advertising, and never run third-party tracking cookies, our
        baseline service honors browser DNT and GPC opt-out signals automatically.
      </li>
      <li>
        State privacy thresholds: Quaint Studios LLC is a small business currently below the revenue
        and consumer-volume thresholds of the California Consumer Privacy Act (CCPA/CPRA), though we
        honor core access, correction, deletion, and non-sale requests voluntarily for everyone. We
        comply in full with applicable no-threshold youth and consumer statutes, including CalOPPA,
        Colorado SB 24-041, Connecticut CTDPA youth protections, and the Texas TDPSA sensitive-data
        sale ban.
      </li>
      <li>
        Security breach notice (Florida FIPA and other laws): If a security incident ever
        compromises covered personal information, we will notify affected individuals and required
        regulators within statutory deadlines, including within 30 days under the Florida
        Information Protection Act (Fla. Stat. &sect; 501.171).
      </li>
    </ul>

    <h3>EEA and UK rights (GDPR Articles 12 to 22 and Article 77)</h3>
    <p>
      You have the right to request access to your personal data, rectification of inaccurate data,
      erasure, restriction of processing, data portability (JSON export in
      <a href={resolve('/account')} class="legal-link">Account Settings</a> and
      <a href={resolve('/family')} class="legal-link">Family Settings</a>), and to object to
      processing based on legitimate interests. StudyTree does not make solely automated decisions
      that produce legal or similarly significant effects. Where processing relies on consent
      (including parental consent for child profiles and optional adult feedback email
      notifications), you may withdraw consent at any time. Your JSON export in
      <a href={resolve('/account')} class="legal-link">Account Settings</a> includes any stored adult
      feedback threads associated with your account.
    </p>
    <p>
      We respond to EEA and UK rights requests within 1 month (targeting 14 days). For unusually
      complex or high-volume requests, GDPR Article 12(3) allows up to 2 additional months, and we
      will notify you of any extension and the reason within the first month. You also have the
      right to lodge a complaint with your local supervisory authority (for example, your national
      EU data protection authority or the UK Information Commissioner&rsquo;s Office at
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a href="https://ico.org.uk" target="_blank" rel="noopener noreferrer" class="legal-link">
        ico.org.uk
      </a>).
    </p>
  </section>

  <section id="section-10" class="legal-section" aria-labelledby="heading-section-10">
    <h2 id="heading-section-10">10. Security</h2>
    <p>
      Quaint Studios LLC maintains a written information security program commensurate with our size
      and architecture (16 CFR &sect; 312.8), reviewed at least annually. Our safeguards include TLS
      encryption in transit, encryption at rest, industry-standard salted password hashing, signed
      <code>HttpOnly</code> and <code>SameSite</code> session and child-mode cookies, isolated per-user
      databases, server-enforced access, role, and child-mode controls, distributed abuse throttling,
      minimized error logging, and contractual data-protection safeguards with our core infrastructure
      providers.
    </p>
    <p>
      No internet service can guarantee absolute security. Please use a unique password for your
      account and email
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
      right away if you suspect unauthorized access.
    </p>
  </section>

  <section id="section-11" class="legal-section" aria-labelledby="heading-section-11">
    <h2 id="heading-section-11">11. Legal disclosures</h2>
    <p>
      We may disclose limited information if required to comply with a valid subpoena, court order,
      or binding legal obligation, or when necessary to protect the safety of learners or the
      security of studytree.org. Unless prohibited by law or prevented by an urgent safety risk, we
      will notify the affected account holder before disclosing account data.
    </p>
  </section>

  <section id="section-12" class="legal-section" aria-labelledby="heading-section-12">
    <h2 id="heading-section-12">12. Changes to this Privacy Policy and future features</h2>
    <p>
      When we update this Privacy Policy, we will update the &ldquo;Last updated&rdquo; date at the
      top of the page. If we make a material change, we will give at least 30 days&rsquo; advance
      notice on studytree.org and by email to registered account holders before the updated policy
      takes effect.
    </p>
    <p>
      Several capabilities we may explore later are not active today: school or district deployments
      (which would require a dedicated FERPA and SOPIPA student data privacy agreement), public
      user-generated content or community uploads, voluntary donations or sponsorships (such as Open
      Collective or GitHub Sponsors), optional adult-only release newsletters, and any future
      transfer to a nonprofit steward. None of these will be enabled without updating this Privacy
      Policy first and obtaining any consent required by law.
    </p>
  </section>

  <section id="section-13" class="legal-section" aria-labelledby="heading-section-13">
    <h2 id="heading-section-13">13. Contact us</h2>
    <p>
      If you have questions about this Privacy Policy, want to exercise a privacy right, need help
      reviewing or removing a child&rsquo;s information, or suspect unauthorized access to an
      account, reach us at:
    </p>
    <ul>
      <li>
        Privacy, parental rights, child data removal, and security reports:
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
      </li>
      <li>
        Dedicated business voicemail for privacy and parental inquiries:
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="tel:+18137733339" class="legal-link">+1 (813) 773-3339</a>
      </li>
      <li>
        General inquiries, account help, and legal notices:
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:contact@studytree.org" class="legal-link">contact@studytree.org</a>
      </li>
      <li>
        Postal mail: Quaint Studios LLC, 5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United
        States
      </li>
    </ul>
  </section>
</article>

<style>
  .legal-doc {
    width: 100%;
    max-width: 780px;
    margin: 0 auto;
    padding: var(--space-md) 0 var(--space-2xl);
    display: flex;
    flex-direction: column;
    gap: var(--space-xl);
    color: var(--color-text);
  }

  .legal-header {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    padding-bottom: var(--space-lg);
    border-bottom: 1px solid var(--color-border);
  }

  .legal-title {
    font-family: var(--font-display);
    font-size: clamp(2rem, 4vw, 2.625rem);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.03em;
    color: var(--color-text);
  }

  .legal-dates {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2xs) var(--space-sm);
    font-size: var(--font-size-sm);
    font-weight: 500;
    color: var(--color-text-muted);
  }

  .legal-dates__sep {
    color: var(--color-border);
  }

  .legal-intro {
    font-size: var(--font-size-lg);
    line-height: 1.65;
    color: var(--color-text-secondary);
  }

  .legal-toc {
    padding: var(--space-lg);
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  .legal-toc__title {
    font-family: var(--font-display);
    font-size: var(--font-size-base);
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--color-text);
  }

  .legal-toc__list {
    list-style: none;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2xs) var(--space-lg);
  }

  .legal-toc__link {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    font-size: var(--font-size-sm);
    line-height: 1.45;
    color: var(--color-text-secondary);
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 3px;
    transition:
      color var(--transition-fast),
      text-decoration-color var(--transition-fast);
  }

  .legal-toc__link:hover {
    color: var(--color-text);
    text-decoration-color: var(--color-brand);
  }

  .legal-toc__link:focus-visible,
  .legal-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 3px;
    border-radius: var(--radius-xs);
  }

  .legal-section {
    scroll-margin-top: 88px;
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
  }

  .legal-section h2 {
    font-family: var(--font-display);
    font-size: clamp(1.375rem, 2.6vw, 1.625rem);
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.02em;
    color: var(--color-text);
    padding-top: var(--space-xs);
    border-top: 1px solid var(--color-border-subtle);
  }

  .legal-section h3 {
    font-family: var(--font-display);
    font-size: var(--font-size-xl);
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: -0.015em;
    color: var(--color-text);
    margin-top: var(--space-xs);
  }

  .legal-section p,
  .legal-section li {
    font-size: var(--font-size-base);
    line-height: 1.68;
    color: var(--color-text-secondary);
  }

  .legal-section strong {
    color: var(--color-text);
    font-weight: 600;
  }

  .legal-section ul,
  .legal-section ol {
    padding-left: var(--space-lg);
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  .legal-section code {
    font-family: var(--font-mono);
    font-size: 0.875em;
    padding: 0.1em 0.35em;
    border-radius: var(--radius-xs);
    background-color: var(--color-surface-subtle);
    color: var(--color-text);
    overflow-wrap: anywhere;
  }

  .legal-link {
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-decoration-color: var(--color-brand-subtle-border);
    text-underline-offset: 3px;
    transition:
      color var(--transition-fast),
      text-decoration-color var(--transition-fast);
  }

  .legal-link:hover {
    color: var(--color-text);
    text-decoration-color: var(--color-brand);
  }

  .legal-callout {
    padding: var(--space-md) var(--space-lg);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    border-left: 3px solid var(--color-brand-border);
    border-radius: var(--radius-md);
  }

  .legal-callout p {
    color: var(--color-text);
    line-height: 1.65;
  }

  .table-scroll {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
  }

  .legal-table {
    width: 100%;
    min-width: 640px;
    border-collapse: collapse;
    font-size: var(--font-size-sm);
    line-height: 1.55;
  }

  .legal-table--summary {
    min-width: 540px;
  }

  .legal-table th,
  .legal-table td {
    text-align: left;
    vertical-align: top;
    padding: var(--space-sm) var(--space-md);
    border-bottom: 1px solid var(--color-border-subtle);
    color: var(--color-text-secondary);
  }

  .legal-table thead th {
    font-weight: 700;
    color: var(--color-text);
    background-color: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border);
  }

  .legal-table tbody th {
    font-weight: 600;
    color: var(--color-text);
    width: 28%;
  }

  .legal-table tbody tr:last-child th,
  .legal-table tbody tr:last-child td {
    border-bottom: none;
  }

  @media (max-width: 640px) {
    .legal-doc {
      padding: var(--space-xs) 0 var(--space-xl);
      gap: var(--space-lg);
    }

    .legal-toc {
      padding: var(--space-md);
    }

    .legal-toc__list {
      grid-template-columns: 1fr;
      gap: var(--space-2xs);
    }

    .legal-toc__link {
      min-height: 40px;
    }

    .legal-intro {
      font-size: var(--font-size-base);
    }

    .legal-section p,
    .legal-section li {
      font-size: 0.9375rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .legal-toc__link,
    .legal-link {
      transition: none;
    }
  }

  @media print {
    .legal-doc {
      max-width: none;
      padding: 0;
      gap: 1rem;
      color: black;
    }

    .legal-toc {
      display: none;
    }

    .legal-header,
    .legal-section h2,
    .legal-callout,
    .table-scroll,
    .legal-table th,
    .legal-table td {
      border-color: gray;
      background-color: white;
      color: black;
    }

    .legal-section p,
    .legal-section li,
    .legal-intro,
    .legal-dates,
    .legal-link,
    .legal-section code {
      color: black;
      background-color: transparent;
    }

    .legal-title,
    .legal-section h2,
    .legal-section h3 {
      break-after: avoid;
      page-break-after: avoid;
    }

    .table-scroll {
      overflow: visible;
      border-radius: 0;
    }

    .legal-table,
    .legal-table--summary {
      min-width: 0;
      font-size: 9pt;
    }

    .legal-table tr,
    .legal-callout {
      break-inside: avoid;
      page-break-inside: avoid;
    }
  }
</style>
