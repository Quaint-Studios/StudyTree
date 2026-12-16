<script lang="ts">
  import { resolve } from '$app/paths';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';

  const TOC_ITEMS = [
    { id: 'section-1', label: '1. Open Licenses, Brand Boundaries, and Open-License Precedence' },
    { id: 'section-2', label: '2. Eligibility, parents, child learning profiles, and minors' },
    { id: 'section-3', label: '3. Accounts, cloud progress, and security' },
    { id: 'section-4', label: '4. Acceptable use of the Hosted Service' },
    { id: 'section-5', label: '5. Contributions and feedback' },
    { id: 'section-6', label: '6. Copyright inquiries' },
    { id: 'section-7', label: '7. Service availability, disclaimers, and limitation of liability' },
    { id: 'section-8', label: '8. Account export, deletion, suspension, and termination' },
    { id: 'section-9', label: '9. Dispute resolution and governing law' },
    { id: 'section-10', label: '10. Changes to these Terms' },
    { id: 'section-11', label: '11. General terms and contact' },
  ] as const;
</script>

<SeoHead
  title="Terms of Service | StudyTree"
  description="Hosted service terms, open-source license precedence (GNU AGPLv3, CC BY-SA 4.0, CC0), trademark notice, and dispute resolution for StudyTree."
  path="/terms"
  robots="index, follow"
  image={OG_IMAGES.general}
/>

