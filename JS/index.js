 /****************************
     * Simple Blog App (client)
     * - All data stored in localStorage under key "simple_blog_posts"
     * - Features: Create, Read, Update, Delete, Search, Sort, Export/Import JSON
     ****************************/

    /* ======= Utilities ======= */
    const STORAGE_KEY = 'simple_blog_posts_v1';

    function safeParseJSON(str, fallback){
      try { return JSON.parse(str); }
      catch(e){ return fallback; }
    }

    function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

    function formatDate(ts){
      const d = new Date(ts);
      return d.toLocaleString();
    }

    /* ======= App state ======= */
    let posts = [];
    let editingPostId = null;

    /* ======= DOM refs ======= */
    const feedEl = document.getElementById('feed');
    const newPostBtn = document.getElementById('newPostBtn');
    const searchInput = document.getElementById('searchInput');
    const sortSelect = document.getElementById('sortSelect');
    const statsEl = document.getElementById('stats');
    const modalRoot = document.getElementById('modalRoot');
    const exportBtn = document.getElementById('exportBtn');
    const importBtn = document.getElementById('importBtn');
    const importFile = document.getElementById('importFile');

    /* ======= Persistence ======= */
    function loadPosts(){
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = safeParseJSON(raw, []);
      if (!Array.isArray(parsed)) return [];
      // ensure each post has required fields
      return parsed.map(p => ({
        id: p.id || uid(),
        title: p.title || 'Untitled',
        author: p.author || 'Anonymous',
        content: p.content || '',
        createdAt: p.createdAt || Date.now(),
        updatedAt: p.updatedAt || p.createdAt || Date.now()
      }));
    }

    function savePosts(){
      localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
    }

    /* ======= Rendering ======= */
    function render(){
      feedEl.innerHTML = '';
      const q = searchInput.value.trim().toLowerCase();
      let list = posts.slice();

      // search
      if (q){
        list = list.filter(p =>
          p.title.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q)
        );
      }

      // sort
      if (sortSelect.value === 'new'){
        list.sort((a,b)=>b.createdAt - a.createdAt);
      } else {
        list.sort((a,b)=>a.createdAt - b.createdAt);
      }

      updateStats(list.length, posts.length);

      if (list.length === 0){
        const empty = document.createElement('div');
        empty.className = 'card empty';
        empty.innerHTML = '<strong>No posts yet.</strong><div class="muted" style="margin-top:8px">Start by clicking "New Post".</div>';
        feedEl.appendChild(empty);
        return;
      }

      for (const p of list){
        const card = document.createElement('article');
        card.className = 'card';
        card.innerHTML = `
          <div class="post-head">
            <div class="avatar">${(p.author||'A').slice(0,1).toUpperCase()}</div>
            <div class="meta">
              <h2>${escapeHtml(p.title)}</h2>
              <div class="info">${escapeHtml(p.author)} • <span class="muted">${formatDate(p.createdAt)}</span></div>
            </div>
            <div class="right">
              <div class="pill">Updated ${timeAgoText(p.updatedAt)}</div>
            </div>
          </div>

          <div class="post-body">
            <div class="excerpt" id="excerpt-${p.id}">${linkify(escapeHtml(p.content))}</div>
            <div class="post-actions">
              <button class="action" data-action="toggle" data-id="${p.id}">Read more</button>
              <button class="action" data-action="edit" data-id="${p.id}">Edit</button>
              <button class="action" data-action="delete" data-id="${p.id}">Delete</button>
            </div>
          </div>
        `;
        feedEl.appendChild(card);
      }
    }

    /* ======= Helpers ======= */
    function updateStats(shown, total){
      statsEl.textContent = `${shown} shown • ${total} total`;
    }

    function escapeHtml(unsafe) {
      if (!unsafe) return '';
      return unsafe
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;')
        .replaceAll('\n', '<br/>');
    }

    function linkify(text){
      // simple url->link conversion
      return text.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    }

    function timeAgoText(ts){
      const diff = Date.now() - ts;
      const sec = Math.floor(diff / 1000);
      if (sec < 60) return sec + 's ago';
      const min = Math.floor(sec/60); if (min < 60) return min + 'm ago';
      const hr = Math.floor(min/60); if (hr < 24) return hr + 'h ago';
      const days = Math.floor(hr/24); if (days < 30) return days + 'd ago';
      return new Date(ts).toLocaleDateString();
    }

    /* ======= Actions (edit/delete/toggle) ======= */
    feedEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      if (action === 'toggle'){
        const ex = document.getElementById(`excerpt-${id}`);
        if (!ex) return;
        const expanded = ex.classList.toggle('expanded');
        btn.textContent = expanded ? 'Show less' : 'Read more';
      } else if (action === 'edit'){
        openModalForEdit(id);
      } else if (action === 'delete'){
        if (confirm('Delete this post? This cannot be undone.')){
          posts = posts.filter(p => p.id !== id);
          savePosts();
          render();
        }
      }
    });

    /* ======= Modal form (create & edit) ======= */
    function openModalForEdit(id){
      const post = posts.find(p => p.id === id);
      if (!post) return alert('Post not found');
      editingPostId = id;
      openModal({
        title: 'Edit post',
        submitText: 'Save changes',
        data: { title: post.title, author: post.author, content: post.content }
      });
    }

    function openModal({ title = 'New post', submitText = 'Publish', data = {} } = {}){
      modalRoot.style.display = 'block';
      modalRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px">
              <div>
                <h3 style="margin:0">${escapeHtml(title)}</h3>
                <div class="muted" style="margin-top:6px">Write your post below. HTML is escaped automatically.</div>
              </div>
              <div style="display:flex;gap:8px">
                <button id="cancelModal" class="btn ghost">Cancel</button>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:10px">
              <div>
                <label>Title</label>
                <input id="fieldTitle" class="input" placeholder="Post title" value="${escapeAttr(data.title||'')}" />
              </div>

              <div class="form-row">
                <div style="flex:1">
                  <label>Author</label>
                  <input id="fieldAuthor" class="input" placeholder="Your name" value="${escapeAttr(data.author||'')}" />
                </div>
                <div style="width:160px">
                  <label>Date</label>
                  <input id="fieldDate" class="input" type="datetime-local" />
                </div>
              </div>

              <div>
                <label>Content</label>
                <textarea id="fieldContent" class="input" placeholder="Write your post...">${escapeHtmlTextArea(data.content||'')}</textarea>
              </div>

              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
                <button id="deleteWhileEditing" class="btn ghost">Delete</button>
                <button id="submitModal" class="btn">${escapeHtml(submitText)}</button>
              </div>
            </div>
          </div>
        </div>
      `;

      // initialize date input to now or post date
      const fieldDate = document.getElementById('fieldDate');
      const nowISO = new Date().toISOString().slice(0,16);
      fieldDate.value = editingPostId ? (new Date(posts.find(p=>p.id===editingPostId).createdAt).toISOString().slice(0,16)) : nowISO;

      // wire buttons
      document.getElementById('cancelModal').onclick = closeModal;
      document.getElementById('submitModal').onclick = submitModal;
      document.getElementById('deleteWhileEditing').onclick = () => {
        if (!editingPostId) { alert('No post to delete'); return; }
        if (confirm('Delete this post permanently?')){
          posts = posts.filter(p => p.id !== editingPostId);
          savePosts();
          editingPostId = null;
          closeModal();
          render();
        }
      };
    }

    function closeModal(){
      modalRoot.innerHTML = '';
      modalRoot.style.display = 'none';
      editingPostId = null;
    }

    function submitModal(){
      const title = document.getElementById('fieldTitle').value.trim();
      const author = document.getElementById('fieldAuthor').value.trim() || 'Anonymous';
      const content = document.getElementById('fieldContent').value.trim();
      const dateInput = document.getElementById('fieldDate').value;

      if (!title || !content){
        alert('Title and content cannot be empty.');
        return;
      }

      const ts = dateInput ? new Date(dateInput).getTime() : Date.now();

      if (editingPostId){
        // update
        const p = posts.find(x => x.id === editingPostId);
        if (p){
          p.title = title;
          p.author = author;
          p.content = content;
          p.updatedAt = Date.now();
          p.createdAt = ts; // allow adjusting created date
        }
      } else {
        // create
        const newP = {
          id: uid(),
          title,
          author,
          content,
          createdAt: ts,
          updatedAt: Date.now()
        };
        posts.push(newP);
        // default sort is newest; but save then render will respect sorting control
      }
      savePosts();
      closeModal();
      render();
    }

    /* ======= Export / Import ======= */
    exportBtn.addEventListener('click', () => {
      const data = JSON.stringify(posts, null, 2);
      const blob = new Blob([data], {type:'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'blog-posts.json';
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    });

    importBtn.addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = safeParseJSON(reader.result, null);
        if (!Array.isArray(parsed)) return alert('Invalid JSON format: expected an array of posts.');
        // basic validation
        const normalized = parsed.map(p => ({
          id: p.id || uid(),
          title: p.title || 'Untitled',
          author: p.author || 'Anonymous',
          content: p.content || '',
          createdAt: p.createdAt || Date.now(),
          updatedAt: p.updatedAt || p.createdAt || Date.now()
        }));
        posts = normalized;
        savePosts();
        render();
        alert('Import complete.');
      };
      reader.readAsText(f);
      importFile.value = '';
    });

    /* ======= Events & init ======= */
    newPostBtn.addEventListener('click', () => {
      editingPostId = null;
      openModal({ title:'New post', submitText:'Publish', data:{ title:'', author:'', content:'' } });
    });

    searchInput.addEventListener('input', () => render());
    sortSelect.addEventListener('change', () => render());

    // close modal when backdrop clicked
    modalRoot.addEventListener('click', (ev) => {
      if (ev.target.classList.contains('modal-backdrop')) closeModal();
    });

    // keyboard: ESC to close
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (modalRoot.style.display === 'block') closeModal();
      }
    });

    /* ======= Small sanitizers for modal fields ======= */
    function escapeAttr(s){
      if (!s) return '';
      return s.replaceAll('"','&quot;').replaceAll("'", '&#039;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    }
    function escapeHtmlTextArea(s){
      // Put raw text into textarea safely — don't convert newlines to <br>.
      if (s == null) return '';
      return s.replaceAll('</','&lt;/'); // minimal; textarea uses textContent so it's fine.
    }

    /* ======= Initial sample data if none exists ======= */
    function seedIfEmpty(){
      if (posts.length > 0) return;
      posts = [
        {
          id: uid(),
          title: 'The Power of Small Habits',
          author: 'Innocent Ikegbunam',
          content: "Most people underestimate the power of tiny changes. Start with a two-minute habit and scale up. Consistency compounds—small action repeated daily becomes a major transformation over months and years.",
          createdAt: Date.now() - 1000*60*60*24*7,
          updatedAt: Date.now() - 1000*60*60*24*7
        },
        {
          id: uid(),
          title: 'How I Organize My Day',
          author: 'Sam Bloggs',
          content: "I split my day into focused blocks. Mornings are for deep work, afternoons for meetings and follow-ups, evenings for reflection. Try time-blocking for a week and measure your productivity.",
          createdAt: Date.now() - 1000*60*60*24*2,
          updatedAt: Date.now() - 1000*60*60*24*2
        }
      ];
      savePosts();
    }

    /* ======= Simple URL auto-link helper (already implemented above) ======= */

    /* ======= Escape helper for post content displayed inside excerpt div (we used escapeHtml) ======= */

    /* ======= Initialize app ======= */
    posts = loadPosts();
    seedIfEmpty();
    render();

    // expose for debugging (optional)
    window.__blog = { posts, savePosts, loadPosts, render };