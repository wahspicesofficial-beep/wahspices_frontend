import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { motion, useReducedMotion, MotionConfig } from 'framer-motion';
import { SkPageHeader, SkProductGrid, SkAdminPage } from '@/components/ui/Skeleton';
import useScrollReveal from '@/animation/useScrollReveal';

/* ── Public layout components ── */
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CartDrawer from '@/components/layout/CartDrawer';
import ScrollToTopButton from '@/components/ui/ScrollToTopButton';
import SiteContentGate from '@/components/layout/SiteContentGate';
import NotificationsProvider from '@/components/notifications/NotificationsProvider';
import LivePriceNotifier from '@/components/notifications/LivePriceNotifier';
import FestivalLayer from '@/festival/FestivalLayer';

/* ── Pages are split per route: a visitor downloads only the page they open (and never the admin).
   Home stays in the main bundle so the landing page paints without an extra round trip. ── */
import Home from '@/pages/Home';
// lazyWithRetry: after a deploy, old chunk names 404 → reload once to pick up the new build instead of a blank page
const CHUNK_RELOAD_KEY = 'wah-chunk-reload';
const lazyWithRetry = (load) => lazy(() => load().then((m) => {
  try { sessionStorage.removeItem(CHUNK_RELOAD_KEY); } catch { /* storage blocked */ }
  return m;
}).catch((err) => {
  const key = CHUNK_RELOAD_KEY;
  let reloaded = false;
  try { reloaded = sessionStorage.getItem(key) === '1'; } catch { /* storage blocked */ }
  if (!reloaded) {
    try { sessionStorage.setItem(key, '1'); } catch { /* storage blocked */ }
    window.location.reload();
    return new Promise(() => {});
  }
  throw err;
}));

