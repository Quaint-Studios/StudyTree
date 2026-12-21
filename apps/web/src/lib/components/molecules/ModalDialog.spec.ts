import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import AdminTabBar from '#lib/components/molecules/AdminTabBar.svelte';
import ConfirmDialog from '#lib/components/molecules/ConfirmDialog.svelte';
import ModalDialog, {
  MODAL_FOCUSABLE_SELECTOR,
  getFocusableElements,
  resolveNextModalFocusTarget,
} from '#lib/components/molecules/ModalDialog.svelte';

const sampleBodySnippet = createRawSnippet(() => ({
  render: () => '<p>Dialog body content</p>',
}));

describe('ModalDialog focus-trap helpers', () => {
  it('keeps focus on the dialog container when no focusable descendants exist', () => {
    const dialog = { id: 'dialog' };
    expect(resolveNextModalFocusTarget(dialog, [], dialog, false)).toBe(dialog);
    expect(resolveNextModalFocusTarget(dialog, [], dialog, true)).toBe(dialog);
    expect(resolveNextModalFocusTarget(dialog, [], { id: 'outside' }, false)).toBe(dialog);
  });

  it('cycles Tab and Shift+Tab cleanly across focusable descendants', () => {
    const dialog = { id: 'dialog' };
    const first = { id: 'close' };
    const middle = { id: 'input' };
    const last = { id: 'submit' };
    const outside = { id: 'outside' };
    const focusable = [first, middle, last];

    // Forward Tab
    expect(resolveNextModalFocusTarget(dialog, focusable, first, false)).toBeNull();
    expect(resolveNextModalFocusTarget(dialog, focusable, middle, false)).toBeNull();
    expect(resolveNextModalFocusTarget(dialog, focusable, last, false)).toBe(first);
    expect(resolveNextModalFocusTarget(dialog, focusable, dialog, false)).toBe(first);
    expect(resolveNextModalFocusTarget(dialog, focusable, outside, false)).toBe(first);

    // Backward Shift+Tab
    expect(resolveNextModalFocusTarget(dialog, focusable, last, true)).toBeNull();
    expect(resolveNextModalFocusTarget(dialog, focusable, middle, true)).toBeNull();
    expect(resolveNextModalFocusTarget(dialog, focusable, first, true)).toBe(last);
    expect(resolveNextModalFocusTarget(dialog, focusable, dialog, true)).toBe(last);
    expect(resolveNextModalFocusTarget(dialog, focusable, outside, true)).toBe(last);
  });

  it('keeps a single focusable descendant trapped on both Tab and Shift+Tab', () => {
    const dialog = { id: 'dialog' };
    const only = { id: 'only' };

    expect(resolveNextModalFocusTarget(dialog, [only], only, false)).toBe(only);
    expect(resolveNextModalFocusTarget(dialog, [only], only, true)).toBe(only);
    expect(resolveNextModalFocusTarget(dialog, [only], dialog, false)).toBe(only);
    expect(resolveNextModalFocusTarget(dialog, [only], dialog, true)).toBe(only);
  });

  it('filters hidden, aria-hidden, and inert elements from query results', () => {
    const visibleBtn = {
      hasAttribute: () => false,
      getAttribute: () => null,
      closest: () => null,
    };
    const hiddenBtn = {
      hasAttribute: (attr: string) => attr === 'hidden',
      getAttribute: () => null,
      closest: () => null,
    };
    const ariaHiddenBtn = {
      hasAttribute: () => false,
      getAttribute: (attr: string) => (attr === 'aria-hidden' ? 'true' : null),
      closest: () => null,
    };
    const inertBtn = {
      hasAttribute: () => false,
      getAttribute: () => null,
      closest: () => ({}),
    };

    const container = {
      querySelectorAll: (selector: string) => {
        expect(selector).toBe(MODAL_FOCUSABLE_SELECTOR);
        return [visibleBtn, hiddenBtn, ariaHiddenBtn, inertBtn];
      },
    } as unknown as ParentNode;

    expect(getFocusableElements(container)).toEqual([visibleBtn]);
    expect(getFocusableElements(null)).toEqual([]);
  });
});

describe('ModalDialog and ConfirmDialog SSR accessibility contract', () => {
  it('renders nothing when closed and dialog semantics with tabindex="-1" when open', () => {
    const closed = render(ModalDialog, {
      props: {
        open: false,
        title: 'Confirm action',
        titleId: 'test-modal-title',
        onclose: () => {},
        children: sampleBodySnippet,
      },
    });
    expect(closed.body).not.toContain('role="dialog"');

    const opened = render(ModalDialog, {
      props: {
        open: true,
        title: 'Confirm action',
        titleId: 'test-modal-title',
        closeLabel: 'Close test dialog',
        onclose: () => {},
        children: sampleBodySnippet,
      },
    });
    expect(opened.body).toContain('role="dialog"');
    expect(opened.body).toContain('aria-modal="true"');
    expect(opened.body).toContain('aria-labelledby="test-modal-title"');
    expect(opened.body).toContain('tabindex="-1"');
    expect(opened.body).toContain('aria-label="Close test dialog"');
    expect(opened.body).toContain('Dialog body content');
  });

  it('composes ModalDialog cleanly inside ConfirmDialog with role mutation details', () => {
    const closed = render(ConfirmDialog, {
      props: {
        request: null,
        onclose: () => {},
      },
    });
    expect(closed.body).not.toContain('role="dialog"');

    const opened = render(ConfirmDialog, {
      props: {
        request: {
          userId: 'usr_target_1',
          name: 'Alex Rivera',
          email: 'alex@studytree.example',
          role: 'admin',
          action: 'grant',
        },
        onclose: () => {},
      },
    });
    expect(opened.body).toContain('role="dialog"');
    expect(opened.body).toContain('aria-modal="true"');
    expect(opened.body).toContain('aria-labelledby="confirm-dialog-title"');
    expect(opened.body).toContain('tabindex="-1"');
    expect(opened.body).toContain('Grant Admin role?');
    expect(opened.body).toContain('High-privilege role:');
    expect(opened.body).toContain('Confirm Grant');
  });
});

describe('AdminTabBar semantic navigation accessibility', () => {
  it('uses <nav> with aria-current="page" and omits tablist/tab/aria-selected roles', () => {
    const linkMode = render(AdminTabBar, {
      props: {
        activeTab: 'feedback',
        feedbackCount: 4,
      },
    });
    expect(linkMode.body).toMatch(/<nav class="admin-tabs[^"]*" aria-label="Admin sections">/);
    expect(linkMode.body).not.toContain('role="tablist"');
    expect(linkMode.body).not.toContain('role="tab"');
    expect(linkMode.body).not.toContain('aria-selected');
    expect(linkMode.body).toMatch(
      /href="\/admin\/feedback" class="admin-tab[^"]*" aria-current="page"/,
    );

    const interactiveMode = render(AdminTabBar, {
      props: {
        activeTab: 'audit',
        accountsCount: 12,
        auditCount: 3,
        onSelectAdminTab: () => {},
      },
    });
    expect(interactiveMode.body).toMatch(
      /<nav class="admin-tabs[^"]*" aria-label="Admin sections">/,
    );
    expect(interactiveMode.body).not.toContain('role="tablist"');
    expect(interactiveMode.body).not.toContain('role="tab"');
    expect(interactiveMode.body).not.toContain('aria-selected');
    const currentMatches = interactiveMode.body.match(/aria-current="page"/g) ?? [];
    expect(currentMatches).toHaveLength(1);
  });
});
