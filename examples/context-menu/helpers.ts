import type { ContextMenuContext, Gantt } from '@ganttlane/dom';

/** The methods of the chart that the items of the menu call. */
export type TaskEditor = Pick<Gantt, 'removeLink' | 'updateTask'>;

/** One item of the menu: how it looks, and what it does with the chart. */
export interface MenuAction {
  readonly label: string;
  /** Items of different groups are divided by a separator. */
  readonly group: string;
  readonly disabled: boolean;
  readonly destructive?: boolean;
  /** Runs the action; resolves to a sentence for the status line. */
  readonly run: (editor: TaskEditor) => Promise<string>;
}

/** What a change of the chart came to, in words. */
function said(done: string, result: { status: string; reason?: string }): string {
  return result.status === 'committed' || result.status === 'deleted'
    ? done
    : `Nothing changed (${result.reason ?? result.status}).`;
}

/**
 * The items of the menu of a task. What the chart would refuse is disabled
 * (`context.permissions`): a locked task, a read-only chart, a group that follows its children.
 *
 * @param context - What `contextMenu.render` is called with.
 * @returns The items, in the order the menu shows them.
 */
export function actionsFor(context: ContextMenuContext): MenuAction[] {
  const { task, permissions, predecessors, successors } = context;
  const links = [...predecessors, ...successors];
  return [
    {
      label: 'Mark as done',
      group: 'task',
      disabled: !permissions.progress || task.progress === 100,
      run: async (editor) =>
        said(`${task.name} is done.`, await editor.updateTask(task.id, { progress: 100 })),
    },
    {
      label: 'Move a week later',
      group: 'task',
      disabled: !permissions.move || !task.start,
      run: async (editor) => {
        if (!task.start) return `${task.name} has no bar to move.`;
        // A `Date` is read through the local clock: `setDate` keeps the time of day.
        const start = new Date(task.start);
        start.setDate(start.getDate() + 7);
        return said(
          `${task.name} moved a week later.`,
          await editor.updateTask(task.id, { start }),
        );
      },
    },
    {
      label: 'Remove its dependencies',
      group: 'danger',
      destructive: true,
      disabled: !permissions.link || links.length === 0,
      run: async (editor) => {
        for (const link of links) {
          const result = await editor.removeLink(link.id);
          if (result.status !== 'deleted') return said('', result);
        }
        return `${task.name} has no dependencies now.`;
      },
    },
  ];
}
