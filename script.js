document.addEventListener('DOMContentLoaded', () => {
    // --- 1. SELEÇÃO DE ELEMENTOS DO DOM ---
    const DOM = {
        form: document.getElementById('task-form'),
        input: document.getElementById('new-task-input'),
        assignee: document.getElementById('task-assignee'),
        priority: document.getElementById('task-priority'),
        dueDate: document.getElementById('task-duedate'),
        board: document.getElementById('task-board'),
        columns: {
            new: document.getElementById('col-new'),
            pending: document.getElementById('col-pending'),
            completed: document.getElementById('col-completed'),
            archived: document.getElementById('col-archived')
        },
        dateDisplay: document.getElementById('date-display')
    };

    // --- 2. CONFIGURAÇÃO INICIAL E ESTADO ---
    let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
    let draggedTaskId = null;
    let currentEditingId = null;

    // Botão "Limpar Concluídos"
    const clearCompletedBtn = document.createElement('button');
    clearCompletedBtn.textContent = 'Limpar Concluídos';
    clearCompletedBtn.className = 'btn-clear-completed';
    if (DOM.columns.completed && DOM.columns.completed.parentNode) {
        DOM.columns.completed.parentNode.insertBefore(clearCompletedBtn, DOM.columns.completed);
    }

    // Injeção do Modal
    const injectModal = () => {
        const modalHTML = `
        <div id="edit-modal" class="modal-overlay" style="display: none;">
            <div class="modal-content">
                <h3>Editar Tarefa</h3>
                <div id="modal-meta-info" style="text-align: center; margin-bottom: 15px; font-size: 0.85rem; color: var(--text-secondary);"></div>
                <form id="edit-form">
                    <div class="input-group-modal">
                        <label>Descrição</label>
                        <input type="text" id="edit-text" disabled>
                    </div>
                    <div class="input-group-modal">
                        <label>Alteração</label>
                        <input type="text" id="edit-modification" required>
                    </div>
                    <div class="input-group-modal">
                        <label>Quem vai fazer</label>
                        <input type="text" id="edit-assignee">
                    </div>
                    <div class="input-group-modal">
                        <label>Data</label>
                        <input type="date" id="edit-date">
                    </div>
                    <div class="input-group-modal">
                        <label>Prioridade</label>
                        <select id="edit-priority">
                            <option value="normal">Normal</option>
                            <option value="high">Alta</option>
                            <option value="urgent">Urgente</option>
                        </select>
                    </div>
                    <div class="modal-actions">
                        <button type="button" id="cancel-edit">Cancelar</button>
                        <button type="submit" id="save-edit">Salvar</button>
                    </div>
                </form>
                <div class="modal-history" id="history-section" style="display: none;">
                    <h4>Histórico de Alterações</h4>
                    <ul id="history-list" class="history-list"></ul>
                    <button type="button" id="toggle-history-btn" style="display: none;">Ver todo o histórico</button>
                </div>
            </div>
        </div>
    `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    };
    injectModal();

    // Elementos do Modal
    const editModal = document.getElementById('edit-modal');
    const editForm = document.getElementById('edit-form');
    const modalInputs = {
        text: document.getElementById('edit-text'),
        modification: document.getElementById('edit-modification'),
        assignee: document.getElementById('edit-assignee'),
        date: document.getElementById('edit-date'),
        priority: document.getElementById('edit-priority')
    };
    const modalUI = {
        cancelBtn: document.getElementById('cancel-edit'),
        historySection: document.getElementById('history-section'),
        historyList: document.getElementById('history-list'),
        toggleHistoryBtn: document.getElementById('toggle-history-btn'),
        metaInfo: document.getElementById('modal-meta-info')
    };

    // --- 3. FUNÇÕES AUXILIARES ---
    const updateDate = () => {
        const options = { weekday: 'long', day: 'numeric', month: 'long' };
        const dateString = new Date().toLocaleDateString('pt-BR', options);
        DOM.dateDisplay.textContent = dateString.charAt(0).toUpperCase() + dateString.slice(1);
    };

    const saveTasks = () => {
        localStorage.setItem('tasks', JSON.stringify(tasks));
        renderTasks();
    };

    // --- 4. LÓGICA DE NEGÓCIOS ---
    const handleAddTask = (text, assignee, priority, dueDate) => {
        tasks.push({
            id: Date.now(), // ID único baseado no timestamp
            text,
            status: 'new', // Nova tarefa vai para a coluna Novo
            assignee: assignee || 'Sem responsável',
            priority,
            dueDate,
            history: [] // Inicializa o histórico vazio
        });
        saveTasks();
    };

    const toggleArchive = (id) => {
        tasks = tasks.map(task => 
            task.id === id ? { ...task, status: task.status === 'archived' ? 'pending' : 'archived' } : task
        );
        saveTasks();
    };

    const deleteTask = (id) => {
        tasks = tasks.filter(task => task.id !== id);
        saveTasks();
    };

    const openEditModal = (id) => {
        const task = tasks.find(t => t.id === id);
        if (!task) return;

        currentEditingId = id;
        modalInputs.text.value = task.text;
        modalInputs.modification.value = task.text;
        modalInputs.assignee.value = task.assignee;
        modalInputs.date.value = task.dueDate;
        modalInputs.priority.value = task.priority;
        
        // Histórico
        const historyCount = task.history ? task.history.length : 0;
        modalUI.metaInfo.textContent = historyCount > 0 ? `Total de alterações: ${historyCount}` : 'Nenhuma alteração feita';
        modalUI.historyList.innerHTML = '';

        if (task.history && task.history.length > 0) {
            modalUI.historySection.style.display = 'block';
            task.history.forEach(item => {
                const li = document.createElement('li');
                li.className = 'history-item';
                li.textContent = `${item.date} - ${item.change}`;
                modalUI.historyList.appendChild(li);
            });

            if (task.history.length > 3) {
                modalUI.toggleHistoryBtn.style.display = 'block';
                modalUI.toggleHistoryBtn.textContent = 'Ver todo o histórico';
                modalUI.historyList.classList.remove('expanded');
            } else {
                modalUI.toggleHistoryBtn.style.display = 'none';
            }
        } else {
            modalUI.historySection.style.display = 'none';
            modalUI.toggleHistoryBtn.style.display = 'none';
        }
        editModal.style.display = 'flex';
    };

    const handleSaveEdit = () => {
        if (!currentEditingId) return;

        tasks = tasks.map(t => {
            if (t.id !== currentEditingId) return t;

            const newText = modalInputs.modification.value.trim();
            const newAssignee = modalInputs.assignee.value.trim();
            const newDate = modalInputs.date.value;
            const newPriority = modalInputs.priority.value;

            const changes = [];
            const priorityMap = { 'normal': 'Normal', 'high': 'Alta', 'urgent': 'Urgente' };
            const formatDate = (d) => d ? new Date(d + 'T00:00:00').toLocaleDateString('pt-BR') : 'Sem data';

            if (t.text !== newText) changes.push(`Alteração: "${newText}"`);
            if (t.assignee !== newAssignee) changes.push(`Responsável: "${t.assignee}" -> "${newAssignee}"`);
            if (t.dueDate !== newDate) changes.push(`Data: ${formatDate(t.dueDate)} -> ${formatDate(newDate)}`);
            if (t.priority !== newPriority) changes.push(`Prioridade: ${priorityMap[t.priority]} -> ${priorityMap[newPriority]}`);

            let newHistory = t.history || [];
            if (changes.length > 0) {
                const timestamp = new Date().toLocaleString('pt-BR');
                changes.forEach(change => newHistory.push({ date: timestamp, change }));
            }

            return { ...t, assignee: newAssignee, dueDate: newDate, priority: newPriority, history: newHistory };
        });

        saveTasks();
        editModal.style.display = 'none';
        currentEditingId = null;
    };

    const handleThanosSnap = () => {
        if (!confirm('Tem certeza que deseja excluir permanentemente todas as tarefas concluídas?')) return;

        const completedElements = DOM.columns.completed.querySelectorAll('.task-item');
        
        if (completedElements.length > 0) {
            let maxDelay = 0;
            completedElements.forEach(el => {
                const delay = Math.random() * 600;
                if (delay > maxDelay) maxDelay = delay;
                setTimeout(() => { el.classList.add('thanos-snap'); }, delay);
            });

            setTimeout(() => {
                tasks = tasks.filter(t => t.status !== 'completed');
                saveTasks();
            }, 1500 + maxDelay);
        } else {
            tasks = tasks.filter(t => t.status !== 'completed');
            saveTasks();
        }
    };

    // --- 5. RENDERIZAÇÃO ---
    const getTaskButtons = (status) => {
        if (status === 'archived') {
            return `
                <button class="btn-restore" aria-label="Desarquivar">Restaurar</button>
                <button class="btn-delete" aria-label="Deletar tarefa">Excluir</button>
            `;
        }
        return `
            <button class="btn-edit" aria-label="Editar tarefa">Editar</button>
            <button class="btn-archive" aria-label="Arquivar">📁 Arquivar</button>
            <button class="btn-delete" aria-label="Deletar tarefa">Excluir</button>
        `;
    };

    const createTaskElement = (task) => {
        const li = document.createElement('li');
        li.className = `task-item priority-${task.priority} ${task.status === 'completed' ? 'completed' : ''}`;
        li.setAttribute('draggable', 'true');
        li.dataset.id = task.id;

        // Eventos de Drag
        li.addEventListener('dragstart', () => {
            draggedTaskId = task.id;
            li.classList.add('dragging');
        });
        li.addEventListener('dragend', () => {
            li.classList.remove('dragging');
            draggedTaskId = null;
        });

        // Conteúdo
        const safeText = document.createElement('div');
        safeText.textContent = task.text;

        const dateHtml = task.dueDate 
            ? `<span class="due-date">📅 ${new Date(task.dueDate + 'T00:00:00').toLocaleDateString('pt-BR')}</span>` 
            : '';

        const historyCount = task.history ? task.history.length : 0;
        const historyHtml = historyCount > 0 
            ? `<div class="modification-count">Houve ${historyCount} alteração${historyCount > 1 ? 'ões' : ''}<br>Última: ${task.history[task.history.length - 1].date}</div>` 
            : '';

        li.innerHTML = `
            <div class="task-content">
                <div class="task-info">
                    <div class="text">${safeText.innerHTML}</div>
                    <div class="task-meta">
                        <span class="assignee">👤 ${task.assignee}</span>
                        ${dateHtml}
                    </div>
                    ${historyHtml}
                </div>
            </div>
            <div class="task-actions">
                ${getTaskButtons(task.status)}
            </div>
        `;
        return li;
    };

    const renderTasks = () => {
        // Limpa as colunas usando DocumentFragment para performance
        const fragments = {
            new: document.createDocumentFragment(),
            pending: document.createDocumentFragment(),
            completed: document.createDocumentFragment(),
            archived: document.createDocumentFragment()
        };

        // Ordenação
        const priorityWeight = { 'urgent': 3, 'high': 2, 'normal': 1 };
        const sortedTasks = [...tasks].sort((a, b) => {
            const weightA = priorityWeight[a.priority] || 1;
            const weightB = priorityWeight[b.priority] || 1;
            return weightB !== weightA ? weightB - weightA : b.id - a.id;
        });

        sortedTasks.forEach(task => {
            const li = createTaskElement(task);
            if (task.status === 'archived') fragments.archived.appendChild(li);
            else if (task.status === 'completed') fragments.completed.appendChild(li);
            else if (task.status === 'pending') fragments.pending.appendChild(li);
            else fragments.new.appendChild(li);
        });

        // Atualiza o DOM de uma vez
        DOM.columns.new.innerHTML = '';
        DOM.columns.new.appendChild(fragments.new);
        
        DOM.columns.pending.innerHTML = '';
        DOM.columns.pending.appendChild(fragments.pending);
        
        DOM.columns.completed.innerHTML = '';
        DOM.columns.completed.appendChild(fragments.completed);
        
        DOM.columns.archived.innerHTML = '';
        DOM.columns.archived.appendChild(fragments.archived);

        // Visibilidade do botão Limpar
        const hasCompletedTasks = tasks.some(t => t.status === 'completed');
        clearCompletedBtn.style.display = hasCompletedTasks ? 'block' : 'none';
    };

    // --- 6. EVENT LISTENERS ---
    
    DOM.form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = DOM.input.value.trim();
        if (!text) return;

        handleAddTask(
            text, 
            DOM.assignee.value.trim(), 
            DOM.priority.value, 
            DOM.dueDate.value
        );
        
        DOM.input.value = '';
        DOM.assignee.value = '';
        DOM.priority.value = 'normal';
        DOM.dueDate.value = '';
        DOM.input.focus();
    });

    DOM.board.addEventListener('click', (e) => {
        const target = e.target;
        const li = target.closest('.task-item');
        if (!li) return;
        const id = parseInt(li.dataset.id);

        if (target.closest('.btn-delete')) deleteTask(id);
        if (target.closest('.btn-edit')) openEditModal(id);
        if (target.closest('.btn-archive') || target.closest('.btn-restore')) toggleArchive(id);
    });

    clearCompletedBtn.addEventListener('click', handleThanosSnap);

    // Drag and Drop
    Object.values(DOM.columns).forEach(col => {
        col.addEventListener('dragover', (e) => e.preventDefault());
        col.addEventListener('drop', (e) => {
            e.preventDefault();
            if (!draggedTaskId) return;

            const statusMap = {
                'col-new': 'new',
                'col-pending': 'pending',
                'col-completed': 'completed',
                'col-archived': 'archived'
            };
            const newStatus = statusMap[col.id];
            
            tasks = tasks.map(t => t.id === draggedTaskId ? { ...t, status: newStatus } : t);
            saveTasks();
        });
    });

    // Modal Events
    modalUI.cancelBtn.addEventListener('click', () => {
        editModal.style.display = 'none';
        currentEditingId = null;
    });

    editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleSaveEdit();
    });

    modalUI.toggleHistoryBtn.addEventListener('click', () => {
        modalUI.historyList.classList.toggle('expanded');
        modalUI.toggleHistoryBtn.textContent = modalUI.historyList.classList.contains('expanded') 
            ? 'Ver menos' 
            : 'Ver todo o histórico';
    });

    editModal.addEventListener('click', (e) => {
        if (e.target === editModal) {
            editModal.style.display = 'none';
            currentEditingId = null;
        }
    });

    // --- 7. INICIALIZAÇÃO ---
    updateDate();
    renderTasks();
});