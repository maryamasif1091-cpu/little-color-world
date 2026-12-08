/**
 * history.js
 * Undo / Redo for the Coloring Studio.
 * Every action (a fill, a brush stroke, clearing...) is pushed as an object
 * with an undo() and a redo() function.
 */
export class History {
  constructor(onChange = () => {}, limit = 60) {
    this.undoStack = [];
    this.redoStack = [];
    this.limit = limit;
    this.onChange = onChange;
  }

  push(action) {
    this.undoStack.push(action);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
    this.onChange();
  }

  undo() {
    const action = this.undoStack.pop();
    if (!action) return false;
    action.undo();
    this.redoStack.push(action);
    this.onChange();
    return true;
  }

  redo() {
    const action = this.redoStack.pop();
    if (!action) return false;
    action.redo();
    this.undoStack.push(action);
    this.onChange();
    return true;
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
    this.onChange();
  }

  get canUndo() { return this.undoStack.length > 0; }

  get canRedo() { return this.redoStack.length > 0; }
}
