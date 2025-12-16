
export interface TodoItem {
  id: string;
  task: string;
  completed: boolean;
}

export interface ProjectPlan {
  projectName: string;
  description: string;
  todos: string[];
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  text: string;
  isFinal: boolean;
}