<article class="legal-doc" aria-labelledby="terms-heading">
  <header class="legal-header">
    <h1 id="terms-heading" class="legal-title">Terms of Service</h1>
    <div class="legal-dates">
      <span>Effective date: December 14, 2026</span>
      <span class="legal-dates__sep" aria-hidden="true">|</span>
      <span>Last updated: December 16, 2026</span>
    </div>
    <p class="legal-intro">
      Welcome to StudyTree&trade; (<a href={resolve('/')} class="legal-link">studytree.org</a>), a
      free interactive learning platform operated by Quaint Studios LLC, a Florida limited liability
      company (5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United States). Quaint Studios LLC is
      currently a for-profit LLC and is not a 501(c)(3) tax-exempt nonprofit organization.
    </p>
    <p class="legal-intro">
      These Terms of Service (&ldquo;Terms&rdquo;) govern your use of the hosted website, user
      accounts, and parent-managed family features at studytree.org (the &ldquo;Hosted
      Service&rdquo;). When you create an account through our signup screen, you form a binding
      agreement to these Terms (either as an adult 18 or older, or through a parent or legal
      guardian reviewing and accepting these Terms on behalf of an eligible teen). Anonymous guest
      visitors, including children under 13, may browse studytree.org and practice public lessons
      without creating an account and without entering a contractual waiver, subject only to
      applicable law, the open licenses below, and the hosted-infrastructure abuse limits in Section
      4. Our <a href={resolve('/privacy')} class="legal-link">Privacy Policy</a> explains how we collect,
      store, protect, and delete personal information.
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

  <section id="section-1" class="legal-section" aria-labelledby="heading-section-1">
    <h2 id="heading-section-1">1. Open Licenses, Brand Boundaries, and Open-License Precedence</h2>
    <p>
      StudyTree separates the rules for our hosted website from the open licenses covering our
      software and curriculum. Four distinct layers apply:
    </p>
    <ol>
      <li>
        Hosted Service (studytree.org): These Terms govern only your use of the hosted website, user
        accounts, family tools, and server infrastructure operated by Quaint Studios LLC at
        studytree.org.
      </li>
      <li>
        Application Software (<code>apps/</code>, licensed under <code>AGPL-3.0-only</code>):
        StudyTree&rsquo;s web application and software source code in the <code>apps/</code>
        directory are licensed under the GNU Affero General Public License v3.0 (<code>
          AGPL-3.0-only
        </code>), which permits downloading, inspecting, modifying, redistributing, self-hosting,
        and commercial reuse under that license. Under AGPLv3 &sect; 13, anyone interacting with
        studytree.org over a network can access the Corresponding Source at no charge at
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href={OPEN_SOURCE_REPO_URL} target="_blank" rel="noopener" class="legal-link">
          github.com/Quaint-Studios/StudyTree
        </a>.
      </li>
      <li>
        Curriculum Content (<code>curriculum/</code>, licensed under <code>CC-BY-SA-4.0</code> and
        <code>CC0-1.0</code>): StudyTree&rsquo;s lessons, explanations, problem banks, and
        curriculum specifications in <code>curriculum/</code> are licensed under Creative Commons
        Attribution-ShareAlike 4.0 International (<code>CC-BY-SA-4.0</code>), which permits copying,
        sharing, adapting, and commercial reuse with attribution and ShareAlike. Sample code
        snippets inside lessons (and any datasets, schemas, or templates explicitly dedicated as
        public domain) are released under Creative Commons Zero (<code>CC0-1.0</code>), permitting
        unrestricted worldwide use including commercial reuse. These Terms impose zero intellectual
        property, copying, reuse, or Effective Technological Measure (DRM) restrictions on the
        open-licensed repository; narrow server-availability and anti-abuse rules in Section 4 apply
        strictly to hosted studytree.org server traffic.
      </li>
      <li>
        Trademarks and Brand Assets (All Rights Reserved): The StudyTree&trade; name (a common-law
        trademark of Quaint Studios LLC), the studytree.org domain, official wordmarks, logos, and
        mascot artwork are proprietary to Quaint Studios LLC and are not licensed under
        <code>AGPL-3.0-only</code> or <code>CC-BY-SA-4.0</code> (consistent with AGPLv3 &sect; 7(e)
        and CC BY-SA 4.0 &sect; 2(b)(2)). If you fork, mirror, or self-host the software or adapt
        the curriculum, you must remove StudyTree&rsquo;s brand assets and use your own project name
        and marks so readers are not misled about the source. This requirement never restricts
        legally required <code>AGPL-3.0-only</code> copyright and modification notices (&sect;&sect;
        4&ndash;5), <code>CC-BY-SA-4.0</code> attribution notices (&sect; 3(a)), or truthful
        nominative statements (such as &ldquo;Adapted from StudyTree&rdquo;) that do not imply
        official endorsement. Press and editorial guidelines appear on our
        <a href={resolve('/press')} class="legal-link">Press page</a>.
      </li>
    </ol>
    <p>
      Open-License Precedence Clause: Nothing in these Terms adds restrictions to, narrows, or
      overrides any freedom granted to you under <code>AGPL-3.0-only</code> (including &sect;&sect;
      4, 5, 7, 10, and 13 and commercial reuse), <code>CC-BY-SA-4.0</code> (including &sect;
      2(a)(5)(B) and commercial reuse), or <code>CC0-1.0</code> (including commercial reuse). If any provision
      of these Terms ever conflicts with those licenses regarding StudyTree&rsquo;s software source code
      or curriculum materials, the applicable open license controls.
    </p>
  </section>

  <section id="section-2" class="legal-section" aria-labelledby="heading-section-2">
    <h2 id="heading-section-2">2. Eligibility, parents, child learning profiles, and minors</h2>
    <p>
      Learners of any age may use StudyTree&rsquo;s public guest lessons without creating an
      account. Using public guest lessons stays strictly in temporary browser memory and does not
      require waiving statutory youth or consumer protections.
    </p>

    <h3>Children under 13 and parent-managed child learning profiles</h3>
    <p>Standalone accounts are not available to children under 13.</p>
    <p>
      An adult parent or legal guardian (18 or older) with a verified email address and the Parent
      role may complete verifiable parental consent in
      <a href={resolve('/family')} class="legal-link">Family Settings</a> and create up to 6 parent-managed
      under-13 child learning profiles inside their isolated account database. StudyTree is currently
      offered directly to individual learners and families; teachers, schools, and school districts may
      not use parent-managed child profiles to enroll students or supply parental consent on behalf of
      students. If you enable child learning profiles, you represent and confirm that:
    </p>
    <ul>
      <li>
        You are at least 18 years old and are the parent or legal guardian of each child for whom
        you create a profile.
      </li>
      <li>
        You will enter only a non-email nickname for each child profile (no email addresses, full
        legal names, or sensitive personal details) and will supervise your child&rsquo;s use of the
        Hosted Service.
      </li>
      <li>
        You are responsible for configuring your household child-mode exit lock and
        sibling-switching preferences in
        <a href={resolve('/family')} class="legal-link">Family Settings</a> (by default, exiting child
        mode requires your account password and sibling switching is off).
      </li>
      <li>
        You may review each child&rsquo;s progress, export a child&rsquo;s data as JSON, delete an
        individual child profile, or revoke parental consent (permanently deleting all child
        profiles and all child progress) at any time in
        <a href={resolve('/family')} class="legal-link">Family Settings</a> or by contacting
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
        or
        <a href="tel:+18137733339" class="legal-link">+1 (813) 773-3339</a>.
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
      </li>
    </ul>

    <h3>Teens ages 13 to 17 and minor capacity to contract</h3>
    <p>
      In the European Economic Area, learners below their country&rsquo;s digital consent age
      (between 13 and 16 depending on the member state) are not eligible to create an independent
      account and may practice all StudyTree lessons freely as anonymous guests without an account.
    </p>
    <p>
      Because minors under 18 generally have limited legal capacity to form binding contracts, an
      adult parent or legal guardian (18 or older) must review and accept these Terms on behalf of
      any eligible teen using a registered account, and is responsible for supervising that
      teen&rsquo;s account use.
    </p>
  </section>

  <section id="section-3" class="legal-section" aria-labelledby="heading-section-3">
    <h2 id="heading-section-3">3. Accounts, cloud progress, and security</h2>
    <p>
      An optional StudyTree account lets you sign in with an email address and password, verify your
      email address, reset a forgotten password, set a display name (a nickname is fine), manage
      eligible role settings, save your Learn hub layout preference, sync lesson completion
      summaries across devices in an isolated per-user database, export your data as JSON, and
      permanently delete your account. Verified adult accounts with the Parent role can also manage
      under-13 child learning profiles in
      <a href={resolve('/family')} class="legal-link">Family Settings</a>, and adult accounts (18
      and older, outside active child mode) may use our private in-app feedback inbox to send
      plain-text messages to StudyTree administrators (with optional email reply notifications for
      verified email addresses).
    </p>
    <p>If you create an account, you agree to:</p>
    <ul>
      <li>Provide an email address you are authorized to use and select your accurate age band.</li>
      <li>
        Keep your password confidential and notify us right away at
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
        if you suspect unauthorized access to your account.
      </li>
      <li>
        Respect role boundaries: Parent and Instructor roles are limited to adult accounts (18 and
        older), and Reviewer, Moderator, and Admin roles are granted only by Quaint Studios LLC.
        Selecting Instructor today records an optional early educator preference for upcoming tools;
        StudyTree does not currently provide classroom rosters or school-managed student records.
      </li>
    </ul>
  </section>

  <section id="section-4" class="legal-section" aria-labelledby="heading-section-4">
    <h2 id="heading-section-4">4. Acceptable use of the Hosted Service</h2>
    <p>
      These rules protect the availability and safety of hosted studytree.org servers and learners.
      While using the Hosted Service, you agree not to:
    </p>
    <ul>
      <li>
        Attack, disrupt, overload, or probe StudyTree&rsquo;s hosted servers, authentication
        endpoints, email relays, or databases (including denial-of-service attacks, credential
        stuffing, or high-volume automated traffic that degrades studytree.org availability for
        others).
      </li>
      <li>
        Attempt to bypass age-eligibility gates, child-mode locks, parental consent flows, role
        checks, rate limits, or per-user tenant database isolation.
      </li>
      <li>
        Impersonate Quaint Studios LLC, StudyTree maintainers, or another person, or misuse
        StudyTree&rsquo;s trademarks (including falsely implying official endorsement or 501(c)(3)
        nonprofit status).
      </li>
      <li>Transmit malware or use the Hosted Service for unlawful purposes.</li>
      <li>
        Misuse the adult feedback inbox to send spam, automated floods, harassment, threats, hate
        speech, or unlawful material, or submit sensitive personal information (such as passwords,
        financial or medical records, or personal details about children such as full names, birth
        dates, or schools). The feedback inbox is not monitored 24/7 and must not be used for
        emergencies (contact local emergency services instead) or for formal legal, copyright,
        security, or privacy notices (which must be sent to
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a href="mailto:contact@studytree.org" class="legal-link">contact@studytree.org</a>,
        <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>, or
        <a href="tel:+18137733339" class="legal-link">
          +1 (813) 773-3339
        </a><!-- eslint-enable svelte/no-navigation-without-resolve -->).
      </li>
    </ul>
    <p>
      Lawfully downloading, cloning, forking, adapting, redistributing, commercially reusing, or
      self-hosting StudyTree&rsquo;s open-source code or open curriculum from our repository under
      <code>AGPL-3.0-only</code>, <code>CC-BY-SA-4.0</code>, or <code>CC0-1.0</code> (while respecting
      our trademark boundaries and required notices) is welcomed and never violates these Terms.
    </p>
  </section>

  <section id="section-5" class="legal-section" aria-labelledby="heading-section-5">
    <h2 id="heading-section-5">5. Contributions and feedback</h2>
    <p>
      Public code and curriculum contributions submitted through pull requests on
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a href={OPEN_SOURCE_REPO_URL} target="_blank" rel="noopener" class="legal-link">
        github.com/Quaint-Studios/StudyTree
      </a>
      are licensed under the terms stated in <code>LICENSE.md</code> (<code>AGPL-3.0-only</code> for
      application code in <code>apps/</code> and <code>CC-BY-SA-4.0</code> for curriculum content in
      <code>curriculum/</code>, with sample code snippets inside lessons dedicated under
      <code>CC0-1.0</code>).
    </p>
    <p>
      <strong>Private adult feedback inbox and emailed suggestions:</strong> Signed-in adults (18
      and older, outside active child mode) may share informal product feedback, bug reports, or
      ideas with StudyTree administrators through the private in-app feedback inbox or by email.
      While your in-app feedback thread stays private between you and authorized StudyTree
      administrators (and is never published publicly or shared with other users), any product
      suggestions, bug reports, or ideas you submit are non-confidential for intellectual property
      purposes, and you grant Quaint Studios LLC a non-exclusive, worldwide, royalty-free,
      irrevocable, sublicensable license to use, modify, and incorporate them into StudyTree
      (including releasing improvements under <code>AGPL-3.0-only</code>, <code>CC-BY-SA-4.0</code>,
      or <code>CC0-1.0</code>) without obligation or compensation to you. Any personal details you
      include remain protected under our
      <a href={resolve('/privacy')} class="legal-link">Privacy Policy</a>.
    </p>
    <p>
      <strong>No guaranteed reply time and not for emergencies:</strong> StudyTree administrators review
      feedback as capacity permits, may respond at their discretion, have no obligation to respond, and
      provide no guaranteed response timeframe or 24/7 service-level agreement (SLA). We may close or
      remove inactive or abusive threads. The feedback inbox is not monitored 24/7, does not provide medical,
      mental-health, legal, or emergency assistance, and is not a channel for formal legal notices, dispute
      notices, copyright claims, unauthorized-access reports, or statutory privacy requests.
    </p>
  </section>

  <section id="section-6" class="legal-section" aria-labelledby="heading-section-6">
    <h2 id="heading-section-6">6. Copyright inquiries</h2>
    <p>
      Today, studytree.org does not host public user uploads, comments, or community forums. Public
      contributions submitted on GitHub are handled through GitHub&rsquo;s own copyright and DMCA
      process.
    </p>
    <p>
      If you believe material hosted directly on studytree.org infringes your copyright, send a
      written notice to
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a href="mailto:contact@studytree.org" class="legal-link">contact@studytree.org</a>
      or by mail to Quaint Studios LLC, 5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United States.
      Include a description of the copyrighted work, the exact URL on studytree.org, your contact information,
      a good-faith statement explaining why the use is not authorized, a statement that the information
      in your notice is accurate and that you are the copyright owner or authorized to act on the owner&rsquo;s
      behalf, and your physical or electronic signature.
    </p>
    <p>
      Because studytree.org accepts no public user-generated content today, Quaint Studios LLC has
      not registered a DMCA Designated Agent with the U.S. Copyright Office (17 U.S.C. &sect;
      512(c)(2)). Before enabling any future public user uploads on studytree.org, we will register
      a DMCA Designated Agent, publish the agent&rsquo;s details in these Terms, and enforce a
      repeat-infringer termination policy (17 U.S.C. &sect; 512(i)).
    </p>
  </section>

  <section id="section-7" class="legal-section" aria-labelledby="heading-section-7">
    <h2 id="heading-section-7">
      7. Service availability, disclaimers, and limitation of liability
    </h2>
    <p>
      StudyTree is a free educational platform under active development. We work to keep
      studytree.org accurate and dependable, though we may update, modify, or discontinue hosted
      features and cannot promise uninterrupted availability.
    </p>
    <p>
      Standalone use of StudyTree&rsquo;s open-licensed <code>apps/</code> software and
      <code>curriculum/</code> content outside the Hosted Service is governed by the warranty
      disclaimers and liability limits of <code>AGPL-3.0-only</code> (&sect;&sect; 15&ndash;16),
      <code>CC-BY-SA-4.0</code> (&sect; 5), and <code>CC0-1.0</code>, rather than this Section 7.
    </p>

    <div class="legal-conspicuous" role="note" aria-label="Warranty disclaimer and liability limit">
      <h3>Disclaimer of warranties</h3>
      <p>
        <strong>
          TO THE FULLEST EXTENT PERMITTED BY APPLICABLE LAW, THE HOSTED SERVICE IS PROVIDED
          &ldquo;AS IS&rdquo; AND &ldquo;AS AVAILABLE&rdquo; WITHOUT WARRANTIES OF ANY KIND, WHETHER
          EXPRESS, IMPLIED, OR STATUTORY, INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS
          FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.
        </strong> StudyTree lessons support self-paced learning and do not represent formal school accreditation,
        guaranteed academic outcomes, or professional advice, and any informal administrator replies in
        the feedback inbox are provided for general informational purposes only.
      </p>

      <h3>Limitation of liability</h3>
      <p>
        <strong>
          TO THE FULLEST EXTENT PERMITTED BY APPLICABLE LAW, QUAINT STUDIOS LLC AND ITS MEMBERS,
          CONTRIBUTORS, AND MAINTAINERS WILL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL,
          CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR LOSS OF DATA, REVENUE, OR PROFITS ARISING OUT
          OF OR RELATING TO YOUR USE OF THE HOSTED SERVICE. FOR ANY DIRECT CLAIM ARISING FROM THE
          FREE HOSTED SERVICE, OUR TOTAL AGGREGATE LIABILITY WILL NOT EXCEED $100 USD.
        </strong>
      </p>
    </div>

    <h3>Preservation of non-waivable rights</h3>
    <p>
      Some jurisdictions (including the European Economic Area, the United Kingdom, and certain US
      states) do not allow disclaiming certain implied warranties or limiting liability for gross
      negligence, willful misconduct, fraud, personal injury, or mandatory statutory consumer and
      privacy rights (including remedies under the Florida Deceptive and Unfair Trade Practices Act,
      Fla. Stat. &sect;&sect; 501.201 et seq., applicable state consumer protection statutes, and
      GDPR Article 82). Nothing in these Terms limits or waives any right or remedy that cannot
      lawfully be excluded under your local law.
    </p>
  </section>

  <section id="section-8" class="legal-section" aria-labelledby="heading-section-8">
    <h2 id="heading-section-8">8. Account export, deletion, suspension, and termination</h2>
    <p>
      You may export a machine-readable JSON copy of your account data in
      <a href={resolve('/account')} class="legal-link">Account Settings</a> (or any child
      profile&rsquo;s data in
      <a href={resolve('/family')} class="legal-link">Family Settings</a>), delete individual child
      profiles or revoke parental consent in
      <a href={resolve('/family')} class="legal-link">Family Settings</a>, or permanently delete
      your entire account in
      <a href={resolve('/account')} class="legal-link">Account Settings</a> (or by contacting
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>). Account
      deletion removes your core account records, feedback threads, sessions, and isolated learning
      database in accordance with our
      <a href={resolve('/privacy')} class="legal-link">Privacy Policy</a>. Accounts with no sign-in
      activity for 24 months (730 days) are automatically erased on the next daily retention cycle
      under our published retention schedule.
    </p>
    <p>
      We may restrict access to the feedback inbox or suspend or terminate a hosted account if it
      violates these Terms, abuses studytree.org infrastructure or the feedback inbox, circumvents
      age-eligibility or child-mode controls, misrepresents parental authority, or creates a
      security risk. Where practical and lawful, we will let you know why and give you a fair
      opportunity to resolve the issue.
    </p>
    <p>
      Suspending or terminating a hosted account affects only access to your account on
      studytree.org. It never revokes, terminates, or restricts any right you hold under
      <code>AGPL-3.0-only</code>, <code>CC-BY-SA-4.0</code>, or <code>CC0-1.0</code>, including your
      right to access the Corresponding Source under AGPLv3 &sect; 13.
    </p>
    <p>
      Sections that by their nature continue after account closure survive termination, including
      Section 1 (Open Licenses, Brand Boundaries, and Open-License Precedence), Section 5
      (Contributions and Feedback), Section 7 (Disclaimers and Limitation of Liability), Section 9
      (Dispute Resolution and Governing Law), and Section 11 (General Terms, including Severability,
      No Waiver, Assignment, and Entire Agreement).
    </p>
  </section>

  <section id="section-9" class="legal-section" aria-labelledby="heading-section-9">
    <h2 id="heading-section-9">9. Dispute resolution and governing law</h2>
    <p>
      We aim to resolve concerns directly and in good faith before either party turns to formal
      litigation, and these Terms do not impose mandatory arbitration.
    </p>
    <ol>
      <li>
        30-day informal resolution first: Before filing a formal legal claim against Quaint Studios
        LLC, you agree to send an email with the subject line &ldquo;Dispute Notice&rdquo; to
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:contact@studytree.org" class="legal-link">contact@studytree.org</a>
        (or mail a written notice to our Tampa address below) with a plain description of the dispute,
        the relief you seek, and your contact information. If Quaint Studios LLC has a claim against you,
        we will send a written notice to the email address on your account. Both parties agree to make
        a good-faith effort to resolve the dispute informally for 30 days after the notice is received.
        Applicable statutes of limitations are tolled while this 30-day informal resolution period is
        pending. Either party may seek urgent preliminary injunctive relief in a court of competent jurisdiction
        to stop an active security attack, unauthorized access, or trademark impersonation, and either
        party may bring a qualifying individual claim in small-claims court without waiting out the 30-day
        period.
      </li>
      <li>
        Governing law and Florida courts: These Terms and any dispute arising out of the Hosted
        Service are governed by the laws of the State of Florida, United States, excluding its
        conflict-of-law principles. Subject to the small-claims and urgent injunctive relief
        carveouts in Section 9.1 and the mandatory local consumer protections in Section 9.3, if a
        dispute is not resolved within the 30-day informal period, any formal claim must be brought
        exclusively in the state or federal courts serving Hillsborough County (Tampa), Florida, and
        both parties consent to personal jurisdiction and venue in those courts. These Terms contain
        no mandatory arbitration clause and no class-action arbitration waiver.
      </li>
      <li>
        Mandatory local consumer protections: If you are a consumer residing in the European
        Economic Area, the United Kingdom, or another jurisdiction whose mandatory laws guarantee
        you the protections of your home law or access to your local courts, those mandatory rights
        remain unaffected.
      </li>
    </ol>
  </section>

  <section id="section-10" class="legal-section" aria-labelledby="heading-section-10">
    <h2 id="heading-section-10">10. Changes to these Terms</h2>
    <p>
      We may update these Terms as StudyTree grows (for example, if we later introduce school
      integrations or community features). We will update the &ldquo;Last updated&rdquo; date above
      and, for material changes, give at least 30 days&rsquo; advance notice on studytree.org and by
      email to registered account holders before the changes take effect. Continuing to use a
      registered account after updated Terms take effect means you agree to them. If you do not
      agree to updated Terms, you can stop using studytree.org and export or delete your account
      before the effective date.
    </p>
  </section>

  <section id="section-11" class="legal-section" aria-labelledby="heading-section-11">
    <h2 id="heading-section-11">11. General terms and contact</h2>
    <p>
      If any part of these Terms is found unenforceable, the remaining parts stay in full effect.
      Failing to enforce a provision on one occasion does not waive our right to enforce it later.
    </p>
    <p>
      Assignment: You may not assign or transfer your hosted account or rights under these Terms
      without our written consent. Quaint Studios LLC may assign these Terms to a successor entity,
      including a future nonprofit stewardship organization, provided we give at least 30
      days&rsquo; advance notice on studytree.org and by email to registered account holders and
      give you a clear window to export or delete your account before any transfer takes effect.
    </p>
    <p>
      Together with our <a href={resolve('/privacy')} class="legal-link">Privacy Policy</a> (and subject
      always to the Open-License Precedence Clause in Section 1), these Terms represent the entire agreement
      between you and Quaint Studios LLC regarding the Hosted Service.
    </p>
    <p>Questions, legal notices, dispute notices, or copyright inquiries:</p>
    <ul>
      <li>
        General inquiries, account help, dispute notices, and copyright inquiries:
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:contact@studytree.org" class="legal-link">contact@studytree.org</a>
      </li>
      <li>
        Privacy, parental rights, account deletion, and unauthorized-access security reports:
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:privacy@studytree.org" class="legal-link">privacy@studytree.org</a>
      </li>
      <li>
        Dedicated business voicemail for privacy and parental inquiries:
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="tel:+18137733339" class="legal-link">+1 (813) 773-3339</a>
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

  .legal-conspicuous {
    padding: var(--space-lg);
    background-color: var(--color-warning-subtle);
    border: 1px solid var(--color-warning-border);
    border-left: 3px solid var(--color-warning-dot);
    border-radius: var(--radius-md);
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  .legal-conspicuous h3 {
    margin-top: 0;
    color: var(--color-text);
  }

  .legal-conspicuous h3:not(:first-child) {
    margin-top: var(--space-xs);
  }

  .legal-conspicuous p {
    color: var(--color-text);
  }

  .legal-conspicuous strong {
    font-weight: 700;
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

    .legal-conspicuous {
      padding: var(--space-md);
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
    .legal-conspicuous {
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

    .legal-conspicuous {
      break-inside: avoid;
      page-break-inside: avoid;
    }
  }
</style>
