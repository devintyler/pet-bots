// The "To do" page: only the lists (todo-box.ts), asked for again whenever one comes back to it.
import { todoBox } from './todo-box.ts';

const look = todoBox(document.getElementById('note')!, document.getElementById('all')!);
document.addEventListener('visibilitychange', () => document.hidden || void look());
void look();
