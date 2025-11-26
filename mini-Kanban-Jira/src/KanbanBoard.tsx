import React, { useState, useMemo, useEffect } from "react";

type Priority = "High" | "Medium" | "Low";

interface Task {
  id: string;
  title: string;
  description?: string;
  priority: Priority;
  estimate: number; // in hours
}

interface Column {
  id: string;
  name: string;
  tasks: Task[];
}

interface Board {
  columns: Column[];
}

const priorityOrder: Record<Priority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

const sortTasks = (tasks: Task[]): Task[] => {
  return [...tasks].sort((a, b) => {
    const pDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (pDiff !== 0) return pDiff;
    return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
  });
};

const initialBoard: Board = {
  columns: [
    {
      id: "todo",
      name: "To Do",
      tasks: sortTasks([
        {
          id: "t1",
          title: "Set up project",
          description: "Initialize repo and tooling",
          priority: "High",
          estimate: 2,
        },
        {
          id: "t2",
          title: "Write documentation",
          description: "Add README and basic docs",
          priority: "Medium",
          estimate: 3.5,
        },
        {
          id: "t3",
          title: "Create wireframes",
          description: "Rough UI sketches for the app",
          priority: "Low",
          estimate: 1.5,
        },
      ]),
    },
    {
      id: "inprogress",
      name: "In Progress",
      tasks: sortTasks([
        {
          id: "t4",
          title: "Build Kanban UI",
          description: "Implement columns and task cards",
          priority: "High",
          estimate: 5,
        },
        {
          id: "t5",
          title: "Add search feature",
          description: "Filter tasks by title",
          priority: "Medium",
          estimate: 2,
        },
      ]),
    },
    {
      id: "done",
      name: "Done",
      tasks: sortTasks([
        {
          id: "t6",
          title: "Create design spec",
          description: "Define UI/UX requirements",
          priority: "Low",
          estimate: 1,
        },
      ]),
    },
  ],
};

type SelectedTaskRef = {
  columnId: string;
  taskId: string;
};

type FieldErrors = {
  title?: string;
  estimate?: string;
  move?: string;
};

type ColumnFilter = "all" | string;

