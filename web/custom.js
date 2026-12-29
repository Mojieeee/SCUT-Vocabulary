;(() => {
  'use strict';

  const letters = ['A', 'B', 'C', 'D'];
  const paths = {
    plus: 'M12 5v14M5 12h14',
    close: 'M6 6l12 12M6 18 18 6',
    back: 'm15 5-7 7 7 7',
    right: 'm9 5 7 7-7 7',
    pen: 'm15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 6Z',
    remove: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    upload: 'M12 15V3M7 8l5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
    import: 'M12 3v12M7 10l5 5 5-5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
    book: 'M5 19V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0 0 4h12M9 7h6M9 11h4'
  };
  const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const uid = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  const button = (action, label, style = '', glyph = '') =>
    `<button type="button" data-scm="${action}" class="scm-btn ${style}">${glyph ? icon(glyph) : ''}${label}</button>`;
  const submit = label => `<button class="scm-btn scm-primary" type="submit">${label}</button>`;
  let dialog, view, page, sets, setIndex, questionIndex, confirmAction;
  let dirty, listScroll, detailScroll;

  function render(kind, title, html, footer = '') {
    page = kind;
    dirty = false;
    confirmAction = null;
    dialog.setAttribute('aria-labelledby', 'scm-title');
    const home = kind === 'list';
    dialog.innerHTML = `<form class="scm-view" novalidate>
      <div class="scm-head">
        ${home ? '<span></span>' : '<button type="button" data-scm="back" aria-label="返回">' + icon('back') + '</button>'}
        <h2 id="scm-title">${escape(title)}</h2>
        ${home ? '<button type="button" data-scm="back" aria-label="关闭">' + icon('close') + '</button>' : '<span></span>'}
      </div>
      <div class="scm-body">${html}</div>
      <div class="scm-error" role="alert" hidden></div>
      ${footer ? `<div class="scm-foot">${footer}</div>` : ''}
    </form>`;
    view = dialog.querySelector('.scm-view');
    if (dialog.open) dialog.focus({ preventScroll: true });
  }

  function showError(message, field) {
    const box = view.querySelector('.scm-error');
    box.textContent = message;
    box.hidden = false;
    if (field) field.focus();
  }

  function confirmChange(title, message, label, action) {
    confirmAction = action;
    view.hidden = true;
    dialog.setAttribute('aria-labelledby', 'scm-confirm-title');
    dialog.insertAdjacentHTML('beforeend', `<div class="scm-confirm">
      <h2 id="scm-confirm-title">${title}</h2><p>${escape(message)}</p>
      <div class="scm-actions">${button('cancel', '取消', 'scm-quiet')}${button('confirm', label, 'scm-destructive')}</div>
    </div>`);
    dialog.querySelector('[data-scm="cancel"]').focus({ preventScroll: true });
  }

  function cancelConfirm() {
    confirmAction = null;
    dialog.querySelector('.scm-confirm').remove();
    view.hidden = false;
    dialog.setAttribute('aria-labelledby', 'scm-title');
    dialog.focus({ preventScroll: true });
  }

  function leave() {
    if (page === 'list') {
      if (dialog.close) dialog.close();
      dialog.remove();
      dialog = view = sets = null;
    } else if (page === 'detail' || page === 'create') showList();
    else showSet(setIndex);
  }

  window.customBack = () => {
    if (!dialog || !dialog.hasAttribute('open')) return false;
    if (confirmAction) cancelConfirm();
    else if (dirty) confirmChange('放弃修改？', '本次编辑还没有保存。', '放弃修改', leave);
    else leave();
    return true;
  };

  function save(next) {
    try {
      if (window.customAPI.save(next)) {
        sets = next;
        return true;
      }
    } catch (_) {}
    showError('保存失败，原题单已保留。请检查存储空间和题目格式。');
    return false;
  }

  function showList() {
    const cards = sets.map((s, i) => `<button class="scm-row" type="button" data-scm="set" data-index="${i}">
      <span class="scm-book">${icon('book')}</span><span class="scm-name">${escape(s.name)}</span>
      <span class="scm-meta">${s.problems.length} 题</span>${icon('right')}</button>`).join('');
    render('list', '自建题单',
      `<div class="scm-actions">${button('create', '新建题单', 'scm-primary', 'plus')}${button('import', '导入 JSON', 'scm-quiet', 'import')}</div>
       <input type="file" accept=".json,application/json" class="scm-file" hidden>
       ${cards ? `<div class="scm-rows">${cards}</div>` :
         `<div class="scm-empty"><span>${icon('book')}</span><strong>还没有自建题单</strong><p>添加四选一题目，或导入已有的 JSON 题单。<br>每个题单可收录 1 至 570 题。</p></div>`}`);
    view.querySelector('.scm-body').scrollTop = listScroll;
  }

  function showSet(index) {
    setIndex = index;
    const s = sets[index];
    render('detail', s.name, `<div class="scm-tools">
      ${button('rename', '改名', '', 'pen')}${button('export', '导出', '', 'upload')}${button('delete-set', '删除', 'scm-danger', 'remove')}
      </div><div class="scm-section">共 ${s.problems.length} 题</div>
      <div class="scm-rows">${s.problems.map((q, i) => `<button class="scm-row" type="button" data-scm="question" data-index="${i}">
        <span class="scm-number">${i+1}</span><span class="scm-question">${escape(q.problem)}</span>${icon('right')}</button>`).join('')}</div>`,
      s.problems.length < 570 ? button('add', '添加题目', 'scm-primary', 'plus') : '<span class="scm-meta">已达到 570 题上限</span>');
    view.querySelector('.scm-body').scrollTop = detailScroll;
  }

  const nameField = name => `<label class="scm-field">题单名称<input type="text" autocomplete="off" name="deckName" placeholder="输入题单名称" maxlength="36" value="${escape(name)}" required></label>`;

  function showEditor(kind, index = -1) {
    questionIndex = index;
    const q = index >= 0 ? sets[setIndex].problems[index] : {problem: '', choices: ['', '', '', ''], answer: ''};
    const title = { create: '新建题单', add: '添加题目', edit: '编辑题目' }[kind];
    render(kind, title, `${kind === 'create' ? nameField('') : ''}
      <label class="scm-field">${kind === 'create' ? '第 1 题 · 题干' : '题干'}<textarea name="problem" maxlength="5000" placeholder="输入题干，用 ___ 标出填空位置" rows="3" required>${escape(q.problem)}</textarea></label>
      <fieldset class="scm-options"><legend>选项 <span>点击字母标记正确答案</span></legend>
        ${letters.map((key, i) => `<div class="scm-option">
          <label><input type="radio" name="answer" value="${key}" aria-label="将 ${key} 设为正确答案" ${key === q.answer ? 'checked' : ''}><span>${key}</span></label>
          <input type="text" maxlength="1000" name="choice${key}" placeholder="选项 ${key}" aria-label="选项 ${key}" value="${escape(q.choices[i])}" required>
        </div>`).join('')}
      </fieldset>`,
      (index >= 0 ? button('delete-question', '删除题目', 'scm-danger') : '') + submit(kind === 'create' ? '保存题单' : '保存题目'));
  }

  function submitForm() {
    if (!['rename', 'create', 'edit', 'add'].includes(page)) return;
    const f = view.elements;
    const next = sets.slice();
    const name = f.deckName?.value.trim();
    if (f.deckName && !name) return showError('请填写题单名称。', f.deckName);
    if (page === 'rename') {
      next[setIndex] = {...sets[setIndex], name};
      if (save(next)) showSet(setIndex);
      return;
    }
    const problem = f.problem.value.trim();
    if (!problem) return showError('请填写题干。', f.problem);
    const choices = letters.map(key => f['choice' + key].value.trim());
    const empty = choices.findIndex(value => !value);
    if (empty !== -1) return showError('请补全四个选项。', f['choice' + letters[empty]]);
    const answer = f.answer.value;
    if (!answer) return showError('请点击选项左侧的字母，标记正确答案。', f.answer[0]);
    const q = {id: uid('q'), problem, choices, answer};
    if (page === 'create') {
      next.push({id: uid('c'), name, problems: [q]});
      detailScroll = 0;
      if (save(next)) showSet(next.length - 1);
      return;
    }
    const s = sets[setIndex];
    const problems = s.problems.slice();
    if (page === 'add') {
      problems.push(q);
      detailScroll = Number.MAX_SAFE_INTEGER;
    } else {
      // 内容变化时使用新题号，历史记录继续指向原题。
      const old = problems[questionIndex];
      const changed = old.problem !== problem || old.answer !== answer || choices.some((c, i) => c !== old.choices[i]);
      problems[questionIndex] = changed ? q : old;
    }
    next[setIndex] = {...s, problems};
    if (save(next)) showSet(setIndex);
  }

  function removeSet(lastQuestion) {
    const name = sets[setIndex].name;
    const message = lastQuestion ? '这是题单中最后一道题。删除后，整个题单也会一并删除。' : `将删除「${name}」中的所有题目，操作无法撤销。`;
    confirmChange('删除题单？', message, '删除题单', () => {
      if (save(sets.filter((_, i) => i !== setIndex))) showList();
    });
  }

  function removeQuestion() {
    const s = sets[setIndex];
    if (s.problems.length === 1) return removeSet(true);
    confirmChange('删除这道题？', `将从「${s.name}」中删除第 ${questionIndex + 1} 题，操作无法撤销。`, '删除题目', () => {
      const next = sets.slice();
      next[setIndex] = {...s, problems: s.problems.filter((_, i) => i !== questionIndex)};
      if (save(next)) showSet(setIndex);
    });
  }

  // 与原始题单的 JSON 格式保持一致。导入时只接收题目数据，不沿用外部编号。
  async function importSet(file) {
    const original = view;
    const valid = value => typeof value === 'string' && value.trim().length > 0;
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) return showError('题单文件过大，请选择小于 12 MB 的 JSON 文件。');
    try {
      const raw = await file.text();
      if (original !== view) return;
      const data = JSON.parse(raw.replace(/^\uFEFF/, ''));
      if (!valid(data?.name) || data.name.trim().length > 36) return showError('题单名称需要 1 至 36 个字符。');
      if (!Array.isArray(data.problems) || !data.problems.length || data.problems.length > 570) {
        return showError('请选择一份含 1 至 570 道题的 JSON 题单。');
      }
      const problems = [];
      for (const q of data.problems) {
        if (!valid(q?.problem) || q.problem.length > 5000 || !Array.isArray(q.choices) || q.choices.length !== 4 ||
            !q.choices.every(c => valid(c) && c.length <= 1000) || !letters.includes(q.answer)) {
          return showError(`第 ${problems.length + 1} 题格式有误。请检查题干、四个选项和正确答案（A 至 D）。`);
        }
        problems.push({id: uid('q'), problem: q.problem, choices: q.choices, answer: q.answer});
      }
      const next = [...sets, {id: uid('c'), name: data.name.trim(), problems}];
      detailScroll = 0;
      if (save(next)) showSet(next.length - 1);
    } catch (_) {
      if (original === view) showError('无法读取题单，请选择有效的 JSON 文件。');
    }
  }

  function exportSet() {
    const {name, problems} = sets[setIndex];
    const data = {name, problems: problems.map(({problem, choices, answer}) => ({problem, choices, answer}))};
    const filename = name.replace(/[\\/:*?"<>|\u0000-\u001F]/g, '_') + '.json';
    window.customAPI.download(filename, JSON.stringify(data, null, 2));
  }

  function handleClick(e) {
    const item = e.target.closest('[data-scm]');
    if (!item) {
      if (e.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) window.customBack();
      }
      return;
    }
    const index = Number(item.dataset.index);
    const scroll = view.querySelector('.scm-body').scrollTop;
    if (page === 'list') listScroll = scroll;
    if (page === 'detail') detailScroll = scroll;
    switch (item.dataset.scm) {
      case 'back': return window.customBack();
      case 'cancel': return cancelConfirm();
      case 'confirm': {
        const action = confirmAction;
        cancelConfirm();
        return action();
      }
      case 'set': detailScroll = 0; return showSet(index);
      case 'create': return showEditor('create');
      case 'question': return showEditor('edit', index);
      case 'add': return showEditor('add');
      case 'rename': return render('rename', '修改题单名称', nameField(sets[setIndex].name), submit('保存名称'));
      case 'delete-set': return removeSet(false);
      case 'delete-question': return removeQuestion();
      case 'export': return exportSet();
      case 'import': return view.querySelector('.scm-file').click();
    }
  }

  window.openCustom = () => {
    if (dialog?.hasAttribute('open')) return;
    sets = window.customAPI.read();
    listScroll = detailScroll = 0;
    dialog = document.createElement('dialog');
    dialog.className = 'scm';
    document.body.appendChild(dialog);
    dialog.addEventListener('click', handleClick);
    dialog.addEventListener('cancel', e => { e.preventDefault(); window.customBack(); });
    dialog.addEventListener('submit', e => { e.preventDefault(); submitForm(); });
    dialog.addEventListener('keydown', e => e.stopPropagation());
    dialog.addEventListener('input', e => {
      if (e.target.type !== 'file') dirty = true;
      view.querySelector('.scm-error').hidden = true;
    });
    dialog.addEventListener('change', e => {
      if (e.target.type !== 'file') return;
      const file = e.target.files[0];
      e.target.value = '';
      importSet(file);
    });
    showList();
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
  };
})();