/* ── Public pages ── */
const Products = lazyWithRetry(() => import('@/pages/Products'));
const ProductDetail = lazyWithRetry(() => import('@/pages/ProductDetail'));
const Cart = lazyWithRetry(() => import('@/pages/Cart'));
const Wishlist = lazyWithRetry(() => import('@/pages/Wishlist'));
const Checkout = lazyWithRetry(() => import('@/pages/Checkout'));
const Login = lazyWithRetry(() => import('@/pages/Login'));
const OtpPage = lazyWithRetry(() => import('@/pages/OtpPage'));
const ResetPassword = lazyWithRetry(() => import('@/pages/ResetPassword'));
const Profile = lazyWithRetry(() => import('@/pages/Profile'));
const About = lazyWithRetry(() => import('@/pages/About'));
const Blog = lazyWithRetry(() => import('@/pages/Blog'));
const Contact = lazyWithRetry(() => import('@/pages/Contact'));
const Feedback = lazyWithRetry(() => import('@/pages/Feedback'));
const History = lazyWithRetry(() => import('@/pages/History'));
const Help = lazyWithRetry(() => import('@/pages/Help'));
const TrackOrder = lazyWithRetry(() => import('@/pages/TrackOrder'));
const Unsubscribe = lazyWithRetry(() => import('@/pages/Unsubscribe'));
const Regions = lazyWithRetry(() => import('@/pages/Regions'));   // India map + state stories
const ShippingPolicy = lazyWithRetry(() => import('@/pages/PolicyPages').then((m) => ({ default: m.ShippingPolicy })));
const ReturnPolicy = lazyWithRetry(() => import('@/pages/PolicyPages').then((m) => ({ default: m.ReturnPolicy })));
const PrivacyPolicy = lazyWithRetry(() => import('@/pages/PolicyPages').then((m) => ({ default: m.PrivacyPolicy })));
const QualityPolicy = lazyWithRetry(() => import('@/pages/PolicyPages').then((m) => ({ default: m.QualityPolicy })));
const TermsConditions = lazyWithRetry(() => import('@/pages/PolicyPages').then((m) => ({ default: m.TermsConditions })));
/* ── Admin ── */
const AdminLogin = lazyWithRetry(() => import('@/admin/pages/AdminLogin'));
const AdminLayout = lazyWithRetry(() => import('@/admin/components/AdminLayout'));
const AdminDashboard = lazyWithRetry(() => import('@/admin/pages/AdminDashboard'));
const AdminProducts = lazyWithRetry(() => import('@/admin/pages/AdminProducts'));
const AdminCategories = lazyWithRetry(() => import('@/admin/pages/AdminCategories'));
const AdminOrders = lazyWithRetry(() => import('@/admin/pages/AdminOrders'));
const AdminCustomers = lazyWithRetry(() => import('@/admin/pages/AdminCustomers'));
const AdminBlog = lazyWithRetry(() => import('@/admin/pages/AdminBlog'));
const AdminRecipes = lazyWithRetry(() => import('@/admin/pages/AdminRecipes'));
const AdminAnalytics = lazyWithRetry(() => import('@/admin/pages/AdminAnalytics'));
const AdminSettings = lazyWithRetry(() => import('@/admin/pages/AdminSettings'));
const AdminInventory = lazyWithRetry(() => import('@/admin/pages/AdminInventory'));
const AdminPacking = lazyWithRetry(() => import('@/admin/pages/AdminPacking'));
const AdminProduction = lazyWithRetry(() => import('@/admin/pages/AdminProduction'));
const AdminPurchase = lazyWithRetry(() => import('@/admin/pages/AdminPurchase'));
const AdminBarcode = lazyWithRetry(() => import('@/admin/pages/AdminBarcode'));
const AdminBilling = lazyWithRetry(() => import('@/admin/pages/AdminBilling'));
const AdminGST = lazyWithRetry(() => import('@/admin/pages/AdminGST'));
// AdminCRM replaced by AdminCustomers (proper redesign)
const AdminExpense = lazyWithRetry(() => import('@/admin/pages/AdminExpense'));
const AdminCompany = lazyWithRetry(() => import('@/admin/pages/AdminCompany'));
const AdminStaff = lazyWithRetry(() => import('@/admin/pages/AdminStaff'));
const AdminAttendance = lazyWithRetry(() => import('@/admin/pages/AdminAttendance'));
const AdminLeave = lazyWithRetry(() => import('@/admin/pages/AdminLeave'));
const AdminPayroll = lazyWithRetry(() => import('@/admin/pages/AdminPayroll'));
const AdminReports = lazyWithRetry(() => import('@/admin/pages/AdminReports'));
const AdminAccessControl = lazyWithRetry(() => import('@/admin/pages/AdminAccessControl'));
const AdminSalesOrders = lazyWithRetry(() => import('@/admin/pages/AdminSalesOrders'));
const AdminB2B = lazyWithRetry(() => import('@/admin/pages/AdminB2B'));
const AdminMandi = lazyWithRetry(() => import('@/admin/pages/AdminMandi'));
const AdminCoupons = lazyWithRetry(() => import('@/admin/pages/AdminCoupons'));
const AdminCRM = lazyWithRetry(() => import('@/admin/pages/AdminCRM'));
const AdminReturns = lazyWithRetry(() => import('@/admin/pages/AdminReturns'));
const AdminPayments = lazyWithRetry(() => import('@/admin/pages/AdminPayments'));
const AdminWebsiteUsers = lazyWithRetry(() => import('@/admin/pages/AdminWebsiteUsers'));
const AdminReviews = lazyWithRetry(() => import('@/admin/pages/AdminReviews'));
const AdminWebsiteContent = lazyWithRetry(() => import('@/admin/pages/AdminWebsiteContent'));
const AdminFestival = lazyWithRetry(() => import('@/admin/pages/AdminFestival'));
const AdminRegions = lazyWithRetry(() => import('@/admin/pages/AdminRegions'));
const AdminShipping = lazyWithRetry(() => import('@/admin/pages/AdminShipping'));
const AdminFeedback = lazyWithRetry(() => import('@/admin/pages/AdminFeedback'));
const AdminMessages = lazyWithRetry(() => import('@/admin/pages/AdminMessages'));
const AdminCampaigns = lazyWithRetry(() => import('@/admin/pages/AdminCampaigns'));
const AdminWhatsApp = lazyWithRetry(() => import('@/admin/pages/AdminWhatsApp'));
const AdminBroadcasts = lazyWithRetry(() => import('@/admin/pages/AdminBroadcasts'));