const KanbanBoard: React.FC = () => {
  const [board, setBoard] = useState<Board>(initialBoard);
  const [selected, setSelected] = useState<SelectedTaskRef | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [columnFilter, setColumnFilter] = useState<ColumnFilter>("all");
  const [moveTargetColumnId, setMoveTargetColumnId] = useState<string>("");

  // Form state for the selected task
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState<Priority>("Medium");
  const [editEstimateInput, setEditEstimateInput] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  // Derived: selected task + column
  const selectedColumn = useMemo(() => {
    if (!selected) return undefined;
    return board.columns.find((c) => c.id === selected.columnId);
  }, [board, selected]);

  const selectedTask = useMemo(() => {
    if (!selectedColumn || !selected) return undefined;
    return selectedColumn.tasks.find((t) => t.id === selected.taskId);
  }, [selectedColumn, selected]);

  // When selected task changes, sync details form
  useEffect(() => {
    if (selectedTask && selected) {
      setEditTitle(selectedTask.title);
      setEditDescription(selectedTask.description ?? "");
      setEditPriority(selectedTask.priority);
      setEditEstimateInput(String(selectedTask.estimate));
      setErrors({});
      setMoveTargetColumnId(selected.columnId);
    } else {
      setEditTitle("");
      setEditDescription("");
      setEditPriority("Medium");
      setEditEstimateInput("");
      setMoveTargetColumnId("");
    }
  }, [selectedTask, selected]);

  // Summary stats (full board, not filtered by search)
  const summary = useMemo(() => {
    let totalTasks = 0;
    let totalEstimate = 0;
    const perColumn: Record<string, { name: string; count: number }> = {};

    for (const col of board.columns) {
      const count = col.tasks.length;
      const estimate = col.tasks.reduce((sum, t) => sum + t.estimate, 0);
      totalTasks += count;
      totalEstimate += estimate;
      perColumn[col.id] = { name: col.name, count };
    }

    return { totalTasks, totalEstimate, perColumn };
  }, [board]);

  const handleSelectTask = (columnId: string, taskId: string) => {
    setSelected({ columnId, taskId });
  };

  const handleSearchChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ): void => {
    setSearchTerm(e.target.value);
  };

  const handleColumnFilterChange = (filter: ColumnFilter) => {
    setColumnFilter(filter);
  };

  const highlightMatch = (title: string, term: string): React.ReactNode => {
    const trimmed = term.trim();
    if (!trimmed) return title;

    const lowerTitle = title.toLowerCase();
    const lowerTerm = trimmed.toLowerCase();
    const idx = lowerTitle.indexOf(lowerTerm);
    if (idx === -1) return title;

    const before = title.slice(0, idx);
    const match = title.slice(idx, idx + trimmed.length);
    const after = title.slice(idx + trimmed.length);

    return (
      <>
        {before}
        <mark>{match}</mark>
        {after}
      </>
    );
  };

  const getVisibleTasksForColumn = (column: Column): Task[] => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return column.tasks;
    return column.tasks.filter((task) =>
      task.title.toLowerCase().includes(term)
    );
  };

  const validateAndSaveTask = () => {
    if (!selected || !selectedTask || !selectedColumn) return;
    const newErrors: FieldErrors = {};
    const trimmedTitle = editTitle.trim();

    // Title validation
    if (!trimmedTitle) {
      newErrors.title = "Title is required.";
    } else {
      const duplicate = selectedColumn.tasks.find(
        (t) =>
          t.id !== selectedTask.id &&
          t.title.trim().toLowerCase() === trimmedTitle.toLowerCase()
      );
      if (duplicate) {
        newErrors.title =
          "Another task in this column already has this title.";
      }
    }

    // Estimate validation
    const estimateValue = parseFloat(editEstimateInput);
    if (isNaN(estimateValue) || estimateValue <= 0) {
      newErrors.estimate = "Estimate must be a positive number.";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // Update board state
    setBoard((prev) => {
      const updatedColumns = prev.columns.map((col) => {
        if (col.id !== selected.columnId) return col;

        const updatedTasks = sortTasks(
          col.tasks.map((t) =>
            t.id === selectedTask.id
              ? {
                  ...t,
                  title: trimmedTitle,
                  description: editDescription,
                  priority: editPriority,
                  estimate: estimateValue,
                }
              : t
          )
        );

        return { ...col, tasks: updatedTasks };
      });

      return { ...prev, columns: updatedColumns };
    });

    setErrors({});
  };

  const handleMoveTask = () => {
    if (!selected || !selectedTask || !selectedColumn) return;
    const targetId = moveTargetColumnId || selected.columnId;

    if (targetId === selected.columnId) {
      setErrors((prev) => ({
        ...prev,
        move: "Please choose a different column to move this task.",
      }));
      return;
    }

    setBoard((prev) => {
      let movingTask: Task | undefined;
      const updatedColumns = prev.columns.map((col) => {
        if (col.id === selected.columnId) {
          const remaining = col.tasks.filter((t) => {
            if (t.id === selectedTask.id) {
              movingTask = t;
              return false;
            }
            return true;
          });
          return { ...col, tasks: remaining };
        }
        return col;
      });

      if (!movingTask) {
        return prev;
      }

      const finalColumns = updatedColumns.map((col) => {
        if (col.id === targetId) {
          return {
            ...col,
            tasks: sortTasks([...col.tasks, movingTask!]),
          };
        }
        return col;
      });

      return { ...prev, columns: finalColumns };
    });

    // Update selected reference to new column
    setSelected((prev) =>
      prev ? { ...prev, columnId: targetId } : prev
    );

    setErrors((prev) => ({ ...prev, move: undefined }));
  };

  const isSelectedTaskHiddenByColumnFilter =
    selected &&
    columnFilter !== "all" &&
    selected.columnId !== columnFilter;

  const visibleColumns = board.columns.filter((col) =>
    columnFilter === "all" ? true : col.id === columnFilter
  );

  return (
    <div className="kanban-root">
      {/* Search + Summary */}
      <div className="kanban-header">
        <div className="kanban-search">
          <input
            type="text"
            placeholder="Search tasks by title..."
            value={searchTerm}
            onChange={handleSearchChange}
          />
        </div>

        <div className="kanban-summary">
          <span>
            <strong>Total Tasks:</strong> {summary.totalTasks}
          </span>
          <span>
            <strong>Total Estimate:</strong>{" "}
            {summary.totalEstimate.toFixed(1)}h
          </span>
          <span className="kanban-summary-columns">
            {board.columns.map((col) => (
              <span key={col.id}>
                {col.name}: {summary.perColumn[col.id]?.count ?? 0}
              </span>
            ))}
          </span>
        </div>
      </div>

      {/* Column filter / focus */}
      <div className="kanban-column-filter">
        <button
          className={
            columnFilter === "all" ? "filter-btn active" : "filter-btn"
          }
          onClick={() => handleColumnFilterChange("all")}
        >
          All
        </button>
        {board.columns.map((col) => (
          <button
            key={col.id}
            className={
              columnFilter === col.id ? "filter-btn active" : "filter-btn"
            }
            onClick={() => handleColumnFilterChange(col.id)}
          >
            {col.name}
          </button>
        ))}
      </div>

      {/* Main layout: Board + Details */}
      <div className="kanban-layout">
        {/* Board view */}
        <div className="kanban-board">
          {visibleColumns.map((column) => {
            const visibleTasks = getVisibleTasksForColumn(column);
            return (
              <div key={column.id} className="kanban-column">
                <div className="kanban-column-header">
                  <h3>{column.name}</h3>
                  <span className="kanban-column-count">
                    {visibleTasks.length} task
                    {visibleTasks.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <div className="kanban-column-body">
                  {visibleTasks.length === 0 ? (
                    <div className="kanban-empty-column">
                      No tasks to show
                    </div>
                  ) : (
                    visibleTasks.map((task) => {
                      const isSelected =
                        selected?.columnId === column.id &&
                        selected?.taskId === task.id;
                      return (
                        <button
                          key={task.id}
                          className={
                            isSelected
                              ? "kanban-task-card selected"
                              : "kanban-task-card"
                          }
                          onClick={() =>
                            handleSelectTask(column.id, task.id)
                          }
                        >
                          <div className="kanban-task-title">
                            {highlightMatch(task.title, searchTerm)}
                          </div>
                          <div className="kanban-task-meta">
                            <span
                              className={`badge badge-${task.priority.toLowerCase()}`}
                            >
                              {task.priority}
                            </span>
                            <span className="estimate">
                              {task.estimate}h
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Details panel */}
        <div className="kanban-details">
          <h2>Task Details</h2>
          {!selectedTask || !selectedColumn || !selected ? (
            <p className="kanban-no-selection">
              Select a task card to see its details.
            </p>
          ) : (
            <div className="kanban-details-content">
              <div className="kanban-details-row">
                <label>
                  Title<span className="required">*</span>
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
                {errors.title && (
                  <div className="field-error">{errors.title}</div>
                )}
              </div>

              <div className="kanban-details-row">
                <label>Description</label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="kanban-details-row">
                <label>Priority</label>
                <select
                  value={editPriority}
                  onChange={(e) =>
                    setEditPriority(e.target.value as Priority)
                  }
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <div className="kanban-details-row">
                <label>Estimate (hours)</label>
                <input
                  type="number"
                  step="0.1"
                  value={editEstimateInput}
                  onChange={(e) =>
                    setEditEstimateInput(e.target.value)
                  }
                />
                {errors.estimate && (
                  <div className="field-error">{errors.estimate}</div>
                )}
              </div>

              <div className="kanban-details-row">
                <label>Current Column</label>
                <div className="static-field">
                  {selectedColumn.name}
                </div>
              </div>

              <div className="kanban-details-row">
                <label>Task Key</label>
                <div className="static-field">
                  {selected.columnId}/{selected.taskId}
                </div>
              </div>

              <div className="kanban-details-actions">
                <button onClick={validateAndSaveTask}>Save</button>
              </div>

              <hr />

              <div className="kanban-details-row">
                <label>Move to column</label>
                <select
                  value={moveTargetColumnId || selected?.columnId || ""}
                  onChange={(e) =>
                    setMoveTargetColumnId(e.target.value)
                  }
                >
                  {board.columns.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
                {errors.move && (
                  <div className="field-error">{errors.move}</div>
                )}
                <div className="kanban-details-actions">
                  <button onClick={handleMoveTask}>Move Task</button>
                </div>
              </div>

              {isSelectedTaskHiddenByColumnFilter && (
                <div className="hidden-task-notice">
                  This task is in the “{selectedColumn.name}” column,
                  which is currently hidden. Click “All” to view it on
                  the board.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default KanbanBoard;