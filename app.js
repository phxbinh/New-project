// ====== MINI REACT-LIKE FRAMEWORK ======
// Virtual DOM simple
function h(type, props = {}, ...children) {
  return { type, props: { ...props, children: children.flat() } };
}

function createElement(node) {
  if (typeof node === 'string') return document.createTextNode(node);
  const el = document.createElement(node.type);
  Object.entries(node.props || {}).forEach(([key, value]) => {
    if (key === 'children') return;
    if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else el.setAttribute(key, value);
  });
  node.props.children?.forEach(child => el.appendChild(createElement(child)));
  return el;
}

let currentComponent = null;
let hooks = [];
let hookIndex = 0;

function useState(initial) {
  const idx = hookIndex++;
  const state = hooks[idx] ?? initial;
  const setState = newVal => {
    hooks[idx] = typeof newVal === 'function' ? newVal(hooks[idx]) : newVal;
    renderComponent(currentComponent);
  };
  return [state, setState];
}

function useEffect(cb, deps) {
  const idx = hookIndex++;
  const oldDeps = hooks[idx]?.deps;
  let hasChanged = !oldDeps || deps.some((d, i) => d !== oldDeps[i]);
  if (hasChanged) {
    hooks[idx]?.cleanup?.();
    hooks[idx] = { deps, cleanup: cb() };
  }
}

// Render component
function renderComponent(comp) {
  hookIndex = 0;
  currentComponent = comp;
  const vdom = comp();
  document.getElementById('root').innerHTML = '';
  document.getElementById('root').appendChild(createElement(vdom));
}

// ====== SIMPLE HASH ROUTER ======
const routes = {};

function route(path, component) {
  routes[path] = component;
}

function navigate(path) {
  window.location.hash = path;
}

function Router() {
  const currentPath = window.location.hash.slice(1) || '/';
  const Comp = routes[currentPath] || routes['/404'] || (() => h('h1', {}, '404 Not Found'));
  return h('div', {},
    Object.keys(routes).map(p =>
      h('a', { href: '#'+p, class: currentPath === p ? 'active' : '', onclick: e => { e.preventDefault(); navigate(p); } }, p)
    ),
    h('hr'),
    h(Comp)
  );
}

window.addEventListener('hashchange', () => render(Router));

// ====== SUPABASE EXAMPLE COMPONENTS ======
function Home() {
  const [count, setCount] = useState(0);
  return h('div', {},
    h('h1', {}, 'Home Page'),
    h('p', {}, 'Count: ' + count),
    h('button', { onclick: () => setCount(c => c + 1) }, 'Increment')
  );
}

async function Profile() {
  const [user, setUser] = useState(null);
  const [todos, setTodos] = useState([]);

  useEffect(() => {
    // Lấy user hiện tại
    const { data: { user } } = supabase.auth.getUser();
    setUser(user);

    // Lắng nghe realtime todos (giả sử bạn có table todos)
    const sub = supabase
      .channel('public:todos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'todos' }, payload => {
        fetchTodos();
      })
      .subscribe();

    fetchTodos();

    return () => supabase.removeChannel(sub); // cleanup
  }, []);

  async function fetchTodos() {
    const { data } = await supabase.from('todos').select('*');
    setTodos(data || []);
  }

  async function addTodo() {
    await supabase.from('todos').insert({ task: 'New todo from mini framework' });
  }

  return h('div', {},
    h('h1', {}, 'Profile Page'),
    user ? h('p', {}, 'Logged in as: ' + user.email) : h('p', {}, 'Not logged in'),
    h('button', { onclick: addTodo }, 'Add Todo'),
    h('ul', {}, todos.map(t => h('li', {}, t.task)))
  );
}

// ====== DEFINE ROUTES & START APP ======
route('/', Home);
route('/profile', Profile);

function App() {
  return h(Router);
}

function render(comp) {
  hooks = [];
  renderComponent(() => comp());
}

render(App);