/* ── Route progress: thin top bar on navigation (replaces the old 500 ms full-screen overlay that hid every page) ── */
function RouteProgress() {
  const { pathname, state } = useLocation();
  const [run, setRun] = useState(0);
  const first = useRef(true);
  const inPage = !!state?.keepScroll;   // in-page switch (e.g. clicking a state on the regions map)

  useEffect(() => {
    if (first.current) { first.current = false; return; }   // first load: index.html has its own splash
    if (!inPage) setRun((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (!run) return null;
  return <div key={run} className="route-progress" aria-hidden />;
}

/* ── Suspense fallbacks: same footprint as the page that is coming, so nothing jumps when it arrives ── */
function PublicPageFallback() {
  return (
    <div className="min-h-[70vh] bg-brand-cream" aria-busy="true" aria-label="Loading page">
      <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
        <SkPageHeader />
        <SkProductGrid count={8} />
      </div>
    </div>
  );
}

function AdminPageFallback() {
  return <div aria-busy="true" aria-label="Loading"><SkAdminPage /></div>;
}

/* ── Soft page transition: content fades/slides in on a new section (no exit animation → navigation never waits) ── */
function PageTransition({ children }) {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  // key by first path segment: /blog → /blog/:slug or /regions/:slug stay mounted (they switch in place)
  const section = pathname.split('/')[1] || 'home';
  return (
    <motion.div
      key={section}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/* ── Scroll-to-top on route change ── */
function ScrollToTop() {
  const { pathname, state } = useLocation();
  useEffect(() => {
    if (state?.keepScroll) return;   // the page handles its own scrolling (regions map)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  return null;
}

/* ── Public layout wrapper (header + footer) ── */
function PublicLayout() {
  // GSAP scroll animations for every public page: elements opt in with data-reveal / data-split / data-count
  const mainRef = useRef(null);
  const { pathname } = useLocation();
  useScrollReveal(mainRef, pathname);
  return (
    <div className="flex flex-col min-h-screen">
      <RouteProgress />
      <ScrollToTop />
      <FestivalLayer />
      <Header />
      <CartDrawer />
      <ScrollToTopButton />
      <NotificationsProvider />
      <LivePriceNotifier />
      <main className="flex-1" ref={mainRef}>
        <PageTransition>
        <Suspense fallback={<PublicPageFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/product/:slug" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Login />} />
          <Route path="/otp" element={<OtpPage />} />
          <Route path="/forgot-password" element={<ResetPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/orders" element={<Profile />} />
          <Route path="/about" element={<About />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<Blog />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/history" element={<History />} />
          <Route path="/help" element={<Help />} />
          <Route path="/track-order" element={<TrackOrder />} />
          <Route path="/unsubscribe" element={<Unsubscribe />} />
          <Route path="/regions" element={<Regions />} />
          <Route path="/regions/:slug" element={<Regions />} />
          <Route path="/shipping-policy" element={<ShippingPolicy />} />
          <Route path="/return-policy" element={<ReturnPolicy />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/quality-policy" element={<QualityPolicy />} />
          <Route path="/terms-conditions" element={<TermsConditions />} />
          <Route
            path="*"
            element={
              <div className="min-h-screen flex items-center justify-center bg-brand-cream">
                <div className="text-center">
                  <div className="text-8xl mb-4">🌶️</div>
                  <h1 className="text-6xl font-body font-black text-brand-green mb-3">404</h1>
                  <p className="text-gray-500 font-body mb-6">
                    Oops! This page got lost in the spice cabinet.
                  </p>
                  <a href="/" className="btn-primary">Go Home</a>
                </div>
              </div>
            }
          />
        </Routes>
        </Suspense>
        </PageTransition>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    // reducedMotion="user": every framer-motion animation respects the OS "reduce motion" setting
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Routes>
        {/* ── Admin routes (own layout, no public header/footer) ── */}
        <Route path="/admin/login" element={<Suspense fallback={<div className="min-h-screen bg-[#f7f4ee]" aria-busy="true" />}><AdminLogin /></Suspense>} />
        <Route path="/admin" element={<Suspense fallback={<div className="min-h-screen bg-[#f7f4ee] p-6" aria-busy="true"><AdminPageFallback /></div>}><AdminLayout /></Suspense>}>
          <Route index            element={<AdminDashboard />} />
          {/* Sales & Billing */}
          <Route path="orders"         element={<AdminOrders />} />
          <Route path="billing"        element={<AdminBilling />} />
          <Route path="gst"            element={<AdminGST />} />
          <Route path="crm"            element={<AdminCRM />} />
          <Route path="returns"        element={<AdminReturns />} />
          <Route path="payments"       element={<AdminPayments />} />
          <Route path="website-users"  element={<AdminWebsiteUsers />} />
          <Route path="sales-orders"   element={<AdminSalesOrders />} />
          <Route path="b2b"            element={<AdminB2B />} />
          <Route path="mandi"          element={<AdminMandi />} />
          <Route path="coupons"        element={<AdminCoupons />} />
          {/* Inventory & Production */}
          <Route path="inventory"      element={<AdminInventory />} />
          <Route path="shipping"       element={<AdminShipping />} />
          <Route path="packing"        element={<AdminPacking />} />
          <Route path="production"     element={<AdminProduction />} />
          <Route path="purchase"       element={<AdminPurchase />} />
          <Route path="barcode"        element={<AdminBarcode />} />
          {/* HR */}
          <Route path="staff"          element={<AdminStaff />} />
          <Route path="attendance"     element={<AdminAttendance />} />
          <Route path="leave"          element={<AdminLeave />} />
          <Route path="payroll"        element={<AdminPayroll />} />
          <Route path="expense"        element={<AdminExpense />} />
          {/* Company finance & compliance */}
          <Route path="company"          element={<AdminCompany />} />
          <Route path="company/:section" element={<AdminCompany />} />
          {/* Products & Content */}
          <Route path="products"       element={<AdminProducts />} />
          <Route path="categories"     element={<AdminCategories />} />
          <Route path="blog"           element={<AdminBlog />} />
          <Route path="recipes"        element={<AdminRecipes />} />
          <Route path="customers"      element={<AdminCustomers />} />
          <Route path="reviews"        element={<AdminReviews />} />
          {/* Website */}
          <Route path="content"        element={<AdminWebsiteContent />} />
          <Route path="festival"       element={<AdminFestival />} />
          <Route path="regions"        element={<AdminRegions />} />
          <Route path="feedback"       element={<AdminFeedback />} />
          <Route path="messages"       element={<AdminMessages />} />
          {/* Marketing */}
          <Route path="marketing/campaigns"  element={<AdminCampaigns />} />
          <Route path="marketing/broadcasts" element={<AdminBroadcasts />} />
          <Route path="whatsapp"             element={<AdminWhatsApp />} />
          {/* Reports & System */}
          <Route path="analytics"      element={<AdminAnalytics />} />
          <Route path="reports"        element={<AdminReports />} />
          <Route path="access-control" element={<AdminAccessControl />} />
          <Route path="settings"       element={<AdminSettings />} />
        </Route>

        {/* ── Public routes (header + footer) ── */}
        <Route path="/*" element={<SiteContentGate><PublicLayout /></SiteContentGate>} />
      </Routes>

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: { fontFamily: 'Poppins, sans-serif', fontSize: '13px', borderRadius: '12px' },
        }}
      />
    </BrowserRouter>
    </MotionConfig>
  );
}
