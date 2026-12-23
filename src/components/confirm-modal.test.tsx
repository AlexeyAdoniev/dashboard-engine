import { StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ConfirmModal, type ConfirmModalProps } from '../index';

const content = { title: 'Delete item?', description: 'This action cannot be undone.' };
async function mount(overrides: Partial<ConfirmModalProps> = {}) {
  const props = { ...content, isOpen: true, onConfirm: vi.fn(), onCancel: vi.fn(), ...overrides };
  const result = await render(<StrictMode><ConfirmModal {...props} /></StrictMode>);
  return { ...result, props };
}

describe('ConfirmModal', () => {
  it('is hidden when closed and invokes no callbacks', async () => {
    const { props } = await mount({ isOpen: false });

    const dialog = page.getByRole('dialog');

    await expect.element(dialog).not.toBeInTheDocument();
    expect(props.onConfirm).not.toHaveBeenCalled();
    expect(props.onCancel).not.toHaveBeenCalled();
  });

  it('opens a named modal with a description, two buttons and Cancel focused', async () => {
    await mount();

    const dialog = page.getByRole('dialog', { name: content.title });

    await expect.element(dialog).toBeVisible();
    expect((dialog.element() as HTMLDialogElement).open).toBe(true);
    expect(dialog.element().matches(':modal')).toBe(true);
    await expect.element(dialog).toHaveAccessibleDescription(content.description);
    expect(page.getByRole('button').all()).toHaveLength(2);
    await expect.element(page.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('notifies Confirm once without implicitly closing or cancelling', async () => {
    const { props } = await mount();

    await page.getByRole('button', { name: 'Confirm' }).click();

    expect(props.onConfirm).toHaveBeenCalledTimes(1);
    expect(props.onCancel).not.toHaveBeenCalled();
    await expect.element(page.getByRole('dialog')).toBeVisible();
  });

  it('notifies Cancel once without confirming', async () => {
    const { props } = await mount();

    await page.getByRole('button', { name: 'Cancel' }).click();

    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('treats Escape as a controlled cancellation, never confirmation', async () => {
    const { props } = await mount();

    await userEvent.keyboard('{Escape}');

    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
    await expect.element(page.getByRole('dialog')).toBeVisible();
  });

  it('supports custom button labels and controlled close/reopen', async () => {
    const { props, rerender } = await mount({ confirmLabel: 'Delete', cancelLabel: 'Keep item' });

    await page.getByRole('button', { name: 'Delete' }).click();
    await rerender(<StrictMode><ConfirmModal {...props} isOpen={false} /></StrictMode>);

    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(props.onCancel).not.toHaveBeenCalled();

    await rerender(<StrictMode><ConfirmModal {...props} /></StrictMode>);

    await expect.element(page.getByRole('dialog')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Keep item' })).toHaveFocus();
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
  });

  it('contains keyboard focus and restores it to the opener after cancellation', async () => {
    function Harness() {
      const [isOpen, setIsOpen] = useState(false);
      return <><button onClick={() => setIsOpen(true)}>Open</button>
        <ConfirmModal {...content} isOpen={isOpen} onCancel={() => setIsOpen(false)} onConfirm={() => setIsOpen(false)} />
      </>;
    }
    await render(<StrictMode><Harness /></StrictMode>);
    const opener = page.getByRole('button', { name: 'Open' });

    await opener.click();
    await userEvent.tab();

    await expect.element(page.getByRole('button', { name: 'Confirm' })).toHaveFocus();

    await userEvent.tab({ shift: true });

    await expect.element(page.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');

    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    await expect.element(opener).toHaveFocus();
  });

  it('closes the native modal on unmount without reporting a decision', async () => {
    const { props, unmount } = await mount();
    const dialog = page.getByRole('dialog').element() as HTMLDialogElement;

    await unmount();

    expect(dialog.open).toBe(false);
    expect(props.onCancel).not.toHaveBeenCalled();
    expect(props.onConfirm).not.toHaveBeenCalled();
  });
});
