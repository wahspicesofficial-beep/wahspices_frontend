import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Clock, Tag, ChevronRight, ChevronLeft, ArrowLeft, Users, ChefHat, Search, X, SlidersHorizontal } from 'lucide-react';
import { fetchRecipesAndKnowledge, fetchRecipeOrPost } from '@/utils/blog';
import { getImageUrl } from '@/utils/product';
import { SkBlogGrid } from '@/components/ui/Skeleton';
import { safeHref } from '@/utils/safeUrl';

const categoryEmoji = (c) => (c === 'Recipe' ? '🍳' : c === 'Health' ? '💚' : '📚');

function BlogCard({ blog, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.07 }}
    >
      <Link to={blog.href} className="block group">
        <div className="card overflow-hidden hover:-translate-y-2 transition-all duration-300">
          <div
            className="h-48 flex items-end p-5 relative"
            style={{ backgroundColor: blog.bgColor }}
          >
            {blog.image ? (
              <>
                <img src={blog.image} alt={blog.title} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
              </>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center opacity-20">
                <span className="text-8xl">{categoryEmoji(blog.category)}</span>
              </div>
            )}
            <div className="relative z-10">
              <span className="badge bg-white/20 backdrop-blur-sm text-white text-xs">{blog.category}</span>
            </div>
            <div className="absolute top-3 right-3 text-xs text-white/60">{blog.readTime}</div>
          </div>
          <div className="p-5">
            <h3 className="font-heading font-bold text-gray-800 mb-2 line-clamp-2 group-hover:text-brand-green transition-colors text-lg">
              {blog.title}
            </h3>
            <p className="text-sm text-gray-500 line-clamp-2 mb-4">{blog.excerpt}</p>
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" /> {blog.date}
              </span>
              <span className="text-brand-green font-medium group-hover:gap-2 flex items-center gap-1 transition-all">
                Read More <ChevronRight className="w-3 h-3" />
              </span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function BlogDetailView({ slug }) {
  const [searchParams] = useSearchParams();
  const type = searchParams.get('type');
  const [blog, setBlog] = useState(undefined); // undefined = loading, null = not found
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setBlog(undefined);
    setError(false);
    fetchRecipeOrPost(slug, type)
      .then((b) => { if (alive) setBlog(b); })
      .catch(() => { if (alive) { setError(true); setBlog(null); } });
    return () => { alive = false; };
  }, [slug, type]);

  if (blog === undefined) {
    return (
      <div className="min-h-screen bg-brand-cream">
        <div className="py-16 bg-brand-green-dark"><div className="container-custom"><div className="sk w-2/3 h-10 rounded" /></div></div>
        <div className="container-custom py-10 max-w-4xl"><div className="bg-white rounded-3xl shadow-card p-8 md:p-12 space-y-3">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="sk w-full h-4 rounded" />)}
        </div></div>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">📚</div>
          <h2 className="text-2xl font-heading font-bold mb-2">{error ? 'Could not load this article' : 'Article not found'}</h2>
          <Link to="/blog" className="btn-primary">Back to Blog</Link>
        </div>
      </div>
    );
  }

  const isRecipe = blog.type === 'recipe';
  return (
    <div className="min-h-screen bg-brand-cream">
      {/* Header */}
      <div className="py-16 text-white relative overflow-hidden" style={{ backgroundColor: blog.bgColor }}>
        {blog.image && (
          <>
            <img loading="lazy" decoding="async" src={blog.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/55" />
          </>
        )}
        <div className="container-custom relative">
          <Link to="/blog" className="flex w-fit items-center gap-2 text-white/70 hover:text-white mb-6 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Blog
          </Link>
          <div className="badge bg-white/20 text-white mb-4">{blog.category}</div>
          <h1 className="text-3xl md:text-5xl font-heading font-bold mb-4 max-w-3xl">{blog.title}</h1>
          <div className="flex flex-wrap items-center gap-4 text-white/70 text-sm">
            {blog.author && <span>✍️ {blog.author}</span>}
            {blog.date && <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {blog.date}</span>}
            {isRecipe ? (
              <>
                {blog.timeText && <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {blog.timeText}</span>}
                {blog.servings > 0 && <span className="flex items-center gap-1"><Users className="w-4 h-4" /> Serves {blog.servings}</span>}
                {blog.difficulty && <span className="flex items-center gap-1"><ChefHat className="w-4 h-4" /> {blog.difficulty}</span>}
              </>
            ) : (
              blog.readTime && <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {blog.readTime}</span>
            )}
          </div>
        </div>
      </div>

      <div className="container-custom py-10 max-w-4xl">
        <div className="bg-white rounded-3xl shadow-card p-8 md:p-12">
          {/* Tags */}
          <div className="flex flex-wrap gap-2 mb-6">
            {blog.tags?.map((tag) => (
              <span key={tag} className="badge-green text-xs">
                <Tag className="w-3 h-3" /> {tag}
              </span>
            ))}
          </div>

          {/* Content */}
          {isRecipe ? <RecipeBody recipe={blog} /> : <PostContent content={blog.content} />}

          {blog.videoUrl && (
            <a href={safeHref(getImageUrl(blog.videoUrl))} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 mt-6 text-brand-green font-semibold hover:underline">
              ▶ Watch the video
            </a>
          )}

          {/* Related Masala */}
          {blog.relatedProducts.map((p) => (
            <div key={p.id} className="mt-8 bg-brand-green/5 rounded-2xl p-5 flex items-center gap-4">
              {p.imageUrl
                ? <img loading="lazy" decoding="async" src={getImageUrl(p.imageUrl)} alt={p.name} className="w-12 h-12 rounded-xl object-cover" />
                : <div className="w-12 h-12 bg-brand-green rounded-xl flex items-center justify-center text-white font-bold">W!</div>}
              <div>
                <div className="font-heading font-bold text-brand-green-dark">{p.name}</div>
                <div className="text-sm text-gray-500">
                  {isRecipe ? 'Used in this recipe' : 'Mentioned in this article'}
                  {p.inStock === false && <span className="ml-2 text-red-500">· Out of stock</span>}
                </div>
              </div>
              <Link to={`/product/${p.slug}`} className="ml-auto btn-primary text-sm">{p.inStock === false ? 'View' : 'Buy Now'}</Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Blog() {
  const { slug } = useParams();
  if (slug) return <BlogDetailView slug={slug} />;
  return <BlogList />;
}

const PAGE_SIZE = 9;
const SORTS = [
  { value: 'latest', label: 'Latest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'az', label: 'A – Z' },
];

/** Page numbers with gaps: 1 … 4 5 6 … 12 */
function pageList(current, total) {
  const keep = new Set([1, total, current - 1, current, current + 1]);
  const out = [];
  for (let p = 1; p <= total; p++) {
    if (!keep.has(p)) continue;
    if (out.length && p - out[out.length - 1] > 1) out.push('…' + p);
    out.push(p);
  }
  return out;
}

function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  const btn = 'min-w-[40px] h-10 px-3 rounded-xl text-sm font-medium transition-all flex items-center justify-center';
  return (
    <nav className="flex items-center justify-center gap-1.5 mt-10 flex-wrap" aria-label="Pagination">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className={`${btn} bg-white border border-gray-200 text-gray-600 hover:bg-brand-green/10 disabled:opacity-40 disabled:pointer-events-none`}
        aria-label="Previous page"
      >
        <ChevronLeft className="w-4 h-4" /> <span className="hidden sm:inline ml-1">Prev</span>
      </button>
      {pageList(page, totalPages).map((p) => (typeof p === 'string' ? (
        <span key={p} className="px-1 text-gray-400">…</span>
      ) : (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-current={p === page ? 'page' : undefined}
          className={`${btn} ${p === page ? 'bg-brand-green text-white shadow-brand' : 'bg-white border border-gray-200 text-gray-600 hover:bg-brand-green/10'}`}
        >
          {p}
        </button>
      )))}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className={`${btn} bg-white border border-gray-200 text-gray-600 hover:bg-brand-green/10 disabled:opacity-40 disabled:pointer-events-none`}
        aria-label="Next page"
      >
        <span className="hidden sm:inline mr-1">Next</span> <ChevronRight className="w-4 h-4" />
      </button>
    </nav>
  );
}

function BlogList() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState({ items: [], categories: [] });
  const [status, setStatus] = useState('loading');
  const listTop = useRef(null);

  // filters live in the URL so a filtered page can be shared / survives Back
  const activeCategory = params.get('category') || 'all';
  const recipeType = params.get('type') || 'all';
  const difficulty = params.get('difficulty') || 'all';
  const sort = SORTS.some((s) => s.value === params.get('sort')) ? params.get('sort') : 'latest';
  const query = params.get('q') || '';
  const [searchText, setSearchText] = useState(query);

  useEffect(() => {
    let alive = true;
    fetchRecipesAndKnowledge({ all: true })
      .then((d) => { if (alive) { setData(d); setStatus('ready'); } })
      .catch(() => { if (alive) setStatus('error'); });
    return () => { alive = false; };
  }, []);

  /** Change filters; any filter change goes back to page 1. */
  const update = (changes, keepPage = false) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(changes).forEach(([k, v]) => {
        if (v === undefined || v === null || v === '' || v === 'all' || (k === 'sort' && v === 'latest') || (k === 'page' && v === 1)) next.delete(k);
        else next.set(k, String(v));
      });
      if (!keepPage) next.delete('page');
      return next;
    }, { replace: !keepPage });
  };

  // debounce the search box into the URL
  useEffect(() => { setSearchText(query); }, [query]);
  useEffect(() => {
    if (searchText.trim() === query) return undefined;
    const t = setTimeout(() => update({ q: searchText.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const blogCategories = ['all', ...data.categories];
  const isRecipeView = activeCategory === 'Recipe';
  const recipes = useMemo(() => data.items.filter((b) => b.type === 'recipe'), [data.items]);
  const recipeTypes = useMemo(() => [...new Set(recipes.map((r) => r.recipeCategory).filter(Boolean))].sort(), [recipes]);
  const difficulties = useMemo(() => [...new Set(recipes.map((r) => r.difficulty).filter(Boolean))], [recipes]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    let list = data.items;
    if (activeCategory !== 'all') list = list.filter((b) => b.category === activeCategory);
    if (isRecipeView && recipeType !== 'all') list = list.filter((b) => b.recipeCategory === recipeType);
    if (isRecipeView && difficulty !== 'all') list = list.filter((b) => b.difficulty === difficulty);
    if (q) {
      list = list.filter((b) => [b.title, b.excerpt, b.category, b.recipeCategory, b.masala, ...(b.tags || [])]
        .some((f) => (f || '').toLowerCase().includes(q)));
    }
    if (sort === 'oldest') list = [...list].sort((a, b) => new Date(a.publishedAt) - new Date(b.publishedAt));
    else if (sort === 'az') list = [...list].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    return list; // 'latest' keeps the API order: featured first, then newest
  }, [data.items, activeCategory, isRecipeView, recipeType, difficulty, query, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(totalPages, Math.max(1, parseInt(params.get('page'), 10) || 1));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasFilters = activeCategory !== 'all' || recipeType !== 'all' || difficulty !== 'all' || query || sort !== 'latest';

  const goToPage = (p) => {
    update({ page: p }, true);
    listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const clearAll = () => { setSearchText(''); setParams({}, { replace: true }); };

  const chip = (active) => `px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all capitalize ${
    active ? 'bg-brand-green text-white shadow-brand' : 'bg-white text-gray-600 hover:bg-brand-green/10 border border-gray-200'
  }`;
  const nothingPublished = status !== 'loading' && data.items.length === 0;

  return (
    <div className="min-h-screen bg-brand-cream">
      <div className="bg-brand-green-dark text-white py-16 text-center">
        <div className="container-custom">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-4xl md:text-6xl font-heading font-bold mb-3">
              Recipes & <span className="text-brand-orange">Knowledge</span>
            </h1>
            <p className="text-green-300 text-lg">Authentic recipes and spice wisdom from across India</p>
          </motion.div>
        </div>
      </div>

      <div className="container-custom py-8" ref={listTop} style={{ scrollMarginTop: 96 }}>
        {!nothingPublished && status !== 'loading' && (
          <div className="mb-8 space-y-4">
            {/* Search + sort */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search recipes, articles, masalas…"
                  aria-label="Search recipes and articles"
                  className="w-full h-11 pl-11 pr-10 rounded-2xl bg-white border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/30 focus:border-brand-green"
                />
                {searchText && (
                  <button type="button" onClick={() => setSearchText('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="relative">
                <SlidersHorizontal className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={sort}
                  onChange={(e) => update({ sort: e.target.value })}
                  aria-label="Sort"
                  className="h-11 w-full sm:w-auto pl-10 pr-8 rounded-2xl bg-white border border-gray-200 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-green/30"
                >
                  {SORTS.map((s) => <option key={s.value} value={s.value}>Sort: {s.label}</option>)}
                </select>
              </div>
            </div>

            {/* Category chips */}
            {blogCategories.length > 2 && (
              <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                {blogCategories.map((cat) => (
                  <button key={cat} type="button" onClick={() => update({ category: cat, type: null, difficulty: null })} className={chip(activeCategory === cat)}>
                    {cat === 'all' ? 'All Articles' : cat}
                  </button>
                ))}
              </div>
            )}

            {/* Recipe-only filters */}
            {isRecipeView && (recipeTypes.length > 1 || difficulties.length > 1) && (
              <div className="flex flex-wrap items-center gap-3 bg-white/70 rounded-2xl p-3 border border-gray-100">
                {recipeTypes.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto scrollbar-hide flex-1 min-w-0">
                    {['all', ...recipeTypes].map((t) => (
                      <button key={t} type="button" onClick={() => update({ type: t })}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                          recipeType === t ? 'bg-brand-orange text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-brand-orange/10'}`}>
                        {t === 'all' ? 'All recipes' : t}
                      </button>
                    ))}
                  </div>
                )}
                {difficulties.length > 1 && (
                  <select value={difficulty} onChange={(e) => update({ difficulty: e.target.value })} aria-label="Difficulty"
                    className="h-9 pl-3 pr-8 rounded-xl bg-white border border-gray-200 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-orange/30">
                    <option value="all">Any difficulty</option>
                    {difficulties.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                )}
              </div>
            )}

            {/* Result summary */}
            <div className="flex items-center justify-between text-sm text-gray-500">
              <span>
                {filtered.length === 0 ? 'No results' : (
                  <>Showing <b className="text-gray-700">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)}</b> of <b className="text-gray-700">{filtered.length}</b></>
                )}
              </span>
              {hasFilters && (
                <button type="button" onClick={clearAll} className="text-brand-green font-medium hover:underline flex items-center gap-1">
                  <X className="w-3.5 h-3.5" /> Clear filters
                </button>
              )}
            </div>
          </div>
        )}

        {status === 'loading' ? (
          <SkBlogGrid count={6} />
        ) : nothingPublished || status === 'error' ? (
          <div className="text-center py-24">
            <div className="text-6xl mb-4">🍳</div>
            <h3 className="font-heading font-bold text-2xl text-gray-700 mb-2">
              {status === 'error' ? 'Could not load recipes right now' : 'Fresh recipes are on their way'}
            </h3>
            <p className="text-gray-500 mb-6">
              {status === 'error' ? 'Please check your connection and try again.' : 'Our kitchen is cooking up new recipes and spice stories. Meanwhile, explore our masalas.'}
            </p>
            <Link to="/products" className="btn-primary">Browse Products</Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🔍</div>
            <h3 className="font-heading font-bold text-xl text-gray-700 mb-2">Nothing matches your filters</h3>
            <p className="text-gray-500 mb-6">Try a different search or category.</p>
            <button type="button" onClick={clearAll} className="btn-primary">Clear filters</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pageItems.map((blog, i) => (
                <BlogCard key={blog.key} blog={blog} index={i} />
              ))}
            </div>
            <Pagination page={page} totalPages={totalPages} onChange={goToPage} />
          </>
        )}
      </div>
    </div>
  );
}

/** Article text: blank-line paragraphs, **Heading** lines, "- " bullets and "1. " numbered lines. */
function PostContent({ content }) {
  return (
    <div className="prose max-w-none">
      {(content || '').split('\n').map((raw, i) => {
        const paragraph = raw.trim();
        if (!paragraph) return null;
        if (paragraph.startsWith('**') && paragraph.endsWith('**')) {
          return <h3 key={i} className="font-heading font-bold text-brand-green-dark text-xl mt-6 mb-2">{paragraph.replace(/\*\*/g, '')}</h3>;
        }
        if (paragraph.startsWith('- ')) {
          return <li key={i} className="text-gray-600 leading-relaxed mb-1 ml-4">{paragraph.slice(2)}</li>;
        }
        return <p key={i} className="text-gray-600 leading-relaxed mb-4">{paragraph}</p>;
      })}
    </div>
  );
}

function RecipeBody({ recipe }) {
  return (
    <div className="prose max-w-none">
      {recipe.description && <p className="text-gray-600 leading-relaxed mb-4">{recipe.description}</p>}
      {recipe.ingredients?.length > 0 && (
        <>
          <h3 className="font-heading font-bold text-brand-green-dark text-xl mt-6 mb-2">Ingredients</h3>
          <ul>{recipe.ingredients.map((ing, i) => <li key={i} className="text-gray-600 leading-relaxed mb-1 ml-4">{ing}</li>)}</ul>
        </>
      )}
      {recipe.steps?.length > 0 && (
        <>
          <h3 className="font-heading font-bold text-brand-green-dark text-xl mt-6 mb-2">Method</h3>
          <ol className="list-decimal ml-6">{recipe.steps.map((st, i) => <li key={i} className="text-gray-600 leading-relaxed mb-2">{st}</li>)}</ol>
        </>
      )}
      {recipe.tips && (
        <div className="mt-6 p-4 bg-orange-50 rounded-xl">
          <div className="font-heading font-bold text-orange-700 mb-1">Chef's tip</div>
          <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-line">{recipe.tips}</p>
        </div>
      )}
    </div>
  );
}
